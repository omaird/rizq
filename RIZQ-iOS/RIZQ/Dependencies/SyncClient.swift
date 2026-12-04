import ComposableArchitecture
import Foundation
import RIZQKit

/// The outbox and routine sync, as seen by reducers. `AppFeature` owns when
/// these run: flush 3 s after a completion, on background, and after the
/// launch load; routines once per signed-in session.
struct SyncClient: Sendable {
  /// Send pending completions as one batch (or a few, over 1,000 XP).
  var flush: @Sendable (_ userId: String) async -> FlushResult
  /// Pending count, oldest item, pause and permission state.
  var status: @Sendable (_ userId: String) async -> SyncStatus
  /// Start of a signed-in session (clears an earlier permission block).
  var startSession: @Sendable (_ userId: String) async -> Void
  /// Read `user_routines/{uid}` once (or migrate the old local routine).
  /// Returns true when the local routine changed.
  var startRoutines: @Sendable (_ userId: String) async -> Bool
  /// Sign-out: stop routine pushes for the old user.
  var stopRoutines: @Sendable () async -> Void
}

extension SyncClient: DependencyKey {
  static let liveValue = SyncClient(
    flush: { await SyncOutbox.shared.flush(userId: $0) },
    status: { await SyncOutbox.shared.status(userId: $0) },
    startSession: { await SyncOutbox.shared.startSession(userId: $0) },
    startRoutines: { await RoutineSync.shared.start(userId: $0) },
    stopRoutines: { await RoutineSync.shared.stop() }
  )

  static let testValue = SyncClient(
    flush: { _ in .nothing },
    status: { _ in .clear },
    startSession: { _ in },
    startRoutines: { _ in false },
    stopRoutines: {}
  )

  static let previewValue = testValue
}

extension DependencyValues {
  var syncClient: SyncClient {
    get { self[SyncClient.self] }
    set { self[SyncClient.self] = newValue }
  }
}
