import FirebaseFirestore
import Foundation
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "SyncOutbox")

// MARK: - Outbox Item

/// One completion waiting to be sent. See docs/DATA-CONTRACT.md, "The
/// completion write (the outbox)".
public struct OutboxItem: Codable, Equatable, Sendable {
  public let id: String
  /// Local day, `YYYY-MM-DD`.
  public let date: String
  public let duaId: Int
  public let xp: Int
  /// Completion instant in milliseconds since 1970.
  public let at: Int64
  /// Set while the item is in a batch being sent. A stamped item is never put
  /// in another batch.
  public var batchId: String?

  public init(id: String = UUID().uuidString, date: String, duaId: Int, xp: Int, at: Int64, batchId: String? = nil) {
    self.id = id
    self.date = date
    self.duaId = duaId
    self.xp = xp
    self.at = at
    self.batchId = batchId
  }
}

// MARK: - Coalesced Batch

/// The documents one batch writes, built from a list of items.
public struct CoalescedBatch: Equatable, Sendable {
  public struct Day: Equatable, Sendable {
    public let date: String
    /// Unique, in first-seen order.
    public let duaIds: [Int]
    public let xp: Int
  }

  public struct DuaProgress: Equatable, Sendable {
    public let duaId: Int
    public let count: Int
    /// The newest completion instant (ms).
    public let lastAt: Int64
  }

  /// Sorted by date.
  public let days: [Day]
  /// Sorted by dua ID.
  public let duas: [DuaProgress]
  public let totalXp: Int
  /// The newest item's day; written as `lastActiveDate`.
  public let newestDate: String?
}

// MARK: - Flush Result and Status

public enum FlushResult: Equatable, Sendable {
  /// Nothing waiting.
  case nothing
  /// Cloud paused by the quota guard; nothing sent.
  case paused
  /// A permission error happened earlier in this run; not retried until next start.
  case blocked
  /// Items sent and removed.
  case sent(Int)
  /// The send failed; the items stay and are sent later.
  case failed(quota: Bool, permissionDenied: Bool)
  /// The device profile is provisional (no server read yet). Items stay
  /// queued until the profile is read, so level/streak/lastActiveDate are
  /// never written from a made-up profile.
  case waitingForProfile
}

public struct SyncStatus: Equatable, Sendable {
  public let pendingCount: Int
  /// The oldest waiting item's instant (ms), if any.
  public let oldestPendingAt: Int64?
  public let paused: Bool
  public let blocked: Bool

  public init(pendingCount: Int, oldestPendingAt: Int64?, paused: Bool, blocked: Bool) {
    self.pendingCount = pendingCount
    self.oldestPendingAt = oldestPendingAt
    self.paused = paused
    self.blocked = blocked
  }

  public static let clear = SyncStatus(pendingCount: 0, oldestPendingAt: nil, paused: false, blocked: false)

  /// The notice shows when the cloud is paused or blocked, or when an item has
  /// waited longer than 6 minutes (a batch is sent at most 5 minutes after the
  /// first waiting completion; see `AppFeature`).
  public func needsNotice(now: Date) -> Bool {
    if paused || blocked { return true }
    guard let oldest = oldestPendingAt else { return false }
    return Int64(now.timeIntervalSince1970 * 1000) - oldest > 360_000
  }
}

// MARK: - Pure Math

public enum OutboxMath {
  /// One batch adds at most this much XP (the rules cap).
  public static let maxXpPerBatch = 1_000

  public static func coalesce(_ items: [OutboxItem]) -> CoalescedBatch {
    var dayOrder: [String] = []
    var dayIds: [String: [Int]] = [:]
    var dayXp: [String: Int] = [:]
    var duaCount: [Int: Int] = [:]
    var duaLast: [Int: Int64] = [:]
    var total = 0
    var newest: OutboxItem?

    for item in items {
      if dayIds[item.date] == nil {
        dayOrder.append(item.date)
        dayIds[item.date] = []
      }
      if !(dayIds[item.date] ?? []).contains(item.duaId) {
        dayIds[item.date, default: []].append(item.duaId)
      }
      dayXp[item.date, default: 0] += item.xp
      duaCount[item.duaId, default: 0] += 1
      duaLast[item.duaId] = max(duaLast[item.duaId] ?? item.at, item.at)
      total += item.xp
      if let current = newest {
        if (item.date, item.at) > (current.date, current.at) { newest = item }
      } else {
        newest = item
      }
    }

    let days = dayOrder.sorted().map { date in
      CoalescedBatch.Day(date: date, duaIds: dayIds[date] ?? [], xp: dayXp[date] ?? 0)
    }
    let duas = duaCount.keys.sorted().map { duaId in
      CoalescedBatch.DuaProgress(duaId: duaId, count: duaCount[duaId] ?? 0, lastAt: duaLast[duaId] ?? 0)
    }
    return CoalescedBatch(days: days, duas: duas, totalXp: total, newestDate: newest?.date)
  }

