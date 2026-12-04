import ComposableArchitecture
import XCTest
@testable import RIZQ
@testable import RIZQKit

@MainActor
final class ContentFeatureTests: XCTestCase {

  // MARK: - Success path

  /// Sending `.task` kicks off four parallel fetches. Because they run via `.merge`
  /// their completion order is non-deterministic, so we use non-exhaustive testing
  /// to assert the final state rather than each intermediate transition.
  func testOnAppearLoadsContent() async {
    let mockDuas = [Dua.demoData[0]]

    let store = TestStore(initialState: ContentFeature.State()) {
      ContentFeature()
    } withDependencies: {
      $0.cachedContentClient.fetchAllDuas = { mockDuas }
      $0.cachedContentClient.fetchAllJourneys = { [] }
      $0.cachedContentClient.fetchAllCategories = { [] }
      $0.cachedContentClient.fetchAllJourneyDuas = { [] }
    }
    // Non-exhaustive: we only care about the eventual settled state.
    store.exhaustivity = .off

    await store.send(.task)
    await store.skipReceivedActions()

    store.assert {
      $0.duas = mockDuas
      $0.journeys = []
      $0.categories = []
      $0.journeyDuas = []
      $0.isLoaded = true
      $0.isLoading = false
      $0.error = nil
    }
  }

  // MARK: - Error path

  /// When `fetchAllDuas` throws, `.loadFailed(.duasFailed)` is emitted and `error`
  /// is set. The other three fetches still succeed in parallel; final state should
  /// reflect the error plus the partial success.
  func testFetchErrorSetsErrorState() async {
    struct TestError: Error {}

    let store = TestStore(initialState: ContentFeature.State()) {
      ContentFeature()
    } withDependencies: {
      $0.cachedContentClient.fetchAllDuas = { throw TestError() }
      $0.cachedContentClient.fetchAllJourneys = { [] }
      $0.cachedContentClient.fetchAllCategories = { [] }
      $0.cachedContentClient.fetchAllJourneyDuas = { [] }
    }
    store.exhaustivity = .off

    await store.send(.task)
    await store.skipReceivedActions()

    store.assert {
      $0.error = .duasFailed
      $0.isLoading = false
      $0.duas = []
      $0.journeys = []
      $0.categories = []
      $0.journeyDuas = []
      // All four fetches settled (one failure + three successes), so isLoaded is true
      // but `error` is set — consumers must check both.
      $0.isLoaded = true
      $0.duasSettled = true
      $0.journeysSettled = true
      $0.categoriesSettled = true
      $0.journeyDuasSettled = true
    }
  }

  // MARK: - Partial-loading state

  /// `.categoriesLoaded` alone must NOT flip `isLoaded`. Guards against the prior
  /// bug where receipt of categories was treated as "all done".
  func testCategoriesLoadedAloneDoesNotMarkLoaded() async {
    var initialState = ContentFeature.State()
    initialState.isLoading = true  // simulate mid-fetch

    let store = TestStore(initialState: initialState) {
      ContentFeature()
    }

    await store.send(.categoriesLoaded([])) { state in
      state.categories = []
      state.categoriesSettled = true
      // isLoaded MUST remain false — duas & journeys haven't settled yet.
      state.isLoaded = false
      state.isLoading = true
    }
  }

  /// Once all four settled flags are true (mixed success + failure), `isLoaded`
  /// flips true and `isLoading` flips false in the same step.
  func testAllFourSettledFlipsIsLoaded() async {
    var initialState = ContentFeature.State()
    initialState.isLoading = true
    initialState.duasSettled = true
    initialState.journeysSettled = true
    initialState.categoriesSettled = true
    // Only journey-duas outstanding.

    let store = TestStore(initialState: initialState) {
      ContentFeature()
    }

    await store.send(.journeyDuasLoaded([])) { state in
      state.journeyDuas = []
      state.journeyDuasSettled = true
      state.isLoaded = true
      state.isLoading = false
    }
  }

  // MARK: - Remote version check

  private func versionStore(
    remote: @escaping @Sendable () async throws -> Int,
    local: Int,
    shouldCheck: Bool,
    refreshed: LockIsolated<[Int]>,
    checked: LockIsolated<Int>
  ) -> TestStoreOf<ContentFeature> {
    let store = TestStore(initialState: ContentFeature.State()) {
      ContentFeature()
    } withDependencies: {
      $0.cachedContentClient = .testValue
      $0.cachedContentClient.refreshFromNetwork = { version in refreshed.withValue { $0.append(version) } }
      $0.contentVersionClient = ContentVersionClient(
        fetchRemoteVersion: remote,
        localVersion: { local },
        shouldCheck: { force in force || shouldCheck },
        markChecked: { checked.withValue { $0 += 1 } }
      )
    }
    store.exhaustivity = .off
    return store
  }

  /// A higher remote version fetches once, then reloads the local lists.
  func testHigherRemoteVersionRefreshesThenReloads() async {
    let refreshed = LockIsolated<[Int]>([])
    let checked = LockIsolated(0)
    let store = versionStore(remote: { 3 }, local: 1, shouldCheck: true, refreshed: refreshed, checked: checked)

    await store.send(.task)
    await store.receive(\.remoteContentRefreshed)
    await store.skipReceivedActions()

    XCTAssertEqual(refreshed.value, [3])
    XCTAssertEqual(checked.value, 1)
  }

  /// Same version: no full fetch.
  func testEqualRemoteVersionDoesNotRefresh() async {
    let refreshed = LockIsolated<[Int]>([])
    let checked = LockIsolated(0)
    let store = versionStore(remote: { 1 }, local: 1, shouldCheck: true, refreshed: refreshed, checked: checked)

    await store.send(.task)
    await store.skipReceivedActions()

    XCTAssertEqual(refreshed.value, [])
    XCTAssertEqual(checked.value, 1)
  }

  /// Inside the six-hour window `.task` makes no version read; `.refresh` forces one.
  func testThrottleSkipsTaskButRefreshForces() async {
    let refreshed = LockIsolated<[Int]>([])
    let checked = LockIsolated(0)
    let reads = LockIsolated(0)
    let store = versionStore(
      remote: { reads.withValue { $0 += 1 }; return 1 },
      local: 1, shouldCheck: false, refreshed: refreshed, checked: checked
    )

    await store.send(.task)
    await store.skipReceivedActions()
    XCTAssertEqual(reads.value, 0)

    await store.send(.refresh)
    await store.skipReceivedActions()
    XCTAssertEqual(reads.value, 1)
  }

  /// A failing version read is logged and ignored; local content still loads.
  func testVersionReadFailureKeepsLocalContent() async {
    struct NetErr: Error {}
    let refreshed = LockIsolated<[Int]>([])
    let checked = LockIsolated(0)
    let store = versionStore(remote: { throw NetErr() }, local: 1, shouldCheck: true, refreshed: refreshed, checked: checked)

    await store.send(.task)
    await store.skipReceivedActions()

    XCTAssertEqual(refreshed.value, [])
    XCTAssertEqual(checked.value, 0)
    store.assert {
      $0.isLoaded = true
      $0.error = nil
    }
  }
}
