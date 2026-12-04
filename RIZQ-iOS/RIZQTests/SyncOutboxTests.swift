import ComposableArchitecture
import XCTest
@testable import RIZQ
@testable import RIZQKit

/// Records commits; can hold a commit open until released.
private actor CommitRecorder {
  var batches: [CoalescedBatch] = []
  var profiles: [UserProfile?] = []
  var failWith: Error?
  private var holdNext = false
  private var held: CheckedContinuation<Void, Never>?
  private var heldStarted: CheckedContinuation<Void, Never>?

  func setFail(_ error: Error?) { failWith = error }
  func holdNextCommit() { holdNext = true }

  func commit(_ batch: CoalescedBatch, _ profile: UserProfile?) async throws {
    if holdNext {
      holdNext = false
      heldStarted?.resume()
      heldStarted = nil
      await withCheckedContinuation { held = $0 }
    }
    if let failWith { throw failWith }
    batches.append(batch)
    profiles.append(profile)
  }

  func waitUntilHeld() async {
    if held != nil { return }
    await withCheckedContinuation { heldStarted = $0 }
  }

  func release() {
    held?.resume()
    held = nil
  }
}

final class SyncOutboxTests: XCTestCase {
  private let userId = "user-1"
  private var suiteName = ""
  private var defaults: UserDefaults!

  override func setUp() {
    super.setUp()
    suiteName = "SyncOutboxTests-\(UUID().uuidString)"
    defaults = UserDefaults(suiteName: suiteName)
  }

  override func tearDown() {
    defaults.removePersistentDomain(forName: suiteName)
    defaults = nil
    super.tearDown()
  }

  private struct Fail: Error {}

  private func makeOutbox(
    recorder: CommitRecorder,
    profile: UserProfile? = UserProfile(id: "user-1", userId: "user-1", streak: 1, totalXp: 10, level: 1),
    paused: Bool = false,
    pauses: LockIsolated<Int> = LockIsolated(0),
    quotaErrors: Bool = false,
    deniedErrors: Bool = false
  ) -> SyncOutbox {
    SyncOutbox(
      defaults: defaults,
      committer: { _, batch, profile in try await recorder.commit(batch, profile) },
      profileProvider: { _ in profile },
      isPaused: { paused },
      pause: { pauses.withValue { $0 += 1 } },
      isQuotaError: { _ in quotaErrors },
      isPermissionDenied: { _ in deniedErrors }
    )
  }

  private func item(_ duaId: Int, xp: Int = 10, date: String = "2026-12-03", at: Int64 = 1_000) -> OutboxItem {
    OutboxItem(date: date, duaId: duaId, xp: xp, at: at)
  }

  // MARK: - Pure coalesce and split

  func testCoalesceGroupsDaysAndDuas() {
    let items = [
      item(1, xp: 10, date: "2026-12-02", at: 100),
      item(2, xp: 20, date: "2026-12-03", at: 300),
      item(1, xp: 10, date: "2026-12-03", at: 200),
    ]
    let batch = OutboxMath.coalesce(items)

    XCTAssertEqual(batch.days, [
      .init(date: "2026-12-02", duaIds: [1], xp: 10),
      .init(date: "2026-12-03", duaIds: [2, 1], xp: 30),
    ])
    XCTAssertEqual(batch.duas, [
      .init(duaId: 1, count: 2, lastAt: 200),
      .init(duaId: 2, count: 1, lastAt: 300),
    ])
    XCTAssertEqual(batch.totalXp, 40)
    XCTAssertEqual(batch.newestDate, "2026-12-03")
  }

  func testSplitKeepsEachBatchAtOrUnder1000Xp() {
    let items = (1...25).map { item($0, xp: 100) }
    let groups = OutboxMath.split(items)

    XCTAssertEqual(groups.map(\.count), [10, 10, 5])
    for group in groups {
      XCTAssertLessThanOrEqual(group.reduce(0) { $0 + $1.xp }, OutboxMath.maxXpPerBatch)
    }
    XCTAssertEqual(groups.flatMap { $0 }.map(\.duaId), Array(1...25))
  }

  func testApplyAddsXpLevelAndStreak() {
    let calendar = Calendar.current
    let yesterday = StreakRule.date(fromDayString: "2026-12-02", calendar: calendar)
    let profile = UserProfile(id: userId, userId: userId, streak: 4, totalXp: 90, level: 1, lastActiveDate: yesterday)
    let updated = OutboxMath.apply([item(1, xp: 10), item(2, xp: 10)], to: profile, calendar: calendar)

    XCTAssertEqual(updated.totalXp, 110)
    XCTAssertEqual(updated.level, LevelCalculator.calculateLevel(from: 110))
    XCTAssertEqual(updated.streak, 5)
    XCTAssertEqual(updated.lastActiveDate.map { StreakRule.dayString(from: $0, calendar: calendar) }, "2026-12-03")
  }

