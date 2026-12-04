// Unit tests for the streak and "today" rules (src/lib/streak.ts).
// Run with `npm run test:unit`. The script pins TZ=America/Los_Angeles
// (west of UTC), which is where the old UTC helpers gave the wrong day.
import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import {
  getDisplayStreak,
  getLocalDay,
  getLocalToday,
  getLocalYesterday,
  getNextStreak,
  parseStoredDay,
} from '../../src/lib/streak';

// Local wall-clock time in the test time zone.
const local = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min);

describe('test time zone', () => {
  it('is west of UTC, so the midnight tests mean something', () => {
    expect(local(2026, 12, 3).getTimezoneOffset()).toBeGreaterThan(0);
  });
});

describe('local day helpers', () => {
  it('uses the local day, not the UTC day, late in the evening', () => {
    // 21:30 on Dec 3 in Los Angeles is already Dec 4 in UTC.
    const now = local(2026, 12, 3, 21, 30);
    expect(now.toISOString().slice(0, 10)).toBe('2026-12-04');
    expect(getLocalToday(now)).toBe('2026-12-03');
    expect(getLocalYesterday(now)).toBe('2026-12-02');
  });

  it('changes day at local midnight', () => {
    expect(getLocalToday(local(2026, 12, 3, 23, 59))).toBe('2026-12-03');
    expect(getLocalToday(local(2026, 12, 4, 0, 0))).toBe('2026-12-04');
    expect(getLocalYesterday(local(2026, 12, 4, 0, 0))).toBe('2026-12-03');
  });

  it('crosses month and year ends', () => {
    expect(getLocalYesterday(local(2027, 1, 1))).toBe('2026-12-31');
    expect(getLocalDay(-6, local(2026, 3, 3))).toBe('2026-02-25');
  });

  it('is right across a clock change (23-hour day)', () => {
    // US clocks go forward on 2026-03-08. Half past midnight on the 9th
    // minus 24 hours is still the 9th's "yesterday", not two days back.
    expect(getLocalYesterday(local(2026, 3, 9, 0, 30))).toBe('2026-03-08');
    expect(getLocalYesterday(local(2026, 3, 8, 23, 30))).toBe('2026-03-07');
  });
});

describe('parseStoredDay', () => {
  it('reads the contract shape (string)', () => {
    expect(parseStoredDay('2026-12-03')).toBe('2026-12-03');
  });

  it('reads a longer ISO string by its date part', () => {
    expect(parseStoredDay('2026-12-03T23:10:00.000Z')).toBe('2026-12-03');
  });

  it('reads the old iOS shape (Timestamp) as the local day', () => {
    const lateEvening = Timestamp.fromDate(local(2026, 12, 3, 21, 30));
    expect(parseStoredDay(lateEvening)).toBe('2026-12-03');
  });

  it('reads a Timestamp that lost its prototype', () => {
    const seconds = Math.floor(local(2026, 12, 3, 21, 30).getTime() / 1000);
    expect(parseStoredDay({ seconds, nanoseconds: 0 })).toBe('2026-12-03');
  });

  it('reads a Date', () => {
    expect(parseStoredDay(local(2026, 12, 3, 0, 5))).toBe('2026-12-03');
  });

  it('returns null for missing or unreadable values', () => {
    expect(parseStoredDay(null)).toBeNull();
    expect(parseStoredDay(undefined)).toBeNull();
    expect(parseStoredDay('')).toBeNull();
    expect(parseStoredDay('yesterday')).toBeNull();
    expect(parseStoredDay(20261203)).toBeNull();
    expect(parseStoredDay({})).toBeNull();
    expect(parseStoredDay(new Date(NaN))).toBeNull();
  });
});

describe('getDisplayStreak (streak to show)', () => {
  const now = local(2026, 12, 3, 9, 0);

  it('same day: shows the stored streak', () => {
    expect(getDisplayStreak(5, '2026-12-03', now)).toBe(5);
  });

  it('next day: still shows the stored streak', () => {
    expect(getDisplayStreak(5, '2026-12-02', now)).toBe(5);
  });

  it('gap of two days: shows 0', () => {
    expect(getDisplayStreak(5, '2026-12-01', now)).toBe(0);
  });

  it('missing date: shows 0', () => {
    expect(getDisplayStreak(5, null, now)).toBe(0);
    expect(getDisplayStreak(5, undefined, now)).toBe(0);
  });

  it('old Timestamp shape', () => {
    expect(getDisplayStreak(5, Timestamp.fromDate(local(2026, 12, 2, 22, 0)), now)).toBe(5);
    expect(getDisplayStreak(5, Timestamp.fromDate(local(2026, 12, 1, 22, 0)), now)).toBe(0);
  });

  it('old string shape (web wrote the UTC day, which can be one day ahead)', () => {
    expect(getDisplayStreak(5, '2026-12-04', now)).toBe(5);
  });

  it('day change at local midnight, west of UTC', () => {
    // Practised on Dec 1. Still shown all of Dec 2, gone at 00:00 on Dec 3.
    expect(getDisplayStreak(5, '2026-12-01', local(2026, 12, 2, 23, 59))).toBe(5);
    expect(getDisplayStreak(5, '2026-12-01', local(2026, 12, 3, 0, 0))).toBe(0);
  });

  it('never shows a negative or broken number', () => {
    expect(getDisplayStreak(-3, '2026-12-03', now)).toBe(0);
    expect(getDisplayStreak(Number.NaN, '2026-12-03', now)).toBe(0);
  });
});

describe('getNextStreak (streak after a completion)', () => {
  const now = local(2026, 12, 3, 9, 0);

  it('same day: no change', () => {
    expect(getNextStreak(5, '2026-12-03', now)).toBe(5);
  });

  it('same day with a stored 0: at least 1', () => {
    expect(getNextStreak(0, '2026-12-03', now)).toBe(1);
  });

  it('next day: plus one', () => {
    expect(getNextStreak(5, '2026-12-02', now)).toBe(6);
  });

  it('gap of two days: back to 1', () => {
    expect(getNextStreak(5, '2026-12-01', now)).toBe(1);
  });

  it('missing date: 1', () => {
    expect(getNextStreak(0, null, now)).toBe(1);
    expect(getNextStreak(5, undefined, now)).toBe(1);
  });

  it('old Timestamp shape: an evening practice yesterday counts as yesterday', () => {
    // 21:30 local on Dec 2 is Dec 3 in UTC. The old code lost this streak.
    const iosValue = Timestamp.fromDate(local(2026, 12, 2, 21, 30));
    expect(getNextStreak(5, iosValue, now)).toBe(6);
  });

  it('old string shape', () => {
    expect(getNextStreak(5, '2026-12-02', now)).toBe(6);
    // Old web UTC day that is ahead of the local day: treat as "today".
    expect(getNextStreak(5, '2026-12-04', now)).toBe(5);
  });

  it('day change at local midnight, west of UTC', () => {
    // Practise at 23:59, then again at 00:01: two local days, streak grows once.
    const first = getNextStreak(5, '2026-12-02', local(2026, 12, 3, 23, 59));
    expect(first).toBe(6);
    const second = getNextStreak(first, getLocalToday(local(2026, 12, 3, 23, 59)), local(2026, 12, 4, 0, 1));
    expect(second).toBe(7);
    // And a third time the same local day does not grow it again.
    expect(getNextStreak(second, '2026-12-04', local(2026, 12, 4, 18, 0))).toBe(7);
  });
});
