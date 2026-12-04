# RIZQ user data contract

Web (`src/`) and iOS (`RIZQ-iOS/`) write the same Firestore documents for one
user. This file is the one place that says what those documents hold. If you
change a field on one platform, change the other platform and this file in the
same change.

Written 2026-12-03 from the code. Live Firestore data was not read.

## The day rule

**A "day" is the user's LOCAL calendar day, written as a `YYYY-MM-DD` string.**

- Local means the time zone of the device at the moment of the write. Not UTC.
- The day changes at local midnight.
- "Yesterday" is found with calendar arithmetic (one calendar day back), not by
  subtracting 24 hours. Two days a year are 23 or 25 hours long.
- This rule covers two things:
  1. `user_profiles/{uid}.lastActiveDate`
  2. the document ID of `user_activity/{uid}/dates/{date}`

The rule lives in one pure file per platform. Do not compute days anywhere else.

| | Web | iOS |
|---|---|---|
| Rule | `src/lib/streak.ts` | `RIZQ-iOS/RIZQKit/Models/StreakRule.swift` |
| Tests | `tests/unit/streak.test.ts` (`npm run test:unit`) | `RIZQ-iOS/RIZQTests/StreakRuleTests.swift` |

### Streak rules

Both platforms use the same two rules.

**Streak to store, after a completion** (`getNextStreak` / `StreakRule.nextStreak`):

| `lastActiveDate` is | New `streak` |
|---|---|
| today (or a later day) | no change, but at least 1 |
| yesterday | stored streak + 1 |
| older, missing, or unreadable | 1 |

The same write sets `lastActiveDate` to today.

**Streak to show** (`getDisplayStreak` / `StreakRule.displayStreak`):

| `lastActiveDate` is | Shown streak |
|---|---|
| today or yesterday (or a later day) | the stored `streak` |
| older, or missing | 0 |

The shown streak is computed on load. It is never written. The stored `streak`
keeps its old number until the next completion sets it to 1.

- Web: read `currentStreak` from `useAuth()`. Do not show `profile.streak`.
- iOS: call `profile.currentStreak()`. Do not show `profile.streak`.

"A later day" can happen: old web data was the UTC day, which is one day ahead
in the evening west of UTC. It can also happen after travel west. It is not a
missed day, so the streak is kept.

### Old shapes (migration)

Before 2026-12-03 the two platforms did not agree:

| Platform | Wrote `lastActiveDate` as | Day used |
|---|---|---|
| Web | `YYYY-MM-DD` string | UTC |
| iOS | Firestore `Timestamp` | local |

Each platform could not read the other's value, so a user on both platforms lost
their streak. Now:

- **Read:** both platforms accept a string, a `Timestamp`, `null`, or a missing
  field. A `Timestamp` is turned into the local day of the reading device.
- **Write:** both platforms write only the `YYYY-MM-DD` local-day string.
- There is no migration script. A document is rewritten in the new shape by the
  user's next completion. Until then the old shape stays and is still readable.
- An old web string holds the UTC day. It can be off by one day from the local
  day. This cannot be repaired, and the rules above tolerate it.

Other things to know about the switch:

- **Old app versions.** An iOS build from before this change reads only a
  `Timestamp`. After the new web or iOS app writes the string, that old build
  sees "no date" and sets the streak to 1 on its next completion. Users must
  update the iOS app.
- **Old web day keys.** Old web builds also used the UTC day for the
  `user_activity` document ID and for the completion keys in `localStorage`
  (`rizq_user_habits`). Those documents are not renamed. For a user west of UTC
  (or east, in the early morning), an activity saved in the hours where the UTC
  day and the local day differ sits under the neighbour day. Once, at the
  switch, today's ticks can disappear from the web and the same dua can be done
  again for XP. Old days in the week calendar can be one day off.

## `user_profiles/{uid}`

One document per user. Document ID is the Firebase Auth uid.

