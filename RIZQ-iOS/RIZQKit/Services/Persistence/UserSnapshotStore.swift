import Foundation
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "UserSnapshotStore")

/// The device's last known profile for a user, with pending completions
/// already applied.
public struct LocalProfile: Codable, Equatable, Sendable {
  public let profile: UserProfile
  /// True when it started from a server read. A profile made up locally
  /// (no read ever succeeded) is never used to write `level` or `streak`.
  public let serverBased: Bool

  public init(profile: UserProfile, serverBased: Bool) {
    self.profile = profile
    self.serverBased = serverBased
  }
}

/// Per-user offline copies of the profile and the last 7 days of activity,
/// kept with `CacheService` (keys `user_profile_<uid>`, `user_activity_<uid>`).
/// Read regardless of age: an old copy beats no copy when the cloud is down.
public actor UserSnapshotStore {
  public static let shared = UserSnapshotStore(cache: .shared)

  /// Ten years: these copies are replaced on every successful load, not expired.
  private static let maxAge: TimeInterval = 10 * 365 * 24 * 60 * 60

  private let cache: CacheService
  private var profiles: [String: LocalProfile] = [:]
  private var weeks: [String: [UserActivity]] = [:]

  public init(cache: CacheService) {
    self.cache = cache
  }

  public func profile(userId: String) async -> LocalProfile? {
    if let memory = profiles[userId] { return memory }
    let stored = try? await cache.get(LocalProfile.self, forKey: .userProfile, suffix: userId)?.data
    if let stored, profiles[userId] == nil { profiles[userId] = stored }
    return profiles[userId]
  }

  public func saveProfile(_ value: LocalProfile, userId: String) async {
    profiles[userId] = value
    do {
      try await cache.set(value, forKey: .userProfile, suffix: userId, maxAge: Self.maxAge)
    } catch {
      logger.error("Could not save the profile copy: \(error.localizedDescription, privacy: .public)")
    }
  }

  /// Apply completions to the stored profile (and week, if any) in one
  /// read-modify-write: no suspension between the read and the write.
  public func applyCompletions(_ items: [OutboxItem], userId: String, fallback: LocalProfile) async -> LocalProfile {
    _ = await profile(userId: userId)
    _ = await week(userId: userId)
    let current = profiles[userId] ?? fallback
    let updated = LocalProfile(profile: OutboxMath.apply(items, to: current.profile), serverBased: current.serverBased)
    profiles[userId] = updated
    let newWeek = weeks[userId].map { OutboxMath.overlay(items, on: $0, userId: userId) }
    if let newWeek { weeks[userId] = newWeek }
    do {
      try await cache.set(updated, forKey: .userProfile, suffix: userId, maxAge: Self.maxAge)
      if let newWeek {
        try await cache.set(newWeek, forKey: .userActivity, suffix: userId, maxAge: Self.maxAge)
      }
    } catch {
      logger.error("Could not save the device copy: \(error.localizedDescription, privacy: .public)")
    }
    return updated
  }

  public func week(userId: String) async -> [UserActivity]? {
    if let memory = weeks[userId] { return memory }
    let stored = try? await cache.get([UserActivity].self, forKey: .userActivity, suffix: userId)?.data
    if let stored, weeks[userId] == nil { weeks[userId] = stored }
    return weeks[userId]
  }

  public func saveWeek(_ value: [UserActivity], userId: String) async {
    weeks[userId] = value
    do {
      try await cache.set(value, forKey: .userActivity, suffix: userId, maxAge: Self.maxAge)
    } catch {
      logger.error("Could not save the week copy: \(error.localizedDescription, privacy: .public)")
    }
  }

  public func clear(userId: String) async {
    profiles[userId] = nil
    weeks[userId] = nil
    try? await cache.remove(forKey: .userProfile, suffix: userId)
    try? await cache.remove(forKey: .userActivity, suffix: userId)
  }
}
