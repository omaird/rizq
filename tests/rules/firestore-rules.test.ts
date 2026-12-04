import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { addOutboxWrites, type OutboxItem } from '../../src/lib/outboxPayload';
import { getTestEnv } from './setup';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await getTestEnv();
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe('content collections', () => {
  it('allows anyone to read duas', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'duas/1'), { titleEn: 'Test' });
    });
    const unauth = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(unauth, 'duas/1')));
  });

  it('blocks non-admin from writing duas', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'duas/1'), { titleEn: 'Test' }));
  });

  it('allows admin to write duas', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'user_profiles/admin-1'), {
        userId: 'admin-1', isAdmin: true, streak: 0, totalXp: 0, level: 1,
      });
    });
    const admin = env.authenticatedContext('admin-1').firestore();
    await assertSucceeds(setDoc(doc(admin, 'duas/1'), { titleEn: 'Test' }));
  });

  it('blocks non-admin write to journeys', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'journeys/1'), { name: 'Test' }));
  });

  it('blocks non-admin write to categories', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'categories/1'), { name: 'Test' }));
  });
});

describe('user_profiles self-promotion guard', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'user_profiles/user-1'), {
        userId: 'user-1', isAdmin: false, streak: 0, totalXp: 0, level: 1,
      });
    });
  });

  it('user can update their own non-admin fields', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(updateDoc(doc(user, 'user_profiles/user-1'), { streak: 5 }));
  });

  it('user CANNOT set their own isAdmin to true', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(updateDoc(doc(user, 'user_profiles/user-1'), { isAdmin: true }));
  });

  it('user CAN create their own profile without admin', async () => {
    const user = env.authenticatedContext('user-2').firestore();
    await assertSucceeds(setDoc(doc(user, 'user_profiles/user-2'), {
      userId: 'user-2', isAdmin: false, streak: 0, totalXp: 0, level: 1,
    }));
  });

  it('user CANNOT create their own profile with isAdmin true', async () => {
    const user = env.authenticatedContext('user-3').firestore();
    await assertFails(setDoc(doc(user, 'user_profiles/user-3'), {
      userId: 'user-3', isAdmin: true, streak: 0, totalXp: 0, level: 1,
    }));
  });

  it('admin CAN set isAdmin on another user', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'user_profiles/admin-1'), {
        userId: 'admin-1', isAdmin: true, streak: 0, totalXp: 0, level: 1,
      });
    });
    const admin = env.authenticatedContext('admin-1').firestore();
    await assertSucceeds(updateDoc(doc(admin, 'user_profiles/user-1'), { isAdmin: true }));
  });
});

describe('user activity ownership', () => {
  it('user can write their own activity', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(setDoc(doc(user, 'user_activity/user-1/dates/2026-05-08'), {
      duasCompleted: [], xpEarned: 0,
    }));
  });

  it('user cannot write another user activity', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'user_activity/user-2/dates/2026-05-08'), {
      duasCompleted: [], xpEarned: 0,
    }));
  });
});

describe('account deletion', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'user_profiles/user-1'), {
        userId: 'user-1', isAdmin: false, streak: 3, totalXp: 120, level: 2,
      });
      await setDoc(doc(db, 'user_activity/user-1/dates/2026-12-03'), {
        duasCompleted: [1], xpEarned: 10,
      });
      await setDoc(doc(db, 'user_progress/user-1/duas/1'), { completedCount: 1 });
      await setDoc(doc(db, 'user_routines/user-1'), { activeJourneyIds: [1] });
    });
  });

  it('owner CAN delete their own profile', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(deleteDoc(doc(user, 'user_profiles/user-1')));
  });

  it('owner CAN delete their own activity, progress and routines', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(deleteDoc(doc(user, 'user_activity/user-1/dates/2026-12-03')));
    await assertSucceeds(deleteDoc(doc(user, 'user_progress/user-1/duas/1')));
    await assertSucceeds(deleteDoc(doc(user, 'user_routines/user-1')));
  });

  it('another user CANNOT delete the profile', async () => {
    const other = env.authenticatedContext('user-2').firestore();
    await assertFails(deleteDoc(doc(other, 'user_profiles/user-1')));
  });

  it('another user CANNOT delete activity, progress or routines', async () => {
    const other = env.authenticatedContext('user-2').firestore();
    await assertFails(deleteDoc(doc(other, 'user_activity/user-1/dates/2026-12-03')));
    await assertFails(deleteDoc(doc(other, 'user_progress/user-1/duas/1')));
    await assertFails(deleteDoc(doc(other, 'user_routines/user-1')));
  });

  it('a signed-out visitor CANNOT delete a profile', async () => {
    const unauth = env.unauthenticatedContext().firestore();
    await assertFails(deleteDoc(doc(unauth, 'user_profiles/user-1')));
  });

  it('admin CAN still delete another user profile', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'user_profiles/admin-1'), {
        userId: 'admin-1', isAdmin: true, streak: 0, totalXp: 0, level: 1,
      });
    });
    const admin = env.authenticatedContext('admin-1').firestore();
    await assertSucceeds(deleteDoc(doc(admin, 'user_profiles/user-1')));
  });

});

