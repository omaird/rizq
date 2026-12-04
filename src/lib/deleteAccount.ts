import {
  GoogleAuthProvider,
  deleteUser,
  reauthenticateWithPopup,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  limit,
  query,
  writeBatch,
  type CollectionReference,
} from 'firebase/firestore';
import { getDb, getFirebaseAuth } from '@/lib/firebase';

/** Firestore allows 500 writes in one batch. Stay below it. */
const BATCH_SIZE = 400;

/**
 * Firebase accepts account deletion only for a short time after sign-in
 * (about five minutes). Stay under that limit.
 */
const RECENT_SIGN_IN_MS = 4 * 60 * 1000;

/** Browser storage keys that hold one user's data on this device. */
const LOCAL_STORAGE_PREFIX = 'rizq_';

export type DeleteAccountResult = 'deleted' | 'cancelled';

/** Thrown when the user must sign in again before the account can be deleted. */
export class RequiresRecentLoginError extends Error {
  constructor() {
    super('Please sign in again before you delete your account.');
    this.name = 'RequiresRecentLoginError';
  }
}

function authErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

export function isRecentSignIn(lastSignInTime: string | undefined, now = Date.now()): boolean {
  if (!lastSignInTime) return false;
  const signedInAt = Date.parse(lastSignInTime);
  if (Number.isNaN(signedInAt)) return false;
  return now - signedInAt < RECENT_SIGN_IN_MS;
}

/**
 * Make sure the sign-in is recent BEFORE any data is deleted. Otherwise the
 * data goes, Firebase refuses to delete the auth user, and the account stays.
 */
async function ensureRecentSignIn(user: User): Promise<DeleteAccountResult | 'ok'> {
  if (isRecentSignIn(user.metadata.lastSignInTime)) return 'ok';

  const hasGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  if (!hasGoogle) throw new RequiresRecentLoginError();

  try {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    return 'ok';
  } catch (error) {
    const code = authErrorCode(error);
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'cancelled';
    }
    if (code === 'auth/popup-blocked') throw new RequiresRecentLoginError();
    throw error;
  }
}

/** Deletes a collection in batches. Reads from the server so offline fails fast. */
async function deleteAllDocuments(ref: CollectionReference): Promise<void> {
  for (;;) {
    const snapshot = await getDocsFromServer(query(ref, limit(BATCH_SIZE)));
    if (snapshot.empty) return;
    const batch = writeBatch(ref.firestore);
    snapshot.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    if (snapshot.size < BATCH_SIZE) return;
  }
}

/** Removes every Firestore document that belongs to one user. */
export async function deleteAllUserData(userId: string): Promise<void> {
  const db = getDb();
  await deleteAllDocuments(collection(db, 'user_activity', userId, 'dates'));
  await deleteAllDocuments(collection(db, 'user_progress', userId, 'duas'));
  await deleteDoc(doc(db, 'user_routines', userId));
  // The profile goes last. If an earlier step fails, the user can try again.
  await deleteDoc(doc(db, 'user_profiles', userId));
}

function clearLocalUserData(): void {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith(LOCAL_STORAGE_PREFIX)) keys.push(key);
  }
  keys.forEach((key) => localStorage.removeItem(key));
}

/**
 * Permanently deletes the signed-in account: Firestore data first (the rules
 * need a signed-in owner), then the Firebase Auth user, then local data.
 *
 * Throws `RequiresRecentLoginError` when the user must sign in again.
 * Returns `'cancelled'` when the user closes the sign-in popup.
 */
export async function deleteAccount(): Promise<DeleteAccountResult> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Not signed in.');

  const check = await ensureRecentSignIn(user);
  if (check === 'cancelled') return 'cancelled';

  await deleteAllUserData(user.uid);

  try {
    await deleteUser(user);
  } catch (error) {
    if (authErrorCode(error) === 'auth/requires-recent-login') {
      throw new RequiresRecentLoginError();
    }
    throw error;
  }

  clearLocalUserData();
  return 'deleted';
}
