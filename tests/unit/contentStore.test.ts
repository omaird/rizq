import { describe, expect, it } from 'vitest';
import {
  CHECK_INTERVAL_MS,
  CONTENT_CACHE_KEY,
  chooseAction,
  getBundled,
  getContent,
  shouldCheck,
  type RawContent,
} from '@/lib/contentStore';
import { memoryStore } from '@/lib/localStore';
import { selectDuas, selectCategories } from '@/hooks/useDuas';
import {
  selectFeaturedJourneys,
  selectJourneyWithDuas,
  selectJourneys,
  selectJourneysWithDuas,
} from '@/hooks/useJourneys';

describe('chooseAction', () => {
  it('fetches only when remote is higher than both bundle and cache', () => {
    expect(chooseAction(1, 0, 2)).toBe('fetch');
    expect(chooseAction(1, 3, 4)).toBe('fetch');
    expect(chooseAction(1, 0, 1)).toBe('keep');
    expect(chooseAction(2, 0, 1)).toBe('keep'); // bundle newer than Firestore
    expect(chooseAction(1, 3, 3)).toBe('keep');
    expect(chooseAction(1, 3, 2)).toBe('keep');
    expect(chooseAction(1, 0, 0)).toBe('keep'); // meta/content missing
  });
});

describe('shouldCheck', () => {
  const now = 1_000_000_000_000;
  it('checks when never checked', () => {
    expect(shouldCheck(now, null)).toBe(true);
  });
  it('waits 6 hours between checks', () => {
    expect(shouldCheck(now, now)).toBe(false);
    expect(shouldCheck(now, now - (5 * 60 + 59) * 60 * 1000)).toBe(false);
    expect(shouldCheck(now, now - CHECK_INTERVAL_MS)).toBe(false);
    expect(shouldCheck(now, now - (6 * 60 + 1) * 60 * 1000)).toBe(true);
  });
});

describe('getContent', () => {
  const bundle = getBundled();

  it('uses the bundle when nothing is cached', () => {
    expect(getContent(memoryStore(), bundle)).toBe(bundle);
  });

  it('prefers a newer cached copy', () => {
    const store = memoryStore();
    const newer: RawContent = { ...bundle, version: bundle.version + 1, duas: bundle.duas.slice(0, 2) };
    store.setItem(CONTENT_CACHE_KEY, JSON.stringify(newer));
    expect(getContent(store, bundle).version).toBe(bundle.version + 1);
    expect(getContent(store, bundle).duas).toHaveLength(2);
  });

  it('ignores a cached copy that is not newer', () => {
    const store = memoryStore();
    store.setItem(CONTENT_CACHE_KEY, JSON.stringify({ ...bundle, duas: [] }));
    expect(getContent(store, bundle)).toBe(bundle);
  });

  it('ignores corrupt or wrong-shaped cache', () => {
    const store = memoryStore();
    store.setItem(CONTENT_CACHE_KEY, '{not json');
    expect(getContent(store, bundle)).toBe(bundle);
    store.setItem(CONTENT_CACHE_KEY, JSON.stringify({ version: 99 }));
    expect(getContent(store, bundle)).toBe(bundle);
  });
});

describe('bundled content selectors', () => {
  const content = getBundled();

  it('maps every dua in id order with its category slug', () => {
    const duas = selectDuas(content);
    expect(duas).toHaveLength(16);
    expect(duas.map((d) => Number(d.id))).toEqual([...duas.map((d) => Number(d.id))].sort((a, b) => a - b));
    expect(duas.every((d) => d.arabic.length > 0)).toBe(true);
    // The content review fields come through the mapper.
    expect(duas.every((d) => Array.isArray(d.words) && d.words.length > 0)).toBe(true);
    expect(duas[0].words?.[0]).toHaveProperty('ar');
    expect(duas.every((d) => typeof d.reviewStatus === 'string')).toBe(true);
    expect(selectCategories(content)).toHaveLength(5);
  });

  it('sorts journeys featured first, then sortOrder, then name', () => {
    const journeys = selectJourneys(content);
    expect(journeys).toHaveLength(6);
    const firstNonFeatured = journeys.findIndex((j) => !j.isFeatured);
    if (firstNonFeatured >= 0) {
      expect(journeys.slice(firstNonFeatured).every((j) => !j.isFeatured)).toBe(true);
    }
    expect(selectFeaturedJourneys(content).every((j) => j.isFeatured)).toBe(true);
  });

  it('joins journey duas in memory, ordered by sortOrder', () => {
    const j = selectJourneyWithDuas(content, (x) => x.id === 2);
    const expected = content.journeyDuas
      .filter((r) => r.journeyId === 2)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((r) => r.duaId);
    expect(expected.length).toBeGreaterThan(0);
    expect(j?.duas.map((d) => d.duaId)).toEqual(expected);
    const bySlug = selectJourneyWithDuas(content, (x) => x.slug === j?.slug);
    expect(bySlug?.id).toBe(2);
    expect(selectJourneyWithDuas(content, () => false)).toBeNull();
  });

  it('returns several journeys with their duas', () => {
    const many = selectJourneysWithDuas(content, [4, 1, 999]);
    expect(many.map((j) => j.id).sort()).toEqual([1, 4]);
    expect(many.find((j) => j.id === 1)?.duas).toHaveLength(
      content.journeyDuas.filter((r) => r.journeyId === 1).length,
    );
  });
});