describe('removed legacy /users paths', () => {
  it('owner CANNOT write the unused /users collection', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'users/user-1'), { streak: 1 }));
    await assertFails(setDoc(doc(user, 'users/user-1/activity/a'), { xpEarned: 1 }));
    await assertFails(setDoc(doc(user, 'users/user-1/progress/1'), { completedCount: 1 }));
  });
});

describe('meta/content (content version)', () => {
  it('anyone can read it, signed in or not', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'meta/content'), { version: 1 });
    });
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'meta/content')));
    await assertSucceeds(getDoc(doc(env.authenticatedContext('user-1').firestore(), 'meta/content')));
  });

  it('a non-admin CANNOT write it', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'meta/content'), { version: increment(1) }, { merge: true }));
  });

  it('an admin CAN raise it', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'user_profiles/admin-1'), {
        userId: 'admin-1', isAdmin: true, streak: 0, totalXp: 0, level: 1,
      });
    });
    const admin = env.authenticatedContext('admin-1').firestore();
    await assertSucceeds(
      setDoc(doc(admin, 'meta/content'), { version: increment(1), updatedAt: serverTimestamp() }, { merge: true }),
    );
  });
});

// The real payload the web outbox sends (src/lib/outboxPayload.ts).
function items(n: number, xp = 10, date = '2026-12-03'): OutboxItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `i${i}`, date, duaId: i + 1, xp, at: Date.UTC(2026, 11, 3, 12, i),
  }));
}

async function sendOutbox(db: Firestore, uid: string, list: OutboxItem[]) {
  const batch = writeBatch(db);
  addOutboxWrites(batch, db, uid, list, { level: 2, streak: 3, lastActiveDate: '2026-12-03' });
  return batch.commit();
}

describe('owner writes: the outbox batch (web payload)', () => {
  const seedProfile = async (extra: Record<string, unknown> = {}) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'user_profiles/user-1'), {
        userId: 'user-1', isAdmin: false, streak: 2, totalXp: 100, level: 1,
        lastActiveDate: '2026-12-02', ...extra,
      });
    });

  it('5 completions in one batch succeed', async () => {
    await seedProfile();
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(sendOutbox(user, 'user-1', items(5)));
    let totalXp = 0;
    await env.withSecurityRulesDisabled(async (ctx) => {
      const snap = await getDoc(doc(ctx.firestore(), 'user_profiles/user-1'));
      totalXp = (snap.data() as { totalXp: number }).totalXp;
    });
    expect(totalXp).toBe(150);
  });

  it('a second batch on the same day merges into the same docs', async () => {
    await seedProfile();
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(sendOutbox(user, 'user-1', items(2)));
    await assertSucceeds(sendOutbox(user, 'user-1', items(3)));
  });

  it('works when the profile doc does not exist yet (created by the batch)', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(sendOutbox(user, 'user-1', items(3)));
  });

  it('works on an old profile with a Timestamp date and an unknown old field', async () => {
    await seedProfile({ lastActiveDate: Timestamp.now(), legacyField: 'x', isPremium: false });
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(sendOutbox(user, 'user-1', items(1)));
  });

  it('a batch adding more than 1,000 XP is refused', async () => {
    await seedProfile();
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(sendOutbox(user, 'user-1', items(21, 50)));
  });

  it('a batch for another user is refused', async () => {
    const user = env.authenticatedContext('user-2').firestore();
    await assertFails(sendOutbox(user, 'user-1', items(1)));
  });
});

