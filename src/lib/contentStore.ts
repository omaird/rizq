/**
 * Content store: duas, journeys, journey_duas, categories and collections.
 *
 * Content ships inside the web build (`src/data/content.generated.json`, a
 * byte copy of `content/content.json`). The app reads it from there, or from a
 * newer copy cached in localStorage. The only content read from Firestore in
 * normal use is the one small doc `meta/content`, at most once every 6 hours.
 * Only when its `version` is higher than what this browser holds are the five
 * content collections downloaded, once, and cached.
 *
 * Pure helpers take `now` and a store so they can be unit tested
 * (tests/unit/contentStore.test.ts).
 */
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import bundled from "@/data/content.generated.json";
import { getDb } from "@/lib/firebase";
import { defaultStore, readJson, writeJson, type KeyValueStore } from "@/lib/localStore";
import { isPaused, noteCloudError } from "@/lib/quotaGuard";

// ---------------------------------------------------------------------------
// Raw document shapes (camelCase, as in Firestore and content.json)
// ---------------------------------------------------------------------------

export interface FsDuaDoc {
  id?: number;
  categoryId?: number | null;
  collectionId?: number | null;
  titleEn?: string;
  titleAr?: string | null;
  arabicText?: string;
  transliteration?: string | null;
  translationEn?: string | null;
  source?: string | null;
  repetitions?: number;
  bestTime?: string | null;
  difficulty?: string | null;
  estDurationSec?: number | null;
  rizqBenefit?: string | null;
  context?: string | null;
  propheticContext?: string | null;
  xpValue?: number;
  // Content review fields (content/README.md).
  sourceReference?: Array<{ book: string; number: string; grade?: string }> | null;
  reviewStatus?: string;
  reviewNotes?: string;
  words?: Array<{ ar: string; tr: string; en: string }>;
  wordsSources?: string[];
  wordsReviewStatus?: string;
  wordsReviewedBy?: string | null;
  encouragementMessage?: string;
}

export interface FsCategoryDoc {
  id?: number;
  name?: string;
  slug?: string;
  description?: string | null;
  emoji?: string | null;
}

export interface FsCollectionDoc {
  id?: number;
  name?: string;
  slug?: string;
  description?: string | null;
  isPremium?: boolean;
}

export interface FsJourneyDoc {
  id?: number;
  name?: string;
  slug?: string;
  description?: string | null;
  emoji?: string | null;
  estimatedMinutes?: number | null;
  dailyXp?: number | null;
  isPremium?: boolean | null;
  isFeatured?: boolean | null;
  sortOrder?: number | null;
}

export interface FsJourneyDuaDoc {
  journeyId?: number;
  duaId?: number;
  timeSlot?: string;
  sortOrder?: number;
}

export interface RawContent {
  version: number;
  categories: FsCategoryDoc[];
  collections: FsCollectionDoc[];
  duas: FsDuaDoc[];
  journeys: FsJourneyDoc[];
  journeyDuas: FsJourneyDuaDoc[];
}

// ---------------------------------------------------------------------------
// Keys and constants
// ---------------------------------------------------------------------------

export const CONTENT_CACHE_KEY = "rizq_content_cache";
export const CONTENT_CHECKED_AT_KEY = "rizq_content_checked_at";
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** React Query keys that hold content. One invalidation of each refreshes all. */
export const CONTENT_QUERY_KEYS = [["duas"], ["categories"], ["collections"], ["journeys"]] as const;

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function isRawContent(value: unknown): value is RawContent {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Number.isInteger(v.version) &&
    Array.isArray(v.categories) &&
    Array.isArray(v.collections) &&
    Array.isArray(v.duas) &&
    Array.isArray(v.journeys) &&
    Array.isArray(v.journeyDuas)
  );
}

export function getBundled(): RawContent {
  return bundled as RawContent;
}

