import { Link } from "react-router-dom";
import { LegalPageLayout, type LegalSection } from "@/components/legal/LegalPageLayout";

// Draft text. Items in [SQUARE BRACKETS] are decisions for the owner.
const sections: LegalSection[] = [
  {
    heading: "What Razzaq is",
    body: (
      <p>
        Razzaq helps you practise duas and keep a daily habit. It shows the Arabic text, a
        transliteration, a translation and a source. It counts your repetitions and records your
        streak, XP and level.
      </p>
    ),
  },
  {
    heading: "Price",
    body: (
      <p>
        Razzaq is free. There are no purchases, no subscriptions and no ads.
      </p>
    ),
  },
  {
    heading: "About the dua content",
    body: (
      <>
        <p>
          We take care with the dua texts and their sources. But a qualified scholar has not yet
          reviewed all of the content. Some sources name a book without a hadith number.
        </p>
        <p>
          Razzaq is a practice aid. It does not give religious rulings. For questions of religious
          practice, ask a scholar you trust.
        </p>
        <p>If you find an error, tell us at the contact address on this page.</p>
      </>
    ),
  },
  {
    heading: "Your account",
    body: (
      <ul>
        <li>You need an account to save your progress.</li>
        <li>Keep your sign-in details safe. You are responsible for what is done with your account.</li>
        <li>You can stop using Razzaq at any time. You can ask us to delete your account.</li>
      </ul>
    ),
  },
  {
    heading: "Fair use",
    body: (
      <ul>
        <li>Do not try to break the app or get into the data of other people.</li>
        <li>Do not use the app against the law.</li>
        <li>We can suspend an account that does these things.</li>
      </ul>
    ),
  },
  {
    heading: "No guarantee",
    body: (
      <>
        <p>
          We supply Razzaq as it is. We try to keep it correct and available, but we do not promise
          that it has no errors or that it is always online. Progress data can be lost if there is
          a fault.
        </p>
        <p>
          As far as the law allows, we are not liable for loss that comes from your use of the app.
        </p>
        <p>[OWNER TO ADD: the legal name of the operator and the governing law.]</p>
      </>
    ),
  },
  {
    heading: "Your data",
    body: (
      <p>
        The <Link to="/privacy" className="text-accent underline underline-offset-4 hover:text-foreground">Privacy page</Link>{" "}
        says what we store and who can see it.
      </p>
    ),
  },
  {
    heading: "Changes to these terms",
    body: (
      <p>
        If we change these terms, we will change this page and its date. If you continue to use
        Razzaq after a change, you accept the new terms.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms"
      lastUpdated="3 December 2026"
      intro="These are the rules for the use of the Razzaq web app. They are short on purpose."
      sections={sections}
    />
  );
}