| Field | Type | Meaning | Written by |
|---|---|---|---|
| `userId` | string | Same as the document ID | web (create), iOS (every save) |
| `displayName` | string or null | Name to show | both |
| `email` | string or null | Copy of the auth email, for the admin list | web only |
| `photoURL` | string or null | Copy of the auth photo, for the admin list | web only |
| `streak` | number (integer) | Stored streak. See "Streak rules" | both |
| `totalXp` | number (integer) | All XP earned | both |
| `level` | number (integer) | Derived from `totalXp`: smallest `L >= 1` with `50*L*L + 50*L > totalXp` | both |
| `lastActiveDate` | string `YYYY-MM-DD` (local day), or null / missing | Last day with a completion | both |
| `isAdmin` | boolean | Admin flag. Owner cannot change it (rules) | web (create), iOS (re-writes the value it read) |
| `isPremium` | boolean | Read by the iOS admin screen only. Nothing writes it | nobody |
| `createdAt` | Timestamp | Creation time | both |
| `updatedAt` | Timestamp | Last write time | both |

## `user_activity/{uid}/dates/{YYYY-MM-DD}`

One document per user per local day. **The document ID is the local day.**

| Field | Type | Meaning | Written by |
|---|---|---|---|
| `duasCompleted` | array of number (integer dua IDs) | Duas completed that day, no duplicates | both |
| `xpEarned` | number (integer) | XP earned that day | both |
| `userId` | string | Copy of the uid | iOS only |
| `date` | string `YYYY-MM-DD` | Copy of the document ID | iOS only |
| `updatedAt` | Timestamp | Last write time | web only |

## `user_progress/{uid}/duas/{duaId}`

One document per user per dua. Document ID is the dua ID as a string.

| Field | Type | Meaning | Written by |
|---|---|---|---|
| `duaId` | number (integer) | Same as the document ID | both |
| `completedCount` | number (integer) | Times completed, all time | both |
| `lastCompleted` | Timestamp | The instant of the last completion | both |
| `userId` | string | Copy of the uid | iOS only |
| `updatedAt` | Timestamp | Last write time | web only |

`lastCompleted` is an instant, not a day. A reader that needs "was it today"
turns it into the local day of the reading device.

## `user_routines/{uid}`

One document per user. The chosen journeys and the custom habits. Written by
both platforms; the whole document is written each time (last write wins).

| Field | Type | Meaning |
|---|---|---|
| `activeJourneyIds` | array of number (integer journey IDs), at most 50 | Journeys the user follows |
| `customHabits` | array of map, at most 100 | Duas the user added by hand |
| `customHabits[].id` | string | Random ID (UUID) made by the device that added it |
| `customHabits[].duaId` | number (integer) | The dua |
| `customHabits[].timeSlot` | string `morning` / `anytime` / `evening` | When to practise |
| `customHabits[].sortOrder` | number (integer) | Order within the user's list |
| `customHabits[].addedAt` | string, ISO-8601 instant | When it was added |
| `updatedAt` | Timestamp (server time) | Last write |

Rules: only the owner reads and writes; the keys are exactly these four.

Sync:

- One read per session (the doc), one write per change. Each device keeps a
  per-user copy (web `localStorage` key `rizq_user_routines_<uid>`, iOS
  `UserDefaults` key `user_routines_<uid>`). The copy is a cache only.
- **First sign-in after the update:** if the server has no doc, the device
  uploads its old local routine once (web `rizq_user_habits`, iOS
  `user_habits`) and marks that it did (`rizq_routines_migrated_<uid>` /
  `routines_migrated_<uid>`). If the server already has a doc, the server
  wins and nothing is uploaded. So a second account on the same device never
  inherits the first account's routine.
- Known limit: the old web key `rizq_user_habits` is not per user. On a
  browser shared by two accounts, the first account to sign in after the
  update receives it (then the key is removed). Accepted: old builds had one
  routine per browser.
- A routine that could not be loaded (no server answer and no cache) is shown
  empty but cannot be changed until it loads, so a whole-doc write cannot wipe
  the routine saved on another device.
- A change made offline or while the cloud is paused is kept in the cache with
  a "dirty" flag and sent (the whole doc) when the cloud is back.
- Daily completion ticks are NOT stored here. "Done today" comes from
  `user_activity` plus the outbox (next section).

