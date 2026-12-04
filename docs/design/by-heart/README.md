# By Heart: proof on dua 3 (owner gate a)

Feature 1 of `.agents/plans/by-heart-and-meanings.md`. Dua 3 ("Seeking Rizq", 9 words, wraps to 2 or 3 lines).
Dev and debug builds only. Production web builds and iOS release builds do not show it.

## Screenshots

| Level | Web (375 px wide) | iOS (iPhone 17e simulator) |
|---|---|---|
| 0, nothing hidden | `web-level-0.png` | `ios-level-0.png` |
| 2, half the words are dots | `web-level-2.png` | `ios-level-2.png` |
| 2, dark | `web-level-2-dark.png` | `ios-level-2-dark.png` |
| 4, all words dots, transliteration hidden | `web-level-4.png` | `ios-level-4.png` |
| 5, translation also hidden | `web-level-5.png` | `ios-level-5.png` |
| Word meaning open (level 2, word 1) | `web-word-meaning.png` | `ios-word-meaning.png` |
| Reduced motion, level 1 just after "I knew it" | `web-level-1-reduced-motion.png` | not taken |

Web shots are 375 px wide and 1180 px tall, so the bottom bar does not cover the By Heart buttons.

## How to see it

- Web: `npm run dev`, sign in, open `/practice/3?byHeartLevel=0..5`.
- iOS: build Debug, then `xcrun simctl launch <udid> com.rizq.app -byHeartProof YES -byHeartLevel 2`. This opens the real practice screen on dua 3 with a mock user client, with no sign-in and no Firestore. The "Debug level" stepper under the buttons also forces a level.
- Web checks and screenshots: `BY_HEART_SHOTS=1 npx playwright test e2e/by-heart-proof.spec.ts` (needs the auth and Firestore emulators).

## What it shows

- Hidden words become 6 px / 6 pt dots in sand deep `#A67C52`. Each word keeps its own width, so the line breaks never move. The web test checks that every word box keeps its width and position at levels 0, 2, 4 and 5.
- "I knew it", "Show me" and "Peek" sit under the card, outside the tap-to-count area. Tests check that these buttons, a word tap and closing the meaning card never count a repetition.
- The word meanings are copied from dua 3 in the seed. Their status is "source-checked", not "reviewed", so the card says "Unreviewed draft".
- By Heart state is saved on the device only (`rizq_by_heart_<uid>`). It makes no Firestore reads or writes.

## Open choices for the owner

1. Dot size: 6 px / 6 pt (as built), or 5 or 8.
2. Dot colour: sand deep `#A67C52` (as built; 3.6:1 on the light web card and 4.15:1 on the dark one, so it meets the 3:1 rule), or gold. Gold is below 3:1 in light mode and needs a darker ring.

Decision: _not yet recorded_. Write "Approved on {date}: dot {size}, colour {token}" here.
