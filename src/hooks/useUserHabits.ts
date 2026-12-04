import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDuas } from "./useDuas";
import { useJourneysWithDuas } from "./useJourneys";
import { useUserProgress } from "./useActivity";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { getLocalToday } from "@/lib/streak";
import { emptyRoutine, loadRoutine, saveRoutine, type Routine } from "@/lib/routines";
import type {
  UserHabitsStorage,
  UserHabit,
  HabitWithDua,
  GroupedHabits,
  TimeSlot,
  HabitProgress,
} from "@/types/habit";

export const routineQueryKey = (uid: string | null) => ["user_routines", uid] as const;

/**
 * The user's routine (followed journeys + custom habits) and today's habits.
 *
 * The routine lives in Firestore at `user_routines/{uid}` (see
 * src/lib/routines.ts) and is shared by every component through one React
 * Query cache entry, so a change in one place shows everywhere.
 *
 * "Done today" comes from the shared activity (server week + outbox), the same
 * source the practice screens use. There is no second completion record.
 */
export function useUserHabits() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const queryClient = useQueryClient();

  const routineQuery = useQuery({
    queryKey: routineQueryKey(uid),
    queryFn: () => loadRoutine(uid as string),
    enabled: !!uid,
    staleTime: Infinity,
    retry: false,
  });
  const routine: Routine = routineQuery.data ?? emptyRoutine();

  const { hasCompletedToday, progress: todayProgress } = useUserProgress();

  // The old shape, kept for the pages that read `storage`.
  const storage = useMemo<UserHabitsStorage>(
    () => ({
      activeJourneyIds: routine.activeJourneyIds,
      customHabits: routine.customHabits,
      habitCompletions: [
        { date: getLocalToday(), completedDuaIds: todayProgress.map((p) => p.duaId) },
      ],
      lastUpdated: new Date().toISOString(),
    }),
    [routine, todayProgress],
  );

  const change = useCallback(
    (fn: (prev: Routine) => Routine) => {
      if (!uid) return;
      const key = routineQueryKey(uid);
      const prev = queryClient.getQueryData<Routine>(key);
      if (!prev) {
        // Not loaded yet (or unavailable): a whole-doc write now would wipe
        // the routine saved on another device.
        toast({
          title: "Your routine is still loading",
          description: "Please try again in a moment.",
        });
        return;
      }
      const next = fn(prev);
      if (next === prev) return;
      queryClient.setQueryData(key, next);
      void saveRoutine(uid, next);
    },
    [uid, queryClient],
  );

  // Fetch all duas for enrichment
  const {
    data: allDuas = [],
    isLoading: duasLoading,
    isError: duasError,
    error: duasErrorValue,
    refetch: refetchDuas,
  } = useDuas();

  // Fetch all active journeys
  const journeyIds = useMemo(
    () => routine.activeJourneyIds.map((id) => parseInt(id, 10)),
    [routine.activeJourneyIds]
  );
  const {
    data: activeJourneys = [],
    isLoading: journeysLoading,
    isError: journeysError,
    error: journeysErrorValue,
    refetch: refetchJourneys,
  } = useJourneysWithDuas(journeyIds);

  // Today's completed dua IDs (shared activity).
  const getTodayCompletions = useCallback(
    (): string[] => todayProgress.map((p) => p.duaId),
    [todayProgress]
  );

  const isHabitCompletedToday = useCallback(
    (duaId: string): boolean => hasCompletedToday(duaId),
    [hasCompletedToday]
  );

  // Kept so call sites do not change: a completion is recorded once, by
  // useDailyActivity().markDuaCompleted (the outbox).
  const markHabitCompleted = useCallback((_duaId: string) => {}, []);

  const addJourney = useCallback(
    (journeyId: string) =>
      change((prev) =>
        prev.activeJourneyIds.includes(journeyId)
          ? prev
          : { ...prev, activeJourneyIds: [...prev.activeJourneyIds, journeyId] }
      ),
    [change]
  );

  const removeJourney = useCallback(
    (journeyId: string) =>
      change((prev) =>
        prev.activeJourneyIds.includes(journeyId)
          ? { ...prev, activeJourneyIds: prev.activeJourneyIds.filter((id) => id !== journeyId) }
          : prev
      ),
    [change]
  );

  const toggleJourney = useCallback(
    (journeyId: string) =>
      change((prev) => ({
        ...prev,
        activeJourneyIds: prev.activeJourneyIds.includes(journeyId)
          ? prev.activeJourneyIds.filter((id) => id !== journeyId)
          : [...prev.activeJourneyIds, journeyId],
      })),
    [change]
  );

  const isJourneyActive = useCallback(
    (journeyId: string): boolean => routine.activeJourneyIds.includes(journeyId),
    [routine.activeJourneyIds]
  );

  const addCustomHabit = useCallback(
    (duaId: string, timeSlot: TimeSlot) =>
      change((prev) => {
        if (prev.customHabits.some((h) => h.duaId === duaId)) return prev;
        const newHabit: UserHabit = {
          id: crypto.randomUUID(),
          duaId,
          timeSlot,
          sortOrder: prev.customHabits.length,
          addedAt: new Date().toISOString(),
          source: "custom",
        };
        return { ...prev, customHabits: [...prev.customHabits, newHabit] };
      }),
    [change]
  );

  const removeCustomHabit = useCallback(
    (habitId: string) =>
      change((prev) => ({
        ...prev,
        customHabits: prev.customHabits.filter((h) => h.id !== habitId),
      })),
    [change]
  );

  const clearAllHabits = useCallback(() => change(() => emptyRoutine()), [change]);

  // Compute today's habits: merge duas from all active journeys + custom habits
  const todaysHabits = useMemo((): HabitWithDua[] => {
    const habits: HabitWithDua[] = [];
    const duaMap = new Map(allDuas.map((d) => [d.id, d]));
    const completedToday = getTodayCompletions();
    const addedDuaIds = new Set<string>();

    // Add habits from all active journeys (deduplicate by duaId)
    for (const journey of activeJourneys) {
      for (const jd of journey.duas) {
        const duaIdStr = String(jd.duaId);
        if (addedDuaIds.has(duaIdStr)) continue; // Skip duplicate duas

        const dua = duaMap.get(duaIdStr);
        if (!dua) {
          console.warn(
            `Dua ${jd.duaId} from journey "${journey.name}" not found in allDuas. ` +
            `This may indicate a data inconsistency.`
          );
          continue;
        }
        
        habits.push({
          id: `journey-${journey.id}-${jd.duaId}`,
          duaId: dua.id,
          timeSlot: jd.timeSlot,
          sortOrder: jd.sortOrder,
          addedAt: "",
          source: "journey",
          dua,
          isCompletedToday: completedToday.includes(dua.id),
        });
        addedDuaIds.add(duaIdStr);
      }
    }

    // Add custom habits (avoiding duplicates from journeys)
    for (const habit of routine.customHabits) {
      if (addedDuaIds.has(habit.duaId)) continue;

      const dua = duaMap.get(habit.duaId);
      if (dua) {
        habits.push({
          ...habit,
          dua,
          isCompletedToday: completedToday.includes(dua.id),
        });
        addedDuaIds.add(habit.duaId);
      }
    }

    return habits;
  }, [activeJourneys, routine.customHabits, allDuas, getTodayCompletions]);

  // Group habits by time slot
  const groupedHabits = useMemo((): GroupedHabits => {
    return {
      morning: todaysHabits
        .filter((h) => h.timeSlot === "morning")
        .sort((a, b) => a.sortOrder - b.sortOrder),
      anytime: todaysHabits
        .filter((h) => h.timeSlot === "anytime")
        .sort((a, b) => a.sortOrder - b.sortOrder),
      evening: todaysHabits
        .filter((h) => h.timeSlot === "evening")
        .sort((a, b) => a.sortOrder - b.sortOrder),
    };
  }, [todaysHabits]);

  // Calculate progress stats
  const progress = useMemo((): HabitProgress => {
    const total = todaysHabits.length;
    const completed = todaysHabits.filter((h) => h.isCompletedToday).length;
    const totalXp = todaysHabits.reduce((sum, h) => sum + h.dua.xpValue, 0);
    const earnedXp = todaysHabits
      .filter((h) => h.isCompletedToday)
      .reduce((sum, h) => sum + h.dua.xpValue, 0);

    return {
      total,
      completed,
      percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
      totalXp,
      earnedXp,
    };
  }, [todaysHabits]);

  // Check if user has any habits configured
  const hasHabits = useMemo(() => {
    return routine.activeJourneyIds.length > 0 || routine.customHabits.length > 0;
  }, [routine.activeJourneyIds.length, routine.customHabits.length]);

  // Get next uncompleted habit (for "Continue Practice" button)
  const nextUncompletedHabit = useMemo((): HabitWithDua | null => {
    // Priority: morning > anytime > evening
    const uncompleted = todaysHabits.filter((h) => !h.isCompletedToday);
    if (uncompleted.length === 0) return null;

    // Sort by time slot priority then sort order
    const slotPriority = { morning: 0, anytime: 1, evening: 2 };
    return uncompleted.sort((a, b) => {
      const priorityDiff = slotPriority[a.timeSlot] - slotPriority[b.timeSlot];
      if (priorityDiff !== 0) return priorityDiff;
      return a.sortOrder - b.sortOrder;
    })[0];
  }, [todaysHabits]);

  // Loading + error state
  const isLoading = duasLoading || journeysLoading || routineQuery.isLoading;
  const isError = duasError || journeysError;
  const error = duasErrorValue ?? journeysErrorValue ?? null;
  const refetch = () => {
    refetchDuas();
    refetchJourneys();
  };

  return {
    // State
    storage,
    activeJourneys,
    activeJourneyIds: routine.activeJourneyIds,
    todaysHabits,
    groupedHabits,
    progress,
    hasHabits,
    nextUncompletedHabit,
    isLoading,
    isError,
    error,
    refetch,

    // Actions
    addJourney,
    removeJourney,
    toggleJourney,
    isJourneyActive,
    addCustomHabit,
    removeCustomHabit,
    markHabitCompleted,
    isHabitCompletedToday,
    getTodayCompletions,
    clearAllHabits,
  };
}
