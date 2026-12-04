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

- `sourceReference`: a list of `{ book, number }`, copied only from `source`.
  `null` means `source` gives no exact number yet. Do NOT guess a number.
- `reviewStatus`: `"unreviewed"` until a named, qualified reviewer signs off,
  then `"reviewed"`.
- A journey's `dailyXp` must equal the sum of `xpValue` of its duas
  (`tests/content/seed-data.test.ts` checks this).
