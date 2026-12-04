import ComposableArchitecture
import Foundation
import os
import RIZQKit

private let logger = Logger(subsystem: "com.rizq.app", category: "CachedContentClient")

/// Local-first content. Every fetch reads the device only, never the network:
/// 1. The UserDefaults cache (`cached_duas` etc.) when `cached_content_version`
///    is higher than the bundled `content.json` version.
/// 2. Otherwise the bundled `content.json`.
/// 3. If the bundle cannot be read, any cache at all; if there is none, throw.
///
/// `refreshFromNetwork(version)` is the only network path. `ContentFeature`
/// calls it when `meta/content.version` is higher than `localVersion()`.
struct CachedContentClient: Sendable {
  var fetchAllDuas: @Sendable () async throws -> [Dua]
  var fetchAllJourneys: @Sendable () async throws -> [Journey]
  var fetchAllCategories: @Sendable () async throws -> [DuaCategory]
  var fetchAllJourneyDuas: @Sendable () async throws -> [JourneyDua]
  /// The content version the device holds now (bundle or newer cache).
  var localVersion: @Sendable () -> Int
  /// Fetch all four lists from Firestore, cache them and record `version`.
  var refreshFromNetwork: @Sendable (_ version: Int) async throws -> Void

  static let versionKey = "cached_content_version"
  static let duasKey = "cached_duas"
  static let journeysKey = "cached_journeys"
  static let categoriesKey = "cached_categories"
  static let journeyDuasKey = "cached_journey_duas"

  struct ContentUnavailable: Error {}

  init(
    fetchAllDuas: @escaping @Sendable () async throws -> [Dua],
    fetchAllJourneys: @escaping @Sendable () async throws -> [Journey],
    fetchAllCategories: @escaping @Sendable () async throws -> [DuaCategory],
    fetchAllJourneyDuas: @escaping @Sendable () async throws -> [JourneyDua],
    localVersion: @escaping @Sendable () -> Int,
    refreshFromNetwork: @escaping @Sendable (_ version: Int) async throws -> Void
  ) {
    self.fetchAllDuas = fetchAllDuas
    self.fetchAllJourneys = fetchAllJourneys
    self.fetchAllCategories = fetchAllCategories
    self.fetchAllJourneyDuas = fetchAllJourneyDuas
    self.localVersion = localVersion
    self.refreshFromNetwork = refreshFromNetwork
  }

  init(
    wrapping underlying: FirestoreContentClient,
    bundled: @escaping @Sendable () -> BundledContent?,
    defaults: UserDefaults = .standard
  ) {
    let store = LocalContent(bundled: bundled, defaults: defaults)
    self.fetchAllDuas = { try store.list(Self.duasKey, \.duas) }
    self.fetchAllJourneys = { try store.list(Self.journeysKey, \.journeys) }
    self.fetchAllCategories = { try store.list(Self.categoriesKey, \.categories) }
    self.fetchAllJourneyDuas = { try store.list(Self.journeyDuasKey, \.journeyDuas) }
    self.localVersion = { store.version() }
    self.refreshFromNetwork = { version in
      async let duas = underlying.fetchAllDuas()
      async let journeys = underlying.fetchAllJourneys()
      async let categories = underlying.fetchAllCategories()
      async let journeyDuas = underlying.fetchAllJourneyDuas()
      let all = try await (duas, journeys, categories, journeyDuas)
      // Write the lists first and the version last, so a half-written cache
      // is never marked newer than the bundle.
      store.write(all.0, key: Self.duasKey)
      store.write(all.1, key: Self.journeysKey)
      store.write(all.2, key: Self.categoriesKey)
      store.write(all.3, key: Self.journeyDuasKey)
      defaults.set(version, forKey: Self.versionKey)
      logger.info("Content refreshed from Firestore to version \(version, privacy: .public)")
    }
  }

  /// Dates are ISO8601 strings so they round-trip through `Dua`'s decoder.
  static func makeEncoder() -> JSONEncoder {
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .iso8601
    return encoder
  }

  static func makeDecoder() -> JSONDecoder {
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .iso8601
    return decoder
  }
}

/// The local read rules, shared by the four fetches.
private struct LocalContent: @unchecked Sendable {
  let bundled: @Sendable () -> BundledContent?
  let defaults: UserDefaults

  private var cachedVersion: Int {
    defaults.integer(forKey: CachedContentClient.versionKey)
  }

  func version() -> Int {
    max(bundled()?.version ?? 0, cachedVersion)
  }

  func list<T: Codable>(_ key: String, _ fromBundle: (BundledContent) -> [T]) throws -> [T] {
    let bundle = bundled()
    if let bundle, cachedVersion <= bundle.version {
      return fromBundle(bundle)
    }
    if let cached: [T] = read(key) {
      return cached
    }
    if let bundle {
      return fromBundle(bundle)
    }
    logger.error("No bundled or cached content for \(key, privacy: .public)")
    throw CachedContentClient.ContentUnavailable()
  }

  func read<T: Codable>(_ key: String) -> [T]? {
    guard let data = defaults.data(forKey: key) else { return nil }
    return try? CachedContentClient.makeDecoder().decode([T].self, from: data)
  }

  func write<T: Codable>(_ value: [T], key: String) {
    if let data = try? CachedContentClient.makeEncoder().encode(value) {
      defaults.set(data, forKey: key)
    }
  }
}

// MARK: - Dependency Key

extension CachedContentClient: DependencyKey {
  /// Parsed once per process.
  static let bundledContent: BundledContent? = BundledContentStore(bundle: .main).load()

  static let liveValue = CachedContentClient(
    wrapping: FirestoreContentClient.liveValue,
    bundled: { CachedContentClient.bundledContent }
  )

  static let testValue = CachedContentClient(
    fetchAllDuas: { [] },
    fetchAllJourneys: { [] },
    fetchAllCategories: { [] },
    fetchAllJourneyDuas: { [] },
    localVersion: { 0 },
    refreshFromNetwork: { _ in }
  )
}

// MARK: - Dependency Values

extension DependencyValues {
  var cachedContentClient: CachedContentClient {
    get { self[CachedContentClient.self] }
    set { self[CachedContentClient.self] = newValue }
  }
}
