# RIZQ status: done and pending

**Date:** 2026-12-03
**Judged against:** `origin/main` at `7fa7b13`
**How:** each item was checked against the code, not against PR titles or old checkboxes. Nothing was run on a device.

This file replaces the checkboxes in the old plan files. Those are stale.

---

## 1. Must fix before any launch

| # | What | Where | Size |
|---|------|-------|------|
| 1 | ~~Neon owner password is in public git history.~~ Closed 2026-12-04: the owner deleted the Neon project. Its endpoint `ep-green-fire-af4a3sg5` answers "endpoint not found". The leaked password opens nothing. | commit `b32cb43`, `RIZQ-iOS/RIZQ/Info.plist:50` | Done |
| 2 | A stranger can use up the free Firebase quota. Add App Check and tighten owner-write rules. | `firestore.rules:26-46,53-88` | M, see `.agents/plans/free-forever-cost-guard.md` |
| 3 | iOS has no "Delete account". Apple rejects this. Rules also block it. | `RIZQ-iOS/RIZQ/Features/Settings/`, `firestore.rules:65` | M |
| 4 | iOS has Google sign-in but no "Sign in with Apple". Apple rejects this. | `RIZQ-iOS/RIZQ/Features/Auth/AuthView.swift:73-85`, `RIZQ.entitlements` | S |
| 5 | Landing page shows fake "+2k" users. | `src/pages/LandingPage.tsx:121-129` | S |
| 6 | Privacy, Terms and About links go to Not Found. No privacy policy exists. | `src/pages/LandingPage.tsx:260-262`, `src/App.tsx` | S |
| 7 | App icon has an alpha channel. App Store upload fails. | `RIZQ-iOS/RIZQ/Assets.xcassets/AppIcon.appiconset/AppIcon.png` | S |
| 8 | Widget shows made-up numbers (12 / 45 / 342) when there is no data. | `RIZQ-iOS/RIZQWidget/RIZQWidget.swift:346` | S |
| 9 | Routines (chosen journeys, custom habits) stay on one device on BOTH platforms. Streak resets when you switch platform. XP can be paid twice. | `src/hooks/useUserHabits.ts:13`, `RIZQ-iOS/RIZQKit/Services/Persistence/HabitStorage.swift:46`, `src/contexts/AuthContext.tsx:306`, `FirebaseUserService.swift:492` | L, see `.agents/plans/launch-blockers-and-sync.md` |
| 10 | CI does not protect `main`. Last run on `main` failed. iOS build and e2e cannot fail the check. | `.github/workflows/ci.yml` | S |

## 2. Audit plan (`docs/audit/2026-05-12-audit-execution-plan.md`)

**Done (19):** #01, #04, #07, #08, #09, #10, #11, #14, #15, #16, #17, #18, #22, #23, #24, #25, #27, #28, #29.

**Still open (11):**

| # | Item | What is left |
|---|------|--------------|
| 02 | Ports | `README.md:43,47,53` says 5173. The real port is 8081. |
| 03 | CI | Works, but does not block merges. See row 10 above. |
| 05 | `no-unused-vars` lint rule | Still off at `eslint.config.js:23`. |
| 06 | Move iOS service clients | PR #23 is open since May. Merge it. |
| 12 | iOS tests | Thin. Add failure paths for Journeys, Home, Practice. |
| 13 | Dead web code | `AdminDashboardPage.tsx:35-46` still has its own count query. |
| 19 | lovable-tagger | Delete stale `ffb.lockb`. |
| 20 | README | Same port fix as #02. |
| 21 | Widget | Fake numbers and own colour set. See row 8 above. |
| 26 | Pre-commit hook | No husky, no lint-staged. |
| 30 | `Rizqapp/` folder | Still on disk. 471 MB. No remote backup. |

## 3. Six persona journeys (`docs/6-PERSONA-JOURNEYS-PLAN.md`)

| Item | State |
|------|-------|
| New Beginnings journey | Done in seed (`scripts/seed-firestore.cjs:414`). Not confirmed in live Firestore. |
| Family Fortress | Pending |
| Inner Peace | Pending |
| Rizq Abundance rename | Pending (still `rizq-seeker`) |
| New dua fields in the apps | Pending (only in the seed script) |
| Breathing and Quick Relief UI | Pending |

## 4. iOS master plan (`RIZQ-iOS/docs/00-MASTER-PLAN.md`)

| Phase | State |
|-------|-------|
| 1 Database layer (Neon) | Obsolete. Firestore replaced it. |
| 2 Core features | Done |
| 3 User data | Done |
| 4 Habits | Done |
| 5 UI alignment | Parts exist. Look not compared on device. |
| 6 Testing | Partly. 3 snapshot tests. No UI test target. |

## 5. Foundation milestone (`docs/superpowers/plans/2026-05-08-foundation-milestone.md`)

Done, except:
- 3.3: routines still on the device only (row 9 above).
- 3.6: staging smoke test not confirmed.
- M.1: no `m1` tag. Root `CLAUDE.md` still describes Neon and Better Auth.

## 6. Older plan files

