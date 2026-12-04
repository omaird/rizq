import { describe, expect, it } from 'vitest';
import { memoryStore } from '@/lib/localStore';
import { PAUSE_MS, clearPause, isPaused, isPermissionError, isQuotaError, pause } from '@/lib/quotaGuard';

describe('quota guard', () => {
  it('recognises the quota error', () => {
    expect(isQuotaError({ code: 'resource-exhausted' })).toBe(true);
    expect(isQuotaError({ code: 'unavailable' })).toBe(false);
    expect(isQuotaError(new Error('x'))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
    expect(isPermissionError({ code: 'permission-denied' })).toBe(true);
  });

  it('pauses for 30 minutes', () => {
    const store = memoryStore();
    const now = 1_000_000;
    expect(isPaused(now, store)).toBe(false);
    pause(now, store);
    expect(isPaused(now + 1, store)).toBe(true);
    expect(isPaused(now + PAUSE_MS - 1, store)).toBe(true);
    expect(isPaused(now + PAUSE_MS, store)).toBe(false);
    pause(now, store);
    clearPause(store);
    expect(isPaused(now, store)).toBe(false);
  });

  it('treats a corrupt value as not paused', () => {
    const store = memoryStore();
    store.setItem('rizq_cloud_paused_until', 'nonsense');
    expect(isPaused(0, store)).toBe(false);
  });
});
