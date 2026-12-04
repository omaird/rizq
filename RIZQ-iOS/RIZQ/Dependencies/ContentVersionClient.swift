import ComposableArchitecture
import Foundation
import os
import RIZQKit

private let logger = Logger(subsystem: "com.rizq.app", category: "ContentVersionClient")

/// Reads `meta/content.version` (one document read) at most once every six
/// hours, so a normal launch costs one content read or none.
struct ContentVersionClient: Sendable {
  /// `meta/content.version`; a missing document is 0.
  var fetchRemoteVersion: @Sendable () async throws -> Int
  /// The version the device holds (bundle or newer cache).
  var localVersion: @Sendable () -> Int
  /// True when a check is due. `force` skips the six-hour throttle but never
  /// the quota pause.
  var shouldCheck: @Sendable (_ force: Bool) -> Bool
  /// Record a successful check (starts the six-hour window).
  var markChecked: @Sendable () -> Void

  static let checkedAtKey = "content_version_checked_at"
  static let throttle: TimeInterval = 6 * 60 * 60
}

extension ContentVersionClient: DependencyKey {
  static let liveValue: ContentVersionClient = {
    let service = FirestoreContentService()
    return ContentVersionClient(
      fetchRemoteVersion: {
        do {
          return try await service.fetchContentVersion()
        } catch {
          QuotaGuard.pauseIfQuota(error)
          throw error
        }
      },
      localVersion: { CachedContentClient.liveValue.localVersion() },
      shouldCheck: { force in
        guard !QuotaGuard.isPaused() else {
          logger.info("Cloud paused; content version check skipped")
          return false
        }
        if force { return true }
        let last = UserDefaults.standard.double(forKey: checkedAtKey)
        return Date().timeIntervalSince1970 - last >= throttle
      },
      markChecked: {
        UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: checkedAtKey)
      }
    )
  }()

  /// Tests never check unless they opt in.
  static let testValue = ContentVersionClient(
    fetchRemoteVersion: { 0 },
    localVersion: { 0 },
    shouldCheck: { _ in false },
    markChecked: {}
  )

  static let previewValue = testValue
}

extension DependencyValues {
  var contentVersionClient: ContentVersionClient {
    get { self[ContentVersionClient.self] }
    set { self[ContentVersionClient.self] = newValue }
  }
}
