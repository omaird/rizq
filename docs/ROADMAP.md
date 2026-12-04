# RIZQ roadmap: everything pending

**Date:** 2026-12-04
**Goal:** get RIZQ upgraded, launched, and in good shape. Free forever.
**Sources:** readiness review, Fable review, plan audit, cost check (2026-12-03), and the owner's decisions since.
**Detail:** each item points to the plan that holds the step-by-step tasks. Plans live in `.agents/plans/` (on this disk only, not in git).

**Who:**
- **You** = only the owner can do it (accounts, approvals, content sign-off).
- **Claude** = a build session can do it.

**Size:** S = under a day. M = 1 to 3 days. L = a week or more.

---

## Already done (2026-12-03 to 2026-12-04)

| Done | Where |
|------|-------|
| Folder cleanup: 1.7 GB to 864 MB | local disk |
| Old Neon database deleted; dead Neon lines removed from `.env` | Neon console, `.env` |
| All old plans audited | `docs/STATUS.md` |
| Five new plans written | `.agents/plans/` |
| Sign in with Apple, Delete account, clean icon, real widget numbers | PR #25 |
| Fake "+2k users" removed; Privacy and Terms pages (drafts) | PR #25 |
| Content fixes: SubhanAllah 100x, journey XP totals, source and review fields | PR #25 |
| Streak date rule: web and iOS agree | PR #25 |
| Glass bottom bar and sheets, web and iOS | PR #25 |
| Mascot redrawn in layers; Morning Warrior scene moves (preview only) | PR #25 |
| iOS app builds again on Xcode 27.2 (TCA 1.26.2) | PR #25 |
| GitHub checks fixed (Ubuntu image, iOS build flag) | PR #25 |
| Unique feature chosen: By Heart + word meanings | `.agents/product-marketing.md` |

---

## Phase 0: Land what is built

Nothing below is live until this phase is done.

| # | Task | Who | Size | Done when |
|---|------|-----|------|-----------|
| 0.1 | Add the mascot "eyes A approved" commit (`4bfbfad`) to PR #25 | Claude | S | Commit is on the PR branch |
| 0.2 | Merge PR #25 into `main` | You approve, Claude merges | S | PR #25 is merged |
| 0.3 | Deploy the new `firestore.rules` to Firebase | You approve, Claude runs | S | Live rules match the repo. Without this, Delete account fails partway. |
| 0.4 | Decide PR #23 (move iOS service clients, open since May, checks fail). Rebase on new `main` or close it | You decide | S | PR #23 is merged or closed |
| 0.5 | Turn on "Sign in with Apple" for App ID `com.rizq.app` in the Apple Developer portal; regenerate profiles | You | S | Capability is on |
| 0.6 | Turn on the Apple provider in Firebase Auth (Services ID, Team ID, Key ID, private key) | You | S | Apple sign-in works on a real iPhone |
| 0.7 | Test on a real iPhone: Apple sign-in, Delete account (with the test account), streak, glass | You | S | All four work |
| 0.8 | Protect `main` on GitHub: require the Web and iOS checks; remove `continue-on-error` from the iOS job | Claude, you approve the setting | S | A red check blocks a merge |

## Phase 1: Free forever and data you can trust

| # | Task | Who | Size | Plan | Done when |
|---|------|-----|------|------|-----------|
| 1.1 | Ship the duas inside the app; read one small "version" note instead of the full list | Claude | M | B, Features 1, 2, 4 | One read on app open, not 100+ |
| 1.2 | Save completions through a local outbox, sent as one batch | Claude | M | B, Features 3, 5 | 7 writes per session, not 15. Works offline. |
| 1.3 | Pay XP once per dua per day | Claude | S | A, Feature 3 | Re-tick does not add XP, on web and iOS |
| 1.4 | Journeys and custom habits follow you across devices | Claude | M | A, Feature 4 | Add a journey on web, it shows on iPhone |
| 1.5 | Turn on App Check (bot guard) on web and iOS | You set up keys, Claude wires it | M | B, Feature 6 | Requests without App Check are refused |
| 1.6 | Tighten rules: owner writes only allowed fields and sizes | Claude | S | A, Feature 3; B, Task 4 | Rules tests prove it |
| 1.7 | Show a "saved on this device, syncing" note when offline or at the free limit | Claude | S | B, Feature 3 | No silent loss |

**Result:** the free plan holds about 2,850 daily users (today about 300). Estimate from the code.

## Phase 2: Ready to launch

| # | Task | Who | Size | Done when |
|---|------|-----|------|-----------|
| 2.1 | Put the web app online (Vercel). `razzaq.app` points to Vercel but shows "not found" today | Claude, you approve | S | The site loads at the domain |
| 2.2 | Pick one name and domain: the iOS app links to `rizq.app`, the web page says `razzaq.app` | You | S | Both say the same |
| 2.3 | Finish the Privacy and Terms text; add your contact email | You review, Claude edits | S | Pages say "final", not "draft" |
| 2.4 | Find a scholar or qualified reviewer for the 16 duas | You | M | Each dua is marked reviewed, by name |
| 2.5 | Run the updated seed script on live Firestore, after 2.4 | You approve, Claude runs | S | Live content matches the repo |
| 2.6 | Daily reminders on iOS (the app asks for permission but sends nothing) | Claude | S | A reminder arrives at the chosen time |
| 2.7 | Fix the 15 failing iOS tests; update snapshot images for glass | Claude | M | Full iOS test run is green |
| 2.8 | Run the web end-to-end tests in CI and make them required | Claude | S | E2E step is not "continue on error" |
| 2.9 | Remove or fix admin "delete user" (it always fails) | Claude | S | Button is gone or works |
| 2.10 | App Store listing: screenshots, description, privacy answers, support URL | You, Claude drafts | M | Listing is complete |
| 2.11 | TestFlight build and a small test group | You | S | 5 to 10 people use it for a week |
| 2.12 | Remove your Apple ID email from `RIZQ-iOS/fastlane/Appfile` (the repo is public) | Claude | S | No personal email in the repo |

