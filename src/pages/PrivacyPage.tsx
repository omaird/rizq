import { LegalPageLayout, type LegalSection } from "@/components/legal/LegalPageLayout";
import { LEGAL_CONTACT_PLACEHOLDER } from "@/components/legal/legal-contact";

// Draft text. Each statement here was checked against the web code
// (AuthContext, useActivity, useUserHabits, firestore.rules). If the code
// changes what it stores, change this page in the same pull request.
const sections: LegalSection[] = [
  {
    heading: "The short version",
    body: (
      <ul>
        <li>Razzaq is free. There are no ads.</li>
        <li>We do not sell your data. We do not share it with advertisers.</li>
        <li>We keep only what the app needs to show your practice and progress.</li>
      </ul>
    ),
  },
  {
    heading: "What we store about you",
    body: (
      <>
        <p>When you sign in, we store these items in our database:</p>
        <ul>
          <li>Your email address.</li>
          <li>Your display name.</li>
          <li>The link to your profile photo, if your sign-in account has one.</li>
          <li>Your practice activity: which duas you completed, on which day, and how many times.</li>
          <li>Your XP, your level, your streak, and the last day you practised.</li>
          <li>The date your profile was made.</li>
        </ul>
      </>
    ),
  },
  {
    heading: "How you sign in",
    body: (
      <>
        <p>
          Sign-in uses Firebase Authentication, a Google service. You can sign in with Google,
          with GitHub, or with an email and password.
        </p>
        <p>
          Firebase keeps your password in a protected form. We cannot see it. If you use Google or
          GitHub, they give us your name, email address and profile photo link.
        </p>
      </>
    ),
  },
  {
    heading: "What stays in your browser",
    body: (
      <>
        <p>The app saves some items on your device, in browser storage:</p>
        <ul>
          <li>The journeys you chose and your custom habits.</li>
          <li>Which habits you ticked off on each day.</li>
          <li>Your light or dark theme.</li>
          <li>Which sign-in method you used last.</li>
          <li>A flag that says you saw the welcome message.</li>
          <li>A copy of app data, so the app can work when your connection is poor.</li>
        </ul>
        <p>We do not use advertising cookies or analytics trackers.</p>
      </>
    ),
  },
  {
    heading: "Where your data is kept",
    body: (
      <>
        <p>
          Your data is kept in Firebase Authentication and Cloud Firestore. Google runs these
          services for us. Our database is in the United States.
        </p>
        <p>
          The app loads its fonts from Google Fonts. Because of this, your browser sends a request
          to Google when a page opens.
        </p>
      </>
    ),
  },
  {
    heading: "Who can see your data",
    body: (
      <ul>
        <li>You can see your own data.</li>
        <li>Other users cannot see your profile or your activity.</li>
        <li>
          App administrators can see activity, and can see, change or delete profiles. They use
          this to run the app.
        </li>
        <li>Google processes the data as our service provider.</li>
      </ul>
    ),
  },
  {
    heading: "Your choices",
    body: (
      <>
        <p>
          You can change your display name in Settings. You can reset your progress in Settings.
        </p>
        <p>
          To get a copy of your data, or to delete your account and its data, write to us at{" "}
          <span className="font-mono text-sm">{LEGAL_CONTACT_PLACEHOLDER}</span>.
        </p>
      </>
    ),
  },
  {
    heading: "Changes to this page",
    body: (
      <p>
        If we change what we store or how we use it, we will change this page and its date.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPageLayout
      title="Privacy"
      lastUpdated="3 December 2026"
      intro="This page says what the Razzaq web app stores about you, where it is kept, and who can see it."
      sections={sections}
    />
  );
}
