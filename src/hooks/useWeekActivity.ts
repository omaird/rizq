import { useQuery } from "@tanstack/react-query";
import { collection, documentId, getDocs, query, where } from "firebase/firestore";
import { useAuth } from "@/contexts/AuthContext";
import { getDb } from "@/lib/firebase";
import { isPaused, isQuotaError, noteCloudError } from "@/lib/quotaGuard";
import { getLocalDay } from "@/lib/streak";

export interface DailyActivity {
  date: string;
  completed: boolean;
  duasCompleted: string[];
  xpEarned: number;
}

export const weekActivityKey = (uid: string | undefined) => ["user_activity", "week", uid ?? null] as const;

/** The 7 local days ending today, oldest first. */
export function lastSevenDays(now: Date = new Date()): string[] {
  return Array.from({ length: 7 }, (_, i) => getLocalDay(i - 6, now));
}

/**
 * The user's last 7 days of activity: ONE bounded query (at most 7 reads,
 * at least 1), shared by every screen through React Query. Never the whole
 * history.
 */
export async function fetchWeekActivity(uid: string): Promise<DailyActivity[]> {
  try {
    const snap = await getDocs(
      query(collection(getDb(), "user_activity", uid, "dates"), where(documentId(), "in", lastSevenDays())),
    );
    return snap.docs
      .map((d) => {
        const data = d.data() as { duasCompleted?: unknown; xpEarned?: unknown };
        // iOS and the outbox write integer IDs; the frontend type keeps strings.
        const raw = Array.isArray(data.duasCompleted) ? data.duasCompleted : [];
        const duasCompleted = raw.map((v) => String(v));
        return {
          date: d.id,
          completed: duasCompleted.length > 0,
          duasCompleted,
          xpEarned: typeof data.xpEarned === "number" ? data.xpEarned : 0,
        };
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  } catch (error) {
    noteCloudError(error);
    console.warn("Could not load this week's activity; showing what is on this device.", error);
    // Throw, so callers can tell "no activity" from "unknown". Screens use
    // `data ?? []`; the outbox start-up check waits for a real answer.
    throw error;
  }
}

export function useWeekActivity() {
  const { user } = useAuth();
  const uid = user?.id;
  return useQuery({
    queryKey: weekActivityKey(uid),
    queryFn: () => fetchWeekActivity(uid as string),
    enabled: !!uid && !isPaused(),
    staleTime: Infinity,
    retry: (count, error) => !isQuotaError(error) && count < 1,
  });
}