## The completion write (the outbox)

A completion is never written straight to Firestore. Both platforms put it in a
local outbox and send all pending completions as **one `writeBatch`**, without
a transaction and without a read. A batch is sent 60 seconds after the last
completion and at most 5 minutes after the first one waiting, when the app
goes to the background, and at start-up. So one practice session is one batch.
The "saved on this device" notice shows when an item has waited over 6 minutes.

Outbox item: `{ id, date (local day), duaId (integer), xp (integer), at (ms) }`.
Web keeps it in `localStorage` key `rizq_sync_outbox`, per uid. iOS keeps it in
`UserDefaults` key `sync_outbox_<uid>`.

One batch writes, for the pending items:

| Document | Write | Fields |
|---|---|---|
| `user_activity/{uid}/dates/{date}` (one per day in the batch) | `set(..., merge: true)` | `duasCompleted: arrayUnion(ids...)`, `xpEarned: increment(sum)`, `userId`, `date`, `updatedAt: serverTimestamp()` |
| `user_progress/{uid}/duas/{duaId}` (one per dua in the batch) | `set(..., merge: true)` | `duaId`, `completedCount: increment(count)`, `lastCompleted: Timestamp(last item's time)`, `userId`, `updatedAt: serverTimestamp()` |
| `user_profiles/{uid}` | `set(..., merge: true)` | `userId`, `totalXp: increment(sum)`, `level`, `streak`, `lastActiveDate`, `updatedAt: serverTimestamp()` |

- `level`, `streak` and `lastActiveDate` come from the device's own profile
  after the pending items are applied to it. `lastActiveDate` is the newest
  item's `date`, not "today at send time". `totalXp` is exact because it uses
  `increment`.
- One batch adds at most **1,000 XP** (the rules cap). The outbox splits a
  larger backlog over several batches.
- Before sending, the items are stamped with a `batchId`. Stamped items are
  never sent again. On success they are removed; on error the stamp is removed
  so they are sent later. A `resource-exhausted` (quota) error pauses all cloud
  calls for 30 minutes. A `permission-denied` error is not retried in a loop:
  the items stay and the sync notice stays on.
- **Start-up check.** If the app closed while a batch was being sent, its
  items are still stamped at the next start. The send may have arrived, or may
  have been lost (a write started while a page or app dies can miss the SDK's
  own queue). After the session's week query succeeds (no extra read; the SDK
  shows its own queued writes in query results), each such item is checked:
  its dua is in the server's doc for its day → it arrived, drop it; its day is
  in the week but the dua is missing → it was lost, remove the stamp so it is
  sent again (and add its XP back on screen); its day is older than the week →
  drop it. If the week query failed or the cloud is paused, the check waits for
  a later start; stamped items are never resent blindly. Do NOT use
  `waitForPendingWrites` for this: it returns at once for a lost write. The
  first batch of a session is sent after this check.
- Accepted edge: a batch the server rejects after the app closed (it is not in
  the week data, so it is sent again; if it was a rules refusal it stays
  refused and the sync notice stays on).

### XP is paid once per dua per local day

Before a completion goes into the outbox, the app checks "done today": the
union of today's `user_activity` doc (from the week query), the pending outbox
items, and a per-user local record of the duas completed today on this device
(web `rizq_completed_today_<uid>`, iOS `completed_today_<uid>`), which outlives
a flush and an offline reload. If the dua is there, the tick is shown but no XP
is added and nothing is queued. An iOS Adkhar untick followed by a tick does
not pay again.

**Known limit, accepted:** the same dua completed on web and on iOS inside the
same sync gap pays twice. `increment` is not idempotent across devices, and a
check would need a read or a transaction on the completion path, which this
design avoids to stay inside the free quota.

### Rules limits on owner writes

