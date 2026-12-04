import Foundation
import FirebaseFirestore
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "FirebaseUserService")

// MARK: - Firebase User Service Protocol

/// Protocol defining all user-related operations backed by Firebase Firestore.
/// This replaces the user operations previously handled by NeonService.
public protocol FirebaseUserServiceProtocol: Sendable {
  // MARK: - User Profile

  /// Fetch a user profile by userId. Returns nil if not found.
  func fetchUserProfile(userId: String) async throws -> UserProfile?

  /// Create a new user profile with the given userId and optional display name.
  func createUserProfile(userId: String, displayName: String?) async throws -> UserProfile

  /// Update an existing user profile.
  func updateUserProfile(_ profile: UserProfile) async throws -> UserProfile

  /// Update just the display name for a user profile.
  func updateDisplayName(userId: String, displayName: String) async throws -> UserProfile

  /// Get or create a user profile (fetches if exists, creates if not).
  func getOrCreateUserProfile(userId: String, displayName: String?) async throws -> UserProfile

  /// Profile (1 read) + last 7 days (one query) once per session, with pending
  /// outbox items applied. Falls back to the device copy when the cloud fails.
  func loadUserState(userId: String) async throws -> UserStateSnapshot

  /// Dua IDs done today: local record (with today's server IDs) ∪ outbox. No network.
  func doneToday(userId: String) async -> Set<Int>

  // MARK: - User Activity

  /// Fetch user activity for a specific date.
  func fetchUserActivity(userId: String, date: Date) async throws -> UserActivity?

  /// Fetch activities for the last 7 days.
  func fetchWeekActivities(userId: String) async throws -> [UserActivity]

  // MARK: - User Progress

  /// Fetch all progress records for a user.
  func fetchUserProgress(userId: String) async throws -> [UserProgress]

  /// Fetch progress for a specific dua.
  func fetchDuaProgress(userId: String, duaId: Int) async throws -> UserProgress?

  // MARK: - Completion (the one path)

  /// Record a completion locally: XP-once check, outbox, optimistic profile.
  /// No Firestore call; the outbox sends it later.
  func recordPracticeCompletion(userId: String, duaId: Int, xp: Int) async throws -> CompletionResult

  /// Reset all user progress (XP, level, streak, activity, progress).
  func resetUserProgress(userId: String) async throws -> UserProfile
}

// MARK: - Firebase User Service Implementation