  // MARK: - Flush

  func testSuccessRemovesItemsAndSendsOneBatch() async {
    let recorder = CommitRecorder()
    let outbox = makeOutbox(recorder: recorder)
    for id in 1...5 { await outbox.enqueue(item(id), userId: userId) }

    let result = await outbox.flush(userId: userId)

    XCTAssertEqual(result, .sent(5))
    let batches = await recorder.batches
    XCTAssertEqual(batches.count, 1)
    XCTAssertEqual(batches.first?.days.first?.duaIds, [1, 2, 3, 4, 5])
    let remaining = await outbox.items(userId: userId)
    XCTAssertTrue(remaining.isEmpty)
  }

  func testBacklogOver1000XpIsSplitIntoSeveralBatches() async {
    let recorder = CommitRecorder()
    let outbox = makeOutbox(recorder: recorder)
    for id in 1...12 { await outbox.enqueue(item(id, xp: 100), userId: userId) }

    let result = await outbox.flush(userId: userId)

    XCTAssertEqual(result, .sent(12))
    let totals = await recorder.batches.map(\.totalXp)
    XCTAssertEqual(totals, [1000, 200])
  }

  func testFailureUnstampsItemsSoTheyAreSentLater() async {
    let recorder = CommitRecorder()
    await recorder.setFail(Fail())
    let outbox = makeOutbox(recorder: recorder)
    await outbox.enqueue(item(1), userId: userId)

    let failed = await outbox.flush(userId: userId)
    XCTAssertEqual(failed, .failed(quota: false, permissionDenied: false))
    let afterFailure = await outbox.items(userId: userId)
    XCTAssertEqual(afterFailure.count, 1)
    XCTAssertNil(afterFailure.first?.batchId)

    await recorder.setFail(nil)
    let retried = await outbox.flush(userId: userId)
    XCTAssertEqual(retried, .sent(1))
  }

  func testStampedItemsAreSkippedByASecondFlushAndEnqueueDoesNotWait() async {
    let recorder = CommitRecorder()
    await recorder.holdNextCommit()
    let outbox = makeOutbox(recorder: recorder)
    await outbox.enqueue(item(1), userId: userId)

    let first = Task { await outbox.flush(userId: userId) }
    await recorder.waitUntilHeld()

    // While the first commit is in flight: item 1 is stamped and skipped.
    let stamped = await outbox.items(userId: userId)
    XCTAssertNotNil(stamped.first?.batchId)
    let second = await outbox.flush(userId: userId)
    XCTAssertEqual(second, .nothing)

    // Enqueue is not blocked by the open commit.
    await outbox.enqueue(item(2), userId: userId)
    let unsent = await outbox.unsentItems(userId: userId)
    XCTAssertEqual(unsent.map(\.duaId), [2])

    await recorder.release()
    let firstResult = await first.value
    XCTAssertEqual(firstResult, .sent(1))
    let remaining = await outbox.items(userId: userId)
    XCTAssertEqual(remaining.map(\.duaId), [2])
  }

  func testQuotaErrorPausesAndPausedFlushSendsNothing() async {
    let recorder = CommitRecorder()
    await recorder.setFail(Fail())
    let pauses = LockIsolated(0)
    let outbox = makeOutbox(recorder: recorder, pauses: pauses, quotaErrors: true)
    await outbox.enqueue(item(1), userId: userId)

    let result = await outbox.flush(userId: userId)
    XCTAssertEqual(result, .failed(quota: true, permissionDenied: false))
    XCTAssertEqual(pauses.value, 1)

    let pausedOutbox = makeOutbox(recorder: recorder, paused: true)
    let pausedResult = await pausedOutbox.flush(userId: userId)
    XCTAssertEqual(pausedResult, .paused)
  }

  func testPermissionDeniedIsNotRetriedUntilNextSession() async {
    let recorder = CommitRecorder()
    await recorder.setFail(Fail())
    let outbox = makeOutbox(recorder: recorder, deniedErrors: true)
    await outbox.enqueue(item(1), userId: userId)

    let first = await outbox.flush(userId: userId)
    XCTAssertEqual(first, .failed(quota: false, permissionDenied: true))
    let second = await outbox.flush(userId: userId)
    XCTAssertEqual(second, .blocked)
    let status = await outbox.status(userId: userId)
    XCTAssertTrue(status.blocked)
    XCTAssertEqual(status.pendingCount, 1)

    await outbox.startSession(userId: userId)
    let statusAfter = await outbox.status(userId: userId)
    XCTAssertFalse(statusAfter.blocked)
  }

  /// A provisional profile (no server read yet) never reaches the server:
  /// the items stay queued.
  func testProvisionalProfileKeepsItemsQueued() async {
    let recorder = CommitRecorder()
    let outbox = makeOutbox(recorder: recorder, profile: nil)
    await outbox.enqueue(item(1), userId: userId)

    let result = await outbox.flush(userId: userId)

    XCTAssertEqual(result, .waitingForProfile)
    let batches = await recorder.batches
    XCTAssertTrue(batches.isEmpty)
    let remaining = await outbox.unsentItems(userId: userId)
    XCTAssertEqual(remaining.count, 1)
  }

