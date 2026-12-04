# Content review: every dua and journey checked against sources

Date: 2026-12-03. Scope: the 16 duas, 6 journeys and 19 journey-dua links in
`scripts/seed-firestore.cjs`, and duas 1 to 6 in
`RIZQ-iOS/RIZQKit/Services/API/SampleData.swift`.

**Status: source-checked, not scholar-reviewed.** Every dua now has
`reviewStatus: "source-checked"`, a `reviewNotes` string, and per-word data with
`wordsReviewStatus: "source-checked"` and `wordsReviewedBy: null`. A qualified
scholar must still sign off before anything is set to `"reviewed"`. That is a
later, separate step.

## How it was checked

- **Hadith**: each page was opened on sunnah.com in a browser (sunnah.com blocks
  plain downloads). Numbers are the sunnah.com numbers (Muslim uses the
  Abd al-Baqi number). Grades are copied as sunnah.com shows them, with the
  grader. sunnah.com shows no grade line for Bukhari and Muslim; "Sahih" for them
  is the accepted status of the two collections, not a grade read on the page.
- **Hisn al-Muslim**: item numbers as shown on the item page. Link with
  `https://sunnah.com/hisn:N`. The path form `/hisn/N` shows item N-1.
- **Quran**: text, Sahih International and word-by-word from quran.com
  (api.quran.com v4, `text_uthmani`).
- **Grades outside sunnah.com** (an-Nasa'i al-Kubra, Sahih al-Jami', Irwa'
  al-Ghalil) were read on islamqa.info, which quotes the graders. They are marked
  below.
- **Arabic**: every changed `arabicText` was compared word by word with the
  source text by script, ignoring only spelling marks (لَا / لاَ, ي / ى, the
  small alif, mark order, punctuation). All 16 match.
- **Word meanings**: written by this review, not copied. The Quranic Arabic
  Corpus is GPL, so its glosses were used only to check. Each dua's
  `wordsSources` lists what was opened. Hadith-dua glosses were checked against
  the sunnah.com English of the hadith, and not entry by entry against a printed
  dictionary. They need the scholar's check.
- Research notes with every URL and the full source Arabic are outside the repo,
  in the session notes folder `content-review-research/` (they quote Corpus
  glosses, which must not enter this repo).

## Counts

- Duas changed: 16 of 16 (every dua got sources, transliteration, words and
  review fields; 9 also had text, count, time or claim fixes).
- Duas with an exact book and number: 16 of 16 (before: 7 of 16).
- Arabic text changed: 7 (1 and 5 restored in full; 8 adds a missing word; 10
  trimmed to the source; 6, 12, 13 switched to the quran.com Uthmani spelling).
- Claims removed or rewritten because no authentic source was found: 9.
- Low confidence: 1 (dua 10).

## Per dua

