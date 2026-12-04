import Foundation

/// The streak and "today" rules for user data. See `docs/DATA-CONTRACT.md`.
///
/// A "day" is always the user's LOCAL calendar day, written `yyyy-MM-dd`.
/// Everything here is pure: no Firestore, and `now` and `calendar` are
/// parameters, so the rules can be unit tested (`StreakRuleTests`).
///
/// The web twin of this file is `src/lib/streak.ts`. Keep the two in step.
public enum StreakRule {

  // MARK: - Day strings

  /// The calendar day of `date` as `yyyy-MM-dd`, in `calendar`'s time zone.
  public static func dayString(from date: Date, calendar: Calendar = .current) -> String {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }

  /// The day `offset` days away from `now` (negative = the past).
  /// Uses calendar arithmetic, not "minus 24 hours", so it is right on the
  /// two days a year when a local day is 23 or 25 hours long.
  public static func dayString(offset: Int, from now: Date, calendar: Calendar = .current) -> String {
    let shifted = calendar.date(byAdding: .day, value: offset, to: calendar.startOfDay(for: now)) ?? now
    return dayString(from: shifted, calendar: calendar)
  }

  /// Read a stored `yyyy-MM-dd` string (a longer ISO string is cut to its date
  /// part). Returns `nil` if it is not a real date.
  public static func normalizedDayString(_ raw: String) -> String? {
    let head = raw.prefix(10)
    let pieces = head.split(separator: "-", omittingEmptySubsequences: false)
    guard head.count == 10, pieces.count == 3,
          pieces[0].count == 4, pieces[1].count == 2, pieces[2].count == 2,
          let year = Int(pieces[0]), let month = Int(pieces[1]), let day = Int(pieces[2]),
          (1...12).contains(month), (1...31).contains(day), year > 0
    else { return nil }
    return String(format: "%04d-%02d-%02d", year, month, day)
  }

  /// Turn a day string into a `Date` at noon on that day in `calendar`'s time
  /// zone. Noon always exists and never sits on a clock change, so
  /// `dayString(from:)` gives the same string back.
  public static func date(fromDayString raw: String, calendar: Calendar = .current) -> Date? {
    guard let day = normalizedDayString(raw) else { return nil }
    let pieces = day.split(separator: "-").compactMap { Int($0) }
    var parts = DateComponents()
    parts.year = pieces[0]
    parts.month = pieces[1]
    parts.day = pieces[2]
    parts.hour = 12
    return calendar.date(from: parts)
  }

  // MARK: - Stored value

  /// Read the stored `lastActiveDate` tolerantly. Pass whichever shape the
  /// document holds:
  ///  - `string`: the contract shape (also old web data, which was the UTC day)
  ///  - `instant`: the old iOS shape (a Firestore `Timestamp`'s `dateValue()`)
  /// Returns a `Date` inside the right local day, or `nil` if there is none.
  public static func lastActiveDate(
    string: String?,
    instant: Date?,
    calendar: Calendar = .current
  ) -> Date? {
    if let string, let date = date(fromDayString: string, calendar: calendar) {
      return date
    }
    return instant
  }

  // MARK: - The rules

  /// The streak to SHOW. The stored number is only true if the user was active
  /// today or yesterday. Older than that (or no date) means the streak is
  /// broken, so show 0. Nothing is written: the stored number is corrected by
  /// the next completion (see `nextStreak`).
  public static func displayStreak(
    stored: Int,
    lastActive: Date?,
    now: Date,
    calendar: Calendar = .current
  ) -> Int {
    guard let lastActive else { return 0 }
    let streak = max(0, stored)
    let lastDay = dayString(from: lastActive, calendar: calendar)
    let yesterday = dayString(offset: -1, from: now, calendar: calendar)
    // `>=` also keeps a day in the future (clock change, travel west after a
    // late practice, old web UTC data). That is not a missed day.
    return lastDay >= yesterday ? streak : 0
  }

  /// The streak to STORE after a completion right now.
  ///  - already active today: no change (but never below 1)
  ///  - last active yesterday: plus one
  ///  - anything else (a gap, no date): start again at 1
  public static func nextStreak(
    stored: Int,
    lastActive: Date?,
    now: Date,
    calendar: Calendar = .current
  ) -> Int {
    guard let lastActive else { return 1 }
    let streak = max(0, stored)
    let lastDay = dayString(from: lastActive, calendar: calendar)
    if lastDay >= dayString(from: now, calendar: calendar) { return max(streak, 1) }
    if lastDay == dayString(offset: -1, from: now, calendar: calendar) { return streak + 1 }
    return 1
  }
}

// MARK: - UserProfile

public extension UserProfile {
  /// The streak to show for this profile right now. Use this, not `streak`,
  /// anywhere a streak is displayed.
  func currentStreak(now: Date = Date(), calendar: Calendar = .current) -> Int {
    StreakRule.displayStreak(stored: streak, lastActive: lastActiveDate, now: now, calendar: calendar)
  }
}