/**
 * Fetch only when the remote version is higher than everything held locally.
 * A bundle newer than Firestore (web deployed before the export) never fetches.
 */
export function chooseAction(
  bundleVersion: number,
  cachedVersion: number,
  remoteVersion: number,
): "keep" | "fetch" {
  return remoteVersion > Math.max(bundleVersion, cachedVersion) ? "fetch" : "keep";
}

/** True when more than 6 hours have passed since the last version check. */
export function shouldCheck(now: number, lastCheckedAt: number | null): boolean {
  if (lastCheckedAt == null || !Number.isFinite(lastCheckedAt)) return true;
  return now - lastCheckedAt > CHECK_INTERVAL_MS;
}

/** The cached copy if it is valid and newer than the bundle, else the bundle. */
export function getContent(
  store: KeyValueStore = defaultStore(),
  bundle: RawContent = getBundled(),
): RawContent {
  const cached = readJson<unknown>(store, CONTENT_CACHE_KEY, null);
  if (isRawContent(cached) && cached.version > bundle.version) return cached;
  return bundle;
}

function cachedVersion(store: KeyValueStore): number {
  const cached = readJson<unknown>(store, CONTENT_CACHE_KEY, null);
  return isRawContent(cached) ? cached.version : 0;
}

function lastCheckedAt(store: KeyValueStore): number | null {
  const raw = store.getItem(CONTENT_CHECKED_AT_KEY);
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// Network sync
// ---------------------------------------------------------------------------

function strip<T extends object>(data: T): T {
  const { createdAt: _c, updatedAt: _u, ...rest } = data as Record<string, unknown>;
  return rest as T;
}

async function fetchAllContent(version: number): Promise<RawContent> {
  const db = getDb();
  const read = async <T extends object>(name: string): Promise<T[]> => {
    const snap = await getDocs(collection(db, name));
    return snap.docs.map((d) => strip(d.data() as T));
  };
  const byId = (a: { id?: number }, b: { id?: number }) => (a.id ?? 0) - (b.id ?? 0);
  const [categories, collections, duas, journeys, journeyDuas] = await Promise.all([
    read<FsCategoryDoc>("categories"),
    read<FsCollectionDoc>("collections"),
    read<FsDuaDoc>("duas"),
    read<FsJourneyDoc>("journeys"),
    read<FsJourneyDuaDoc>("journey_duas"),
  ]);
  return {
    version,
    categories: categories.sort(byId),
    collections: collections.sort(byId),
    duas: duas.sort(byId),
    journeys: journeys.sort(byId),
    journeyDuas: journeyDuas.sort(
      (a, b) => (a.journeyId ?? 0) - (b.journeyId ?? 0) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    ),
  };
}

/**
 * Check `meta/content` and download content when it is newer.
 * Returns true when the local content changed. Never throws: any failure keeps
 * the local content.
 */
export async function syncContent(
  opts: { force?: boolean; store?: KeyValueStore; now?: number } = {},
): Promise<boolean> {
  const store = opts.store ?? defaultStore();
  const now = opts.now ?? Date.now();
  if (isPaused(now)) return false;
  if (!opts.force && !shouldCheck(now, lastCheckedAt(store))) return false;

  try {
    const snap = await getDoc(doc(getDb(), "meta", "content"));
    try {
      store.setItem(CONTENT_CHECKED_AT_KEY, String(now));
    } catch {
      // ignore
    }
    const remote = snap.exists() ? Number((snap.data() as { version?: unknown }).version) : 0;
    const remoteVersion = Number.isInteger(remote) ? remote : 0;
    if (chooseAction(getBundled().version, cachedVersion(store), remoteVersion) === "keep") {
      return false;
    }
    const fresh = await fetchAllContent(remoteVersion);
    writeJson(store, CONTENT_CACHE_KEY, fresh);
    return true;
  } catch (error) {
    noteCloudError(error);
    console.warn("Content version check failed; using local content.", error);
    return false;
  }
}
