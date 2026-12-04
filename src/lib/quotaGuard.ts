/**
 * Quota guard: when Firestore refuses a request because the free daily quota
 * is used up (`resource-exhausted`), pause every cloud call for 30 minutes.
 * The app keeps working from the bundled content and local data, and the
 * outbox sends the saved completions later.
 *
 * 30 minutes, not "until midnight Pacific": a refused probe costs nothing and
 * this needs no time-zone code.
 */
import { defaultStore, type KeyValueStore } from "@/lib/localStore";

export const PAUSE_KEY = "rizq_cloud_paused_until";
export const PAUSE_MS = 30 * 60 * 1000;

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  for (const l of listeners) l();
}

/** True for the error Firestore gives when the daily quota is used up. */
export function isQuotaError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "resource-exhausted"
  );
}

/** True when the rules refused the request. Retrying will not help. */
export function isPermissionError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "permission-denied"
  );
}

export function pausedUntil(store: KeyValueStore = defaultStore()): number {
  try {
    const n = Number(store.getItem(PAUSE_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function isPaused(now: number = Date.now(), store: KeyValueStore = defaultStore()): boolean {
  return pausedUntil(store) > now;
}

export function pause(now: number = Date.now(), store: KeyValueStore = defaultStore()): void {
  try {
    store.setItem(PAUSE_KEY, String(now + PAUSE_MS));
  } catch {
    // ignore
  }
  notify();
}

export function clearPause(store: KeyValueStore = defaultStore()): void {
  try {
    store.removeItem(PAUSE_KEY);
  } catch {
    // ignore
  }
  notify();
}

/** Call `listener` when the pause starts or is cleared. Returns unsubscribe. */
export function subscribeQuota(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** If `error` is a quota refusal, start the pause. Returns true if it did. */
export function noteCloudError(error: unknown): boolean {
  if (isQuotaError(error)) {
    pause();
    return true;
  }
  return false;
}
