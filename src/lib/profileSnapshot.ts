/**
 * The last known profile, kept on the device. When the profile read fails
 * (offline, or the free quota is used up) the app shows this instead of
 * signing the user out.
 *
 * `isAdmin` from a snapshot is display only. The Firestore rules still decide
 * what an admin may do.
 */
import { defaultStore, readJson, removeKey, writeJson, type KeyValueStore } from "@/lib/localStore";
import type { UserProfile } from "@/contexts/AuthContext";

export const PROFILE_KEY = "rizq_user_profile";

interface Snapshot {
  uid: string;
  profile: UserProfile;
}

export function saveProfile(profile: UserProfile, store: KeyValueStore = defaultStore()): void {
  writeJson(store, PROFILE_KEY, { uid: profile.userId, profile } satisfies Snapshot);
}

export function loadProfile(uid: string, store: KeyValueStore = defaultStore()): UserProfile | null {
  const snap = readJson<Snapshot | null>(store, PROFILE_KEY, null);
  if (!snap || snap.uid !== uid || typeof snap.profile !== "object" || snap.profile === null) return null;
  return snap.profile;
}

export function clearProfile(store: KeyValueStore = defaultStore()): void {
  removeKey(store, PROFILE_KEY);
}
