/**
 * Routines: the journeys a user follows and the duas they added by hand.
 * Stored in Firestore at `user_routines/{uid}` so they follow the user across
 * devices (contract: docs/DATA-CONTRACT.md, "`user_routines/{uid}`").
 *
 * Cost: one read per session, one write per change. The device keeps a
 * per-user copy (a cache only), so the app works offline and while the cloud
 * is paused; a change made then is marked dirty and sent later.
 */
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import { defaultStore, readJson, writeJson, type KeyValueStore } from "@/lib/localStore";
import { isPaused, noteCloudError } from "@/lib/quotaGuard";
import type { TimeSlot, UserHabit } from "@/types/habit";

/** The web shape (string IDs, as the UI has always used). */
export interface Routine {
  activeJourneyIds: string[];
  customHabits: UserHabit[];
}

/** The Firestore shape (integer IDs, shared with iOS). */
export interface RoutineDoc {
  activeJourneyIds: number[];
  customHabits: Array<{
    id: string;
    duaId: number;
    timeSlot: TimeSlot;
    sortOrder: number;
    addedAt: string;
  }>;
}

export const LEGACY_HABITS_KEY = "rizq_user_habits";
export const routineCacheKey = (uid: string) => `rizq_user_routines_${uid}`;
export const routineMigratedKey = (uid: string) => `rizq_routines_migrated_${uid}`;
export const MAX_JOURNEYS = 50;
export const MAX_CUSTOM_HABITS = 100;

const TIME_SLOTS: TimeSlot[] = ["morning", "anytime", "evening"];

export const emptyRoutine = (): Routine => ({ activeJourneyIds: [], customHabits: [] });

let store: KeyValueStore = defaultStore();
/** Tests swap the store. */
export function setRoutineStore(next: KeyValueStore): void {
  store = next;
}

// ---------------------------------------------------------------------------
// Pure mapping
// ---------------------------------------------------------------------------

export function toDoc(routine: Routine): RoutineDoc {
  const journeyIds = [...new Set(routine.activeJourneyIds.map((id) => Number(id)))].filter(
    (n) => Number.isInteger(n),
  );
  const seen = new Set<number>();
  const customHabits: RoutineDoc["customHabits"] = [];
  routine.customHabits.forEach((h, index) => {
    const duaId = Number(h.duaId);
    if (!Number.isInteger(duaId) || seen.has(duaId)) return;
    seen.add(duaId);
    customHabits.push({
      id: String(h.id),
      duaId,
      timeSlot: TIME_SLOTS.includes(h.timeSlot) ? h.timeSlot : "anytime",
      sortOrder: Number.isInteger(h.sortOrder) ? h.sortOrder : index,
      addedAt: h.addedAt || new Date(0).toISOString(),
    });
  });
  return {
    activeJourneyIds: journeyIds.slice(0, MAX_JOURNEYS),
    customHabits: customHabits.slice(0, MAX_CUSTOM_HABITS),
  };
}

export function fromDoc(data: Partial<RoutineDoc> | undefined | null): Routine {
  const ids = Array.isArray(data?.activeJourneyIds) ? data.activeJourneyIds : [];
  const habits = Array.isArray(data?.customHabits) ? data.customHabits : [];
  return {
    activeJourneyIds: ids.filter((n) => Number.isInteger(Number(n))).map((n) => String(n)),
    customHabits: habits
      .filter((h) => h && Number.isInteger(Number(h.duaId)))
      .map((h, index) => ({
        id: String(h.id ?? `${h.duaId}`),
        duaId: String(h.duaId),
        timeSlot: TIME_SLOTS.includes(h.timeSlot) ? h.timeSlot : "anytime",
        sortOrder: Number.isInteger(h.sortOrder) ? h.sortOrder : index,
        addedAt: typeof h.addedAt === "string" ? h.addedAt : "",
        source: "custom" as const,
      })),
  };
}