  /// Split items, in order, into groups of at most `maxXp` XP each. An item
  /// worth more than `maxXp` on its own goes alone.
  public static func split(_ items: [OutboxItem], maxXp: Int = maxXpPerBatch) -> [[OutboxItem]] {
    var groups: [[OutboxItem]] = []
    var current: [OutboxItem] = []
    var currentXp = 0
    for item in items {
      if !current.isEmpty && currentXp + item.xp > maxXp {
        groups.append(current)
        current = []
        currentXp = 0
      }
      current.append(item)
      currentXp += item.xp
    }
    if !current.isEmpty { groups.append(current) }
    return groups
  }

  /// Apply completions to a profile the way the server will see them:
  /// XP added, level derived, streak and `lastActiveDate` advanced per item.
  public static func apply(_ items: [OutboxItem], to profile: UserProfile, calendar: Calendar = .current) -> UserProfile {
    guard !items.isEmpty else { return profile }
    var totalXp = profile.totalXp
    var streak = profile.streak
    var lastActive = profile.lastActiveDate
    for item in items.sorted(by: { ($0.date, $0.at) < ($1.date, $1.at) }) {
      totalXp += item.xp
      guard let day = StreakRule.date(fromDayString: item.date, calendar: calendar) else { continue }
      streak = StreakRule.nextStreak(stored: streak, lastActive: lastActive, now: day, calendar: calendar)
      if let current = lastActive,
         StreakRule.dayString(from: current, calendar: calendar) >= item.date {
        continue
      }
      lastActive = day
    }
    return UserProfile(
      id: profile.id,
      userId: profile.userId,
      displayName: profile.displayName,
      email: profile.email,
      streak: streak,
      totalXp: totalXp,
      level: LevelCalculator.calculateLevel(from: totalXp),
      lastActiveDate: lastActive,
      isAdmin: profile.isAdmin,
      isPremium: profile.isPremium,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt
    )
  }

  /// Add completions to a list of daily activities (one per local day).
  public static func overlay(
    _ items: [OutboxItem],
    on activities: [UserActivity],
    userId: String,
    calendar: Calendar = .current
  ) -> [UserActivity] {
    guard !items.isEmpty else { return activities }
    var byDay: [String: UserActivity] = [:]
    var order: [String] = []
    for activity in activities {
      let day = StreakRule.dayString(from: activity.date, calendar: calendar)
      if byDay[day] == nil { order.append(day) }
      byDay[day] = activity
    }
    for item in items {
      let existing = byDay[item.date]
      guard let date = existing?.date ?? StreakRule.date(fromDayString: item.date, calendar: calendar) else { continue }
      var ids = existing?.duasCompleted ?? []
      if !ids.contains(item.duaId) { ids.append(item.duaId) }
      if existing == nil { order.append(item.date) }
      byDay[item.date] = UserActivity(
        id: existing?.id ?? Int(item.date.replacingOccurrences(of: "-", with: "")) ?? 0,
        userId: userId,
        date: date,
        duasCompleted: ids,
        xpEarned: (existing?.xpEarned ?? 0) + item.xp
      )
    }
    return order.compactMap { byDay[$0] }
  }
}

// MARK: - Completed Today

/// Per-user record of the duas completed today on this device, plus today's
/// server IDs merged in when the week loads. Outlives a flush, so XP is paid
/// once per dua per local day. UserDefaults key `completed_today_<uid>`.
public struct CompletedTodayStore: @unchecked Sendable {
  private struct Record: Codable {
    var date: String
    var duaIds: [Int]
  }

