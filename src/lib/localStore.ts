/**
 * A small key-value store over localStorage that never throws.
 *
 * localStorage can be missing (tests, some private modes), full, or hold
 * corrupt JSON. Every caller here must keep working, so reads fall back to a
 * default and writes are best effort. When localStorage is not usable the
 * values live in memory for the page's life.
 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

let fallback: KeyValueStore | undefined;

/** localStorage when it works, else an in-memory store. */
export function defaultStore(): KeyValueStore {
  try {
    if (typeof localStorage !== "undefined") {
      const probe = "__rizq_probe__";
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    // fall through
  }
  fallback ??= memoryStore();
  return fallback;
}

export function readJson<T>(store: KeyValueStore, key: string, fallbackValue: T): T {
  try {
    const raw = store.getItem(key);
    if (raw == null) return fallbackValue;
    return JSON.parse(raw) as T;
  } catch {
    return fallbackValue;
  }
}

export function writeJson(store: KeyValueStore, key: string, value: unknown): void {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked. The in-memory state still holds the value.
  }
}

export function removeKey(store: KeyValueStore, key: string): void {
  try {
    store.removeItem(key);
  } catch {
    // ignore
  }
}