/// Concrete implementation of FirebaseUserServiceProtocol using Firestore.
/// Wraps the existing FirestoreService actor for user operations.
public actor FirebaseUserService: FirebaseUserServiceProtocol {
  /// Lazy Firestore reference - ensures Firebase is configured before accessing
  private var db: Firestore {
    Firestore.firestore()
  }

  // Collection names
  private let userProfilesCollection = "user_profiles"
  private let userActivityCollection = "user_activity"
  private let userProgressCollection = "user_progress"

  private let outbox: SyncOutbox
  private let snapshots: UserSnapshotStore

  public init(outbox: SyncOutbox = .shared, snapshots: UserSnapshotStore = .shared) {
    // Firestore is accessed lazily to ensure FirebaseApp.configure() has been called
    self.outbox = outbox
    self.snapshots = snapshots
  }

  // MARK: - Date Formatting

  private static let dateFormatter: DateFormatter = {
    let formatter = DateFormatter()
    formatter.dateFormat = "yyyy-MM-dd"
    formatter.timeZone = TimeZone.current
    return formatter
  }()

  private func dateString(from date: Date) -> String {
    StreakRule.dayString(from: date)
  }

  // MARK: - User Profile Operations

  public func fetchUserProfile(userId: String) async throws -> UserProfile? {
    logger.debug("Fetching user profile for userId: \(userId)")

    let docRef = db.collection(userProfilesCollection).document(userId)
    let snapshot = try await docRef.getDocument()

    guard snapshot.exists, let data = snapshot.data() else {
      logger.debug("User profile not found for userId: \(userId)")
      return nil
    }

    return try mapDocumentToUserProfile(data, userId: userId)
  }

  public func createUserProfile(userId: String, displayName: String?) async throws -> UserProfile {
    logger.info("Creating user profile for userId: \(userId)")

    let now = Date()
    let profile = UserProfile(
      id: userId,
      userId: userId,
      displayName: displayName,
      streak: 0,
      totalXp: 0,
      level: 1,
      lastActiveDate: nil,
      isAdmin: false,
      createdAt: now,
      updatedAt: now
    )

    let docRef = db.collection(userProfilesCollection).document(userId)
    try await docRef.setData(mapUserProfileToDocument(profile))

    logger.info("Created user profile for userId: \(userId)")
    return profile
  }

  public func updateUserProfile(_ profile: UserProfile) async throws -> UserProfile {
    logger.debug("Updating user profile for userId: \(profile.userId)")

    let updatedProfile = UserProfile(
      id: profile.id,
      userId: profile.userId,
      displayName: profile.displayName,
      streak: profile.streak,
      totalXp: profile.totalXp,
      level: profile.level,
      lastActiveDate: profile.lastActiveDate,
      isAdmin: profile.isAdmin,
      createdAt: profile.createdAt,
      updatedAt: Date()
    )

    let docRef = db.collection(userProfilesCollection).document(profile.userId)
    try await docRef.setData(mapUserProfileToDocument(updatedProfile), merge: true)

    logger.debug("Updated user profile for userId: \(profile.userId)")
    return updatedProfile
  }

  public func updateDisplayName(userId: String, displayName: String) async throws -> UserProfile {
    logger.debug("Updating display name for userId: \(userId)")

    let docRef = db.collection(userProfilesCollection).document(userId)
    try await docRef.updateData([
      "displayName": displayName,
      "updatedAt": FieldValue.serverTimestamp()
    ])

    guard let profile = try await fetchUserProfile(userId: userId) else {
      throw FirebaseUserError.userNotFound(userId)
    }

    logger.info("Updated display name for userId: \(userId)")
    return profile
  }

  public func getOrCreateUserProfile(userId: String, displayName: String?) async throws -> UserProfile {
    // Honour the quota pause: show the device copy instead of reading.
    if QuotaGuard.isPaused(), let local = await snapshots.profile(userId: userId) {
      return local.profile
    }
    if let existing = try await fetchUserProfile(userId: userId) {
      return existing
    }
    return try await createUserProfile(userId: userId, displayName: displayName)
  }

  // MARK: - User Activity Operations

  public func fetchUserActivity(userId: String, date: Date) async throws -> UserActivity? {
    let dateStr = dateString(from: date)
    logger.debug("Fetching user activity for userId: \(userId), date: \(dateStr)")

    let docRef = db.collection(userActivityCollection)
      .document(userId)
      .collection("dates")
      .document(dateStr)

    let snapshot = try await docRef.getDocument()

    guard snapshot.exists, let data = snapshot.data() else {
      return nil
    }

    // Generate a consistent ID from date for compatibility with UserActivity model
    let dateComponents = dateStr.split(separator: "-")
    let activityId = Int(dateComponents.joined()) ?? 0

    return UserActivity(
      id: activityId,
      userId: userId,
      date: date,
      duasCompleted: data["duasCompleted"] as? [Int] ?? [],
      xpEarned: data["xpEarned"] as? Int ?? 0
    )
  }

  public func fetchWeekActivities(userId: String) async throws -> [UserActivity] {
    logger.debug("Fetching week activities for userId: \(userId)")

    let calendar = Calendar.current
    let today = Date()

    // Generate date strings for the last 7 days
    let dateStrings = (0..<7).compactMap { offset -> String? in
      guard let date = calendar.date(byAdding: .day, value: -offset, to: today) else { return nil }
      return dateString(from: date)
    }

    let snapshot = try await db.collection(userActivityCollection)
      .document(userId)
      .collection("dates")
      .whereField(FieldPath.documentID(), in: dateStrings)
      .getDocuments()

    return snapshot.documents.compactMap { doc -> UserActivity? in
      let data = doc.data()
      let dateStr = doc.documentID

      guard let date = Self.dateFormatter.date(from: dateStr) else { return nil }

      let dateComponents = dateStr.split(separator: "-")
      let activityId = Int(dateComponents.joined()) ?? 0

      return UserActivity(
        id: activityId,
        userId: userId,
        date: date,
        duasCompleted: data["duasCompleted"] as? [Int] ?? [],
        xpEarned: data["xpEarned"] as? Int ?? 0
      )
    }
  }

  // MARK: - User Progress Operations

  public func fetchUserProgress(userId: String) async throws -> [UserProgress] {
    logger.debug("Fetching user progress for userId: \(userId)")

    let snapshot = try await db.collection(userProgressCollection)
      .document(userId)
      .collection("duas")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> UserProgress? in
      guard let duaId = Int(doc.documentID) else { return nil }
      let data = doc.data()

      // Generate consistent ID from duaId
      let progressId = duaId * 1000 + abs(userId.hashValue) % 1000

      return UserProgress(
        id: progressId,
        userId: userId,
        duaId: duaId,
        completedCount: data["completedCount"] as? Int ?? 0,
        lastCompleted: (data["lastCompleted"] as? Timestamp)?.dateValue()
      )
    }
  }

  public func fetchDuaProgress(userId: String, duaId: Int) async throws -> UserProgress? {
    logger.debug("Fetching progress for userId: \(userId), duaId: \(duaId)")

    let docRef = db.collection(userProgressCollection)
      .document(userId)
      .collection("duas")
      .document(String(duaId))

    let snapshot = try await docRef.getDocument()

    guard snapshot.exists, let data = snapshot.data() else {
      return nil
    }

    let progressId = duaId * 1000 + abs(userId.hashValue) % 1000

    return UserProgress(
      id: progressId,
      userId: userId,
      duaId: duaId,
      completedCount: data["completedCount"] as? Int ?? 0,
      lastCompleted: (data["lastCompleted"] as? Timestamp)?.dateValue()
    )
  }

  // MARK: - Completion (the one path)

  public func recordPracticeCompletion(userId: String, duaId: Int, xp: Int) async throws -> CompletionResult {
    let now = Date()
    let today = StreakRule.dayString(from: now)
    let base = await snapshots.profile(userId: userId)
      ?? LocalProfile(profile: UserProfile(id: userId, userId: userId), serverBased: false)

    // Check, mark and queue in one synchronous actor step (XP once per day).
    guard let item = await outbox.recordIfNotDone(
      userId: userId,
      duaId: duaId,
      xp: xp,
      date: today,
      at: Int64(now.timeIntervalSince1970 * 1000)
    ) else {
      logger.info("Dua \(duaId, privacy: .public) already done today; no XP")
      return CompletionResult(profile: base.profile, duaId: duaId, date: today, xpAwarded: 0, alreadyDoneToday: true)
    }

    // Optimistic device copy (profile + week), updated atomically.
    let updated = await snapshots.applyCompletions([item], userId: userId, fallback: base)
    return CompletionResult(profile: updated.profile, duaId: duaId, date: today, xpAwarded: xp, alreadyDoneToday: false)
  }

  public func doneToday(userId: String) async -> Set<Int> {
    await outbox.doneToday(userId: userId, today: StreakRule.dayString(from: Date()))
  }

  // MARK: - Session load

  public func loadUserState(userId: String) async throws -> UserStateSnapshot {
    let today = StreakRule.dayString(from: Date())
    if QuotaGuard.isPaused() {
      logger.info("Cloud paused; showing the device copy")
      return try await cachedState(userId: userId, today: today)
    }
    do {
      var profile: UserProfile
      if let fetched = try await fetchUserProfile(userId: userId) {
        profile = fetched
      } else {
        profile = try await createUserProfile(userId: userId, displayName: nil)
      }
      let serverWeek = try await fetchWeekActivities(userId: userId)
      var week = serverWeek

      // The week read succeeded: settle batches stamped by an earlier run
      // (arrived → dropped; lost → un-stamped, so they count below and are
      // sent by the next flush).
      let weekDays = Set((0..<7).map { StreakRule.dayString(offset: -$0, from: Date()) })
      await outbox.settleEarlierBatches(userId: userId, serverWeek: serverWeek, weekDays: weekDays)

      // Items not yet handed to the SDK are not in the server copy.
      let unsent = await outbox.unsentItems(userId: userId)
      profile = OutboxMath.apply(unsent, to: profile)
      week = OutboxMath.overlay(unsent, on: week, userId: userId)

      await snapshots.saveProfile(LocalProfile(profile: profile, serverBased: true), userId: userId)
      await snapshots.saveWeek(week, userId: userId)

      let serverToday = week.first { StreakRule.dayString(from: $0.date) == today }?.duasCompleted ?? []
      await outbox.markDoneToday(userId: userId, today: today, ids: serverToday)
      let done = await outbox.doneToday(userId: userId, today: today)
      return UserStateSnapshot(profile: profile, week: week, todayDone: done, fromCache: false)
    } catch {
      QuotaGuard.pauseIfQuota(error)
      logger.error("Cloud load failed: \(error.localizedDescription, privacy: .public)")
      if let cached = try? await cachedState(userId: userId, today: today) {
        return cached
      }
      throw error
    }
  }

  /// The device copy already contains the pending items, so nothing is re-applied.
  private func cachedState(userId: String, today: String) async throws -> UserStateSnapshot {
    guard let local = await snapshots.profile(userId: userId) else {
      throw FirebaseUserError.userNotFound(userId)
    }
    let week = await snapshots.week(userId: userId) ?? []
    let done = await outbox.doneToday(userId: userId, today: today)
    return UserStateSnapshot(profile: local.profile, week: week, todayDone: done, fromCache: true)
  }

  public func resetUserProgress(userId: String) async throws -> UserProfile {
    logger.info("Resetting all progress for userId: \(userId)")

    // Reset profile stats
    let profileRef = db.collection(userProfilesCollection).document(userId)
    try await profileRef.updateData([
      "totalXp": 0,
      "level": 1,
      "streak": 0,
      "lastActiveDate": FieldValue.delete(),
      "updatedAt": FieldValue.serverTimestamp()
    ])

    // Delete all activity documents
    let activityRef = db.collection(userActivityCollection)
      .document(userId)
      .collection("dates")
    let activityDocs = try await activityRef.getDocuments()
    for doc in activityDocs.documents {
      try await doc.reference.delete()
    }

    // Delete all progress documents
    let progressRef = db.collection(userProgressCollection)
      .document(userId)
      .collection("duas")
    let progressDocs = try await progressRef.getDocuments()
    for doc in progressDocs.documents {
      try await doc.reference.delete()
    }

    guard let profile = try await fetchUserProfile(userId: userId) else {
      throw FirebaseUserError.userNotFound(userId)
    }

    // Nothing pending may be sent after a reset, and the device copies go too.
    await outbox.clear(userId: userId)
    await snapshots.clear(userId: userId)
    await snapshots.saveProfile(LocalProfile(profile: profile, serverBased: true), userId: userId)
    await snapshots.saveWeek([], userId: userId)

    logger.info("Reset all progress for userId: \(userId)")
    return profile
  }

  // MARK: - Helper Methods

  private func mapDocumentToUserProfile(_ data: [String: Any], userId: String) throws -> UserProfile {
    UserProfile(
      id: userId,
      userId: userId,
      displayName: data["displayName"] as? String,
      streak: data["streak"] as? Int ?? 0,
      totalXp: data["totalXp"] as? Int ?? 0,
      level: data["level"] as? Int ?? 1,
      // Contract: a local-day string. Old iOS builds wrote a Timestamp.
      lastActiveDate: StreakRule.lastActiveDate(
        string: data["lastActiveDate"] as? String,
        instant: (data["lastActiveDate"] as? Timestamp)?.dateValue()
      ),
      isAdmin: data["isAdmin"] as? Bool ?? false,
      createdAt: (data["createdAt"] as? Timestamp)?.dateValue() ?? Date(),
      updatedAt: (data["updatedAt"] as? Timestamp)?.dateValue() ?? Date()
    )
  }

  private func mapUserProfileToDocument(_ profile: UserProfile) -> [String: Any] {
    var doc: [String: Any] = [
      "userId": profile.userId,
      "streak": profile.streak,
      "totalXp": profile.totalXp,
      "level": profile.level,
      "isAdmin": profile.isAdmin,
      "createdAt": Timestamp(date: profile.createdAt),
      "updatedAt": Timestamp(date: profile.updatedAt)
    ]

    if let displayName = profile.displayName {
      doc["displayName"] = displayName
    }

    if let lastActiveDate = profile.lastActiveDate {
      // Contract (docs/DATA-CONTRACT.md): `yyyy-MM-dd`, the user's local day.
      doc["lastActiveDate"] = StreakRule.dayString(from: lastActiveDate)
    }

    return doc
  }
}

