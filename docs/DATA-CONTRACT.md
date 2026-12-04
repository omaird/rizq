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

Not built yet. See Feature 4 of the launch plan. Today the chosen journeys and
custom habits are on the device only (web `localStorage`, iOS `UserDefaults`).
The web copy keys its daily completions by the local day too.

## Known mismatches between web and iOS

Fixed on 2026-12-03:

1. `lastActiveDate` type: string (web) against Timestamp (iOS). Now a string on both.
2. Day boundary: UTC (web) against local (iOS), for `lastActiveDate`, for the
   `user_activity` document ID, and for the web week calendar. Now local on both.
3. Shown streak: both platforms showed the stored number after missed days. Now computed.

Still open (not fixed here; listed so nobody is surprised):

4. **Profile write is not safe on iOS.** Web `addXp` is a Firestore transaction.
   iOS `addXp` reads the profile, then writes the whole document with merge. Two
   devices that write close together can lose XP. Owner: the cost-guard plan
   (outbox).
5. **iOS re-writes fields it did not change** on every profile save: `userId`,
   `isAdmin`, `createdAt`, and `updatedAt` as a device time (web uses the server
   time). If the read missed `createdAt`, iOS writes "now" over it.
6. **`email` and `photoURL`** are written by web only. A user who only uses iOS
   has blank cells in the web admin list.
7. **`isPremium`** is read by iOS admin code. Nothing writes it, and web does not
   know the field.
8. **Reset progress:** web sets `lastActiveDate` to `null`; iOS deletes the
   field. Both read as "no date", so this is harmless.
9. **Extra copy fields:** iOS writes `userId` and `date` into activity documents
   and `userId` into progress documents; web does not. Web writes `updatedAt`
   into both; iOS does not. No reader depends on these.
10. **XP is paid again for a repeat of the same dua on the same day**, on both
    platforms. `duasCompleted` has no duplicates, but `xpEarned` and `totalXp`
    still grow. Owner: Feature 3 of the launch plan.
11. **A completion is three separate writes** on both platforms (activity,
    progress, profile). A failure in the middle leaves them out of step. Owner:
    the cost-guard plan.
12. **iOS has two copies of the completion code:** `FirestoreService.swift`
    (used by Adkhar) and `FirebaseUserService.swift` (used by Practice and
    Home). Both now use `StreakRule`, so they agree on dates. Owner: Feature 3.
13. **Dua ID type in app code:** web keeps dua IDs as strings and converts to a
    number at the Firestore edge. iOS uses `Int` everywhere. The stored type is
    a number on both.
14. **Default display name:** web creates the profile with `"Traveler"` when the
    auth account has no name. iOS creates it with no `displayName` and shows
    "Friend".
15. **Admin "active today"** compares `lastActiveDate` with the admin's local
    day. A user in another time zone can be counted a day off.
16. **Rules do not check shapes.** `firestore.rules` lets the owner write any
    type to any of these fields (except `isAdmin`). The contract is kept by app
    code only.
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