| Document | Owner may write only these keys | Size limits |
|---|---|---|
| `user_profiles` | `userId`, `displayName`, `email`, `photoURL`, `streak`, `totalXp`, `level`, `lastActiveDate`, `isAdmin` (unchanged, or `false` on create), `isPremium` (unchanged), `createdAt`, `updatedAt` | `totalXp` rises by at most 1,000 per write, or is set to 0 (reset). `displayName` at most 100 characters |
| `user_activity/.../dates/{date}` | `duasCompleted`, `xpEarned`, `userId`, `date`, `updatedAt` | `duasCompleted` at most 200 items; `xpEarned` rises by at most 1,000 per write |
| `user_progress/.../duas/{duaId}` | `duaId`, `completedCount`, `lastCompleted`, `userId`, `updatedAt` | `completedCount` rises by at most 500 per write |
| `user_routines/{uid}` | `activeJourneyIds`, `customHabits`, `updatedAt` (+ `userId`) | 50 journeys, 100 custom habits |

Updates are checked on the keys that change, so an old document with an extra
field is still writable.

## Known mismatches between web and iOS

Fixed on 2026-12-03:

1. `lastActiveDate` type: string (web) against Timestamp (iOS). Now a string on both.
2. Day boundary: UTC (web) against local (iOS), for `lastActiveDate`, for the
   `user_activity` document ID, and for the web week calendar. Now local on both.
3. Shown streak: both platforms showed the stored number after missed days. Now computed.

Still open (not fixed here; listed so nobody is surprised):

4. ~~Profile write is not safe on iOS.~~ Fixed by the outbox: both platforms
   add XP with `increment`.
5. **iOS re-writes fields it did not change** on every profile save: `userId`,
   `isAdmin`, `createdAt`, and `updatedAt` as a device time (web uses the server
   time). If the read missed `createdAt`, iOS writes "now" over it.
6. **`email` and `photoURL`** are written by web only. A user who only uses iOS
   has blank cells in the web admin list.
7. **`isPremium`** is read by iOS admin code. Nothing writes it, and web does not
   know the field.
8. **Reset progress:** web sets `lastActiveDate` to `null`; iOS deletes the
   field. Both read as "no date", so this is harmless.
9. ~~Extra copy fields differ.~~ Both platforms now write the same fields (see
   the outbox table).
10. ~~XP is paid again for a repeat of the same dua on the same day.~~ Fixed on
    one device (see "XP is paid once"). Across two devices inside one sync gap
    it can still pay twice.
11. ~~A completion is three separate writes.~~ Fixed: one batch.
12. ~~iOS has two copies of the completion code.~~ Fixed: one path (the outbox).
13. **Dua ID type in app code:** web keeps dua IDs as strings and converts to a
    number at the Firestore edge. iOS uses `Int` everywhere. The stored type is
    a number on both.
14. **Default display name:** web creates the profile with `"Traveler"` when the
    auth account has no name. iOS creates it with no `displayName` and shows
    "Friend".
15. **Admin "active today"** compares `lastActiveDate` with the admin's local
    day. A user in another time zone can be counted a day off.
16. **Rules check keys and sizes, not every type.** See "Rules limits on owner
    writes". Field types are kept by app code.
17. **The iOS `UserProfile` model keeps `lastActiveDate` as a `Date`.** The
    string is converted at the Firestore mapping edge (noon of that local day).
    The model's `Codable` keys are still snake_case from the old Neon API; they
    are not used for Firestore.

## Known limits of the day rule

- A user who changes time zone can gain or lose one day at the edge. Travel
  west after a late practice makes `lastActiveDate` "tomorrow"; the rules keep
  the streak. Travel east can skip a local day and break a streak.
- A user with two devices in different time zones gets the day of the device
  that wrote last.
- A device with a wrong clock writes a wrong day. Nothing checks it.
- **iOS widget.** Only an Adkhar habit completion saves the last active day
  for the widget (`widget_last_active_day`). A user who practises only in the
  Practice tab gets a widget that shows 0 two days after their last Adkhar
  tick. The streak number sent to the widget is also the number from before
  that completion, so it can be one low on the first completion of a day. The
  widget needs its own data path; that is not built.
- The streak shown is computed when the profile loads (web: on each render;
  iOS Home and Adkhar: on each load; iOS widget: on each timeline refresh). A
  screen left open across midnight shows the old number until it reloads.
