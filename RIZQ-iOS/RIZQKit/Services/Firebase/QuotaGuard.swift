import FirebaseFirestore
import Foundation
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "QuotaGuard")

/// Pauses every cloud call for 30 minutes after Firestore refuses a request for
/// quota (`resource-exhausted`). While paused the app runs from local data.
public enum QuotaGuard {
  public static let pausedUntilKey = "cloud_paused_until"
  public static let pauseDuration: TimeInterval = 30 * 60

  public static func isQuotaError(_ error: Error) -> Bool {
    let nsError = error as NSError
    return nsError.domain == FirestoreErrorDomain
      && nsError.code == FirestoreErrorCode.resourceExhausted.rawValue
  }

  public static func isPermissionDenied(_ error: Error) -> Bool {
    let nsError = error as NSError
    return nsError.domain == FirestoreErrorDomain
      && nsError.code == FirestoreErrorCode.permissionDenied.rawValue
  }

  public static func pause(now: Date = Date(), defaults: UserDefaults = .standard) {
    let until = now.addingTimeInterval(pauseDuration)
    defaults.set(until.timeIntervalSince1970, forKey: pausedUntilKey)
    logger.warning("Firestore quota refused a request; cloud paused for 30 minutes")
  }

  public static func isPaused(now: Date = Date(), defaults: UserDefaults = .standard) -> Bool {
    let until = defaults.double(forKey: pausedUntilKey)
    return until > now.timeIntervalSince1970
  }

  public static func clear(defaults: UserDefaults = .standard) {
    defaults.removeObject(forKey: pausedUntilKey)
  }

  /// Pause when `error` is a quota error. Returns true when it was one.
  @discardableResult
  public static func pauseIfQuota(_ error: Error, defaults: UserDefaults = .standard) -> Bool {
    guard isQuotaError(error) else { return false }
    pause(defaults: defaults)
    return true
  }
}
