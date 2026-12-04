import { describe, expect, it } from 'vitest';
import { memoryStore } from '@/lib/localStore';
import { LEGACY_HABITS_KEY, fromDoc, readLegacyRoutine, toDoc } from '@/lib/routines';
import { mergeActivities } from '@/hooks/useActivity';

describe('routine mapping', () => {
  it('maps web string IDs to the shared integer shape and back', () => {
    const d = toDoc({
      activeJourneyIds: ['2', '2', 'x', '5'],
      customHabits: [
        { id: 'a', duaId: '7', timeSlot: 'morning', sortOrder: 0, addedAt: '2026-12-01T00:00:00.000Z', source: 'custom' },
        { id: 'b', duaId: '7', timeSlot: 'evening', sortOrder: 1, addedAt: '', source: 'custom' },
      ],
    });
    expect(d.activeJourneyIds).toEqual([2, 5]);
    expect(d.customHabits).toHaveLength(1);
    expect(d.customHabits[0]).toMatchObject({ id: 'a', duaId: 7, timeSlot: 'morning' });
    const back = fromDoc(d);
    expect(back.activeJourneyIds).toEqual(['2', '5']);
    expect(back.customHabits[0].duaId).toBe('7');
  });

  it('reads an iOS-written doc and ignores bad entries', () => {
    const r = fromDoc({
      activeJourneyIds: [1, 3],
      customHabits: [
        { id: 'x', duaId: 4, timeSlot: 'anytime', sortOrder: 0, addedAt: '2026-12-01T10:00:00Z' },
        // @ts-expect-error: bad data from an old client
        { id: 'y', duaId: 'nope', timeSlot: 'later', sortOrder: 1, addedAt: '' },
      ],
    });
    expect(r.activeJourneyIds).toEqual(['1', '3']);
    expect(r.customHabits).toHaveLength(1);
  });

  it('reads the old single-journey local shape', () => {
    const store = memoryStore();
    store.setItem(LEGACY_HABITS_KEY, JSON.stringify({ activeJourneyId: '4', customHabits: [] }));
    expect(readLegacyRoutine(store)?.activeJourneyIds).toEqual(['4']);
    store.setItem(LEGACY_HABITS_KEY, JSON.stringify({ activeJourneyIds: [], customHabits: [] }));
    expect(readLegacyRoutine(store)).toBeNull();
  });
});

describe('mergeActivities', () => {
  it('adds device items once and does not double-count a dua the server has', () => {
    const merged = mergeActivities(
      [{ date: '2026-12-03', completed: true, duasCompleted: ['1'], xpEarned: 10 }],
      [
        { date: '2026-12-03', duaId: 1, xp: 10 },
        { date: '2026-12-03', duaId: 2, xp: 15 },
        { date: '2026-12-02', duaId: 3, xp: 20 },
      ],
      { date: '2026-12-03', duaIds: [1, 2, 4] },
    );
    expect(merged[0]).toEqual({ date: '2026-12-03', completed: true, duasCompleted: ['1', '2', '4'], xpEarned: 25 });
    expect(merged[1]).toMatchObject({ date: '2026-12-02', xpEarned: 20 });
  });
});