describe('owner writes: field and size limits', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'user_profiles/user-1'), {
        userId: 'user-1', isAdmin: false, streak: 2, totalXp: 100, level: 1, isPremium: false,
      });
      await setDoc(doc(db, 'user_activity/user-1/dates/2026-12-03'), { duasCompleted: [1], xpEarned: 10 });
      await setDoc(doc(db, 'user_progress/user-1/duas/1'), { duaId: 1, completedCount: 1 });
    });
  });
  const user = () => env.authenticatedContext('user-1').firestore();

  it('the iOS profile save shape is allowed (hand copy of FirebaseUserService)', async () => {
    await assertSucceeds(setDoc(doc(user(), 'user_profiles/user-1'), {
      userId: 'user-1', streak: 3, totalXp: 120, level: 2, isAdmin: false,
      createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
      displayName: 'Amina', lastActiveDate: '2026-12-03',
    }, { merge: true }));
  });

  it('the iOS outbox batch shape is allowed (hand copy of SyncOutbox)', async () => {
    const db = user();
    const batch = writeBatch(db);
    batch.set(doc(db, 'user_activity/user-1/dates/2026-12-04'), {
      duasCompleted: [2, 3], xpEarned: increment(25), userId: 'user-1', date: '2026-12-04',
      updatedAt: serverTimestamp(),
    }, { merge: true });
    batch.set(doc(db, 'user_progress/user-1/duas/2'), {
      duaId: 2, completedCount: increment(1), lastCompleted: Timestamp.now(), userId: 'user-1',
      updatedAt: serverTimestamp(),
    }, { merge: true });
    batch.set(doc(db, 'user_profiles/user-1'), {
      userId: 'user-1', totalXp: increment(25), level: 1, streak: 3, lastActiveDate: '2026-12-04',
      updatedAt: serverTimestamp(),
    }, { merge: true });
    await assertSucceeds(batch.commit());
  });

  it('"reset progress" (totalXp to 0) is allowed', async () => {
    await assertSucceeds(updateDoc(doc(user(), 'user_profiles/user-1'), {
      streak: 0, totalXp: 0, level: 1, lastActiveDate: null,
    }));
  });

  it('sign-up name save is allowed', async () => {
    await assertSucceeds(setDoc(doc(user(), 'user_profiles/user-1'),
      { displayName: 'Yusuf', updatedAt: serverTimestamp() }, { merge: true }));
  });

  it('XP cannot jump by more than 1,000, or go down to a non-zero value', async () => {
    await assertFails(updateDoc(doc(user(), 'user_profiles/user-1'), { totalXp: 5000 }));
    await assertFails(updateDoc(doc(user(), 'user_profiles/user-1'), { totalXp: 50 }));
    await assertSucceeds(updateDoc(doc(user(), 'user_profiles/user-1'), { totalXp: 1100 }));
  });

  it('unknown profile fields and isPremium cannot be written by the owner', async () => {
    await assertFails(updateDoc(doc(user(), 'user_profiles/user-1'), { hacker: true }));
    await assertFails(updateDoc(doc(user(), 'user_profiles/user-1'), { isPremium: true }));
  });

  it('a display name longer than 100 characters is refused', async () => {
    await assertFails(updateDoc(doc(user(), 'user_profiles/user-1'), { displayName: 'x'.repeat(101) }));
  });

  it('a new profile may not carry unknown fields', async () => {
    const other = env.authenticatedContext('user-9').firestore();
    await assertFails(setDoc(doc(other, 'user_profiles/user-9'), { userId: 'user-9', isPremium: true }));
  });

  it('activity: unknown fields and big XP jumps are refused', async () => {
    const ref = doc(user(), 'user_activity/user-1/dates/2026-12-03');
    await assertFails(setDoc(ref, { hacker: 1 }, { merge: true }));
    await assertFails(setDoc(ref, { xpEarned: increment(5000) }, { merge: true }));
    await assertFails(setDoc(ref, { duasCompleted: Array.from({ length: 201 }, (_, i) => i) }, { merge: true }));
    await assertSucceeds(setDoc(ref, { xpEarned: increment(15) }, { merge: true }));
  });

  it('progress: unknown fields and big count jumps are refused', async () => {
    const ref = doc(user(), 'user_progress/user-1/duas/1');
    await assertFails(setDoc(ref, { hacker: 1 }, { merge: true }));
    await assertFails(setDoc(ref, { completedCount: increment(1000) }, { merge: true }));
    await assertSucceeds(setDoc(ref, { completedCount: increment(1) }, { merge: true }));
  });
});

describe('user_routines', () => {
  const routine = {
    activeJourneyIds: [1, 2],
    customHabits: [{ id: 'a', duaId: 7, timeSlot: 'morning', sortOrder: 0, addedAt: '2026-12-03T10:00:00.000Z' }],
    userId: 'user-1',
    updatedAt: serverTimestamp(),
  };

  it('the owner CAN write and read their routine', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertSucceeds(setDoc(doc(user, 'user_routines/user-1'), routine));
    await assertSucceeds(setDoc(doc(user, 'user_routines/user-1'), { ...routine, activeJourneyIds: [3] }));
    await assertSucceeds(getDoc(doc(user, 'user_routines/user-1')));
  });

  it('another user CANNOT read or write it', async () => {
    const other = env.authenticatedContext('user-2').firestore();
    await assertFails(setDoc(doc(other, 'user_routines/user-1'), routine));
    await assertFails(getDoc(doc(other, 'user_routines/user-1')));
  });

  it('unknown fields and oversized lists are refused', async () => {
    const user = env.authenticatedContext('user-1').firestore();
    await assertFails(setDoc(doc(user, 'user_routines/user-1'), { ...routine, hacker: 1 }));
    await assertFails(setDoc(doc(user, 'user_routines/user-1'), {
      ...routine, activeJourneyIds: Array.from({ length: 51 }, (_, i) => i),
    }));
    await assertFails(setDoc(doc(user, 'user_routines/user-1'), { ...routine, customHabits: 'nope' }));
  });
});
