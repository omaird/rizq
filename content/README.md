# Content

`content.json` is the one source of content truth: categories, collections,
duas, journeys and journey_duas, plus a `version` number.

- `npm run content:build` validates it and copies it, byte for byte, to
  `src/data/content.generated.json` (web) and `RIZQ-iOS/RIZQ/Resources/content.json` (iOS).
- `npm run content:check` fails if a copy differs or the data is invalid.
- `scripts/seed-firestore.cjs` seeds Firestore from it and sets `meta/content.version`.
- `scripts/export-content.cjs --diff` compares it with live Firestore.

The apps read content from the bundled copy. They read the one doc
`meta/content` (at most every 6 hours) and download content again only when
its `version` is higher than the version they hold. **After any content change,
raise `version` by one** (the admin panel and the Admin SDK scripts do this in
Firestore for you).

## Content rules

See `docs/content-review/REPORT.md` for the review of every dua.

- `sourceReference`: a list of `{ book, number, grade? }`. Each book and number
  also appears in `source`. `null` means no exact number is known. Do NOT
  guess a number. `grade` is the grade shown on sunnah.com, with the grader
  (Bukhari and Muslim: "Sahih", the collections' accepted status).
- `reviewStatus`: `"unreviewed"`, then `"source-checked"` (checked against
  sunnah.com / quran.com by the content review, see `reviewNotes`), then
  `"reviewed"` only after a named, qualified scholar signs off.
- `transliteration` follows `docs/content-review/TRANSLITERATION.md`.
- `words`: `[{ ar, tr, en }]` in Arabic word order. `ar` is the word exactly as
  it appears in `arabicText` (split at spaces, trailing punctuation removed,
  Quranic pause marks attached to the word before). `wordsSources` names what
  the glosses were checked against. `wordsReviewStatus` is separate from
  `reviewStatus`; `wordsReviewedBy` names the scholar once reviewed.
- A journey's `dailyXp` must equal the sum of `xpValue` of its duas
  (`tests/content/seed-data.test.ts` checks this).
