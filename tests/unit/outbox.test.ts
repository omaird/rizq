// Unit tests for the completion outbox (src/lib/outbox.ts, src/lib/outboxPayload.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const commit = vi.fn();
vi.mock('@/lib/firebase', () => ({ getDb: () => ({}) }));
vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    writeBatch: () => ({ commit }),
  };
});
vi.mock('@/lib/outboxPayload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/outboxPayload')>();
  return { ...actual, addOutboxWrites: vi.fn() };
});

import { memoryStore } from '@/lib/localStore';
import {
  clearOutbox,
  enqueue,
  flush,
  getItems,
  getUnsentItems,
  isBlocked,
  localDoneToday,
  reconcileOnStart,
  setOutboxProfile,
  setOutboxStore,
} from '@/lib/outbox';
import {
  addOutboxWrites,
  applyItems,
  calculateLevel,
  coalesce,
  takeBatch,
  type OutboxItem,
} from '@/lib/outboxPayload';
import { clearPause, isPaused } from '@/lib/quotaGuard';
import { getLocalToday } from '@/lib/streak';

const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const profile = { totalXp: 0, level: 1, streak: 0, lastActiveDate: null as string | null };

const item = (over: Partial<OutboxItem>): OutboxItem => ({
  id: Math.random().toString(),
  date: '2026-12-03',
  duaId: 1,
  xp: 10,
  at: local(2026, 12, 3).getTime(),
  ...over,
});

beforeEach(() => {
  setOutboxStore(memoryStore());
  setOutboxProfile('u1', profile);
  clearPause();
  commit.mockReset();
  vi.mocked(addOutboxWrites).mockClear();
});

describe('coalesce', () => {
  it('groups per day and per dua and sums XP', () => {
    const c = coalesce([
      item({ date: '2026-12-02', duaId: 1, xp: 10, at: 1 }),
      item({ date: '2026-12-03', duaId: 1, xp: 10, at: 3 }),
      item({ date: '2026-12-03', duaId: 2, xp: 15, at: 2 }),
    ]);
    expect(c.totalXp).toBe(35);
    expect(c.byDate.get('2026-12-03')).toEqual({ duaIds: [1, 2], xp: 25 });
    expect(c.byDate.get('2026-12-02')).toEqual({ duaIds: [1], xp: 10 });
    expect(c.byDua.get(1)).toEqual({ count: 2, lastAt: 3 });
  });
});

describe('takeBatch', () => {
  it('keeps a batch at or under 1,000 XP, oldest first', () => {
    const items = Array.from({ length: 30 }, (_, i) => item({ id: `${i}`, xp: 50, at: i }));
    const batch = takeBatch(items);
    expect(batch).toHaveLength(20);
    expect(batch.reduce((s, i) => s + i.xp, 0)).toBe(1000);
    expect(batch[0].id).toBe('0');
  });
  it('always takes at least one item', () => {
    expect(takeBatch([item({ xp: 5000 })])).toHaveLength(1);
  });
});

describe('applyItems', () => {
  it('adds XP, sets the level, and runs the streak rule per item', () => {
    const next = applyItems({ ...profile, streak: 4, lastActiveDate: '2026-12-01' }, [
      item({ date: '2026-12-02', xp: 60, at: local(2026, 12, 2).getTime() }),
      item({ date: '2026-12-03', xp: 50, at: local(2026, 12, 3).getTime() }),
    ]);
    expect(next.totalXp).toBe(110);
    expect(next.level).toBe(calculateLevel(110));
    expect(next.level).toBe(2);
    expect(next.streak).toBe(6);
    expect(next.lastActiveDate).toBe('2026-12-03');
  });
  it('restarts the streak after a gap', () => {
    const next = applyItems({ ...profile, streak: 9, lastActiveDate: '2026-11-20' }, [item({})]);
    expect(next.streak).toBe(1);
  });
});

describe('enqueue: XP is paid once per dua per day', () => {
  it('queues the first completion and refuses a repeat the same day', () => {
    expect(enqueue('u1', 7, 10)).not.toBeNull();
    expect(enqueue('u1', 7, 10)).toBeNull();
    expect(getItems('u1')).toHaveLength(1);
  });
  it('refuses a dua the server already has for today', () => {
    expect(enqueue('u1', 7, 10, [7])).toBeNull();
  });
  it('still refuses after the item was sent (local record)', async () => {
    enqueue('u1', 7, 10);
    commit.mockResolvedValueOnce(undefined);
    expect(await flush('u1')).toBe('sent');
    expect(getItems('u1')).toHaveLength(0);
    expect(localDoneToday('u1', getLocalToday())).toEqual([7]);
    expect(enqueue('u1', 7, 10)).toBeNull();
  });
  it('allows the same dua again on the next day', () => {
    expect(enqueue('u1', 7, 10, [], local(2026, 12, 3))).not.toBeNull();
    expect(enqueue('u1', 7, 10, [], local(2026, 12, 4))).not.toBeNull();
  });
  it('keeps each user separate', () => {
    enqueue('u1', 7, 10);
    expect(enqueue('u2', 7, 10)).not.toBeNull();
    clearOutbox('u1');
    expect(getItems('u1')).toHaveLength(0);
    expect(getItems('u2')).toHaveLength(1);
  });
});

