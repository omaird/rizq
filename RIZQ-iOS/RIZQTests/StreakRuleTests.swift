import XCTest
import ComposableArchitecture
@testable import RIZQKit
@testable import RIZQ

/// Tests for the streak and "today" rules in `StreakRule` (docs/DATA-CONTRACT.md).
/// The web twin is `tests/unit/streak.test.ts`.
final class StreakRuleTests: XCTestCase {

  // A time zone west of UTC. This is where a UTC "today" gives the wrong day.
  private let losAngeles: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "America/Los_Angeles")!
    return calendar
  }()

  private var utc: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
  }

  /// Wall-clock time in Los Angeles.
  private func local(_ year: Int, _ month: Int, _ day: Int, _ hour: Int = 12, _ minute: Int = 0) -> Date {
    losAngeles.date(from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute))!
  }

  /// What the mapping edge does with a stored string.
  private func stored(_ day: String) -> Date? {
    StreakRule.lastActiveDate(string: day, instant: nil, calendar: losAngeles)
  }

  // MARK: - Day strings

  func testDayStringUsesLocalDayNotUTC() {
    // 21:30 on Dec 3 in Los Angeles is already Dec 4 in UTC.
    let now = local(2026, 12, 3, 21, 30)
    XCTAssertEqual(StreakRule.dayString(from: now, calendar: utc), "2026-12-04")
    XCTAssertEqual(StreakRule.dayString(from: now, calendar: losAngeles), "2026-12-03")
    XCTAssertEqual(StreakRule.dayString(offset: -1, from: now, calendar: losAngeles), "2026-12-02")
  }

  func testDayChangesAtLocalMidnight() {
    XCTAssertEqual(StreakRule.dayString(from: local(2026, 12, 3, 23, 59), calendar: losAngeles), "2026-12-03")
    XCTAssertEqual(StreakRule.dayString(from: local(2026, 12, 4, 0, 0), calendar: losAngeles), "2026-12-04")
  }

  func testYesterdayAcrossClockChangeAndYearEnd() {
    // US clocks go forward on 2026-03-08 (a 23-hour day).
    XCTAssertEqual(StreakRule.dayString(offset: -1, from: local(2026, 3, 9, 0, 30), calendar: losAngeles), "2026-03-08")
    XCTAssertEqual(StreakRule.dayString(offset: -1, from: local(2027, 1, 1), calendar: losAngeles), "2026-12-31")
  }

  func testDayStringRoundTrip() {
    let date = StreakRule.date(fromDayString: "2026-12-03", calendar: losAngeles)
    XCTAssertNotNil(date)
    XCTAssertEqual(StreakRule.dayString(from: date!, calendar: losAngeles), "2026-12-03")
  }

  func testNormalizedDayString() {
    XCTAssertEqual(StreakRule.normalizedDayString("2026-12-03"), "2026-12-03")
    XCTAssertEqual(StreakRule.normalizedDayString("2026-12-03T23:10:00.000Z"), "2026-12-03")
    XCTAssertNil(StreakRule.normalizedDayString(""))
    XCTAssertNil(StreakRule.normalizedDayString("yesterday!"))
    XCTAssertNil(StreakRule.normalizedDayString("2026-13-03"))
    XCTAssertNil(StreakRule.normalizedDayString("20261203"))
  }

  // MARK: - Stored value (the two old shapes)

  func testReadsStringShape() {
    let date = StreakRule.lastActiveDate(string: "2026-12-02", instant: nil, calendar: losAngeles)
    XCTAssertEqual(date.map { StreakRule.dayString(from: $0, calendar: losAngeles) }, "2026-12-02")
  }

  func testReadsOldTimestampShape() {
    // An old iOS Timestamp arrives as its `dateValue()`.
    let instant = local(2026, 12, 2, 21, 30)
    let date = StreakRule.lastActiveDate(string: nil, instant: instant, calendar: losAngeles)
    XCTAssertEqual(date, instant)
    XCTAssertEqual(date.map { StreakRule.dayString(from: $0, calendar: losAngeles) }, "2026-12-02")
  }

  func testMissingOrUnreadableDateIsNil() {
    XCTAssertNil(StreakRule.lastActiveDate(string: nil, instant: nil, calendar: losAngeles))
    XCTAssertNil(StreakRule.lastActiveDate(string: "not a date", instant: nil, calendar: losAngeles))
  }

  // MARK: - Streak to show

  func testDisplayStreakSameDay() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: stored("2026-12-03"), now: now, calendar: losAngeles), 5)
  }

  func testDisplayStreakNextDay() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: stored("2026-12-02"), now: now, calendar: losAngeles), 5)
  }

  func testDisplayStreakGapOfTwoDays() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: stored("2026-12-01"), now: now, calendar: losAngeles), 0)
  }

  func testDisplayStreakMissingDate() {
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: nil, now: local(2026, 12, 3), calendar: losAngeles), 0)
  }

  func testDisplayStreakOldTimestampShape() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: local(2026, 12, 2, 22), now: now, calendar: losAngeles), 5)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: local(2026, 12, 1, 22), now: now, calendar: losAngeles), 0)
  }

  func testDisplayStreakOldWebStringOneDayAhead() {
    // Old web builds wrote the UTC day, which can be "tomorrow" west of UTC.
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: stored("2026-12-04"), now: now, calendar: losAngeles), 5)
  }

  func testDisplayStreakAtLocalMidnightWestOfUTC() {
    // Practised on Dec 1. Still shown all of Dec 2, gone at 00:00 on Dec 3.
    let last = stored("2026-12-01")
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: last, now: local(2026, 12, 2, 23, 59), calendar: losAngeles), 5)
    XCTAssertEqual(StreakRule.displayStreak(stored: 5, lastActive: last, now: local(2026, 12, 3, 0, 0), calendar: losAngeles), 0)
  }

  func testDisplayStreakNeverNegative() {
    XCTAssertEqual(StreakRule.displayStreak(stored: -3, lastActive: stored("2026-12-03"), now: local(2026, 12, 3), calendar: losAngeles), 0)
  }

  // MARK: - Streak after a completion

  func testNextStreakSameDay() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: stored("2026-12-03"), now: now, calendar: losAngeles), 5)
    XCTAssertEqual(StreakRule.nextStreak(stored: 0, lastActive: stored("2026-12-03"), now: now, calendar: losAngeles), 1)
  }

  func testNextStreakNextDay() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: stored("2026-12-02"), now: now, calendar: losAngeles), 6)
  }

  func testNextStreakGapOfTwoDays() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: stored("2026-12-01"), now: now, calendar: losAngeles), 1)
  }

  func testNextStreakMissingDate() {
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: nil, now: local(2026, 12, 3), calendar: losAngeles), 1)
  }

  func testNextStreakOldTimestampShape() {
    // 21:30 local on Dec 2 is Dec 3 in UTC. It still counts as yesterday.
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: local(2026, 12, 2, 21, 30), now: now, calendar: losAngeles), 6)
  }

  func testNextStreakOldStringShape() {
    let now = local(2026, 12, 3, 9)
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: stored("2026-12-02"), now: now, calendar: losAngeles), 6)
    // Old web UTC day that is ahead of the local day: treat as "today".
    XCTAssertEqual(StreakRule.nextStreak(stored: 5, lastActive: stored("2026-12-04"), now: now, calendar: losAngeles), 5)
  }

  func testNextStreakAtLocalMidnightWestOfUTC() {
    // Practise at 23:59, then at 00:01: two local days, the streak grows once each.
    let first = StreakRule.nextStreak(stored: 5, lastActive: stored("2026-12-02"), now: local(2026, 12, 3, 23, 59), calendar: losAngeles)
    XCTAssertEqual(first, 6)
    let second = StreakRule.nextStreak(stored: first, lastActive: local(2026, 12, 3, 23, 59), now: local(2026, 12, 4, 0, 1), calendar: losAngeles)
    XCTAssertEqual(second, 7)
    let third = StreakRule.nextStreak(stored: second, lastActive: local(2026, 12, 4, 0, 1), now: local(2026, 12, 4, 18), calendar: losAngeles)
    XCTAssertEqual(third, 7)
  }

  // MARK: - Home shows the computed streak

  @MainActor
  func testHomeShowsZeroStreakAfterGapOfTwoDays() async {
    let now = local(2026, 12, 3, 9)
    var state = HomeFeature.State()
    state.userId = "test-user-123"

    let store = TestStore(initialState: state) {
      HomeFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0.date.now = now
      $0.calendar = losAngeles
    }
    store.exhaustivity = .off

    let profile = UserProfile(
      id: "test-user-123",
      userId: "test-user-123",
      displayName: "Test User",
      streak: 7,
      totalXp: 500,
      level: 4,
      lastActiveDate: stored("2026-12-01")
    )

    await store.send(.profileLoaded(profile)) {
      $0.streak = 0
      $0.totalXp = 500
      $0.level = 4
    }
  }

  @MainActor
  func testHomeKeepsStreakWhenActiveYesterday() async {
    let now = local(2026, 12, 3, 9)
    var state = HomeFeature.State()
    state.userId = "test-user-123"

    let store = TestStore(initialState: state) {
      HomeFeature()
    } withDependencies: {
      $0.continuousClock = ImmediateClock()
      $0.date.now = now
      $0.calendar = losAngeles
    }
    store.exhaustivity = .off

    let profile = UserProfile(
      id: "test-user-123",
      userId: "test-user-123",
      streak: 7,
      totalXp: 500,
      level: 4,
      lastActiveDate: stored("2026-12-02")
    )

    await store.send(.profileLoaded(profile)) {
      $0.streak = 7
    }
  }
}
