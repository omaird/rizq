import Foundation

/// One dua's By Heart memory state.
public struct ByHeartRecord: Codable, Equatable, Sendable {
  /// 0 (new) to 5 (known by heart).
  public var level: Int
  /// Local day `yyyy-MM-dd` of the next review, or nil for "due now".
  public var nextReview: String?
  /// Local day of the last level change, or nil.
  public var ratedDay: String?

  public init(level: Int, nextReview: String?, ratedDay: String?) {
    self.level = level
    self.nextReview = nextReview
    self.ratedDay = ratedDay
  }

  public static let empty = ByHeartRecord(level: 0, nextReview: nil, ratedDay: nil)
}

/// The By Heart memory rule (levels 0 to 5, a next-review day).
/// See `.agents/plans/by-heart-and-meanings.md`, "The spaced-repetition rule".
///
/// Pure: `now` and `calendar` are parameters; days come from `StreakRule`.
/// The web twin is `src/lib/byHeart.ts`. Keep the two in step: both pass the
/// same scenario table (`ByHeartRuleTests`, `tests/unit/byHeart.test.ts`).
public enum ByHeartRule {

  public enum Rating: Equatable, Sendable {
    case knew
    case show
  }

  public enum Outcome: Equatable, Sendable {
    case promoted
    case maintained
    case notDue
    case steppedBack
    case unchanged
  }

  public struct Visibility: Equatable, Sendable {
    public let arabicShare: Double
    public let hidesTransliteration: Bool
    public let hidesTranslation: Bool
  }

  public static let maxLevel = 5
  /// Days to wait after reaching each level (index = level).
  public static let intervalDays = [0, 1, 2, 4, 7, 14]
  /// Days to wait after a successful review at level 5.
  public static let maintenanceDays = 30

  public static func isDue(_ record: ByHeartRecord, today: String) -> Bool {
    guard let next = record.nextReview else { return true }
    return today >= next
  }

  public static func apply(
    _ record: ByHeartRecord,
    rating: Rating,
    now: Date = Date(),
    calendar: Calendar = .current
  ) -> (record: ByHeartRecord, outcome: Outcome) {
    let today = StreakRule.dayString(from: now, calendar: calendar)
    let day = { (offset: Int) in StreakRule.dayString(offset: offset, from: now, calendar: calendar) }

    switch rating {
    case .knew:
      guard isDue(record, today: today) else { return (record, .notDue) }
      if record.level >= maxLevel {
        return (ByHeartRecord(level: maxLevel, nextReview: day(maintenanceDays), ratedDay: today), .maintained)
      }
      let level = record.level + 1
      return (ByHeartRecord(level: level, nextReview: day(intervalDays[level]), ratedDay: today), .promoted)

    case .show:
      // One step back, at most one change per local day.
      if record.level == 0 || record.ratedDay == today { return (record, .unchanged) }
      return (ByHeartRecord(level: record.level - 1, nextReview: day(1), ratedDay: today), .steppedBack)
    }
  }

  public static func visibility(level: Int) -> Visibility {
    let level = max(0, min(5, level))
    return Visibility(
      arabicShare: ArabicWords.hideShare[level],
      hidesTransliteration: level >= 3,
      hidesTranslation: level >= 5
    )
  }

  public static func countKnown(_ records: [Int: ByHeartRecord]) -> Int {
    records.values.filter { $0.level == maxLevel }.count
  }
}
