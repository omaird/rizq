import Foundation
import os

private let logger = Logger(subsystem: "com.rizq.app", category: "ByHeart")

/// By Heart state on this device only (UserDefaults, one key per user).
/// No Firestore. The web twin is `src/lib/byHeartStore.ts`.
public struct ByHeartStore: @unchecked Sendable {
  private let defaults: UserDefaults

  public init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
  }

  public static func key(userId: String) -> String { "rizq_by_heart_\(userId)" }

  /// Every stored record for `userId`. Corrupt data loads as empty.
  public func load(userId: String) -> [Int: ByHeartRecord] {
    guard let data = defaults.data(forKey: Self.key(userId: userId)) else { return [:] }
    do {
      let decoded = try JSONDecoder().decode([String: ByHeartRecord].self, from: data)
      var records: [Int: ByHeartRecord] = [:]
      for (key, record) in decoded {
        guard let duaId = Int(key), (0...ByHeartRule.maxLevel).contains(record.level) else { continue }
        records[duaId] = record
      }
      return records
    } catch {
      logger.error("By Heart data could not be read, starting empty: \(error.localizedDescription, privacy: .public)")
      return [:]
    }
  }

  public func save(userId: String, duaId: Int, record: ByHeartRecord) {
    var records = load(userId: userId)
    records[duaId] = record
    let encodable = Dictionary(uniqueKeysWithValues: records.map { (String($0.key), $0.value) })
    do {
      defaults.set(try JSONEncoder().encode(encodable), forKey: Self.key(userId: userId))
    } catch {
      logger.error("By Heart data could not be saved: \(error.localizedDescription, privacy: .public)")
    }
  }

  public func clear(userId: String) {
    defaults.removeObject(forKey: Self.key(userId: userId))
  }
}
