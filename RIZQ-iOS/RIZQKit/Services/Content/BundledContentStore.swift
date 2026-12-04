import Foundation
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "BundledContentStore")

/// The content shipped inside the app (`content.json`, generated from
/// `content/content.json` by `scripts/build-content.cjs`).
public struct BundledContent: Equatable, Sendable {
  public let version: Int
  public let duas: [Dua]
  public let journeys: [Journey]
  public let categories: [DuaCategory]
  public let journeyDuas: [JourneyDua]

  public init(
    version: Int,
    duas: [Dua],
    journeys: [Journey],
    categories: [DuaCategory],
    journeyDuas: [JourneyDua]
  ) {
    self.version = version
    self.duas = duas
    self.journeys = journeys
    self.categories = categories
    self.journeyDuas = journeyDuas
  }
}

/// Loads `content.json` from a bundle. Each element goes through
/// `FirestoreContentMapper`, one by one, so a bad element is skipped and the
/// rest still load.
public struct BundledContentStore: Sendable {
  public static let resourceName = "content"

  private let bundle: Bundle

  public init(bundle: Bundle = .main) {
    self.bundle = bundle
  }

  public func load() -> BundledContent? {
    guard let url = bundle.url(forResource: Self.resourceName, withExtension: "json") else {
      logger.error("content.json is missing from the bundle")
      return nil
    }
    do {
      return Self.parse(data: try Data(contentsOf: url))
    } catch {
      logger.error("content.json could not be read: \(error.localizedDescription, privacy: .public)")
      return nil
    }
  }

  /// Pure parse of the canonical content file. Returns nil only when the file
  /// is not a JSON object.
  public static func parse(data: Data) -> BundledContent? {
    guard let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
      logger.error("content.json is not a JSON object")
      return nil
    }

    func list<T>(_ key: String, _ map: ([String: Any]) throws -> T) -> [T] {
      let raw = root[key] as? [Any] ?? []
      return raw.compactMap { element in
        guard let dict = element as? [String: Any] else { return nil }
        return try? map(dict)
      }
    }

    let duas = list("duas", FirestoreContentMapper.dua).sorted { $0.id < $1.id }
    let journeys = list("journeys", FirestoreContentMapper.journey).sorted { $0.sortOrder < $1.sortOrder }
    let categories = list("categories", FirestoreContentMapper.category).sorted { $0.id < $1.id }
    let journeyDuas = list("journeyDuas", FirestoreContentMapper.journeyDua).sorted { $0.sortOrder < $1.sortOrder }

    return BundledContent(
      version: root["version"] as? Int ?? 0,
      duas: duas,
      journeys: journeys,
      categories: categories,
      journeyDuas: journeyDuas
    )
  }
}
