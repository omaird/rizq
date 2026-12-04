/**
 * Completion outbox. A completed dua is saved on the device first and sent to
 * Firestore later, all pending completions in ONE batch, 60 seconds after the
 * last one or 5 minutes after the first (and when the tab is hidden, when the
 * network comes back, and after sign-in). No transaction, no read.
 *
 * Why not just Firestore's own offline queue: it covers "no network", but it
 * promises nothing about a write the server refuses, and refusal is what
 * happens when the free daily quota is used up. So the app keeps completions in
 * its own storage until a commit is acknowledged.
 *
 * Contract: docs/DATA-CONTRACT.md, "The completion write (the outbox)".
 * Pure parts: src/lib/outboxPayload.ts.
 */
import { writeBatch } from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import { defaultStore, readJson, writeJson, type KeyValueStore } from "@/lib/localStore";
import {
  addOutboxWrites,
  takeBatch,
  type OutboxItem,
  type ProgressFields,
} from "@/lib/outboxPayload";
import { isPaused, isPermissionError, isQuotaError, pause } from "@/lib/quotaGuard";
import { getLocalToday } from "@/lib/streak";

export type { OutboxItem } from "@/lib/outboxPayload";

export const OUTBOX_KEY = "rizq_sync_outbox";
export const completedTodayKey = (uid: string) => `rizq_completed_today_${uid}`;
/**
 * A batch goes 60 s after the last completion, and at most 5 minutes after the
 * first waiting one (and when the tab is hidden or the network returns). A
 * practice session then costs one batch: 7 writes for 5 duas, not 3 each.
 */
export const FLUSH_DELAY_MS = 60 * 1000;
export const FLUSH_MAX_WAIT_MS = 5 * 60 * 1000;
/** The sync notice shows when a completion has waited longer than this. */
export const PENDING_NOTICE_MS = FLUSH_MAX_WAIT_MS + 60 * 1000;

type OutboxState = Record<string, { items: OutboxItem[]; blocked?: boolean }>;

let store: KeyValueStore = defaultStore();

/** Tests swap the store. */
export function setOutboxStore(next: KeyValueStore): void {
  store = next;
  notify();
}

// ---------------------------------------------------------------------------
// Change notification (for React: useSyncExternalStore)
// ---------------------------------------------------------------------------

type Listener = () => void;
const listeners = new Set<Listener>();
let version = 0;

function notify() {
  version++;
  for (const l of listeners) l();
}

