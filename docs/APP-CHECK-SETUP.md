# App Check setup (owner steps)

App Check makes Firebase accept requests only from the real RIZQ apps. Without
it, anyone who copies the public web config can loop reads and use up the free
daily Firestore quota (50,000 reads), and the app stops for everyone until the
quota resets.

The code is already in the apps, **switched off**:

| Platform | Switch | Off when |
|---|---|---|
| Web | `VITE_APPCHECK_SITE_KEY` in the build environment | empty or missing (and always off with the emulators) |
| iOS | `RIZQAppCheckEnabled` in the app's Info.plist (`RIZQ-iOS/project.yml`) | `NO` (and always off with `USE_FIREBASE_EMULATOR=true`) |

## Status (2026-12-04)

| Step | Status |
|---|---|
| 1. Web key (Fraud Defense, formerly reCAPTCHA Enterprise) | Done by the owner. Site key is in the main checkout's `.env.local` as `VITE_APPCHECK_SITE_KEY` |
| 2. Apps registered in App Check | Done: web with Fraud Defense, iOS with App Attest (Team ID 5SA6M6679W) |
| 3. Debug tokens | Owner: add when needed |
| 4. Switch on in the apps | Web: set `VITE_APPCHECK_SITE_KEY` in the production build environment. iOS: `RIZQAppCheckEnabled` is now YES and the App Attest entitlement is added (development for Debug, production for Release). **Still to do: regenerate the `match` profiles (step 4.2) before the next release archive** |
| 5. Watch metrics | To do, after release |
| 6. Enforcement | OFF. Do not turn on before step 5 |

The web code uses `ReCaptchaEnterpriseProvider` (the classic reCAPTCHA v3
provider is deprecated by Firebase). No secret key is used on the client.

Do the remaining steps in order. **Do not turn on enforcement until step 6.**
Enforcement locks out every app build that does not send App Check tokens.

## Before you start: one decision

The reCAPTCHA key must list the web domains that may use it. Today the web app
is not deployed anywhere public (see "HOSTING" in
`.agents/plans/free-forever-cost-guard.md`). Pick the production domain first
(for example `razzaq.app`). Do not add `localhost` to the key.

## 1. Create a reCAPTCHA Enterprise key (web)

1. Open the Google Cloud console for project `rizq-app-c6468`:
   https://console.cloud.google.com/security/recaptcha?project=rizq-app-c6468
2. If asked, enable the reCAPTCHA Enterprise API.
3. **STOP if it asks for a billing account.** Do not attach one: RIZQ must stay
   on the free Spark plan. In that case leave web App Check off (iOS can still
   use App Check) and tell Claude, so the plan can record the choice.
4. Create key: type **Website**, **score-based** (no checkbox challenge),
   domains = your production domain only.
5. Copy the key ID. This is the **site key**. It is public; it is safe to put
   in the web build.

Free tier: 10,000 assessments per month. App Check uses one per token refresh,
so set a long token time in step 2.

## 2. Register the apps in Firebase App Check

Firebase console → App Check → Apps:
https://console.firebase.google.com/project/rizq-app-c6468/appcheck/apps

1. **Web app**: choose **reCAPTCHA Enterprise**, paste the site key, set the
   token time to live to **7 days** (the maximum; fewer reCAPTCHA assessments).
2. **iOS app** (`com.rizq.app`): choose **App Attest**, keep the default time.
3. Do **not** press "Enforce" anywhere.

## 3. Debug tokens (for development and the simulator)

Firebase console → App Check → Apps → (app) → ⋮ → Manage debug tokens.

- **Web, localhost:** add a token. Put it in your local `.env` as
  `VITE_APPCHECK_DEBUG_TOKEN=...`. It is used only by `npm run dev`. It is a
  secret: never commit it, never set it in a production build.
- **iOS simulator:** run a Debug build once with App Check on (step 4). The
  Xcode console prints `Firebase App Check debug token: ...`. Add that token.

## 4. Switch it on in the apps

**Web:** set the site key where the production build is made (the hosting
provider's environment variables, or `.env.production`):

```bash
VITE_APPCHECK_SITE_KEY=<the site key from step 1>
```

Rebuild and redeploy the web app.

**iOS:**

1. In `RIZQ-iOS/project.yml`, set `RIZQAppCheckEnabled: true` under the RIZQ
   target's Info.plist properties, then run `cd RIZQ-iOS && xcodegen generate`.
2. Add the App Attest capability:
   - Apple Developer portal → Certificates, IDs & Profiles → Identifiers →
     `com.rizq.app` → enable **App Attest**.
   - Add to `RIZQ-iOS/RIZQ/RIZQ.entitlements`:
     ```xml
     <key>com.apple.developer.devicecheck.appattest-environment</key>
     <string>production</string>
     ```
   - fastlane uses `match` profiles. Regenerate them so they carry the new
     capability: `cd RIZQ-iOS && bundle exec fastlane match appstore --force`
     (and `development --force`). Without this the release archive fails to sign.
3. Build, test on a device, ship to TestFlight, then the App Store.

Debug builds use the debug provider (simulator friendly). Release builds use
App Attest.

## 5. Watch the metrics (at least two weeks)

Firebase console → App Check → APIs → **Cloud Firestore**. It shows verified
and unverified requests. Wait until:

- most users run an app version with App Check (old iOS builds send no token),
- the unverified share is small and you know where it comes from.

## 6. Turn on enforcement (only then)

Firebase console → App Check → APIs → Cloud Firestore → **Enforce**.

After this, requests without a valid token are refused. Old iOS builds keep
working from the bundled content and the device, but they stop syncing.

To undo: same screen → **Unenforce**. It takes effect within minutes.

## What Claude did not do

- Did not create any key, register any app, or change anything in the
  Firebase, Google Cloud or Apple consoles.
- Did not turn on enforcement.
- Added the App Attest entitlement in code, but did not regenerate the
  `match` profiles; that needs the owner's Apple account.