  private let defaults: UserDefaults

  public init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
  }

  public static func key(_ userId: String) -> String { "completed_today_\(userId)" }

  public func ids(userId: String, today: String) -> Set<Int> {
    guard let record = load(userId), record.date == today else { return [] }
    return Set(record.duaIds)
  }

  public func add(userId: String, today: String, ids: some Sequence<Int>) {
    var record = load(userId) ?? Record(date: today, duaIds: [])
    if record.date != today { record = Record(date: today, duaIds: []) }
    for id in ids where !record.duaIds.contains(id) {
      record.duaIds.append(id)
    }
    if let data = try? JSONEncoder().encode(record) {
      defaults.set(data, forKey: Self.key(userId))
    }
  }

  public func clear(userId: String) {
    defaults.removeObject(forKey: Self.key(userId))
  }

  private func load(_ userId: String) -> Record? {
    guard let data = defaults.data(forKey: Self.key(userId)) else { return nil }
    return try? JSONDecoder().decode(Record.self, from: data)
  }
}

// MARK: - Sync Outbox

/// Local outbox for completions. Items are kept in UserDefaults
/// (`sync_outbox_<uid>`) and sent as one `WriteBatch` (no transaction, no read).
///
/// Concurrency rules:
/// - No "flushing" flag is held across `await commit`. The stamp on the items
///   is the only marker, and it is persisted. A second flush that starts while
///   one is in flight only sees unstamped items.
/// - `enqueue` is synchronous on the actor, so it never waits for a commit.
/// - Items stamped by an earlier process are settled only by
///   `settleEarlierBatches`, after a successful week read (no extra reads).
public actor SyncOutbox {
  /// Writes one coalesced batch. `profile` is the device's profile after the
  /// pending items were applied (built on a server read). `flush` does not
  /// send while it is nil.
  public typealias Committer = @Sendable (_ userId: String, _ batch: CoalescedBatch, _ profile: UserProfile?) async throws -> Void

  private let defaults: UserDefaults
  private let ledger: CompletedTodayStore
  private let committer: Committer
  private let profileProvider: @Sendable (_ userId: String) async -> UserProfile?
  private let isPaused: @Sendable () -> Bool
  private let pause: @Sendable () -> Void
  private let isQuotaError: @Sendable (Error) -> Bool
  private let isPermissionDenied: @Sendable (Error) -> Bool

  /// Users whose last send got `permission-denied`. In memory only: cleared on
  /// the next start, so a permission error is never retried in a loop.
  private var blockedUsers: Set<String> = []

  /// Batch IDs stamped by THIS process. A stamp not in here was made by an
  /// earlier run that may have died before the SDK got the write.
  private var batchIdsThisProcess: Set<String> = []

  public init(
    defaults: UserDefaults = .standard,
    committer: @escaping Committer,
    profileProvider: @escaping @Sendable (_ userId: String) async -> UserProfile?,
    isPaused: @escaping @Sendable () -> Bool = { QuotaGuard.isPaused() },
    pause: @escaping @Sendable () -> Void = { QuotaGuard.pause() },
    isQuotaError: @escaping @Sendable (Error) -> Bool = { QuotaGuard.isQuotaError($0) },
    isPermissionDenied: @escaping @Sendable (Error) -> Bool = { QuotaGuard.isPermissionDenied($0) }
  ) {
    self.defaults = defaults
    self.ledger = CompletedTodayStore(defaults: defaults)
    self.committer = committer
    self.profileProvider = profileProvider
    self.isPaused = isPaused
    self.pause = pause
    self.isQuotaError = isQuotaError
    self.isPermissionDenied = isPermissionDenied
  }

  public static func key(_ userId: String) -> String { "sync_outbox_\(userId)" }

  // MARK: Storage

  public func items(userId: String) -> [OutboxItem] {
    guard let data = defaults.data(forKey: Self.key(userId)),
          let items = try? JSONDecoder().decode([OutboxItem].self, from: data)
    else { return [] }
    return items
  }

  private func save(_ items: [OutboxItem], userId: String) {
    if items.isEmpty {
      defaults.removeObject(forKey: Self.key(userId))
    } else if let data = try? JSONEncoder().encode(items) {
      defaults.set(data, forKey: Self.key(userId))
    }
  }

  public func enqueue(_ item: OutboxItem, userId: String) {
    var all = items(userId: userId)
    all.append(item)
    save(all, userId: userId)
  }

  /// Items not yet in a batch.
  public func unsentItems(userId: String) -> [OutboxItem] {
    items(userId: userId).filter { $0.batchId == nil }
  }

  // MARK: Done today

  /// The XP-once gate, in one synchronous step: if `duaId` is in today's local
  /// record or in the outbox for `date`, return false and change nothing;
  /// otherwise mark it done and queue it.
  public func recordIfNotDone(userId: String, duaId: Int, xp: Int, date: String, at: Int64) -> OutboxItem? {
    guard !doneToday(userId: userId, today: date).contains(duaId) else { return nil }
    ledger.add(userId: userId, today: date, ids: [duaId])
    let item = OutboxItem(date: date, duaId: duaId, xp: xp, at: at)
    enqueue(item, userId: userId)
    return item
  }

  /// Local record (which includes server IDs merged on load) ∪ outbox items.
  public func doneToday(userId: String, today: String) -> Set<Int> {
    let queued = items(userId: userId).filter { $0.date == today }.map(\.duaId)
    return ledger.ids(userId: userId, today: today).union(queued)
  }

  /// Merge today's server-side completions into the local record.
  public func markDoneToday(userId: String, today: String, ids: some Sequence<Int>) {
    ledger.add(userId: userId, today: today, ids: ids)
  }

  // MARK: Status

  public func status(userId: String) -> SyncStatus {
    let all = items(userId: userId)
    return SyncStatus(
      pendingCount: all.count,
      oldestPendingAt: all.map(\.at).min(),
      paused: isPaused(),
      blocked: blockedUsers.contains(userId)
    )
  }

  /// Settings reset: forget everything pending for this user.
  public func clear(userId: String) {
    save([], userId: userId)
    ledger.clear(userId: userId)
    blockedUsers.remove(userId)
  }

  // MARK: Flush

  public func flush(userId: String) async -> FlushResult {
    if isPaused() { return .paused }
    if blockedUsers.contains(userId) { return .blocked }

    let pending = unsentItems(userId: userId)
    guard !pending.isEmpty else { return .nothing }
    // Read the profile once, before any stamp, so nothing suspends between
    // stamping a group and handing it to the SDK.
    guard let profile = await profileProvider(userId) else { return .waitingForProfile }
    let pendingNow = unsentItems(userId: userId)
    guard !pendingNow.isEmpty else { return .nothing }

    var sent = 0
    for group in OutboxMath.split(pendingNow) {
      let batchId = UUID().uuidString
      batchIdsThisProcess.insert(batchId)
      let ids = Set(group.map(\.id))
      stamp(ids, batchId: batchId, userId: userId)

      do {
        try await committer(userId, OutboxMath.coalesce(group), profile)
        removeStamped(batchId, userId: userId)
        sent += group.count
      } catch {
        unstamp(batchId, userId: userId)
        let quota = isQuotaError(error)
        let denied = isPermissionDenied(error)
        if quota { pause() }
        if denied { blockedUsers.insert(userId) }
        logger.error("Outbox send failed: \(error.localizedDescription, privacy: .public)")
        return .failed(quota: quota, permissionDenied: denied)
      }
    }
    return .sent(sent)
  }

  /// Start of a signed-in session: a permission error from an earlier
  /// session may be retried once more.
  public func startSession(userId: String) {
    blockedUsers.remove(userId)
  }

  /// Settle items stamped by an EARLIER process, using the week query that just
  /// SUCCEEDED (the SDK includes its own queued writes in query results).
  /// For each such item:
  /// - its day is in the week and the server doc for that day has its dua:
  ///   it arrived, drop it;
  /// - its day is in the week but the dua is missing: it was lost, remove the
  ///   stamp so it is sent again (and returned, so its XP is shown again);
  /// - its day is older than the week: drop it.
  /// XP-once makes (date, duaId) unique per device, which is why this works.
  /// Call it only after a successful week read; otherwise leave stamps alone.
  /// Returns the items that were un-stamped.
  @discardableResult
  public func settleEarlierBatches(userId: String, serverWeek: [UserActivity], weekDays: Set<String>) -> [OutboxItem] {
    var all = items(userId: userId)
    let earlier = all.filter { item in
      guard let batchId = item.batchId else { return false }
      return !batchIdsThisProcess.contains(batchId)
    }
    guard !earlier.isEmpty else { return [] }

    var serverIds: [String: Set<Int>] = [:]
    for activity in serverWeek {
      serverIds[StreakRule.dayString(from: activity.date), default: []].formUnion(activity.duasCompleted)
    }

    var drop: Set<String> = []
    var resent: [OutboxItem] = []
    for item in earlier {
      if !weekDays.contains(item.date) {
        drop.insert(item.id)
      } else if serverIds[item.date]?.contains(item.duaId) == true {
        drop.insert(item.id)
      } else {
        var copy = item
        copy.batchId = nil
        resent.append(copy)
      }
    }
    let resentIds = Set(resent.map(\.id))
    all.removeAll { drop.contains($0.id) }
    for index in all.indices where resentIds.contains(all[index].id) {
      all[index].batchId = nil
    }
    save(all, userId: userId)
    logger.info("Earlier batches: \(drop.count, privacy: .public) arrived or too old, \(resent.count, privacy: .public) to send again")
    return resent
  }

  private func stamp(_ ids: Set<String>, batchId: String, userId: String) {
    var all = items(userId: userId)
    for index in all.indices where ids.contains(all[index].id) {
      all[index].batchId = batchId
    }
    save(all, userId: userId)
  }

  private func unstamp(_ batchId: String, userId: String) {
    var all = items(userId: userId)
    for index in all.indices where all[index].batchId == batchId {
      all[index].batchId = nil
    }
    save(all, userId: userId)
  }

  private func removeStamped(_ batchId: String, userId: String) {
    var all = items(userId: userId)
    all.removeAll { $0.batchId == batchId }
    save(all, userId: userId)
  }
}

