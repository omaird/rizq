import ComposableArchitecture
import XCTest
@testable import RIZQ
@testable import RIZQKit

/// By Heart proof reducer (`ByHeartFeature`) and its hook in `PracticeFeature`.
@MainActor
final class ByHeartFeatureTests: XCTestCase {

  private let la: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "America/Los_Angeles")!
    return calendar
  }()

  /// Dua 3 from the bundled content, which carries the real `words`.
  private var dua3: Dua { BundledContentStore().load()!.duas.first { $0.id == 3 }! }

  private func makeState(userId: String? = "alice", forcedLevel: Int? = nil) -> ByHeartFeature.State {
    ByHeartFeature.State(
      duaId: 3,
      arabicText: dua3.arabicText,
      words: dua3.words,
      wordsUnreviewed: true,
      userId: userId,
      forcedLevel: forcedLevel
    )
  }

  private func dependencies(_ client: ByHeartClient = .testValue) -> (inout DependencyValues) -> Void {
    let now = la.date(from: DateComponents(year: 2026, month: 12, day: 4, hour: 9))!
    return {
      $0.byHeartClient = client
      $0.date.now = now
      $0.calendar = self.la
      $0.haptics = .previewValue
    }
  }

  func testBundledDua3WordsLineUp() {
    XCTAssertEqual(dua3.words?.count, 9)
    XCTAssertEqual(makeState().words, dua3.words)
    XCTAssertEqual(makeState().tokens.count, 9)
  }

  func testMisalignedWordsAreDropped() {
    let state = ByHeartFeature.State(
      duaId: 3, arabicText: "بِسْمِ اللَّهِ", words: dua3.words, wordsUnreviewed: true, userId: nil
    )
    XCTAssertNil(state.words)
  }

  func testKnewPromotesSavesAndThenIsNotDue() async {
    let client = ByHeartClient.testValue
    let store = TestStore(initialState: makeState()) { ByHeartFeature() } withDependencies: { self.dependencies(client)(&$0) }

    await store.send(.knewTapped) {
      $0.record = ByHeartRecord(level: 1, nextReview: "2026-12-05", ratedDay: "2026-12-04")
      $0.message = "Well done. Next step on Saturday."
    }
    await store.finish()
    XCTAssertEqual(client.load("alice")[3]?.level, 1)

    await store.send(.knewTapped) {
      $0.message = "Well done. Your next step is on Saturday."
    }
    XCTAssertEqual(store.state.hiddenIndices, [8, 5, 2])
  }

  func testShowMeRevealsAllAndStepsBack() async {
    let store = TestStore(initialState: makeState(forcedLevel: 4)) { ByHeartFeature() } withDependencies: { self.dependencies()(&$0) }
    XCTAssertEqual(store.state.hiddenIndices.count, 9)
    XCTAssertTrue(store.state.hidesTransliteration)

    await store.send(.showMeTapped) {
      $0.record = ByHeartRecord(level: 3, nextReview: "2026-12-05", ratedDay: "2026-12-04")
      $0.isRevealed = true
      $0.message = "All words shown"
    }
    XCTAssertEqual(store.state.hiddenIndices, [])
    XCTAssertFalse(store.state.hidesTransliteration)
  }

  func testPeekShowsEverythingWhileHeld() async {
    let store = TestStore(initialState: makeState(forcedLevel: 5)) { ByHeartFeature() } withDependencies: { self.dependencies()(&$0) }
    XCTAssertTrue(store.state.hidesTranslation)
    await store.send(.peekChanged(true)) { $0.isPeeking = true }
    XCTAssertEqual(store.state.hiddenIndices, [])
    XCTAssertFalse(store.state.hidesTranslation)
    await store.send(.peekChanged(false)) { $0.isPeeking = false }
    XCTAssertEqual(store.state.hiddenIndices.count, 9)
  }

  func testHiddenWordsNeverOpenAMeaning() async {
    let store = TestStore(initialState: makeState(forcedLevel: 2)) { ByHeartFeature() } withDependencies: { self.dependencies()(&$0) }
    await store.send(.wordTapped(2)) // hidden at level 2
    await store.send(.wordTapped(0)) { $0.selectedWordIndex = 0 }
    await store.send(.wordTapped(nil)) { $0.selectedWordIndex = nil }
  }

  func testLoadReadsTheDeviceRecord() async {
    let client = ByHeartClient.testValue
    let saved = ByHeartRecord(level: 3, nextReview: "2026-12-10", ratedDay: "2026-12-03")
    client.save("alice", 3, saved)
    let store = TestStore(initialState: makeState()) { ByHeartFeature() } withDependencies: { self.dependencies(client)(&$0) }
    await store.send(.load)
    await store.receive(.recordLoaded(saved)) { $0.record = saved }
  }

  func testDebugLevelForcesALevel() async {
    let store = TestStore(initialState: makeState()) { ByHeartFeature() } withDependencies: { self.dependencies()(&$0) }
    await store.send(.debugLevelSet(4)) {
      $0.forcedLevel = 4
      $0.record = ByHeartRecord(level: 4, nextReview: nil, ratedDay: nil)
    }
  }

  // MARK: - Practice hook

  func testPracticeAttachesByHeartOnlyForDua3AndControlsNeverCount() async {
    let store = TestStore(initialState: PracticeFeature.State()) { PracticeFeature() } withDependencies: {
      self.dependencies()(&$0)
    }
    store.exhaustivity = .off

    await store.send(.setDua(SampleData.duas.first { $0.id == 1 }!))
    XCTAssertNil(store.state.byHeart)

    await store.send(.setDua(dua3))
    XCTAssertNotNil(store.state.byHeart)
    XCTAssertEqual(store.state.byHeart?.words, dua3.words)
    XCTAssertEqual(store.state.byHeart?.wordsUnreviewed, dua3.wordsReviewStatus != "reviewed")

    await store.send(.byHeart(.knewTapped))
    await store.send(.byHeart(.showMeTapped))
    await store.send(.byHeart(.wordTapped(0)))
    await store.send(.byHeart(.peekChanged(true)))
    XCTAssertEqual(store.state.currentCount, 0)
    XCTAssertFalse(store.state.isCompleted)
  }
}