describe('flush', () => {
  it('sends pending items in one batch and removes them on success', async () => {
    for (const id of [1, 2, 3, 4, 5]) enqueue('u1', id, 10);
    commit.mockResolvedValueOnce(undefined);
    expect(await flush('u1')).toBe('sent');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(vi.mocked(addOutboxWrites).mock.calls[0][3]).toHaveLength(5);
    expect(getItems('u1')).toHaveLength(0);
  });

  it('does not resend items that are already in flight', async () => {
    enqueue('u1', 1, 10);
    let resolve: () => void = () => {};
    commit.mockReturnValueOnce(new Promise<void>((r) => (resolve = r)));
    const first = flush('u1');
    expect(getUnsentItems('u1')).toHaveLength(0);
    enqueue('u1', 2, 10);
    commit.mockResolvedValueOnce(undefined);
    expect(await flush('u1')).toBe('sent');
    expect(vi.mocked(addOutboxWrites).mock.calls[1][3].map((i) => i.duaId)).toEqual([2]);
    resolve();
    await first;
    expect(getItems('u1')).toHaveLength(0);
  });

  it('removes the stamp on failure so the items are retried', async () => {
    enqueue('u1', 1, 10);
    commit.mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'unavailable' }));
    expect(await flush('u1')).toBe('failed');
    expect(getUnsentItems('u1')).toHaveLength(1);
    expect(isPaused()).toBe(false);
  });

  it('pauses cloud calls on a quota refusal', async () => {
    enqueue('u1', 1, 10);
    commit.mockRejectedValueOnce(Object.assign(new Error('quota'), { code: 'resource-exhausted' }));
    expect(await flush('u1')).toBe('failed');
    expect(isPaused()).toBe(true);
    expect(await flush('u1')).toBe('paused');
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('marks the outbox blocked on a rules refusal, and does not loop', async () => {
    enqueue('u1', 1, 10);
    commit.mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'permission-denied' }));
    expect(await flush('u1')).toBe('blocked');
    expect(isBlocked('u1')).toBe(true);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('splits a large backlog into batches under the XP cap', async () => {
    for (let id = 1; id <= 30; id++) enqueue('u1', id, 50);
    commit.mockResolvedValue(undefined);
    expect(await flush('u1')).toBe('sent');
    expect(commit).toHaveBeenCalledTimes(2);
    expect(getItems('u1')).toHaveLength(0);
  });

  it('waits for a profile before sending', async () => {
    setOutboxProfile(null, null);
    enqueue('u1', 1, 10);
    expect(await flush('u1')).toBe('no-profile');
    expect(commit).not.toHaveBeenCalled();
  });
});

describe('reconcileOnStart', () => {
  // Simulate an earlier page life: items stamped with a batch this page did not start.
  const stampEarlier = (batchId: string) => {
    const raw = JSON.parse(store.getItem('rizq_sync_outbox') as string);
    raw.u1.items = raw.u1.items.map((i: OutboxItem) => ({ ...i, batchId }));
    store.setItem('rizq_sync_outbox', JSON.stringify(raw));
  };
  let store = memoryStore();
  beforeEach(() => {
    store = memoryStore();
    setOutboxStore(store);
  });
  const week = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'];

  it('drops an earlier item the server already has', () => {
    enqueue('u1', 1, 10, [], local(2026, 12, 3));
    stampEarlier('old');
    const resend = reconcileOnStart('u1', [{ date: '2026-12-03', duasCompleted: ['1'] }], week);
    expect(resend).toEqual([]);
    expect(getItems('u1')).toHaveLength(0);
  });

  it('un-stamps an earlier item the server never got, and returns it', () => {
    enqueue('u1', 4, 10, [], local(2026, 12, 3));
    stampEarlier('old');
    const resend = reconcileOnStart('u1', [{ date: '2026-12-03', duasCompleted: [1] }], week);
    expect(resend.map((i) => i.duaId)).toEqual([4]);
    expect(getUnsentItems('u1').map((i) => i.duaId)).toEqual([4]);
  });

  it('drops an earlier item older than the week (cannot tell)', () => {
    enqueue('u1', 4, 10, [], local(2026, 11, 1));
    stampEarlier('old');
    expect(reconcileOnStart('u1', [], week)).toEqual([]);
    expect(getItems('u1')).toHaveLength(0);
  });

  it('leaves batches this page started alone', async () => {
    enqueue('u1', 1, 10);
    commit.mockReturnValueOnce(new Promise(() => {})); // never settles
    void flush('u1');
    expect(reconcileOnStart('u1', [], week)).toEqual([]);
    expect(getItems('u1')).toHaveLength(1);
  });
});