export function subscribeOutbox(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Changes whenever the outbox changes. */
export function outboxVersion(): number {
  return version;
}

// ---------------------------------------------------------------------------
// Storage (each change is one synchronous read-modify-write, so two tabs
// cannot interleave inside it)
// ---------------------------------------------------------------------------

function readState(): OutboxState {
  const state = readJson<OutboxState>(store, OUTBOX_KEY, {});
  return state && typeof state === "object" ? state : {};
}

function update(uid: string, fn: (items: OutboxItem[]) => OutboxItem[], blocked?: boolean) {
  const state = readState();
  const entry = state[uid] ?? { items: [] };
  const items = fn(Array.isArray(entry.items) ? entry.items : []);
  const next = { items, blocked: blocked ?? entry.blocked };
  if (items.length === 0 && !next.blocked) delete state[uid];
  else state[uid] = next;
  writeJson(store, OUTBOX_KEY, state);
  notify();
}

export function getItems(uid: string): OutboxItem[] {
  const entry = readState()[uid];
  return entry && Array.isArray(entry.items) ? entry.items : [];
}

/** Items not yet handed to Firestore. */
export function getUnsentItems(uid: string): OutboxItem[] {
  return getItems(uid).filter((i) => !i.batchId);
}

/** True when the rules refused the last batch (shown in the sync notice). */
export function isBlocked(uid: string): boolean {
  return readState()[uid]?.blocked === true;
}

// ---------------------------------------------------------------------------
// "Done today" (XP is paid once per dua per local day)
// ---------------------------------------------------------------------------

interface CompletedToday {
  date: string;
  duaIds: number[];
}

function readCompletedToday(uid: string, today: string): number[] {
  const rec = readJson<CompletedToday | null>(store, completedTodayKey(uid), null);
  return rec && rec.date === today && Array.isArray(rec.duaIds) ? rec.duaIds : [];
}

/**
 * Dua IDs this device knows were completed `today`: the pending outbox items
 * plus a local record that outlives a flush and an offline reload. The caller
 * adds today's server activity on top.
 */
export function localDoneToday(uid: string, today: string = getLocalToday()): number[] {
  const ids = new Set<number>(readCompletedToday(uid, today));
  for (const item of getItems(uid)) {
    if (item.date === today) ids.add(item.duaId);
  }
  return [...ids];
}

/**
 * Put a completion in the outbox unless the dua is already done today.
 * `serverDoneToday` is today's `duasCompleted` from the week query.
 * Returns the item, or null when it was already done (no XP is due).
 */
export function enqueue(
  uid: string,
  duaId: number,
  xp: number,
  serverDoneToday: number[] = [],
  now: Date = new Date(),
): OutboxItem | null {
  if (!Number.isInteger(duaId)) throw new Error(`Invalid duaId: ${duaId} (not an integer)`);
  const today = getLocalToday(now);
  if (serverDoneToday.includes(duaId) || localDoneToday(uid, today).includes(duaId)) {
    return null;
  }
  const item: OutboxItem = {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${now.getTime()}-${Math.random()}`,
    date: today,
    duaId,
    xp: Math.max(0, Math.round(xp)),
    at: now.getTime(),
  };
  update(uid, (items) => [...items, item]);
  writeJson(store, completedTodayKey(uid), {
    date: today,
    duaIds: [...readCompletedToday(uid, today), duaId],
  } satisfies CompletedToday);
  notify();
  return item;
}

/** Remove everything for this user (Settings → reset progress, delete account). */
export function clearOutbox(uid: string): void {
  update(uid, () => [], false);
  try {
    store.removeItem(completedTodayKey(uid));
  } catch {
    // ignore
  }
  notify();
}

// ---------------------------------------------------------------------------
// Flush
// ---------------------------------------------------------------------------

export type FlushResult = "sent" | "empty" | "paused" | "no-profile" | "failed" | "blocked";

/**
 * The profile the next batch writes (`level`, `streak`, `lastActiveDate`).
 * AuthContext keeps it current: it is the device's profile with every pending
 * completion applied.
 */
let currentProfile: { uid: string; fields: ProgressFields } | null = null;

export function setOutboxProfile(uid: string | null, fields: ProgressFields | null): void {
  currentProfile = uid && fields ? { uid, fields } : null;
}

/** Batches started by THIS page. Any other stamp is from an earlier page life. */
const ownBatches = new Set<string>();

function newBatchId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

/**
 * Send pending items as one batch (or several, if the backlog passes the XP
 * cap). Items are stamped before the send and are never sent twice: success
 * removes them, failure removes the stamp so a later flush retries.
 *
 * No "flushing" flag is held across the await: `commit()` may not settle while
 * offline, and new completions must keep going in. A later flush sends only
 * items without a stamp.
 */
export async function flush(uid: string): Promise<FlushResult> {
  if (isPaused()) return "paused";
  if (!currentProfile || currentProfile.uid !== uid) return "no-profile";
  const pending = getUnsentItems(uid);
  if (pending.length === 0) return "empty";

  const batchItems = takeBatch(pending);
  const batchId = newBatchId();
  ownBatches.add(batchId);
  const ids = new Set(batchItems.map((i) => i.id));
  update(uid, (items) => items.map((i) => (ids.has(i.id) ? { ...i, batchId } : i)));

  const db = getDb();
  const batch = writeBatch(db);
  addOutboxWrites(batch, db, uid, batchItems, currentProfile.fields);

  try {
    await batch.commit();
    update(uid, (items) => items.filter((i) => i.batchId !== batchId), false);
    if (getUnsentItems(uid).length > 0) return flush(uid);
    return "sent";
  } catch (error) {
    const blocked = isPermissionError(error);
    update(
      uid,
      (items) => items.map((i) => (i.batchId === batchId ? { ...i, batchId: undefined } : i)),
      blocked,
    );
    if (isQuotaError(error)) pause();
    console.warn("Saving completions to the cloud failed; they stay on this device.", error);
    return blocked ? "blocked" : "failed";
  }
}

/**
 * At start-up, decide what happened to items stamped in an earlier page life
 * (the tab closed while their batch was being sent). The send may or may not
 * have reached Firestore: a write started while a page unloads can be lost.
 *
 * `serverWeek` is the week query this session already made (no extra read).
 * The SDK shows its own queued writes in query results, so a batch that is
 * still in the SDK's queue counts as arrived. For each stamped item:
 * - its dua is in the server's doc for its day: it arrived. Drop it.
 * - its day is in the week but the dua is not there: it was lost. Remove the
 *   stamp so it is sent again, and return it so the caller adds its XP back
 *   to the profile on screen.
 * - its day is older than the week: cannot tell; drop it (rare, accepted).
 *
 * XP is paid once per dua per day, so "dua in the day's list" identifies the
 * item. Returns the items that will be sent again.
 */
export function reconcileOnStart(
  uid: string,
  serverWeek: Array<{ date: string; duasCompleted: Array<string | number> }>,
  weekDays: string[],
): OutboxItem[] {
  const earlier = getItems(uid).filter((i) => i.batchId && !ownBatches.has(i.batchId));
  if (earlier.length === 0) return [];
  const server = new Map(serverWeek.map((d) => [d.date, new Set(d.duasCompleted.map(Number))]));
  const days = new Set(weekDays);
  const lost = earlier.filter((i) => days.has(i.date) && !server.get(i.date)?.has(i.duaId));
  const lostIds = new Set(lost.map((i) => i.id));
  const earlierIds = new Set(earlier.map((i) => i.id));
  update(uid, (items) =>
    items
      .filter((i) => !earlierIds.has(i.id) || lostIds.has(i.id))
      .map((i) => (lostIds.has(i.id) ? { ...i, batchId: undefined } : i)),
  );
  return lost.map((i) => ({ ...i, batchId: undefined }));
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const maxWaitTimers = new Map<string, ReturnType<typeof setTimeout>>();

function runFlush(uid: string) {
  const t = timers.get(uid);
  if (t) clearTimeout(t);
  timers.delete(uid);
  const m = maxWaitTimers.get(uid);
  if (m) clearTimeout(m);
  maxWaitTimers.delete(uid);
  void flush(uid);
}

/** Flush `delay` after the last call, and at most 5 minutes after the first. */
export function scheduleFlush(uid: string, delay = FLUSH_DELAY_MS): void {
  const existing = timers.get(uid);
  if (existing) clearTimeout(existing);
  timers.set(uid, setTimeout(() => runFlush(uid), delay));
  if (!maxWaitTimers.has(uid)) {
    maxWaitTimers.set(uid, setTimeout(() => runFlush(uid), Math.max(delay, FLUSH_MAX_WAIT_MS)));
  }
}
