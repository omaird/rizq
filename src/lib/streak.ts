/**
 * The streak and "today" rules for user data. See docs/DATA-CONTRACT.md.
 *
 * A "day" is always the user's LOCAL calendar day, written `YYYY-MM-DD`.
 * Everything here is pure: no Firestore, no React, and `now` is a parameter,
 * so the rules can be unit tested (tests/unit/streak.test.ts).
 *
 * The iOS twin of this file is RIZQ-iOS/RIZQKit/Models/StreakRule.swift.
 * Keep the two in step.
 */

const DAY_STRING = /^(\d{4})-(\d{2})-(\d{2})/;

const pad = (n: number) => String(n).padStart(2, "0");

/** The local calendar day of `date` as `YYYY-MM-DD`. */
export function toLocalDayString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The local day `offset` days away from `now` (negative = the past).
 * Uses calendar arithmetic, not "minus 24 hours", so it is right on the two
 * days a year when a local day is 23 or 25 hours long.
 */
export function getLocalDay(offset = 0, now: Date = new Date()): string {
  return toLocalDayString(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset),
  );
}

export const getLocalToday = (now: Date = new Date()): string => getLocalDay(0, now);

export const getLocalYesterday = (now: Date = new Date()): string => getLocalDay(-1, now);

/**
 * Read a stored day tolerantly. Accepts every shape that exists in Firestore:
 *  - `YYYY-MM-DD` string (the contract; also old web data, which was UTC)
 *  - a longer ISO string (the date part is kept as written)
 *  - a Firestore `Timestamp` (old iOS data) or anything with `toDate()`
 *  - a plain `{ seconds }` object (a Timestamp that lost its prototype)
 *  - a `Date`
 * Instants are turned into the LOCAL day. Anything else is `null`.
 */
export function parseStoredDay(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") {
    const match = DAY_STRING.exec(value);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : toLocalDayString(value);
  }
  if (typeof value === "object") {
    const maybe = value as { toDate?: unknown; seconds?: unknown };
    if (typeof maybe.toDate === "function") {
      return parseStoredDay((maybe.toDate as () => unknown).call(value));
    }
    if (typeof maybe.seconds === "number") {
      return parseStoredDay(new Date(maybe.seconds * 1000));
    }
  }
  return null;
}

/**
 * The streak to SHOW. The stored number is only true if the user was active
 * today or yesterday. Older than that (or no date at all) means the streak is
 * broken, so show 0. Nothing is written: the stored number is corrected by the
 * next completion (see `getNextStreak`).
 */
export function getDisplayStreak(
  storedStreak: number,
  lastActiveDate: unknown,
  now: Date = new Date(),
): number {
  const lastActiveDay = parseStoredDay(lastActiveDate);
  if (lastActiveDay === null) return 0;
  const streak = Math.max(0, Math.floor(storedStreak) || 0);
  if (lastActiveDay === getLocalToday(now) || lastActiveDay === getLocalYesterday(now)) {
    return streak;
  }
  // A day in the future (clock change, or travel west after a late practice)
  // is not a missed day. Keep the streak.
  if (lastActiveDay > getLocalToday(now)) return streak;
  return 0;
}

/**
 * The streak to STORE after a completion right now.
 *  - already active today: no change (but never below 1)
 *  - last active yesterday: plus one
 *  - anything else (a gap, no date, unreadable date): start again at 1
 */
export function getNextStreak(
  storedStreak: number,
  lastActiveDate: unknown,
  now: Date = new Date(),
): number {
  const lastActiveDay = parseStoredDay(lastActiveDate);
  const streak = Math.max(0, Math.floor(storedStreak) || 0);
  if (lastActiveDay !== null) {
    const today = getLocalToday(now);
    if (lastActiveDay >= today) return Math.max(streak, 1);
    if (lastActiveDay === getLocalYesterday(now)) return streak + 1;
  }
  return 1;
}
