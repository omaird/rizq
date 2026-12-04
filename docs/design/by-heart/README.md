# By Heart: proof on dua 3 (owner gate a)

Feature 1 of `.agents/plans/by-heart-and-meanings.md`. Dua 3 ("Seeking Rizq", 9 words, wraps to 2 or 3 lines).
Dev and debug builds only. Production web builds and iOS release builds do not show it.

## Screenshots

| Level | Web (375 px wide) | iOS (iPhone 17e simulator) |
|---|---|---|
| 0, nothing hidden | `web-level-0.png` | `ios-level-0.png` |
| 2, half the words are gold bars | `web-level-2.png` | `ios-level-2.png` |
| 2, dark | `web-level-2-dark.png` | `ios-level-2-dark.png` |
| 4, all words are bars, transliteration hidden | `web-level-4.png` | `ios-level-4.png` |
| 5, translation also hidden | `web-level-5.png` | `ios-level-5.png` |
| Word meaning open (level 2, word 1) | `web-word-meaning.png` | `ios-word-meaning.png` |
| Reduced motion, level 1 just after "I knew it" | `web-level-1-reduced-motion.png` | not taken |

Web shots are 375 px wide and 1180 px tall, so the bottom bar does not cover the By Heart buttons.

## How to see it

- Web: `npm run dev`, sign in, open `/practice/3?byHeartLevel=0..5`.
- iOS: build Debug, then `xcrun simctl launch <udid> com.rizq.app -byHeartProof YES -byHeartLevel 2`. This opens the real practice screen on dua 3 with a mock user client, with no sign-in and no Firestore. The "Debug level" stepper under the buttons also forces a level.
- Web checks and screenshots: `BY_HEART_SHOTS=1 npx playwright test e2e/by-heart-proof.spec.ts` (needs the auth and Firestore emulators).

## What it shows

- Each hidden word becomes one soft gold rounded bar. The bar is as wide as the word's rendered width and 40% of the line height, centred on the text. The word stays in the layout, so lines never reflow. The web test checks word widths and positions at levels 0, 2, 4 and 5. It also checks that each bar matches its word's width and is 40% of the line high.
- Colour token `--byheart-bar` (web) and `ByHeartTextView.barColor` (iOS), in the streak gold hue. Light: hsl(38 65% 45%), 3.05:1 on the card. Dark: hsl(38 65% 58%), about 7:1. Motion: the word fades and shrinks, and the bar grows in from 0.9 scale. With reduced motion, the end state shows at once.
- "I knew it", "Show me" and "Peek" sit under the card, outside the tap-to-count area. Tests check that these buttons, a word tap and closing the meaning card never count a repetition.
- The word meanings come from dua 3's own `words` in the bundled content. Their status is "source-checked", not "reviewed", so the card says "Unreviewed draft".
- By Heart state is saved on the device only (`rizq_by_heart_<uid>`). It makes no Firestore reads or writes.

## Owner decision

Gate: dot style = gold bars at word length, approved 2026-12-04.

The earlier choice between dot size and dot colour is closed by this decision.
