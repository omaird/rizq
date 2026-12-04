import ComposableArchitecture
import XCTest
@testable import RIZQ
@testable import RIZQKit

@MainActor
final class CachedContentClientTests: XCTestCase {
  private var suiteName = ""
  private var defaults: UserDefaults!

  override func setUp() {
    super.setUp()
    suiteName = "CachedContentClientTests-\(UUID().uuidString)"
    defaults = UserDefaults(suiteName: suiteName)
  }

  override func tearDown() {
    defaults.removePersistentDomain(forName: suiteName)
    defaults = nil
    super.tearDown()
  }

  // MARK: - Helpers

  /// Whole-second timestamps so ISO8601 round-trips preserve `Equatable`.
  nonisolated private static func makeDua(id: Int) -> Dua {
    let date = Date(timeIntervalSince1970: 1_700_000_000)
    return Dua(
      id: id,
      categoryId: 1,
      titleEn: "Test Dua \(id)",
      arabicText: "اختبار",
      translationEn: "Test",
      repetitions: 3,
      xpValue: 15,
      createdAt: date,
      updatedAt: date
    )
  }

  nonisolated private static func bundle(version: Int, duas: [Dua]) -> BundledContent {
    BundledContent(version: version, duas: duas, journeys: [], categories: [], journeyDuas: [])
  }

  private struct NetErr: Error {}

  // MARK: - Local reads

  func testBundleIsReturnedWithoutTouchingTheNetwork() async throws {
    var underlying = FirestoreContentClient.testValue
    underlying.fetchAllDuas = {
      XCTFail("A local read must not call the network")
      return []
    }
    let bundled = Self.bundle(version: 1, duas: [Self.makeDua(id: 1)])
    let client = CachedContentClient(wrapping: underlying, bundled: { bundled }, defaults: defaults)

    let result = try await client.fetchAllDuas()
    XCTAssertEqual(result.map(\.id), [1])
    XCTAssertEqual(client.localVersion(), 1)
  }

  func testCacheIsUsedWhenNewerThanBundle() async throws {
    let networkDuas = [Self.makeDua(id: 7), Self.makeDua(id: 8)]
    var underlying = FirestoreContentClient.testValue
    underlying.fetchAllDuas = { networkDuas }
    let bundled = Self.bundle(version: 1, duas: [Self.makeDua(id: 1)])
    let client = CachedContentClient(wrapping: underlying, bundled: { bundled }, defaults: defaults)

    try await client.refreshFromNetwork(2)

    XCTAssertEqual(defaults.integer(forKey: CachedContentClient.versionKey), 2)
    XCTAssertEqual(client.localVersion(), 2)
    let result = try await client.fetchAllDuas()
    XCTAssertEqual(result, networkDuas)
  }

  func testBundleWinsWhenCacheIsNotNewer() async throws {
    var underlying = FirestoreContentClient.testValue
    underlying.fetchAllDuas = { [Self.makeDua(id: 7)] }
    let client = CachedContentClient(
      wrapping: underlying,
      bundled: { Self.bundle(version: 5, duas: [Self.makeDua(id: 1)]) },
      defaults: defaults
    )

    try await client.refreshFromNetwork(4)

    let result = try await client.fetchAllDuas()
    XCTAssertEqual(result.map(\.id), [1])
    XCTAssertEqual(client.localVersion(), 5)
  }

  func testFailedRefreshDoesNotMarkVersion() async {
    var underlying = FirestoreContentClient.testValue
    underlying.fetchAllJourneys = { throw NetErr() }
    let client = CachedContentClient(wrapping: underlying, bundled: { nil }, defaults: defaults)

    do {
      try await client.refreshFromNetwork(9)
      XCTFail("Expected the refresh to throw")
    } catch {}
    XCTAssertEqual(defaults.integer(forKey: CachedContentClient.versionKey), 0)
  }

  func testNoBundleAndNoCacheThrows() async {
    let client = CachedContentClient(
      wrapping: FirestoreContentClient.testValue,
      bundled: { nil },
      defaults: defaults
    )

    do {
      _ = try await client.fetchAllDuas()
      XCTFail("Expected a throw when there is no bundle and no cache")
    } catch is CachedContentClient.ContentUnavailable {
      // Expected.
    } catch {
      XCTFail("Unexpected error \(error)")
    }
  }
}
