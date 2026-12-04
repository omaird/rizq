import ComposableArchitecture
import Foundation
import RIZQKit

/// TCA dependency client for user data (profile, activity, progress).
///
/// Cost rules (docs/DATA-CONTRACT.md):
/// - `loadUserState` is the session load: profile (1 read) + week (one query,
///   up to 7 docs). Home calls it once per session.
/// - `recordPracticeCompletion` is the only completion path. It makes no
///   Firestore call; the outbox sends one batch later (see `SyncClient`).
struct FirestoreUserClient: Sendable {
  // MARK: - User Profile

  /// Fetch a user profile by userId. Returns nil if not found.
  var fetchUserProfile: @Sendable (_ userId: String) async throws -> UserProfile?

  /// Create a new user profile.
  var createUserProfile: @Sendable (_ userId: String, _ displayName: String?) async throws -> UserProfile

  /// Update an existing user profile.
  var updateUserProfile: @Sendable (_ profile: UserProfile) async throws -> UserProfile

  /// Update just the display name for a user.
  var updateDisplayName: @Sendable (_ userId: String, _ displayName: String) async throws -> UserProfile

  /// Get or create a user profile (fetches if exists, creates if not).
  var getOrCreateUserProfile: @Sendable (_ userId: String, _ displayName: String?) async throws -> UserProfile

  // MARK: - Session state

  /// Profile + last 7 days with pending completions applied; the device copy
  /// when the cloud fails or is paused.
  var loadUserState: @Sendable (_ userId: String) async throws -> UserStateSnapshot

  /// Fetch activities for the last 7 days.
  var fetchWeekActivities: @Sendable (_ userId: String) async throws -> [UserActivity]

  /// Fetch all progress records for a user.
  var fetchUserProgress: @Sendable (_ userId: String) async throws -> [UserProgress]

  /// Dua IDs done today on this device (local record ∪ outbox). No network.
  var doneToday: @Sendable (_ userId: String) async -> Set<Int>

  // MARK: - Completion

  /// Record a completion (XP once per dua per local day). Local only.
  var recordPracticeCompletion: @Sendable (_ userId: String, _ duaId: Int, _ xp: Int) async throws -> CompletionResult

  /// Reset all user progress (XP, level, streak, activity, progress, outbox).
  var resetUserProgress: @Sendable (_ userId: String) async throws -> UserProfile
}

// MARK: - Dependency Key

extension FirestoreUserClient: DependencyKey {
  /// Live implementation using FirebaseUserService
  static let liveValue: FirestoreUserClient = {
    let service = FirebaseUserService()
    return FirestoreUserClient(
      fetchUserProfile: { try await service.fetchUserProfile(userId: $0) },
      createUserProfile: { try await service.createUserProfile(userId: $0, displayName: $1) },
      updateUserProfile: { try await service.updateUserProfile($0) },
      updateDisplayName: { try await service.updateDisplayName(userId: $0, displayName: $1) },
      getOrCreateUserProfile: { try await service.getOrCreateUserProfile(userId: $0, displayName: $1) },
      loadUserState: { try await service.loadUserState(userId: $0) },
      fetchWeekActivities: { try await service.fetchWeekActivities(userId: $0) },
      fetchUserProgress: { try await service.fetchUserProgress(userId: $0) },
      doneToday: { await service.doneToday(userId: $0) },
      recordPracticeCompletion: { try await service.recordPracticeCompletion(userId: $0, duaId: $1, xp: $2) },
      resetUserProgress: { try await service.resetUserProgress(userId: $0) }
    )
  }()

  /// Preview implementation with mock data
  static let previewValue: FirestoreUserClient = {
    let service = MockFirebaseUserService()
    return FirestoreUserClient(
      fetchUserProfile: { try await service.fetchUserProfile(userId: $0) },
      createUserProfile: { try await service.createUserProfile(userId: $0, displayName: $1) },
      updateUserProfile: { try await service.updateUserProfile($0) },
      updateDisplayName: { try await service.updateDisplayName(userId: $0, displayName: $1) },
      getOrCreateUserProfile: { try await service.getOrCreateUserProfile(userId: $0, displayName: $1) },
      loadUserState: { try await service.loadUserState(userId: $0) },
      fetchWeekActivities: { try await service.fetchWeekActivities(userId: $0) },
      fetchUserProgress: { try await service.fetchUserProgress(userId: $0) },
      doneToday: { await service.doneToday(userId: $0) },
      recordPracticeCompletion: { try await service.recordPracticeCompletion(userId: $0, duaId: $1, xp: $2) },
      resetUserProgress: { try await service.resetUserProgress(userId: $0) }
    )
  }()

  /// Test implementation with minimal defaults (use withDependencies to inject custom behavior)
  static let testValue = FirestoreUserClient(
    fetchUserProfile: { _ in nil },
    createUserProfile: { userId, displayName in
      UserProfile(id: userId, userId: userId, displayName: displayName)
    },
    updateUserProfile: { $0 },
    updateDisplayName: { userId, displayName in
      UserProfile(id: userId, userId: userId, displayName: displayName)
    },
    getOrCreateUserProfile: { userId, displayName in
      UserProfile(id: userId, userId: userId, displayName: displayName)
    },
    loadUserState: { userId in
      UserStateSnapshot(profile: UserProfile(id: userId, userId: userId), week: [], todayDone: [], fromCache: false)
    },
    fetchWeekActivities: { _ in [] },
    fetchUserProgress: { _ in [] },
    doneToday: { _ in [] },
    recordPracticeCompletion: { userId, duaId, xp in
      CompletionResult(
        profile: UserProfile(id: userId, userId: userId, streak: 1, totalXp: xp, level: 1, lastActiveDate: Date()),
        duaId: duaId,
        date: StreakRule.dayString(from: Date()),
        xpAwarded: xp,
        alreadyDoneToday: false
      )
    },
    resetUserProgress: { userId in
      UserProfile(id: userId, userId: userId)
    }
  )
}

// MARK: - Dependency Values

extension DependencyValues {
  var firestoreUserClient: FirestoreUserClient {
    get { self[FirestoreUserClient.self] }
    set { self[FirestoreUserClient.self] = newValue }
  }
}
