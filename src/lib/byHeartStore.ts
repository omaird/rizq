/**
 * By Heart state on this device only (localStorage, one key per user).
 * No Firestore. The key starts with `rizq_`, so account deletion
 * (src/lib/deleteAccount.ts) already removes it.
 */
import { isByHeartLevel, type ByHeartRecord } from "@/lib/byHeart";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

interface Payload {
  version: 1;
  duas: Record<string, ByHeartRecord>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const byHeartStorageKey = (uid: string) => `rizq_by_heart_${uid}`;

function isDayOrNull(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && DAY.test(value));
}

function isRecord(value: unknown): value is ByHeartRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return isByHeartLevel(r.level) && isDayOrNull(r.nextReview) && isDayOrNull(r.ratedDay);
}

/** Every stored record for `uid`. Corrupt data loads as empty. */
export function loadByHeart(uid: string, storage: KeyValueStorage = localStorage): Record<string, ByHeartRecord> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(storage.getItem(byHeartStorageKey(uid)) ?? "null");
  } catch {
    return {};
  }
  const duas = (parsed as Partial<Payload> | null)?.duas;
  if (typeof duas !== "object" || duas === null) return {};
  const clean: Record<string, ByHeartRecord> = {};
  for (const [duaId, record] of Object.entries(duas)) {
    if (isRecord(record)) {
      clean[duaId] = { level: record.level, nextReview: record.nextReview, ratedDay: record.ratedDay };
    }
  }
  return clean;
}

export function saveByHeartRecord(
  uid: string,
  duaId: string,
  record: ByHeartRecord,
  storage: KeyValueStorage = localStorage,
): void {
  const duas = { ...loadByHeart(uid, storage), [duaId]: record };
  const payload: Payload = { version: 1, duas };
  try {
    storage.setItem(byHeartStorageKey(uid), JSON.stringify(payload));
  } catch {
    // Storage full or blocked: the session keeps working from memory.
  }
}

export function clearByHeart(uid: string, storage: KeyValueStorage = localStorage): void {
  storage.removeItem(byHeartStorageKey(uid));
}
