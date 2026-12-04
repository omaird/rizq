// Unit tests for the By Heart memory rule (src/lib/byHeart.ts) and its local
// store (src/lib/byHeartStore.ts). `npm run test:unit` pins
// TZ=America/Los_Angeles. The iOS twin is RIZQ-iOS/RIZQTests/ByHeartRuleTests.swift
// and runs the same scenario table.
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_RECORD,
  applyRating,
  countKnown,
  visibilityFor,
  type ByHeartRecord,
} from '@/lib/byHeart';
import { byHeartStorageKey, clearByHeart, loadByHeart, saveByHeartRecord } from '@/lib/byHeartStore';
import { tokenizeArabic } from '@/lib/arabicWords';
import { BY_HEART_PROOF_DUA_ID } from '@/components/byheart/proofFixture';

// 2026-12-04, 9:00 local time.
const day = (offset: number, hour = 9) => new Date(2026, 11, 4 + offset, hour);

describe('applyRating', () => {
  it('"I knew it" on a fresh dua promotes to level 1, next review tomorrow', () => {
    expect(applyRating(EMPTY_RECORD, 'knew', day(0))).toEqual({
      record: { level: 1, nextReview: '2026-12-05', ratedDay: '2026-12-04' },
      outcome: 'promoted',
    });
  });

  it('five "I knew it" taps on one day move level 0 to 1 only', () => {
    let record = EMPTY_RECORD;
    const outcomes: string[] = [];
    for (let i = 0; i < 5; i++) {
      const result = applyRating(record, 'knew', day(0, 9 + i));
      record = result.record;
      outcomes.push(result.outcome);
    }
    expect(record.level).toBe(1);
    expect(outcomes).toEqual(['promoted', 'not-due', 'not-due', 'not-due', 'not-due']);
  });

  it('the schedule on days 0, 1, 3, 7, 14 reaches level 5', () => {
    let record = EMPTY_RECORD;
    const nexts: Array<string | null> = [];
    for (const offset of [0, 1, 3, 7, 14]) {
      const result = applyRating(record, 'knew', day(offset));
      expect(result.outcome).toBe('promoted');
      record = result.record;
      nexts.push(record.nextReview);
    }
    expect(record.level).toBe(5);
    expect(nexts).toEqual(['2026-12-05', '2026-12-07', '2026-12-11', '2026-12-18', '2027-01-01']);
    expect(countKnown({ '3': record, '9': EMPTY_RECORD })).toBe(1);
  });

  it('level 5, due, "I knew it" keeps level 5 and waits 30 days', () => {
    const known: ByHeartRecord = { level: 5, nextReview: '2026-12-04', ratedDay: '2026-11-20' };
    expect(applyRating(known, 'knew', day(0))).toEqual({
      record: { level: 5, nextReview: '2027-01-03', ratedDay: '2026-12-04' },
      outcome: 'maintained',
    });
  });

  it('"Show me" steps back one level once per day', () => {
    const l3: ByHeartRecord = { level: 3, nextReview: '2026-12-08', ratedDay: '2026-12-01' };
    const first = applyRating(l3, 'show', day(0));
    expect(first).toEqual({
      record: { level: 2, nextReview: '2026-12-05', ratedDay: '2026-12-04' },
      outcome: 'stepped-back',
    });
    expect(applyRating(first.record, 'show', day(0, 18))).toEqual({ record: first.record, outcome: 'unchanged' });
    // "I knew it" after a same-day "Show me" is not due (next review is tomorrow).
    expect(applyRating(first.record, 'knew', day(0, 19)).outcome).toBe('not-due');
  });

  it('"Show me" at level 0 changes nothing', () => {
    expect(applyRating(EMPTY_RECORD, 'show', day(0))).toEqual({ record: EMPTY_RECORD, outcome: 'unchanged' });
  });

  it('an overdue review carries no penalty', () => {
    const l2: ByHeartRecord = { level: 2, nextReview: '2026-11-14', ratedDay: '2026-11-12' };
    expect(applyRating(l2, 'knew', day(0))).toEqual({
      record: { level: 3, nextReview: '2026-12-08', ratedDay: '2026-12-04' },
      outcome: 'promoted',
    });
  });

  it('adds one calendar day across the DST change (2026-03-08)', () => {
    expect(applyRating(EMPTY_RECORD, 'knew', new Date(2026, 2, 7, 23, 30)).record.nextReview).toBe('2026-03-08');
    expect(applyRating(EMPTY_RECORD, 'knew', new Date(2026, 2, 8, 0, 30)).record.nextReview).toBe('2026-03-09');
  });
});

describe('visibilityFor', () => {
  it('hides transliteration from level 3 and translation at level 5', () => {
    expect([0, 1, 2, 3, 4, 5].map((l) => visibilityFor(l as 0).hideTransliteration)).toEqual([
      false, false, false, true, true, true,
    ]);
    expect([0, 1, 2, 3, 4, 5].map((l) => visibilityFor(l as 0).hideTranslation)).toEqual([
      false, false, false, false, false, true,
    ]);
  });
});

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe('byHeartStore', () => {
  it('saves per user under rizq_by_heart_<uid> and loads it back', () => {
    const storage = fakeStorage();
    const record: ByHeartRecord = { level: 2, nextReview: '2026-12-06', ratedDay: '2026-12-04' };
    saveByHeartRecord('alice', '3', record, storage);
    expect([...storage.map.keys()]).toEqual(['rizq_by_heart_alice']);
    expect(loadByHeart('alice', storage)).toEqual({ '3': record });
    expect(loadByHeart('bob', storage)).toEqual({});
  });

  it('loads corrupt JSON as empty, and drops bad entries', () => {
    const storage = fakeStorage();
    storage.setItem(byHeartStorageKey('a'), '{not json');
    expect(loadByHeart('a', storage)).toEqual({});
    storage.setItem(
      byHeartStorageKey('a'),
      JSON.stringify({ version: 1, duas: { '1': { level: 9, nextReview: null, ratedDay: null }, '2': { level: 1, nextReview: 'soon', ratedDay: null }, '3': { level: 1, nextReview: null, ratedDay: null } } }),
    );
    expect(loadByHeart('a', storage)).toEqual({ '3': { level: 1, nextReview: null, ratedDay: null } });
  });

  it('clears the key', () => {
    const storage = fakeStorage();
    saveByHeartRecord('a', '3', EMPTY_RECORD, storage);
    clearByHeart('a', storage);
    expect(storage.map.size).toBe(0);
  });
});

describe('proof dua content', () => {
  it('the bundled proof dua has words that line up with the splitter', () => {
    const require = createRequire(import.meta.url);
    const { duas } = require('../../src/data/content.generated.json');
    const dua = duas.find((d: { id: number }) => d.id === BY_HEART_PROOF_DUA_ID);
    expect(dua.words.length).toBe(9);
    expect(tokenizeArabic(dua.arabicText).map((t) => t.core)).toEqual(dua.words.map((w: { ar: string }) => w.ar));
  });
});
