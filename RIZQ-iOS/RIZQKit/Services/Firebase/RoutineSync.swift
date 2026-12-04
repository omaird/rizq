import FirebaseFirestore
import Foundation
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "RoutineSync")

// MARK: - Routine

/// The user's chosen journeys and custom habits, as stored in
/// `user_routines/{uid}` (docs/DATA-CONTRACT.md).
public struct Routine: Codable, Equatable, Sendable {
  public static let maxJourneys = 50
  public static let maxCustomHabits = 100

  public var activeJourneyIds: [Int]
  public var customHabits: [CustomHabit]

  public init(activeJourneyIds: [Int] = [], customHabits: [CustomHabit] = []) {
    self.activeJourneyIds = activeJourneyIds
    self.customHabits = customHabits
  }

  /// Within the rules' size limits, custom habits in their stored order.
  public var capped: Routine {
    Routine(
      activeJourneyIds: Array(activeJourneyIds.prefix(Self.maxJourneys)),
      customHabits: Array(customHabits.sorted { $0.sortOrder < $1.sortOrder }.prefix(Self.maxCustomHabits))
    )
  }

  // MARK: Firestore shape

  /// The whole document. `sortOrder` is the list position; `addedAt` is an
  /// ISO-8601 instant with milliseconds, as JavaScript's `toISOString()` writes.
  public func firestoreData(userId: String) -> [String: Any] {
    let routine = capped
    return [
      "activeJourneyIds": routine.activeJourneyIds,
      "customHabits": routine.customHabits.enumerated().map { index, habit in
        [
          "id": habit.id,
          "duaId": habit.duaId,
          "timeSlot": habit.timeSlot.rawValue,
          "sortOrder": index,
          "addedAt": Self.isoWithMillis.string(from: habit.addedAt)
        ] as [String: Any]
      },
      "userId": userId,
      "updatedAt": FieldValue.serverTimestamp()
    ]
  }

  public static func from(firestoreData data: [String: Any]) -> Routine {
    let ids = (data["activeJourneyIds"] as? [Any] ?? []).compactMap { $0 as? Int }
    let habits = (data["customHabits"] as? [Any] ?? []).compactMap { element -> CustomHabit? in
      guard let map = element as? [String: Any],
            let id = map["id"] as? String,
            let duaId = map["duaId"] as? Int
      else { return nil }
      let slot = TimeSlot(rawValue: map["timeSlot"] as? String ?? "") ?? .anytime
      let added = (map["addedAt"] as? String).flatMap(parseISO) ?? Date()
      return CustomHabit(id: id, duaId: duaId, timeSlot: slot, addedAt: added, sortOrder: map["sortOrder"] as? Int ?? 0)
    }
    return Routine(activeJourneyIds: ids, customHabits: habits.sorted { $0.sortOrder < $1.sortOrder })
  }

  nonisolated(unsafe) private static let isoWithMillis: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter
  }()

  nonisolated(unsafe) private static let isoPlain = ISO8601DateFormatter()

  /// Accepts both `2026-12-03T10:00:00.000Z` and `2026-12-03T10:00:00Z`.
  public static func parseISO(_ raw: String) -> Date? {
    isoWithMillis.date(from: raw) ?? isoPlain.date(from: raw)
  }
}

// MARK: - Routine Sync

