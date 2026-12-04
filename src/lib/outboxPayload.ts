/**
 * The pure part of the completion outbox: the item type, how items are grouped,
 * how they change the profile, and the exact Firestore batch they become.
 *
 * No app state and no `getDb()` here, so the rules tests can feed the real
 * payload to the emulator (tests/rules/firestore-rules.test.ts) and the unit
 * tests can check the maths (tests/unit/outbox.test.ts).
 *
 * The batch shape is the contract in docs/DATA-CONTRACT.md, "The completion
 * write (the outbox)". The iOS twin is RIZQ-iOS/RIZQKit/Services/Persistence/SyncOutbox.swift.
 */
import {
  arrayUnion,
  doc,
  increment,
  serverTimestamp,
  Timestamp,
  type Firestore,
  type WriteBatch,
} from "firebase/firestore";
import { getNextStreak, parseStoredDay } from "@/lib/streak";

/** One completed dua, waiting to be sent. */
export interface OutboxItem {
  id: string;
  /** Local day of the completion, `YYYY-MM-DD`. */
  date: string;
  duaId: number;
  xp: number;
  /** Completion time, ms since epoch. */
  at: number;
  /** Set while the item is in a batch that has been handed to Firestore. */
  batchId?: string;
}

/** The rules let one owner write add at most this much XP. */
export const MAX_XP_PER_BATCH = 1000;

export interface Coalesced {
  byDate: Map<string, { duaIds: number[]; xp: number }>;
  byDua: Map<number, { count: number; lastAt: number }>;
  totalXp: number;
}

/** Group items per day and per dua. */
export function coalesce(items: OutboxItem[]): Coalesced {
  const byDate = new Map<string, { duaIds: number[]; xp: number }>();
  const byDua = new Map<number, { count: number; lastAt: number }>();
  let totalXp = 0;
  for (const item of items) {
    const day = byDate.get(item.date) ?? { duaIds: [], xp: 0 };
    if (!day.duaIds.includes(item.duaId)) day.duaIds.push(item.duaId);
    day.xp += item.xp;
    byDate.set(item.date, day);

    const dua = byDua.get(item.duaId) ?? { count: 0, lastAt: 0 };
    dua.count += 1;
    dua.lastAt = Math.max(dua.lastAt, item.at);
    byDua.set(item.duaId, dua);

    totalXp += item.xp;
  }
  return { byDate, byDua, totalXp };
}

/**
 * The items for the next batch: oldest first, stopping before the batch would
 * pass `maxXp`. Always at least one item, so one big item still goes.
 */
export function takeBatch(pending: OutboxItem[], maxXp = MAX_XP_PER_BATCH): OutboxItem[] {
  const sorted = [...pending].sort((a, b) => a.at - b.at);
  const out: OutboxItem[] = [];
  let xp = 0;
  for (const item of sorted) {
    if (out.length > 0 && xp + item.xp > maxXp) break;
    out.push(item);
    xp += item.xp;
  }
  return out;
}

export const calculateLevel = (xp: number): number => {
  let level = 1;
  while (50 * level * level + 50 * level <= xp) {
    level++;
  }
  return level;
};

export interface ProgressFields {
  totalXp: number;
  level: number;
  streak: number;
  /** Local day, `YYYY-MM-DD`, or null. */
  lastActiveDate: string | null;
}

/**
 * Apply completions to a profile, oldest first, with the streak rule of
 * docs/DATA-CONTRACT.md. `lastActiveDate` ends as the newest item's day.
 */
export function applyItems<T extends ProgressFields>(profile: T, items: OutboxItem[]): T {
  let { totalXp, streak, lastActiveDate } = profile;
  const sorted = [...items].sort((a, b) => a.at - b.at);
  for (const item of sorted) {
    totalXp += item.xp;
    streak = getNextStreak(streak, lastActiveDate, new Date(item.at));
    const current = parseStoredDay(lastActiveDate);
    lastActiveDate = current && current > item.date ? current : item.date;
  }
  return { ...profile, totalXp, level: calculateLevel(totalXp), streak, lastActiveDate };
}

/**
 * Add the writes for `items` to `batch`. One activity doc per day, one
 * progress doc per dua, one profile doc. No reads, no transaction.
 *
 * `profile` is the device's profile with every pending item already applied:
 * its `level`, `streak` and `lastActiveDate` are written as they are.
 * `totalXp` is sent as an increment, so it stays exact across devices.
 */
export function addOutboxWrites(
  batch: WriteBatch,
  db: Firestore,
  uid: string,
  items: OutboxItem[],
  profile: Pick<ProgressFields, "level" | "streak" | "lastActiveDate">,
): void {
  const { byDate, byDua, totalXp } = coalesce(items);

  for (const [date, day] of byDate) {
    batch.set(
      doc(db, "user_activity", uid, "dates", date),
      {
        duasCompleted: arrayUnion(...day.duaIds),
        xpEarned: increment(day.xp),
        userId: uid,
        date,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  for (const [duaId, dua] of byDua) {
    batch.set(
      doc(db, "user_progress", uid, "duas", String(duaId)),
      {
        duaId,
        completedCount: increment(dua.count),
        lastCompleted: Timestamp.fromMillis(dua.lastAt),
        userId: uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  batch.set(
    doc(db, "user_profiles", uid),
    {
      userId: uid,
      totalXp: increment(totalXp),
      level: profile.level,
      streak: profile.streak,
      lastActiveDate: profile.lastActiveDate,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
