import XCTest
@testable import RIZQKit

/// The By Heart memory rule (`ByHeartRule`) and local store (`ByHeartStore`).
/// The web twin is `tests/unit/byHeart.test.ts`; both run the same scenario table.
final class ByHeartRuleTests: XCTestCase {

  private let la: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "America/Los_Angeles")!
    return calendar
  }()

  /// 2026-12-04 plus `offset` days, at `hour` local time.
  private func day(_ offset: Int, hour: Int = 9) -> Date {
    la.date(from: DateComponents(year: 2026, month: 12, day: 4 + offset, hour: hour))!
  }

  private func apply(_ r: ByHeartRecord, _ rating: ByHeartRule.Rating, _ date: Date) -> (ByHeartRecord, ByHeartRule.Outcome) {
    let result = ByHeartRule.apply(r, rating: rating, now: date, calendar: la)
    return (result.record, result.outcome)
  }

  func testFreshKnewPromotesToLevel1() {
    let (r, o) = apply(.empty, .knew, day(0))
    XCTAssertEqual(r, ByHeartRecord(level: 1, nextReview: "2026-12-05", ratedDay: "2026-12-04"))
    XCTAssertEqual(o, .promoted)
  }

  func testFiveKnewTapsInOneDayMoveOnlyOneLevel() {
    var record = ByHeartRecord.empty
    var outcomes: [ByHeartRule.Outcome] = []
    for i in 0..<5 {
      let (r, o) = apply(record, .knew, day(0, hour: 9 + i))
      record = r
      outcomes.append(o)
    }
    XCTAssertEqual(record.level, 1)
    XCTAssertEqual(outcomes, [.promoted, .notDue, .notDue, .notDue, .notDue])
  }

  func testScheduleReachesLevel5() {
    var record = ByHeartRecord.empty
    var nexts: [String?] = []
    for offset in [0, 1, 3, 7, 14] {
      let (r, o) = apply(record, .knew, day(offset))
      XCTAssertEqual(o, .promoted)
      record = r
      nexts.append(r.nextReview)
    }
    XCTAssertEqual(record.level, 5)
    XCTAssertEqual(nexts, ["2026-12-05", "2026-12-07", "2026-12-11", "2026-12-18", "2027-01-01"])
    XCTAssertEqual(ByHeartRule.countKnown([3: record, 9: .empty]), 1)
  }

  func testLevel5DueKnewIsMaintainedFor30Days() {
    let known = ByHeartRecord(level: 5, nextReview: "2026-12-04", ratedDay: "2026-11-20")
    let (r, o) = apply(known, .knew, day(0))
    XCTAssertEqual(r, ByHeartRecord(level: 5, nextReview: "2027-01-03", ratedDay: "2026-12-04"))
    XCTAssertEqual(o, .maintained)
  }

  func testShowMeStepsBackOncePerDay() {
    let l3 = ByHeartRecord(level: 3, nextReview: "2026-12-08", ratedDay: "2026-12-01")
    let (first, o1) = apply(l3, .show, day(0))
    XCTAssertEqual(first, ByHeartRecord(level: 2, nextReview: "2026-12-05", ratedDay: "2026-12-04"))
    XCTAssertEqual(o1, .steppedBack)
    let (second, o2) = apply(first, .show, day(0, hour: 18))
    XCTAssertEqual(second, first)
    XCTAssertEqual(o2, .unchanged)
    XCTAssertEqual(apply(first, .knew, day(0, hour: 19)).1, .notDue)
  }

  func testShowMeAtLevel0ChangesNothing() {
    let (r, o) = apply(.empty, .show, day(0))
    XCTAssertEqual(r, .empty)
    XCTAssertEqual(o, .unchanged)
  }

  func testOverdueHasNoPenalty() {
    let l2 = ByHeartRecord(level: 2, nextReview: "2026-11-14", ratedDay: "2026-11-12")
    let (r, o) = apply(l2, .knew, day(0))
    XCTAssertEqual(r, ByHeartRecord(level: 3, nextReview: "2026-12-08", ratedDay: "2026-12-04"))
    XCTAssertEqual(o, .promoted)
  }

  func testDSTChangeAddsOneCalendarDay() {
    let before = la.date(from: DateComponents(year: 2026, month: 3, day: 7, hour: 23, minute: 30))!
    let after = la.date(from: DateComponents(year: 2026, month: 3, day: 8, hour: 0, minute: 30))!
    XCTAssertEqual(apply(.empty, .knew, before).0.nextReview, "2026-03-08")
    XCTAssertEqual(apply(.empty, .knew, after).0.nextReview, "2026-03-09")
  }

  func testVisibility() {
    XCTAssertEqual((0...5).map { ByHeartRule.visibility(level: $0).hidesTransliteration }, [false, false, false, true, true, true])
    XCTAssertEqual((0...5).map { ByHeartRule.visibility(level: $0).hidesTranslation }, [false, false, false, false, false, true])
  }

  // MARK: - Store

  private func freshDefaults() -> UserDefaults {
    let name = "ByHeartRuleTests-\(UUID().uuidString)"
    let defaults = UserDefaults(suiteName: name)!
    defaults.removePersistentDomain(forName: name)
    return defaults
  }

  func testStoreSavesPerUserAndLoadsBack() {
    let store = ByHeartStore(defaults: freshDefaults())
    let record = ByHeartRecord(level: 2, nextReview: "2026-12-06", ratedDay: "2026-12-04")
    store.save(userId: "alice", duaId: 3, record: record)
    XCTAssertEqual(store.load(userId: "alice"), [3: record])
    XCTAssertEqual(store.load(userId: "bob"), [:])
    XCTAssertEqual(ByHeartStore.key(userId: "alice"), "rizq_by_heart_alice")
    store.clear(userId: "alice")
    XCTAssertEqual(store.load(userId: "alice"), [:])
  }

  func testStoreLoadsCorruptDataAsEmpty() {
    let defaults = freshDefaults()
    defaults.set(Data("{not json".utf8), forKey: ByHeartStore.key(userId: "a"))
    XCTAssertEqual(ByHeartStore(defaults: defaults).load(userId: "a"), [:])
  }
}