/// Keeps `user_routines/{uid}` and the local `HabitStorage` routine in step.
/// - One read per session (`start`), one whole-document write per change.
/// - Per-user cache in UserDefaults `user_routines_<uid>`, with a dirty flag
///   for changes made offline or while the cloud is paused.
/// - First sign-in after the update: if the server has no doc, the old local
///   routine (`rizq_user_habits`) is uploaded once and
///   `routines_migrated_<uid>` is set. The old routine is claimed by the first
///   account that signs in (`routines_legacy_claimed`), so a second account
///   on the same device never inherits it.
public actor RoutineSync {
  public struct Remote: Sendable {
    public var read: @Sendable (_ userId: String) async throws -> Routine?
    public var write: @Sendable (_ userId: String, _ routine: Routine) async throws -> Void

    public init(
      read: @escaping @Sendable (_ userId: String) async throws -> Routine?,
      write: @escaping @Sendable (_ userId: String, _ routine: Routine) async throws -> Void
    ) {
      self.read = read
      self.write = write
    }
  }

  private struct CacheEntry: Codable {
    var routine: Routine
    var dirty: Bool
  }

  public static let legacyClaimedKey = "routines_legacy_claimed"
  public static func cacheKey(_ userId: String) -> String { "user_routines_\(userId)" }
  public static func migratedKey(_ userId: String) -> String { "routines_migrated_\(userId)" }

  public static let shared = RoutineSync(
    storage: .shared,
    remote: Remote(
      read: { userId in
        let snapshot = try await Firestore.firestore().collection("user_routines").document(userId).getDocument()
        guard snapshot.exists, let data = snapshot.data() else { return nil }
        return Routine.from(firestoreData: data)
      },
      write: { userId, routine in
        try await Firestore.firestore().collection("user_routines").document(userId)
          .setData(routine.firestoreData(userId: userId))
      }
    )
  )

  private let storage: HabitStorage
  private let remote: Remote
  private let defaults: UserDefaults
  private let isPaused: @Sendable () -> Bool

  private var userId: String?
  private var loadedThisSession: Set<String> = []
  private var observing = false

  public init(
    storage: HabitStorage,
    remote: Remote,
    defaults: UserDefaults = .standard,
    isPaused: @escaping @Sendable () -> Bool = { QuotaGuard.isPaused() }
  ) {
    self.storage = storage
    self.remote = remote
    self.defaults = defaults
    self.isPaused = isPaused
  }

  // MARK: Session

  /// Sign-in. Returns true when the local routine changed.
  public func start(userId: String) async -> Bool {
    self.userId = userId
    if !observing {
      observing = true
      await storage.setRoutineObserver { [weak self] ids, habits in
        await self?.routineChanged(Routine(activeJourneyIds: ids, customHabits: habits))
      }
    }
    guard !loadedThisSession.contains(userId) else { return false }

    let before = await localRoutine()
    var cache = loadCache(userId)

    // The working copy belongs to whoever used the device last. Switch it to
    // this user's own copy before anything else.
    if let cache {
      await apply(cache.routine)
    } else if defaults.bool(forKey: Self.legacyClaimedKey) {
      await apply(Routine())
    }

    if isPaused() {
      return await localRoutine() != before
    }

    do {
      if let server = try await remote.read(userId) {
        defaults.set(true, forKey: Self.migratedKey(userId))
        defaults.set(true, forKey: Self.legacyClaimedKey)
        if let pending = cache, pending.dirty {
          // A change made offline is newer than the server copy: send it.
          try await push(pending.routine, userId: userId)
        } else {
          cache = CacheEntry(routine: server.capped, dirty: false)
          saveCache(cache!, userId: userId)
          await apply(server.capped)
        }
      } else {
        // No server doc: upload this device's routine once.
        let local = await localRoutine()
        let routine = cache?.routine ?? local
        let firstTime = !defaults.bool(forKey: Self.migratedKey(userId))
        if firstTime || cache?.dirty == true || cache != nil {
          try await push(routine, userId: userId)
        }
        defaults.set(true, forKey: Self.migratedKey(userId))
        defaults.set(true, forKey: Self.legacyClaimedKey)
      }
      loadedThisSession.insert(userId)
    } catch {
      QuotaGuard.pauseIfQuota(error)
      logger.error("Routine sync failed: \(error.localizedDescription, privacy: .public)")
    }
    return await localRoutine() != before
  }

  /// Sign-out. Later routine changes are not sent for the old user.
  public func stop() {
    userId = nil
    loadedThisSession.removeAll()
  }

  // MARK: Changes

  /// Called by `HabitStorage` after a journey or custom habit change.
  func routineChanged(_ routine: Routine) async {
    guard let userId else { return }
    // Until the server copy has really loaded this session, a whole-doc write
    // could wipe a routine made on another device. Keep the change local only.
    guard loadedThisSession.contains(userId) else {
      logger.warning("Routine changed before the server copy loaded; not sent")
      return
    }
    saveCache(CacheEntry(routine: routine.capped, dirty: true), userId: userId)
    guard !isPaused() else { return }
    // Not awaited: Firestore's setData resumes only on server acknowledgement
    // (never while offline), and the caller (e.g. adding a journey) must not wait.
    Task { await self.pushInBackground(routine, userId: userId) }
  }

  private func pushInBackground(_ routine: Routine, userId: String) async {
    do {
      try await push(routine, userId: userId)
    } catch {
      QuotaGuard.pauseIfQuota(error)
      logger.error("Routine write failed; kept as dirty: \(error.localizedDescription, privacy: .public)")
    }
  }

  private func push(_ routine: Routine, userId: String) async throws {
    let capped = routine.capped
    try await remote.write(userId, capped)
    // Only clear the dirty flag if nothing newer was cached meanwhile.
    if let current = loadCache(userId), current.routine != capped { return }
    saveCache(CacheEntry(routine: capped, dirty: false), userId: userId)
  }

  // MARK: Local

  private func localRoutine() async -> Routine {
    let stored = (try? await storage.loadStorage()) ?? UserHabitsStorage()
    return Routine(activeJourneyIds: stored.activeJourneyIds, customHabits: stored.customHabits)
  }

  private func apply(_ routine: Routine) async {
    do {
      try await storage.replaceRoutine(activeJourneyIds: routine.activeJourneyIds, customHabits: routine.customHabits)
    } catch {
      logger.error("Could not write the local routine: \(error.localizedDescription, privacy: .public)")
    }
  }

  private func loadCache(_ userId: String) -> CacheEntry? {
    guard let data = defaults.data(forKey: Self.cacheKey(userId)) else { return nil }
    return try? JSONDecoder().decode(CacheEntry.self, from: data)
  }

  private func saveCache(_ entry: CacheEntry, userId: String) {
    if let data = try? JSONEncoder().encode(entry) {
      defaults.set(data, forKey: Self.cacheKey(userId))
    }
  }
}