/** Read the pre-sync localStorage routine (old builds), any old shape. */
export function readLegacyRoutine(s: KeyValueStore = store): Routine | null {
  const data = readJson<Record<string, unknown> | null>(s, LEGACY_HABITS_KEY, null);
  if (!data || typeof data !== "object") return null;
  const ids = Array.isArray(data.activeJourneyIds)
    ? (data.activeJourneyIds as unknown[]).map(String)
    : typeof data.activeJourneyId === "string"
      ? [data.activeJourneyId]
      : [];
  const habits = Array.isArray(data.customHabits) ? (data.customHabits as UserHabit[]) : [];
  if (ids.length === 0 && habits.length === 0) return null;
  return fromDoc(toDoc({ activeJourneyIds: ids, customHabits: habits }));
}

// ---------------------------------------------------------------------------
// Local cache
// ---------------------------------------------------------------------------

interface CacheEntry {
  routine: Routine;
  dirty: boolean;
}

export function readCache(uid: string): CacheEntry | null {
  const entry = readJson<CacheEntry | null>(store, routineCacheKey(uid), null);
  if (!entry || typeof entry !== "object" || !entry.routine) return null;
  return { routine: fromDoc(toDoc(entry.routine)), dirty: entry.dirty === true };
}

function writeCache(uid: string, routine: Routine, dirty: boolean) {
  writeJson(store, routineCacheKey(uid), { routine, dirty } satisfies CacheEntry);
}

// ---------------------------------------------------------------------------
// Network
// ---------------------------------------------------------------------------

async function pushRoutine(uid: string, routine: Routine): Promise<void> {
  await setDoc(doc(getDb(), "user_routines", uid), {
    ...toDoc(routine),
    userId: uid,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Load the routine. Server wins, except when this device holds a change it
 * could not send yet (dirty), which is sent now. With no server doc, the old
 * local routine of THIS device is uploaded once (never another account's:
 * the migrated flag is per user, and a server doc always wins).
 */
export async function loadRoutine(uid: string): Promise<Routine> {
  const cached = readCache(uid);
  // With no copy on the device, fail instead of returning an empty routine:
  // an empty "success" would let the next change overwrite the real doc.
  if (isPaused()) {
    if (cached) return cached.routine;
    throw new Error("Routine not available while the cloud is paused.");
  }
  try {
    const snap = await getDoc(doc(getDb(), "user_routines", uid));
    if (cached?.dirty) {
      await pushRoutine(uid, cached.routine);
      writeCache(uid, cached.routine, false);
      return cached.routine;
    }
    if (snap.exists()) {
      const routine = fromDoc(snap.data() as Partial<RoutineDoc>);
      writeCache(uid, routine, false);
      // The server wins; the old device routine is not uploaded for this user.
      try {
        store.setItem(routineMigratedKey(uid), "1");
      } catch {
        // ignore
      }
      return routine;
    }
    const migrated = store.getItem(routineMigratedKey(uid)) === "1";
    const legacy = migrated ? null : readLegacyRoutine();
    const routine = legacy ?? cached?.routine ?? emptyRoutine();
    if (legacy) {
      await pushRoutine(uid, routine);
      // The old key is not per user. Remove it once uploaded, so another
      // account signing in on this browser does not inherit this routine.
      try {
        store.removeItem(LEGACY_HABITS_KEY);
      } catch {
        // ignore
      }
    }
    try {
      store.setItem(routineMigratedKey(uid), "1");
    } catch {
      // ignore
    }
    writeCache(uid, routine, false);
    return routine;
  } catch (error) {
    noteCloudError(error);
    console.warn("Could not load routines from the cloud; using this device's copy.", error);
    if (cached) return cached.routine;
    throw error;
  }
}

/** Save locally at once, then send the whole doc (or mark it for later). */
export async function saveRoutine(uid: string, routine: Routine): Promise<void> {
  writeCache(uid, routine, true);
  if (isPaused()) return;
  try {
    await pushRoutine(uid, routine);
    writeCache(uid, routine, false);
  } catch (error) {
    noteCloudError(error);
    console.warn("Could not save routines to the cloud; kept on this device.", error);
  }
}