## Phase 3: The unique feature: By Heart + word meanings

| # | Task | Who | Size | Done when |
|---|------|-----|------|-----------|
| 3.1 | Proof on one short dua, web and iOS: words turn to gold dots; "I knew it" / "Show me" | Claude | M | You approve the look |
| 3.2 | Memory levels 0 to 5 with a next-review date; "N duas known by heart" on Home | Claude | M | Progress shows and survives a restart |
| 3.3 | Word meanings content for all 16 duas: a draft from named sources | Claude | M | Every word has Arabic, transliteration, meaning |
| 3.4 | Review the word meanings | You (or your scholar) | M | Marked reviewed |
| 3.5 | Tap a word to see its meaning, web and iOS | Claude | M | Works with screen readers and keyboard |
| 3.6 | Roll out to all duas and the practice sheet | Claude | S | All duas support it |

**Plan:** `.agents/plans/by-heart-and-meanings.md` (being written).

## Phase 4: Look and feel

| # | Task | Who | Size | Plan | Done when |
|---|------|-----|------|------|-----------|
| 4.1 | Glass on the rest: chips, admin header, sign-in panels | Claude | M | C, Features 2, 3 | Matches the bottom bar |
| 4.2 | Optional: sticky glass headers and a floating counter (new behaviour) | You decide, Claude builds | M | C | Your call |
| 4.3 | Landing page "magic lens" over the dawn scene | Claude | M | C, Feature 4 | Works, with a plain fallback |
| 4.4 | The other 13 mascot scenes; remove the 14 old PNGs (about 7 MB) | Claude | L | D, Feature 2 | All journeys move |
| 4.5 | Approve the invented "Debt Freedom" scene (it has no art today) | You | S | D | Yes or no |
| 4.6 | Mascot reacts to you: calm on Home, cheers on completion, sleepy at night, nudge when the streak is at risk | Claude | M | D, Feature 3 | Each state shows at its trigger |
| 4.7 | Practice motion: counter ring fills, soft pulse per count | Claude | S | D, Feature 4 | Fast and calm |
| 4.8 | Quiet the many endless loops; respect "reduce motion" everywhere | Claude | S | D, Feature 5 | Still frame when reduce motion is on |
| 4.9 | Fix text that is too faint (some sand text fails contrast) | Claude | S | C | All text passes WCAG AA |
| 4.10 | The blue "Recommended" tile does not fit the warm look | Claude | S | C | Uses warm tokens |

## Phase 5: More to practise

| # | Task | Who | Size | Done when |
|---|------|-----|------|-----------|
| 5.1 | Add more duas (only 16 today) | You choose, Claude enters | L | 50+ reviewed duas |
| 5.2 | Journeys with days, progress and an end | Claude | L | A journey shows "day 3 of 7" |
| 5.3 | New journeys: Family Fortress, Inner Peace; rename Rizq Seeker to Rizq Abundance | You approve, Claude builds | M | Live in the app |
| 5.4 | Achievements on web (only iOS has them; the landing page promised them) | Claude | M | Same on both |

## Phase 6: Housekeeping

| # | Task | Who | Size |
|---|------|-----|------|
| 6.1 | Move done and obsolete plan files to `docs/archive/` | Claude | S |
| 6.2 | Back up `Rizqapp/` (79 commits, no remote) or delete it | You decide | S |
| 6.3 | Remove the review pictures from the repo after review (about 20 MB) | Claude | S |
| 6.4 | Turn on the `no-unused-vars` lint rule and add a pre-commit hook | Claude | S |
| 6.5 | Delete `ffb.lockb`, the unused Satin package, the unused `adkharService` in HomeFeature, the admin dashboard duplicate query | Claude | S |
| 6.6 | Stop tracking `.agents/plans/` files that slipped into git; decide where plans should live | You decide | S |
| 6.7 | Update `npm` packages with known advisories (react-router open redirect) | Claude | S |
| 6.8 | Delete the old test-account backup `env.bak` in the scratch folder | You | S |
| 6.9 | Tag the foundation milestone (`m1-foundation-complete`) | Claude | S |

---

## Your list (only you can do these)

1. Approve merging PR #25 (0.2) and deploying the rules (0.3).
2. Decide PR #23 (0.4).
3. Apple portal and Firebase setup for Sign in with Apple (0.5, 0.6).
4. Test on a real iPhone (0.7).
5. App Check keys (1.5).
6. Pick one name and domain (2.2).
7. Final Privacy and Terms text (2.3).
8. Find a reviewer for the duas and the word meanings (2.4, 3.4).
9. App Store listing and TestFlight (2.10, 2.11).
10. Approve the By Heart look (3.1) and the Debt Freedom scene (4.5).

## Suggested order of sessions

| Wave | Runs at the same time | Why together |
|------|-----------------------|--------------|
| 1 | Phase 0 (Claude parts) | Land and protect what exists |
| 2 | 1.1 + 1.2 (cost guard) and 3.1 (By Heart proof) | Different files |
| 3 | 1.3 to 1.7 and 2.6 to 2.9, 2.12 | Sit on the cost guard |
| 4 | Phase 3 rest, and 4.4 to 4.8 | After the owner approves the proofs |
| 5 | Phase 4 rest, Phase 5, Phase 6 | Polish and growth |

Launch can happen after Phase 2. Phases 3 to 5 can ship as updates.
