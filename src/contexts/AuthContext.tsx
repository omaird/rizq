import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import {
  GithubAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { getDb, getFirebaseAuth } from "@/lib/firebase";
import { toast } from "@/hooks/use-toast";
import { getDisplayStreak, getLocalToday, parseStoredDay } from "@/lib/streak";
import { applyItems } from "@/lib/outboxPayload";
import { getUnsentItems, setOutboxProfile, type OutboxItem } from "@/lib/outbox";
import { isPaused, isQuotaError, pause } from "@/lib/quotaGuard";
import { loadProfile, saveProfile } from "@/lib/profileSnapshot";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UserProfile {
  id?: string;
  userId: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  /** The stored number. To show a streak, use `currentStreak` from `useAuth()`. */
  streak: number;
  totalXp: number;
  level: number;
  /** Local calendar day, `YYYY-MM-DD`. See docs/DATA-CONTRACT.md. */
  lastActiveDate: string | null;
  isAdmin: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

interface AuthContextType {
  user: AuthUser | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /**
   * The streak to show: the stored streak, or 0 when the last active day is
   * older than yesterday (local). Computed, never written.
   */
  currentStreak: number;
  signOut: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGithub: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<UserProfile, "displayName">>) => Promise<void>;
  addXp: (amount: number) => Promise<void>;
  /** Apply completions found again at start-up (see outbox reconcileOnStart). */
  applyCompletions: (items: OutboxItem[]) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Completions still waiting in the outbox are not in the server profile yet.
 * Apply them, so XP, level and streak are right and the next batch writes the
 * right level and streak. (Items already handed to Firestore are in the read
 * already: the SDK applies its own pending writes to what it returns.)
 */
function withPendingCompletions(profile: UserProfile): UserProfile {
  return applyItems(profile, getUnsentItems(profile.userId));
}

function localDefaultProfile(fbUser: FirebaseUser): UserProfile {
  return {
    id: fbUser.uid,
    userId: fbUser.uid,
    displayName: fbUser.displayName ?? "Traveler",
    email: fbUser.email ?? null,
    photoURL: fbUser.photoURL ?? null,
    streak: 0,
    totalXp: 0,
    level: 1,
    lastActiveDate: null,
    isAdmin: false,
  };
}

function mapFirebaseUserToAuthUser(fbUser: FirebaseUser): AuthUser {
  return {
    id: fbUser.uid,
    email: fbUser.email ?? "",
    name: fbUser.displayName,
    image: fbUser.photoURL,
  };
}

function timestampToIsoString(value: unknown): string | undefined {
  if (!value) return undefined;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return undefined;
}

function snapshotToProfile(userId: string, data: Record<string, unknown>): UserProfile {
  return {
    id: userId,
    userId,
    displayName: (data.displayName as string | null | undefined) ?? null,
    email: (data.email as string | null | undefined) ?? null,
    photoURL: (data.photoURL as string | null | undefined) ?? null,
    streak: (data.streak as number | undefined) ?? 0,
    totalXp: (data.totalXp as number | undefined) ?? 0,
    level: (data.level as number | undefined) ?? 1,
    // Old iOS builds wrote a Timestamp here; the contract is a local-day string.
    lastActiveDate: parseStoredDay(data.lastActiveDate),
    isAdmin: (data.isAdmin as boolean | undefined) ?? false,
    createdAt: timestampToIsoString(data.createdAt),
    updatedAt: timestampToIsoString(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  const getOrCreateProfile = useCallback(
    async (fbUser: FirebaseUser): Promise<UserProfile> => {
      const db = getDb();
      const ref = doc(db, "user_profiles", fbUser.uid);
      const snapshot = await getDoc(ref);

      if (snapshot.exists()) {
        const data = snapshot.data() as Record<string, unknown>;
        const profile = snapshotToProfile(fbUser.uid, data);

        // Keep email/photoURL on the profile doc in sync with the auth account.
        // The admin Users page reads these denormalized fields from the doc,
        // so drift here means blank rows in the admin UI.
        const fbEmail = fbUser.email ?? null;
        const fbPhoto = fbUser.photoURL ?? null;
        if ((profile.email !== fbEmail || profile.photoURL !== fbPhoto) && !isPaused()) {
          // Best-effort: don't block sign-in if this write fails.
          try {
            await updateDoc(ref, {
              email: fbEmail,
              photoURL: fbPhoto,
              updatedAt: serverTimestamp(),
            });
            profile.email = fbEmail;
            profile.photoURL = fbPhoto;
          } catch (error) {
            console.warn(
              "Failed to refresh denormalized email/photoURL on user_profiles:",
              error,
            );
          }
        }

        return profile;
      }

      const defaults = {
        userId: fbUser.uid,
        displayName: fbUser.displayName ?? "Traveler",
        email: fbUser.email ?? null,
        photoURL: fbUser.photoURL ?? null,
        streak: 0,
        totalXp: 0,
        level: 1,
        lastActiveDate: null,
        isAdmin: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, defaults);

      return {
        id: fbUser.uid,
        userId: fbUser.uid,
        displayName: defaults.displayName,
        email: defaults.email,
        photoURL: defaults.photoURL,
        streak: 0,
        totalXp: 0,
        level: 1,
        lastActiveDate: null,
        isAdmin: false,
      };
    },
    [],
  );

  // The outbox writes this profile's level, streak and last active day.
  useEffect(() => {
    setOutboxProfile(profile?.userId ?? null, profile);
  }, [profile]);

  // Listen to Firebase auth state changes
  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setProfile(null);
        setIsAuthLoading(false);
        return;
      }

      const mapped = mapFirebaseUserToAuthUser(fbUser);
      setUser(mapped);
      setIsLoadingProfile(true);
      try {
        if (isPaused()) {
          // The free quota was used up a moment ago. Do not spend a request.
          throw Object.assign(new Error("Cloud paused"), { code: "resource-exhausted" });
        }
        const loadedProfile = withPendingCompletions(await getOrCreateProfile(fbUser));
        setProfile(loadedProfile);
        saveProfile(loadedProfile);
      } catch (error) {
        // Keep the user signed in when we have something to show: the last
        // profile seen on this device, or (when the free quota is used up)
        // a fresh local profile that the outbox writes later.
        const quota = isQuotaError(error);
        if (quota) pause();
        const snapshot = loadProfile(fbUser.uid);
        if (snapshot || quota) {
          console.warn("Profile read failed; using the copy on this device.", error);
          const local = withPendingCompletions(snapshot ?? localDefaultProfile(fbUser));
          setProfile(local);
          saveProfile(local);
        } else {
          // No copy on this device and not a quota refusal (for example a
          // rules denial). Sign out so the user is not left in a state with
          // no profile and no way back.
          console.error("Failed to load user profile, signing out:", error);
          toast({
            title: "Couldn't load your profile",
            description: "Please sign in again.",
            variant: "destructive",
          });
          try {
            await firebaseSignOut(auth);
          } catch (signOutError) {
            console.error("Failed to sign out after profile load failure:", signOutError);
          }
        }
      } finally {
        setIsLoadingProfile(false);
        setIsAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, [getOrCreateProfile]);

  // ---------------------------------------------------------------------
  // Public actions
  // ---------------------------------------------------------------------

  const refreshProfile = useCallback(async () => {
    const auth = getFirebaseAuth();
    const fbUser = auth.currentUser;
    if (!fbUser) return;

    setIsLoadingProfile(true);
    try {
      const loadedProfile = withPendingCompletions(await getOrCreateProfile(fbUser));
      setProfile(loadedProfile);
      saveProfile(loadedProfile);
    } finally {
      setIsLoadingProfile(false);
    }
  }, [getOrCreateProfile]);

  const updateProfile = useCallback(
    async (updates: Partial<Pick<UserProfile, "displayName">>) => {
      const auth = getFirebaseAuth();
      const fbUser = auth.currentUser;
      if (!fbUser) return;

      const db = getDb();
      const ref = doc(db, "user_profiles", fbUser.uid);

      await updateDoc(ref, {
        updatedAt: serverTimestamp(),
        ...(updates.displayName !== undefined && { displayName: updates.displayName }),
      });
      await refreshProfile();
    },
    [refreshProfile],
  );

  /**
   * Add XP on the device: XP, level, streak and last active day change at
   * once, with no network. The completion itself is already in the outbox,
   * which writes the profile in its next batch (see src/lib/outbox.ts).
   */
  const addXp = useCallback(async (amount: number) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const now = new Date();
      const next = applyItems(prev, [
        { id: "local", date: getLocalToday(now), duaId: 0, xp: amount, at: now.getTime() },
      ]);
      saveProfile(next);
      return next;
    });
  }, []);

  const applyCompletions = useCallback((items: OutboxItem[]) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = applyItems(prev, items);
      saveProfile(next);
      return next;
    });
  }, []);

  const handleSignOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
    // onAuthStateChanged listener will clear user/profile state
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    localStorage.setItem("lastUsedProvider", "google");
  }, []);

  const signInWithGithub = useCallback(async () => {
    const auth = getFirebaseAuth();
    const provider = new GithubAuthProvider();
    await signInWithPopup(auth, provider);
    localStorage.setItem("lastUsedProvider", "github");
  }, []);

  const value: AuthContextType = {
    user,
    profile,
    isLoading: isAuthLoading || isLoadingProfile,
    isAuthenticated: !!user,
    isAdmin: profile?.isAdmin ?? false,
    currentStreak: profile
      ? getDisplayStreak(profile.streak, profile.lastActiveDate)
      : 0,
    signOut: handleSignOut,
    signInWithGoogle,
    signInWithGithub,
    refreshProfile,
    updateProfile,
    addXp,
    applyCompletions,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
