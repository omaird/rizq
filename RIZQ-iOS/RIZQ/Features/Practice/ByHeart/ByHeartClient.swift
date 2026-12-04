import ComposableArchitecture
import Foundation
import RIZQKit

/// By Heart state on this device (UserDefaults through `ByHeartStore`).
/// No Firestore read or write.
struct ByHeartClient: Sendable {
  var load: @Sendable (_ userId: String) -> [Int: ByHeartRecord]
  var save: @Sendable (_ userId: String, _ duaId: Int, _ record: ByHeartRecord) -> Void
}

extension ByHeartClient: DependencyKey {
  static let liveValue: ByHeartClient = {
    let store = ByHeartStore()
    return ByHeartClient(
      load: { store.load(userId: $0) },
      save: { store.save(userId: $0, duaId: $1, record: $2) }
    )
  }()

  /// In memory, so tests and previews never touch UserDefaults.
  static var testValue: ByHeartClient {
    let storage = LockIsolated<[String: [Int: ByHeartRecord]]>([:])
    return ByHeartClient(
      load: { storage.value[$0] ?? [:] },
      save: { userId, duaId, record in
        storage.withValue { $0[userId, default: [:]][duaId] = record }
      }
    )
  }

  static var previewValue: ByHeartClient { testValue }
}

extension DependencyValues {
  var byHeartClient: ByHeartClient {
    get { self[ByHeartClient.self] }
    set { self[ByHeartClient.self] = newValue }
  }
}