| # | Dua | What changed | Source (URL) | Grade | Confidence |
|---|---|---|---|---|---|
| 1 | Morning Dhikr (أَصْبَحْنَا) | Arabic was cut short at قَدِيرٌ: full dhikr restored (Hisn 77 morning wording). Muslim 2723 added. Unsourced "foundation for blessings" removed. Difficulty to intermediate, 60 s. | [muslim:2723b](https://sunnah.com/muslim:2723b), [abudawud:5071](https://sunnah.com/abudawud:5071), [hisn:77](https://sunnah.com/hisn:77) | Muslim: Sahih. Abu Dawud: Sahih (al-Albani) | Medium: the day wording (هَذَا الْيَوْمِ) is spelled out only in Hisn; the hadith says "he said the same in the morning". |
| 2 | Seeking Protection | Time was "After Fajr"; source says 3 times in the **evening**. Category moved to Evening; moved from Morning Warrior to Evening Peace. | [tirmidhi:3604b](https://sunnah.com/tirmidhi:3604b), [muslim:2708a](https://sunnah.com/muslim:2708a), [muslim:2709a](https://sunnah.com/muslim:2709a), [hisn:97](https://sunnah.com/hisn:97) | Tirmidhi 3604b: Sahih (Darussalam). Muslim: Sahih | High |
| 3 | Seeking Rizq | Number and grade added. Context said "for lawful provision"; the hadith is about paying a debt. Repetitions 3 to 1 (no count in source). | [tirmidhi:3563](https://sunnah.com/tirmidhi:3563), [hisn:136](https://sunnah.com/hisn:136) | Hasan (Darussalam); at-Tirmidhi: hasan gharib | High |
| 4 | Gratitude Upon Waking | Numbers added. Text, time and count confirmed. | [bukhari:6312](https://sunnah.com/bukhari:6312), [muslim:2711](https://sunnah.com/muslim:2711), [hisn:1](https://sunnah.com/hisn:1) | Sahih | High |
| 5 | Evening Protection (أَمْسَيْنَا) | Same truncation as 1: full evening dhikr restored (Muslim 2723b wording). Unsourced "protection and blessings through the night" removed. | [muslim:2723b](https://sunnah.com/muslim:2723b), [abudawud:5071](https://sunnah.com/abudawud:5071), [hisn:77](https://sunnah.com/hisn:77) | Muslim: Sahih. Abu Dawud: Sahih (al-Albani) | High |
| 6 | Ayatul Kursi | Arabic now the quran.com Uthmani text. "Greatest verse" now cites Muslim 810. Before-sleep virtue cites Bukhari 2311. After-prayer virtue cites an-Nasa'i al-Kubra 9848. "Complete protection and blessings" removed. | [quran.com 2:255](https://quran.com/2/255), [muslim:810](https://sunnah.com/muslim:810), [bukhari:2311](https://sunnah.com/bukhari:2311) | Quran. After-prayer hadith: Sahih per al-Albani (Sahih al-Jami' 6464), Hasan per others, via islamqa 215945; not on sunnah.com | High (text); medium (after-prayer virtue) |
| 7 | Istighfar for Rizq | Numbers and grades added. Old context ("relief from every worry, provision from where he does not expect") is Abu Dawud 1518, **Da'if (al-Albani)**: removed. Rizq link now Quran 71:10-12. Repetitions 3 to 1. | [abudawud:1517](https://sunnah.com/abudawud:1517), [tirmidhi:3577](https://sunnah.com/tirmidhi:3577), [hisn:250](https://sunnah.com/hisn:250), [quran.com 71:10](https://quran.com/71/10) | Abu Dawud 1517: Sahih (al-Albani). Tirmidhi 3577: Hasan (Darussalam) | High |
| 8 | Sayyidul Istighfar | Added لَكَ (وَأَبُوءُ **لَكَ** بِذَنْبِي) to match Bukhari. "Guarantees Paradise" softened to the hadith's condition. "Opens doors of provision" now cites Quran 71:10-12. | [bukhari:6306](https://sunnah.com/bukhari:6306), [hisn:79](https://sunnah.com/hisn:79) | Sahih | High |
| 9 | Praising Allah | Bukhari number added (7563; 6406 has the phrases in the other order). Repetitions 10 to 1 (no count in source). | [bukhari:7563](https://sunnah.com/bukhari:7563), [muslim:2694](https://sunnah.com/muslim:2694) | Sahih | High |
| 10 | Dua for Debt Relief | "Ahmad" not confirmed. Wording is the end of Tirmidhi 3400 (bedtime dua); اللَّهُمَّ removed because the hadith does not have it before these words. Time "After Salah" to "Before sleep"; repetitions 3 to 1; journey slots to evening. | [tirmidhi:3400](https://sunnah.com/tirmidhi:3400), [muslim:2713a](https://sunnah.com/muslim:2713a) (plural) | Sahih (Darussalam) | **Low**: a fragment of a longer dua |
| 11 | Tahleel | Text and all virtues confirmed. Source says "100 times in a day", not "morning": bestTime updated. | [bukhari:6403](https://sunnah.com/bukhari:6403), [muslim:2691](https://sunnah.com/muslim:2691) | Sahih | High |
| 12 | Bismillah | Arabic now Uthmani. "Any important matter not begun with Bismillah is devoid of blessing" is **very weak** (al-Albani, Irwa' al-Ghalil 1/29, via islamqa 295603): replaced with Bukhari 5376 and Muslim 2018. Repetitions 3 to 1. Encouragement no longer says "infinite blessings". | [quran.com 1:1](https://quran.com/1/1), [bukhari:5376](https://sunnah.com/bukhari:5376), [muslim:2018](https://sunnah.com/muslim:2018) | Quran; Sahih | High |
| 13 | Alhamdulillah | Arabic now Uthmani. Context now cites Muslim 2734 and Quran 14:7. Repetitions 3 to 1. | [quran.com 1:2](https://quran.com/1/2), [muslim:2734](https://sunnah.com/muslim:2734), [quran.com 14:7](https://quran.com/14/7) | Quran; Sahih | High |
| 14 | SubhanAllah | Source "Bukhari, Muslim" to Muslim 2698. Reward is 1000 good deeds **or** 1000 sins removed (was "and"). "Plants trees in Paradise" removed: those narrations (Tirmidhi 3462, 3464, 3465; Ibn Majah 3807) are Da'if and none is about SubhanAllah alone. | [muslim:2698](https://sunnah.com/muslim:2698) | Sahih | High |
| 15 | La ilaha illallah | Source "Bukhari, Muslim" to Tirmidhi 3383 and Ibn Majah 3800. "Key to Paradise" removed (only Prophetic wording found is weak: Ahmad via Mishkat 40). Repetitions 10 to 1. | [tirmidhi:3383](https://sunnah.com/tirmidhi:3383), [ibnmajah:3800](https://sunnah.com/ibnmajah:3800) | Hasan (Darussalam) | Medium |
| 16 | Astaghfirullah | Source "Bukhari, Muslim" to Muslim 591 (3 times after prayer) and Muslim 2702 (100 times a day). Repetitions 10 to 3. | [muslim:591](https://sunnah.com/muslim:591), [muslim:2702a](https://sunnah.com/muslim:2702a) | Sahih | Medium: in Muslim 591 the exact word "astaghfirullah" is the narrator al-Awza'i's explanation |

Every dua's transliteration was rewritten in the scheme in
[TRANSLITERATION.md](TRANSLITERATION.md). Every dua got a `words` array (word
order matches the Arabic, `ar` copied from the app's own text).

## Journeys

| Journey | Duas | dailyXp | Change |
|---|---|---|---|
| 1 Rizq Seeker | 3, 7, 10 | 50 | Description no longer promises "increasing provision". Dua 10 slot anytime to evening. |
| 2 Morning Warrior | 1, 8, 11 | 120 to **105** | Dua 2 removed (it is an evening dua). "Powerful duas" wording removed. |
| 3 Debt Freedom | 10, 3, 7 | 50 | Dua 10 slot anytime to evening. "From the Sunnah" added. |
| 4 Evening Peace | 5, 2, 6 | 50 to **65** | Dua 2 added (3 times in the evening). |
| 5 Gratitude Builder | 4, 9 | 30 | "Powerful" removed. |
| 6 New Beginnings | 12 to 16 | 70 | No change; messages make no source claims. |

`dailyXp` equals the sum of `xpValue` for every journey (content test passes).
Open points, not changed:

- Rizq Seeker and Debt Freedom have the same three duas. One should change
  (proposals 1, 2 and 9 below fit Rizq Seeker).
- `estimatedMinutes` was not recalculated. Duas 1 and 5 are now longer
  (about 60 s each).

## For the human scholar: check these first

1. **Dua 10 (debt).** It is now only the closing words of the bedtime dua in
   Tirmidhi 3400. Decide: keep the fragment, restore "Allahumma", use the full
   dua (Muslim 2713), or replace it with Bukhari 6369 (proposal 2).
2. **Duas 1 and 5, سُوءِ الْكِبَرِ.** "Misery of old age" (Hisn al-Muslim,
   sunnah.com's Abu Dawud English) or "evil of pride/vanity" (sunnah.com's
   Muslim English)? Abu Dawud 5071 has الْكِبْرِ أَوِ الْكُفْرِ.
3. **Dua 1 morning wording.** The day form (هَذَا الْيَوْمِ ... بَعْدَهُ) comes
   from Hisn al-Muslim 77; the hadith only says "he said the same in the
   morning".
4. **Dua 6, after-prayer virtue.** Graded Sahih by al-Albani, Hasan by others,
   criticised by some. Confirm it may be shown.
5. **Dua 16.** Muslim 591 says "he asked forgiveness three times"; the wording
   "astaghfirullah" is from the narrator al-Awza'i. Confirm the count 3.
6. **Repetition counts set to 1** where the source gives none (3, 7, 9, 10, 12,
   13, 15). Confirm the app should not suggest a higher count.
7. **All word meanings** (`words[].en`), especially hadith duas 1 to 5, 7, 8,
   10, 11.
8. **Dua 15** rests on Hasan (Darussalam) grades only; al-Albani's grade was not
   checked.
9. Grades read via islamqa.info rather than the book itself: dua 6 (Sahih
   al-Jami' 6464) and dua 12 (Irwa' al-Ghalil 1/29).

## Proposed new duas (not added)

| # | Dua | Reference | Grade | When / count | Fills |
|---|---|---|---|---|---|
| 1 | اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا | [Ibn Majah 925](https://sunnah.com/ibnmajah:925) | Sahih (Darussalam) | After the salam of Fajr, once | Rizq |
| 2 | اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ، وَغَلَبَةِ الرِّجَالِ | [Bukhari 6369](https://sunnah.com/bukhari:6369) | Sahih | Any time (habitual) | Debt |
| 3 | رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ | [Quran 2:201](https://quran.com/2/201) | Quran | None given | Rizq, general |
| 4 | رَبِّ إِنِّي لِمَا أَنْزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ | [Quran 28:24](https://quran.com/28/24) | Quran | None given | Rizq (job seekers) |
| 5 | بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ | [Abu Dawud 5088](https://sunnah.com/abudawud:5088), [Tirmidhi 3388](https://sunnah.com/tirmidhi:3388) | Sahih (al-Albani); Hasan (Darussalam) | 3 times morning, 3 times evening | Morning/evening core |
| 6 | اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ (evening: ... وَإِلَيْكَ النُّشُورُ) | [Tirmidhi 3391](https://sunnah.com/tirmidhi:3391) | Sahih (Darussalam) | Once morning, once evening | Morning/evening core |
| 7 | اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ (with the refuge from الْكُفْرِ وَالْفَقْرِ) | [Abu Dawud 5090](https://sunnah.com/abudawud:5090) | Hasan in chain (al-Albani) | 3 times morning, 3 times evening | Morning/evening; poverty |
| 8 | The full bedtime dua ending اقْضِ عَنَّا الدَّيْنَ وَأَغْنِنَا مِنَ الْفَقْرِ | [Muslim 2713](https://sunnah.com/muslim:2713a) | Sahih | Lying down to sleep | Debt (replaces the dua 10 fragment) |
| 9 | اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عِلْمٍ لَا يَنْفَعُ وَمِنْ قَلْبٍ لَا يَخْشَعُ وَمِنْ نَفْسٍ لَا تَشْبَعُ وَمِنْ دُعَاءٍ لَا يُسْمَعُ | [an-Nasa'i 5536](https://sunnah.com/nasai:5536) | Sahih (Darussalam) | None given | Contentment, pairs with 1 |
| 10 | يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ | [Tirmidhi 3524](https://sunnah.com/tirmidhi:3524) | Hasan (Darussalam); at-Tirmidhi: gharib | When distressed | Hardship (weakest of the ten) |

The Arabic above is from the research notes and must be copied letter for letter
from the linked page when a dua is added. Rejected: Abu Dawud 5072
(رَضِينَا بِاللَّهِ رَبًّا, Da'if per al-Albani) and Abu Dawud 1555 (debt dua with
"morning and evening", Da'if per al-Albani).

## Other changes and follow-ups

- `tests/content/seed-data.test.ts`: one line, to allow `"source-checked"` as a
  `reviewStatus`. This is outside the files this review was asked to edit; it
  was needed for the test to pass.
- `SampleData.swift`: duas 1 to 6 now match the seed field for field (the Swift
  `Dua` model has no `sourceReference`, `words` or review fields). Its 14
  journeys and its journey-dua links still disagree with the seed (follow-up).
- `src/data/duaLibrary.ts` (web fallback data) was not changed and now differs
  from the seed (follow-up).
- The By Heart plan (`.agents/plans/by-heart-and-meanings.md`) lists word counts
  per dua. These changed: dua 1 is 61 words (was 23), dua 5 is 61 (was 23),
  dua 8 is 37 (was 36), dua 10 is 6 (was 7). Dua 6 is still 50.
- Nothing was written to Firebase. The seed script was not run.
