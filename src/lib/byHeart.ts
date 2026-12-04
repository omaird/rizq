/**
 * The By Heart memory rule (levels 0 to 5, a next-review day).
 * See .agents/plans/by-heart-and-meanings.md, "The spaced-repetition rule".
 *
 * Pure: `now` is a parameter, days come from src/lib/streak.ts.
 * The iOS twin is RIZQ-iOS/RIZQKit/Models/ByHeartRule.swift. Keep the two in
 * step: both pass the same scenario table.
 */
import { getLocalDay, getLocalToday } from "@/lib/streak";

export type ByHeartLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface ByHeartRecord {
  level: ByHeartLevel;
  /** Local day `YYYY-MM-DD` of the next review, or null for "due now". */
  nextReview: string | null;
  /** Local day of the last level change, or null. */
  ratedDay: string | null;
}

export type ByHeartRating = "knew" | "show";
export type RatingOutcome = "promoted" | "maintained" | "not-due" | "stepped-back" | "unchanged";

/** Days to wait after reaching each level. */
export const INTERVAL_DAYS = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 14 } as const;
/** Days to wait after a successful review at level 5. */
export const MAINTENANCE_DAYS = 30;
export const MAX_LEVEL: ByHeartLevel = 5;

export const EMPTY_RECORD: ByHeartRecord = { level: 0, nextReview: null, ratedDay: null };

export function isDue(record: ByHeartRecord, today: string): boolean {
  return record.nextReview === null || today >= record.nextReview;
}

export function applyRating(
  record: ByHeartRecord,
  rating: ByHeartRating,
  now: Date = new Date(),
): { record: ByHeartRecord; outcome: RatingOutcome } {
  const today = getLocalToday(now);

  if (rating === "knew") {
    if (!isDue(record, today)) return { record, outcome: "not-due" };
    if (record.level >= MAX_LEVEL) {
      return {
        record: { level: MAX_LEVEL, nextReview: getLocalDay(MAINTENANCE_DAYS, now), ratedDay: today },
        outcome: "maintained",
      };
    }
    const level = (record.level + 1) as Exclude<ByHeartLevel, 0>;
    return {
      record: { level, nextReview: getLocalDay(INTERVAL_DAYS[level], now), ratedDay: today },
      outcome: "promoted",
    };
  }

  // "Show me": one step back, at most one change per local day.
  if (record.level === 0 || record.ratedDay === today) {
    return { record, outcome: "unchanged" };
  }
  return {
    record: {
      level: (record.level - 1) as ByHeartLevel,
      nextReview: getLocalDay(1, now),
      ratedDay: today,
    },
    outcome: "stepped-back",
  };
}

export interface ByHeartVisibility {
  arabicShare: number;
  hideTransliteration: boolean;
  hideTranslation: boolean;
}

export function visibilityFor(level: ByHeartLevel): ByHeartVisibility {
  const shares = [0, 0.25, 0.5, 0.75, 1, 1];
  return {
    arabicShare: shares[level],
    hideTransliteration: level >= 3,
    hideTranslation: level >= 5,
  };
}

export function countKnown(records: Record<string, ByHeartRecord>): number {
  return Object.values(records).filter((r) => r.level === MAX_LEVEL).length;
}

export function isByHeartLevel(value: unknown): value is ByHeartLevel {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 5;
}

/** "Monday" for a `YYYY-MM-DD` local day. */
export function weekdayName(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long" });
}
