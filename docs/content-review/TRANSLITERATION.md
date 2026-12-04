# RIZQ transliteration scheme

One scheme for every `transliteration` field and every `words[].tr` value in
`scripts/seed-firestore.cjs` (and the matching rows in
`RIZQ-iOS/RIZQKit/Services/API/SampleData.swift`).

Goal: a reader with no Arabic can say the dua close to correctly, using only
keys on a normal keyboard. It is not a scholarly scheme. The Arabic text, with
full tashkeel (vowel marks), is always the authority.

## Letters

| Arabic | Write | Example |
|---|---|---|
| ا (long a) | `aa` | قَادِر → `qaadir` |
| ي (long i) | `ee` | رَحِيم → `Raheem` |
| و (long u) | `oo` | نُشُور → `nushoor` |
| ى / ا at the end, said long | `aa` | عَلَى → `'alaa` |
| ب ت ج د ر ز س ف ك ل م ن و ي | b t j d r z s f k l m n w y | |
| ث | `th` | |
| ذ | `dh` | الَّذِي → `alladhee` |
| ظ | `dh` (the common English Muslim usage) | الْعَظِيم → `al-'Adheem` |
| ش | `sh` | |
| خ | `kh` | |
| غ | `gh` | |
| ق | `q` | |
| ح and ه | `h` (not told apart) | |
| ص ض ط | `s` `d` `t` (not told apart from س د ت) | |
| ع (ʿayn) | `'` | عَبْدُك → `'abduka` |
| ء (hamza) inside or at the end of a word | `'` | شَيْء → `shay'` |
| ء at the start of a word | not written | أَعُوذُ → `a'oodhu` |

`'` marks both ʿayn and hamza. This is a known limit of a keyboard-only
scheme. The tap-a-word sheet shows the Arabic letter, so a learner can check.

## Vowels

- Short vowels: fatha `a`, kasra `i`, damma `u`.
- Diphthongs: `ay` (as in `shay'`), `aw` (as in `nawm`).
- Shadda (doubled letter): write the consonant twice: `Rabbi`, `kulli`.

## Words and joins

- The article اَل is written `al-` with a hyphen, lower case:
  `al-mulku`, `al-hamdu`.
- Sun letters take over the `l`: `ar-Raheem`, `ash-shay'`, `an-nushoor`,
  `adh-dhunooba`, `as-samaawaati`.
- When the article joins the word before it in speech, the vowel of the
  article drops and the two words join with a hyphen:
  `Rabbil-'aalameen`, `huwal-Hayyul-Qayyoom`, `Bismillahir-Rahmaanir-Raheem`.
- Each phrase is said as connected speech (wasl), and the last word before a
  comma or full stop is said in pause form (waqf): no final short vowel and no
  tanween. Example: `qadeer`, not `qadeerun`.
- Taa marbootah (ة) is `h` at a pause and `t` when joined to the next word.

## Fixed spellings

These are written the same way everywhere, even where the rules above would
give a longer form, because readers already know them:

| Word | Write |
|---|---|
| اللَّه | `Allah`. Inside a phrase it keeps its case ending: `Allahu`, `Allaha`, `Allahi`, `lillahi`. At a pause: `Allah`, `lillah`. In joins: `Bismillah`, `illallah`, `SubhaanAllah`, `Astaghfirullah`. |
| اللَّهُمَّ | `Allahumma`. When the next word starts with a joining alif, they join: `Allahummak-finee`. |

Other joins:

- A long vowel before a joining alif is said short and written short:
  فِي الْقَبْرِ → `fil-qabr`, فِي النَّارِ → `fin-naari`, إِلَّا اللَّهُ → `illallahu`.
- Assimilation of a final `n` (idghaam) is not shown: `bi-shay'in min`.

## Capitals

- Capital letter at the start of each sentence.
- Capital letter for Allah and for His names and attributes when they are
  names: `ar-Rahmaan`, `al-Hayy`, `al-Qayyoom`, `Rabb` when it means Allah.

## Per-word entries (`words[].tr`)

- Each Arabic word gets the form it has inside the phrase (connected speech),
  so a joined article keeps its join: the entry for الْمُلْكُ after
  أَصْبَحَ is `al-mulku`, and the full line shows `asbahal-mulku`.
- A one-letter prefix (وَ، بِ، لِ، فَ) stays on its word, as in the Arabic:
  وَالْحَمْدُ is one entry, `wal-hamdu`.