  // MARK: - XP once per day

  func testRecordIfNotDonePaysOncePerDuaPerDay() async {
    let outbox = makeOutbox(recorder: CommitRecorder())

    let first = await outbox.recordIfNotDone(userId: userId, duaId: 7, xp: 10, date: "2026-12-03", at: 1)
    let second = await outbox.recordIfNotDone(userId: userId, duaId: 7, xp: 10, date: "2026-12-03", at: 2)
    let nextDay = await outbox.recordIfNotDone(userId: userId, duaId: 7, xp: 10, date: "2026-12-04", at: 3)

    XCTAssertNotNil(first)
    XCTAssertNil(second)
    XCTAssertNotNil(nextDay)
  }

  func testDoneTodayOutlivesAFlush() async {
    let outbox = makeOutbox(recorder: CommitRecorder())
    _ = await outbox.recordIfNotDone(userId: userId, duaId: 7, xp: 10, date: "2026-12-03", at: 1)
    _ = await outbox.flush(userId: userId)

    let remaining = await outbox.items(userId: userId)
    XCTAssertTrue(remaining.isEmpty)
    let again = await outbox.recordIfNotDone(userId: userId, duaId: 7, xp: 10, date: "2026-12-03", at: 2)
    XCTAssertNil(again)
  }

  func testServerTicksMergedIntoTodayBlockXp() async {
    let outbox = makeOutbox(recorder: CommitRecorder())
    await outbox.markDoneToday(userId: userId, today: "2026-12-03", ids: [4])
    let result = await outbox.recordIfNotDone(userId: userId, duaId: 4, xp: 10, date: "2026-12-03", at: 1)
    XCTAssertNil(result)
  }

  // MARK: - Batches stamped by an earlier run

  func testEarlierBatchesSettledAgainstTheWeek() async {
    // An earlier process stamped these and died.
    let stamped = [
      OutboxItem(id: "arrived", date: "2026-12-03", duaId: 1, xp: 10, at: 1, batchId: "old"),
      OutboxItem(id: "lost", date: "2026-12-03", duaId: 2, xp: 10, at: 2, batchId: "old"),
      OutboxItem(id: "ancient", date: "2026-11-01", duaId: 3, xp: 10, at: 3, batchId: "old"),
    ]
    defaults.set(try? JSONEncoder().encode(stamped), forKey: SyncOutbox.key(userId))
    let outbox = makeOutbox(recorder: CommitRecorder())

    let serverDay = StreakRule.date(fromDayString: "2026-12-03")!
    let week = [UserActivity(id: 1, userId: userId, date: serverDay, duasCompleted: [1], xpEarned: 10)]
    let resent = await outbox.settleEarlierBatches(userId: userId, serverWeek: week, weekDays: ["2026-12-03", "2026-12-02"])

    XCTAssertEqual(resent.map(\.id), ["lost"])
    let remaining = await outbox.items(userId: userId)
    XCTAssertEqual(remaining.map(\.id), ["lost"])
    XCTAssertNil(remaining.first?.batchId)
  }

  func testBatchesStampedInThisProcessAreLeftAlone() async {
    let recorder = CommitRecorder()
    await recorder.holdNextCommit()
    let outbox = makeOutbox(recorder: recorder)
    await outbox.enqueue(item(1), userId: userId)
    let flush = Task { await outbox.flush(userId: userId) }
    await recorder.waitUntilHeld()

    let resent = await outbox.settleEarlierBatches(userId: userId, serverWeek: [], weekDays: ["2026-12-03"])
    XCTAssertTrue(resent.isEmpty)
    let items = await outbox.items(userId: userId)
    XCTAssertNotNil(items.first?.batchId)

    await recorder.release()
    _ = await flush.value
  }

  // MARK: - Status

  func testNoticeAfterSixMinutesOrWhenPaused() {
    let now = Date(timeIntervalSince1970: 10_000)
    // 5 minutes waiting is normal (a batch goes at most 5 minutes after the first item).
    let fresh = SyncStatus(pendingCount: 1, oldestPendingAt: 9_700_000, paused: false, blocked: false)
    let old = SyncStatus(pendingCount: 1, oldestPendingAt: 9_600_000, paused: false, blocked: false)
    let paused = SyncStatus(pendingCount: 0, oldestPendingAt: nil, paused: true, blocked: false)

    XCTAssertFalse(fresh.needsNotice(now: now))
    XCTAssertTrue(old.needsNotice(now: now))
    XCTAssertTrue(paused.needsNotice(now: now))
    XCTAssertFalse(SyncStatus.clear.needsNotice(now: now))
  }
}