| File | State |
|------|-------|
| `.agents/plans/ios-home-page-redesign.md` | Done |
| `.agents/plans/ios-library-rebuild.md` | Done |
| `.agents/plans/neon-to-firebase-migration.md` | Done |
| `.agents/plans/cleanup-sprint-debug-and-git.md` | Done |
| `.agents/plans/comprehensive-rizq-improvements.md` | Mostly done |
| `.agents/plans/rizq-ios-neon-integration.md` | Obsolete |
| `.agents/plans/adkhar-card-redesign.md` | Partly |
| `.agents/plans/testflight-deployment.md` | Partly. Upload not confirmed. |
| `.agents/plans/ios-visual-design-improvement.md` | Pending |
| `.agents/plans/rizq-achievement-badges-figma.md` | Pending (1 of 20) |
| `.agents/plans/satin-metal-badges.md` | Pending. Satin is linked but never used. |
| `.claude/plans/habits-tab-redesign.md` | Done |
| `.claude/plans/ios-library-redesign.md` | Done |
| `.claude/plans/quirky-inventing-seahorse.md` | Done |
| `RIZQ-iOS/NEON_INTEGRATION_SPEC.md` | Obsolete |
| `RIZQ-iOS/docs/admin-integration/ADMIN_INTEGRATION_SPEC.md` | Done |

**Safe to move to an archive folder:** every file marked Done or Obsolete above, plus `RIZQ-iOS/docs/00-MASTER-PLAN.md` and phase docs 01 to 05.

## 7. New plans (2026-12-03)

These files are in `.agents/plans/`. That folder is gitignored, so the plans exist on this disk only. Nothing is committed.

| Plan | File | Size |
|------|------|------|
| A. Launch blockers and sync | `.agents/plans/launch-blockers-and-sync.md` | 5 features, 26 tasks |
| B. Free forever at zero cost | `.agents/plans/free-forever-cost-guard.md` | 6 features, 26 tasks |
| C. Warm glass surfaces | `.agents/plans/warm-glass-surfaces.md` | 5 features, 23 tasks |
| D. Living mascot and motion | `.agents/plans/living-mascot-motion.md` | 6 features, 48 tasks |
| E. By Heart + word meanings (unique feature) | `.agents/plans/by-heart-and-meanings.md` | being written |
| ~~The counter that listens~~ | `.agents/plans/listening-counter.md` | Dropped by owner 2026-12-04 |
| Positioning draft | `.agents/product-marketing.md` | |

### Build order

1. **A, Feature 1** (store compliance) and **A, Feature 5** (honest surfaces). Small. Unblocks the App Store.
2. **A, Feature 2** (date contract and true streak).
3. **B** (cost guard). It rebuilds how completions are saved.
4. **A, Features 3 and 4** (paid once; routines in Firestore). They sit on top of B.
5. **E, Feature 1** (a proof of By Heart on one dua). Then the word-meanings content, which needs a reviewer.
6. **C** (glass), then **D** (mascot). Design work goes last so it lands on stable screens.
7. **E, the rest**, after the owner approves the proof and the meanings content.

Run the plans one at a time. Their line numbers were read on 2026-12-03 and shift after each plan lands. Re-check them first.

### Which plan owns which shared file

| File or area | Owner | Others must |
|--------------|-------|-------------|
| Completion write path: `src/hooks/useActivity.ts`, `src/lib/outbox.ts`, `FirebaseUserService.swift` save code | B | A adds a guard only. No second write path. |
| `lastActiveDate` shape and "today" rule: `src/contexts/AuthContext.tsx`, `docs/DATA-CONTRACT.md` | A | B writes in that shape. |
| `firestore.rules` | A then B, in build order | Each adds its own rules tests. |
| `src/pages/LandingPage.tsx` | A first (remove fake proof, fix links), then C (hero lens) | D does not touch it. |
| Practice screen (`src/pages/PracticePage.tsx`, `RIZQ-iOS/RIZQ/Features/Practice/`) | C for the surface, D for motion, E for By Heart and meanings | Land in the order C, D, E. |
| Root `CLAUDE.md`, `README.md` | A | B adds its standing cost rules after. |

### Decisions the owner should know about

- **Plan C adds new behaviour, not only a new look:** sticky page headers and a floating practice counter do not exist today. They are optional. Glass on the bottom bar and sheets works without them.
- **Plan D invents one scene:** "Debt Freedom" has no art of its own today (its picture is the Rizq Seeker file).
- **Plan E (unique feature) is By Heart + word meanings.** The voice-counting idea was dropped. Word meanings need a checked meaning for every word, so a reviewer gate comes before release.
- **Known limit in A and B:** a dua done on web and on iOS inside the same sync gap can pay XP twice.

## 8. Not done in this pass

- Old plan files are not ticked off or moved to an archive. That needs its own branch from `origin/main`.
- The disk cleanup waits for the owner's yes.

## 9. Not checked

- Whether the Neon password still works. Nobody tried it.
- Whether live Firestore rules and data match the repo.
- Any TestFlight upload.
- The app running on a real phone.