// MARK: - Completion and Session Types

/// What one completion did. `xpAwarded` is 0 when the dua was already done
/// today (the tick is shown, no XP, nothing queued).
public struct CompletionResult: Equatable, Sendable {
  public let profile: UserProfile
  public let duaId: Int
  /// Local day of the completion.
  public let date: String
  public let xpAwarded: Int
  public let alreadyDoneToday: Bool

  public init(profile: UserProfile, duaId: Int, date: String, xpAwarded: Int, alreadyDoneToday: Bool) {
    self.profile = profile
    self.duaId = duaId
    self.date = date
    self.xpAwarded = xpAwarded
    self.alreadyDoneToday = alreadyDoneToday
  }
}

/// The once-per-session load: profile, the last 7 days, and the duas done today.
public struct UserStateSnapshot: Equatable, Sendable {
  public let profile: UserProfile
  public let week: [UserActivity]
  public let todayDone: Set<Int>
  /// True when the cloud failed (or is paused) and the device copy is shown.
  public let fromCache: Bool

  public init(profile: UserProfile, week: [UserActivity], todayDone: Set<Int>, fromCache: Bool) {
    self.profile = profile
    self.week = week
    self.todayDone = todayDone
    self.fromCache = fromCache
  }

  /// Today's activity, taken from the week.
  public func todayActivity(now: Date = Date(), calendar: Calendar = .current) -> UserActivity? {
    let today = StreakRule.dayString(from: now, calendar: calendar)
    return week.first { StreakRule.dayString(from: $0.date, calendar: calendar) == today }
  }
}

