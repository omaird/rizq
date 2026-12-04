import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  enqueue,
  getItems,
  localDoneToday,
  outboxVersion,
  scheduleFlush,
  subscribeOutbox,
} from "@/lib/outbox";
import { getLocalDay, getLocalToday } from "@/lib/streak";
import { useWeekActivity, weekActivityKey, type DailyActivity } from "@/hooks/useWeekActivity";

export type { DailyActivity } from "@/hooks/useWeekActivity";

export interface UserProgress {
  duaId: string;
  completedCount: number;
  lastCompleted: string | null;
}

/**
 * Merge the server's week with what is only on this device (outbox items and
 * today's local "done" record), so a completion shows at once, offline too.
 */
export function mergeActivities(
  server: DailyActivity[],
  local: Array<{ date: string; duaId: number; xp: number }>,
  localToday: { date: string; duaIds: number[] },
): DailyActivity[] {
  const byDate = new Map<string, DailyActivity>();
  for (const a of server) byDate.set(a.date, { ...a, duasCompleted: [...a.duasCompleted] });
  const add = (date: string, duaId: number, xp: number) => {
    const day = byDate.get(date) ?? { date, completed: false, duasCompleted: [], xpEarned: 0 };
    const id = String(duaId);
    // XP is paid once per dua per day, so a dua already in the list is
    // already counted (for example an item the server has acknowledged).
    if (day.duasCompleted.includes(id)) return;
    day.duasCompleted.push(id);
    day.xpEarned += xp;
    day.completed = day.duasCompleted.length > 0;
    byDate.set(date, day);
  };
  for (const item of local) add(item.date, item.duaId, item.xp);
  for (const id of localToday.duaIds) add(localToday.date, id, 0);
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

/**
 * Activity shared by every screen: one week query plus this device's pending
 * completions. Only items not yet acknowledged by the server are added, so
 * nothing is counted twice.
 */
function useMergedActivity() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const week = useWeekActivity();
  const outboxTick = useSyncExternalStore(subscribeOutbox, outboxVersion, outboxVersion);

  const activities = useMemo(() => {
    void outboxTick;
    if (!uid) return [];
    const today = getLocalToday();
    return mergeActivities(week.data ?? [], getItems(uid), {
      date: today,
      duaIds: localDoneToday(uid, today),
    });
  }, [uid, week.data, outboxTick]);

  return { uid, activities, week };
}

// ---------------------------------------------------------------------------
// useDailyActivity
// ---------------------------------------------------------------------------

export function useDailyActivity() {
  const { addXp } = useAuth();
  const queryClient = useQueryClient();
  const { uid, activities, week } = useMergedActivity();

  const getTodayActivity = useCallback((): DailyActivity | null => {
    const today = getLocalToday();
    return activities.find((a) => a.date === today) || null;
  }, [activities]);

  const getWeekActivities = useCallback((): (DailyActivity | null)[] => {
    const result: (DailyActivity | null)[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = getLocalDay(-i);
      result.push(activities.find((a) => a.date === date) || null);
    }
    return result;
  }, [activities]);

  /**
   * Record a completion. Saved on the device at once and sent in the next
   * batch. Pays XP only the first time a dua is completed on a local day.
   * Returns true when XP was added.
   */
  const markDuaCompleted = useCallback(
    async (duaId: string, xpEarned: number): Promise<boolean> => {
      if (!uid) return false;
      const today = getLocalToday();
      const serverToday =
        (week.data ?? []).find((a) => a.date === today)?.duasCompleted.map(Number) ?? [];
      const item = enqueue(uid, Number(duaId), xpEarned, serverToday);
      if (!item) return false;
      // Keep the shared week cache in step, so the completion still shows
      // after the outbox has sent it (the week query is not refetched).
      // Only when the week is really loaded: inventing it here would make the
      // query look successful, and the start-up check would trust it.
      queryClient.setQueryData<DailyActivity[]>(weekActivityKey(uid), (prev) =>
        prev === undefined ? prev : mergeActivities(prev, [item], { date: item.date, duaIds: [] }),
      );
      await addXp(item.xp);
      scheduleFlush(uid);
      return true;
    },
    [uid, week.data, addXp, queryClient],
  );

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: weekActivityKey(uid ?? undefined) });
  }, [queryClient, uid]);

  return {
    activities,
    isLoading: week.isLoading,
    getTodayActivity,
    getWeekActivities,
    markDuaCompleted,
    refetch,
  };
}

// ---------------------------------------------------------------------------
// useUserProgress
// ---------------------------------------------------------------------------

/**
 * "Done today" for each dua, from the same shared activity. No Firestore read:
 * the per-dua lifetime counts in `user_progress` are written by the outbox but
 * no screen reads them in a normal session.
 */
export function useUserProgress() {
  const { activities, week } = useMergedActivity();

  const todayIds = useMemo(() => {
    const today = getLocalToday();
    return new Set(activities.find((a) => a.date === today)?.duasCompleted ?? []);
  }, [activities]);

  const progress = useMemo<UserProgress[]>(() => {
    const today = getLocalToday();
    return [...todayIds].map((duaId) => ({ duaId, completedCount: 1, lastCompleted: today }));
  }, [todayIds]);

  const getDuaProgress = useCallback(
    (duaId: string): UserProgress | null => progress.find((p) => p.duaId === duaId) || null,
    [progress],
  );

  // Kept so call sites do not change: the outbox writes progress.
  const markDuaCompleted = useCallback(async (_duaId: string) => {}, []);

  const hasCompletedToday = useCallback((duaId: string): boolean => todayIds.has(duaId), [todayIds]);

  return {
    progress,
    isLoading: week.isLoading,
    getDuaProgress,
    markDuaCompleted,
    hasCompletedToday,
    refetch: week.refetch,
  };
}
