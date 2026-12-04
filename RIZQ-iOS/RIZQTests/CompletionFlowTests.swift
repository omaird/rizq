import ComposableArchitecture
import XCTest
@testable import RIZQ
@testable import RIZQKit

/// A completion client that pays once per dua, like the real outbox gate.
private func payOnceClient(paid: LockIsolated<Set<Int>>) -> @Sendable (String, Int, Int) async throws -> CompletionResult {
  { userId, duaId, xp in
    let first = paid.withValue { $0.insert(duaId).inserted }
    let total = paid.value.count * xp
    return CompletionResult(
      profile: UserProfile(id: userId, userId: userId, streak: 1, totalXp: total, level: 1, lastActiveDate: Date()),
      duaId: duaId,
      date: StreakRule.dayString(from: Date()),
      xpAwarded: first ? xp : 0,
      alreadyDoneToday: !first
    )
  }
}

private struct SaveError: Error {}

@MainActor
final class CompletionFlowTests: XCTestCase {
  private let session: (AuthUser, AuthSession) = (
    AuthUser(id: "user-1", email: "a@b.c", name: "A"),
    AuthSession(id: "s", userId: "user-1", token: "t", expiresAt: Date.distantFuture)
  )

  private let habit = Habit(
    id: 5, duaId: 5, categoryId: nil, titleEn: "Test",
    arabicText: "Test", transliteration: nil, translation: "Test",
    source: nil, rizqBenefit: nil, propheticContext: nil,
    timeSlot: .morning, xpValue: 10, repetitions: 1
  )

  // MARK: - Adkhar

  /// Untick then tick: the second tick shows done but pays no XP.
  func testAdkharUntickThenTickPaysOnce() async {
    let paid = LockIsolated<Set<Int>>([])
    var state = AdkharFeature.State()
    state.morningHabits = [habit]
    let session = session
    let store = TestStore(initialState: state) {
      AdkharFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0[HapticClient.self] = .testValue
      $0.authClient.restoreSession = { session }
      $0.firestoreUserClient.recordPracticeCompletion = payOnceClient(paid: paid)
    }
    store.exhaustivity = .off

    await store.send(.toggleHabit(habit))
    await store.receive(\.habitCompleted)
    await store.receive(\.completionRecorded) {
      $0.profileTotalXp = 10
    }

    await store.send(.toggleHabit(habit)) { $0.completedIds = [] }
    await store.send(.toggleHabit(habit)) { $0.completedIds = [5] }
    await store.receive(\.habitCompleted)
    await store.receive(\.completionRecorded)

    XCTAssertEqual(store.state.profileTotalXp, 10, "the repeat tick must not add XP")
    XCTAssertEqual(paid.value, [5])
  }

  func testAdkharFailedSaveIsShown() async {
    var state = AdkharFeature.State()
    state.morningHabits = [habit]
    let session = session
    let store = TestStore(initialState: state) {
      AdkharFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0[HapticClient.self] = .testValue
      $0.authClient.restoreSession = { session }
      $0.firestoreUserClient.recordPracticeCompletion = { _, _, _ in throw SaveError() }
    }
    store.exhaustivity = .off

    await store.send(.toggleHabit(habit))
    await store.receive(\.habitCompleted)
    await store.receive(\.completionSaveFailed)
    XCTAssertNotNil(store.state.saveError)
  }

  // MARK: - Practice

  /// Opening a dua that is already done today blocks the counter.
  func testPracticeOnAppearSetsAlreadyCompletedToday() async {
    let dua = Dua.demoData[0]
    let session = session
    let store = TestStore(initialState: PracticeFeature.State(dua: dua, targetCount: 1)) {
      PracticeFeature()
    } withDependencies: {
      $0.authClient.restoreSession = { session }
      $0.firestoreUserClient.doneToday = { _ in [dua.id] }
    }
    store.exhaustivity = .off

    await store.send(.onAppear)
    await store.receive(\.todayStatusLoaded) {
      $0.userId = "user-1"
      $0.alreadyCompletedToday = true
    }
    XCTAssertFalse(store.state.canTap)
  }