// MARK: - Firebase User Errors

public enum FirebaseUserError: Error, LocalizedError {
  case userNotFound(String)
  case invalidData(String)
  case transactionFailed(String)

  public var errorDescription: String? {
    switch self {
    case .userNotFound(let userId):
      return "User not found: \(userId)"
    case .invalidData(let message):
      return "Invalid data: \(message)"
    case .transactionFailed(let message):
      return "Transaction failed: \(message)"
    }
  }
}

// MARK: - Mock Implementation for Testing/Preview

public actor MockFirebaseUserService: FirebaseUserServiceProtocol {
  private var profiles: [String: UserProfile] = [:]
  private var activities: [String: [String: UserActivity]] = [:] // userId -> date -> activity
  private var progress: [String: [Int: UserProgress]] = [:] // userId -> duaId -> progress
  private var doneIds: [String: Set<Int>] = [:]

  public init() {
    // Initialize with sample data
    let sampleProfile = SampleData.userProfile
    profiles[sampleProfile.userId] = sampleProfile
  }

  public func fetchUserProfile(userId: String) async throws -> UserProfile? {
    profiles[userId]
  }

  public func createUserProfile(userId: String, displayName: String?) async throws -> UserProfile {
    let profile = UserProfile(
      id: userId,
      userId: userId,
      displayName: displayName,
      streak: 0,
      totalXp: 0,
      level: 1,
      lastActiveDate: nil,
      isAdmin: false,
      createdAt: Date(),
      updatedAt: Date()
    )
    profiles[userId] = profile
    return profile
  }

  public func updateUserProfile(_ profile: UserProfile) async throws -> UserProfile {
    profiles[profile.userId] = profile
    return profile
  }

  public func updateDisplayName(userId: String, displayName: String) async throws -> UserProfile {
    guard let profile = profiles[userId] else {
      throw FirebaseUserError.userNotFound(userId)
    }
    let updated = UserProfile(
      id: profile.id,
      userId: profile.userId,
      displayName: displayName,
      streak: profile.streak,
      totalXp: profile.totalXp,
      level: profile.level,
      lastActiveDate: profile.lastActiveDate,
      isAdmin: profile.isAdmin,
      createdAt: profile.createdAt,
      updatedAt: Date()
    )
    profiles[userId] = updated
    return updated
  }

  public func getOrCreateUserProfile(userId: String, displayName: String?) async throws -> UserProfile {
    if let existing = profiles[userId] {
      return existing
    }
    return try await createUserProfile(userId: userId, displayName: displayName)
  }

  public func fetchUserActivity(userId: String, date: Date) async throws -> UserActivity? {
    let formatter = DateFormatter()
    formatter.dateFormat = "yyyy-MM-dd"
    let dateStr = formatter.string(from: date)
    return activities[userId]?[dateStr]
  }

  public func fetchWeekActivities(userId: String) async throws -> [UserActivity] {
    guard let userActivities = activities[userId] else { return [] }
    return Array(userActivities.values)
  }

  public func fetchUserProgress(userId: String) async throws -> [UserProgress] {
    guard let userProgress = progress[userId] else { return [] }
    return Array(userProgress.values)
  }

  public func fetchDuaProgress(userId: String, duaId: Int) async throws -> UserProgress? {
    progress[userId]?[duaId]
  }

  public func recordPracticeCompletion(userId: String, duaId: Int, xp: Int) async throws -> CompletionResult {
    let today = StreakRule.dayString(from: Date())
    let base = profiles[userId] ?? UserProfile(id: userId, userId: userId)
    if doneIds[userId, default: []].contains(duaId) {
      return CompletionResult(profile: base, duaId: duaId, date: today, xpAwarded: 0, alreadyDoneToday: true)
    }
    doneIds[userId, default: []].insert(duaId)
    let item = OutboxItem(date: today, duaId: duaId, xp: xp, at: Int64(Date().timeIntervalSince1970 * 1000))
    let updated = OutboxMath.apply([item], to: base)
    profiles[userId] = updated
    return CompletionResult(profile: updated, duaId: duaId, date: today, xpAwarded: xp, alreadyDoneToday: false)
  }

  public func doneToday(userId: String) async -> Set<Int> {
    doneIds[userId] ?? []
  }

  public func loadUserState(userId: String) async throws -> UserStateSnapshot {
    let profile = try await getOrCreateUserProfile(userId: userId, displayName: nil)
    return UserStateSnapshot(profile: profile, week: [], todayDone: doneIds[userId] ?? [], fromCache: false)
  }

  public func resetUserProgress(userId: String) async throws -> UserProfile {
    guard let profile = profiles[userId] else {
      throw FirebaseUserError.userNotFound(userId)
    }
    // Reset profile
    let updated = UserProfile(
      id: profile.id,
      userId: profile.userId,
      displayName: profile.displayName,
      streak: 0,
      totalXp: 0,
      level: 1,
      lastActiveDate: nil,
      isAdmin: profile.isAdmin,
      createdAt: profile.createdAt,
      updatedAt: Date()
    )
    profiles[userId] = updated
    // Clear activities and progress
    activities[userId] = [:]
    progress[userId] = [:]
    return updated
  }
}