// MARK: - Live Instance

extension SyncOutbox {
  /// The app's outbox. Writes exactly the shape in docs/DATA-CONTRACT.md.
  public static let shared = SyncOutbox(
    committer: { userId, batch, profile in
      try await SyncOutbox.commitLive(userId: userId, batch: batch, profile: profile)
    },
    profileProvider: { userId in
      // Only a profile built on a server read is trusted for level/streak.
      guard let snapshot = await UserSnapshotStore.shared.profile(userId: userId),
            snapshot.serverBased else { return nil }
      return snapshot.profile
    }
  )

  static func commitLive(userId: String, batch: CoalescedBatch, profile: UserProfile?) async throws {
    let db = Firestore.firestore()
    let writeBatch = db.batch()

    for day in batch.days {
      let ref = db.collection("user_activity").document(userId).collection("dates").document(day.date)
      writeBatch.setData([
        "duasCompleted": FieldValue.arrayUnion(day.duaIds),
        "xpEarned": FieldValue.increment(Int64(day.xp)),
        "userId": userId,
        "date": day.date,
        "updatedAt": FieldValue.serverTimestamp()
      ], forDocument: ref, merge: true)
    }

    for dua in batch.duas {
      let ref = db.collection("user_progress").document(userId).collection("duas").document(String(dua.duaId))
      writeBatch.setData([
        "duaId": dua.duaId,
        "completedCount": FieldValue.increment(Int64(dua.count)),
        "lastCompleted": Timestamp(date: Date(timeIntervalSince1970: TimeInterval(dua.lastAt) / 1000)),
        "userId": userId,
        "updatedAt": FieldValue.serverTimestamp()
      ], forDocument: ref, merge: true)
    }

    var profileFields: [String: Any] = [
      "userId": userId,
      "totalXp": FieldValue.increment(Int64(batch.totalXp)),
      "updatedAt": FieldValue.serverTimestamp()
    ]
    // level/streak/lastActiveDate only from a profile built on a server read.
    if let profile {
      profileFields["level"] = profile.level
      profileFields["streak"] = profile.streak
      if let newest = batch.newestDate {
        profileFields["lastActiveDate"] = newest
      }
    }
    writeBatch.setData(profileFields, forDocument: db.collection("user_profiles").document(userId), merge: true)

    try await writeBatch.commit()
  }
}