  /// A repeat completion the same day earns no XP.
  func testPracticeDuplicateCompletionEarnsNoXp() async {
    let dua = Dua.demoData[0]
    let paid = LockIsolated<Set<Int>>([dua.id])  // already paid today
    var state = PracticeFeature.State(dua: dua, targetCount: 1)
    state.userId = "user-1"
    let store = TestStore(initialState: state) {
      PracticeFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0.firestoreUserClient.recordPracticeCompletion = payOnceClient(paid: paid)
    }
    store.exhaustivity = .off

    await store.send(.completionReached)
    await store.receive(\.completionSaved) {
      $0.xpEarned = 0
      $0.alreadyCompletedToday = true
      $0.isSavingCompletion = false
    }
    await store.receive(\.delegate)
    await store.receive(\.delegate)
  }

  func testPracticeFailedSaveIsShown() async {
    let dua = Dua.demoData[0]
    var state = PracticeFeature.State(dua: dua, targetCount: 1)
    state.userId = "user-1"
    let store = TestStore(initialState: state) {
      PracticeFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0.firestoreUserClient.recordPracticeCompletion = { _, _, _ in throw SaveError() }
    }
    store.exhaustivity = .off

    await store.send(.completionReached)
    await store.receive(\.completionSaveFailed) {
      $0.isSavingCompletion = false
      $0.xpEarned = 0
    }
    XCTAssertNotNil(store.state.saveError)
  }

  // MARK: - Home

  /// `.onAppear` on every tab return loads the cloud state once per session.
  func testHomeLoadsCloudStateOncePerSession() async {
    let loads = LockIsolated(0)
    var state = HomeFeature.State()
    state.userId = "user-1"
    let store = TestStore(initialState: state) {
      HomeFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0.date.now = Date()
      $0.calendar = .current
      $0.firestoreUserClient.loadUserState = { userId in
        loads.withValue { $0 += 1 }
        return UserStateSnapshot(profile: UserProfile(id: userId, userId: userId), week: [], todayDone: [], fromCache: false)
      }
    }
    store.exhaustivity = .off

    await store.send(.onAppear)
    await store.receive(\.userStateLoaded)
    await store.send(.onAppear)
    await store.send(.onAppear)
    XCTAssertEqual(loads.value, 1)

    await store.send(.refreshData)
    await store.receive(\.userStateLoaded)
    XCTAssertEqual(loads.value, 2)
  }

  /// Content arriving does not trigger another cloud load.
  func testHomeContentUpdateMakesNoCloudLoad() async {
    var state = HomeFeature.State()
    state.userId = "user-1"
    state.cloudLoadedForUserId = "user-1"
    let store = TestStore(initialState: state) {
      HomeFeature()
    } withDependencies: {
      $0.firestoreUserClient.loadUserState = { _ in
        XCTFail("content must not trigger a cloud load")
        throw SaveError()
      }
    }

    await store.send(.contentUpdated(duas: [], journeyDuas: []))
  }

  // MARK: - App

  /// A burst of completions sends one flush, 3 seconds after the last one.
  func testAppFlushIsDebounced() async {
    let clock = TestClock()
    let flushes = LockIsolated(0)
    var state = AppFeature.State()
    state.currentUserId = "user-1"
    let store = TestStore(initialState: state) {
      AppFeature()
    } withDependencies: {
      $0.continuousClock = clock
      $0.date.now = Date()
      $0.calendar = .current
      $0.syncClient.flush = { _ in
        flushes.withValue { $0 += 1 }
        return .sent(1)
      }
      $0.authClient.restoreSession = { nil }
    }
    store.exhaustivity = .off

    let result = CompletionResult(
      profile: UserProfile(id: "user-1", userId: "user-1"),
      duaId: 1, date: "2026-12-03", xpAwarded: 10, alreadyDoneToday: false
    )
    // 60 s after the last completion: one batch for both.
    await store.send(.completionRecorded(result))
    await clock.advance(by: .seconds(30))
    await store.send(.completionRecorded(result))
    await clock.advance(by: .seconds(59))
    XCTAssertEqual(flushes.value, 0)
    await clock.advance(by: .seconds(1))
    await store.receive(\.flushNow)
    await store.receive(\.flushFinished)
    XCTAssertEqual(flushes.value, 1)

    // A steady stream of completions still sends within 5 minutes of the first.
    for _ in 0..<6 {
      await store.send(.completionRecorded(result))
      await clock.advance(by: .seconds(50))
    }
    await store.receive(\.flushNow)
    await store.receive(\.flushFinished)
    XCTAssertEqual(flushes.value, 2)

    // Sign-out cancels the pending timers.
    await store.send(.settings(.signedOut))
  }
}
