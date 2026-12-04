#!/usr/bin/env node

/**
 * Seed Firestore with RIZQ dua data
 *
 * Run with: node scripts/seed-firestore.cjs
 *
 * Prerequisites:
 * 1. npm install firebase-admin
 * 2. Download service account key from Firebase Console:
 *    Project Settings > Service Accounts > Generate new private key
 * 3. Set environment variable: export GOOGLE_APPLICATION_CREDENTIALS="/path/to/key.json"
 *    OR place the key at ./service-account-key.json
 */

const path = require('path');
const fs = require('fs');

// Firebase Admin starts only when the script runs as a command (see main()).
// This lets tests and checks load the data with require() and write nothing.
let db;
let admin;

function initFirestore() {
  admin = require('firebase-admin');
  const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    path.join(__dirname, 'service-account-key.json');

  if (fs.existsSync(serviceAccountPath)) {
    const serviceAccount = require(serviceAccountPath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } else {
    // Use application default credentials (works in Cloud Shell, Cloud Functions, etc.)
    admin.initializeApp({
      projectId: 'rizq-app-c6468'
    });
  }

  db = admin.firestore();
}

// ============================================
// SEED DATA
// ============================================

const categories = [
  { id: 1, name: "Morning", slug: "morning", description: "Adhkar for the morning", emoji: "🌅" },
  { id: 2, name: "Evening", slug: "evening", description: "Adhkar for the evening", emoji: "🌙" },
  { id: 3, name: "Rizq", slug: "rizq", description: "Duas for sustenance and provision", emoji: "💫" },
  { id: 4, name: "Gratitude", slug: "gratitude", description: "Duas of thankfulness", emoji: "🤲" },
  { id: 5, name: "Foundation", slug: "foundation", description: "Core adhkar for building your practice", emoji: "🌱" },
];

// Content rules (see docs/content-review/REPORT.md for the review of every dua):
// - sourceReference: a list of { book, number, grade? }. Each book and number
//   also appears in `source`. null means no exact number is known. Do NOT
//   guess a number. `grade` is the grade shown on sunnah.com, with the grader
//   (Bukhari and Muslim: "Sahih", the collections' accepted status).
// - reviewStatus: "unreviewed", then "source-checked" (checked against
//   sunnah.com / quran.com by the content review, see reviewNotes), then
//   "reviewed" only after a named, qualified scholar signs off.
// - transliteration follows docs/content-review/TRANSLITERATION.md.
// - words: [{ ar, tr, en }] in Arabic word order. `ar` is the word exactly as
//   it appears in arabicText (split at spaces, trailing punctuation removed,
//   Quranic pause marks attached to the word before). wordsSources names what
//   the glosses were checked against. wordsReviewStatus is separate from
//   reviewStatus; wordsReviewedBy names the scholar once reviewed.
// - A journey's dailyXp must equal the sum of xpValue of its duas
//   (tests/content/seed-data.test.ts checks this).
const duas = [
  {
    id: 1,
    categoryId: 1,
    collectionId: 1,
    titleEn: "Morning Dhikr",
    titleAr: "أذكار الصباح",
    arabicText: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
    transliteration: "Asbahnaa wa asbahal-mulku lillahi wal-hamdu lillah. Laa ilaaha illallahu wahdahu laa shareeka lah. Lahul-mulku wa lahul-hamdu wa huwa 'alaa kulli shay'in qadeer. Rabbi as'aluka khayra maa fee haadhal-yawmi wa khayra maa ba'dah, wa a'oodhu bika min sharri maa fee haadhal-yawmi wa sharri maa ba'dah. Rabbi a'oodhu bika minal-kasali wa soo'il-kibar. Rabbi a'oodhu bika min 'adhaabin fin-naari wa 'adhaabin fil-qabr.",
    translationEn: "We have entered the morning, and the whole dominion belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, with no partner. His is the dominion and His is the praise, and He has power over all things. My Lord, I ask You for the good of this day and the good of what comes after it, and I seek refuge in You from the evil of this day and the evil of what comes after it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.",
    source: "Muslim 2723, Abu Dawud 5071, Hisn al-Muslim 77",
    sourceReference: [
      { book: "Muslim", number: "2723", grade: "Sahih" },
      { book: "Abu Dawud", number: "5071", grade: "Sahih (al-Albani)" },
      { book: "Hisn al-Muslim", number: "77" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic was cut short at qadeer; restored the full dhikr in the Hisn al-Muslim 77 morning wording (Muslim 2723b says he said the same in the morning; the day wording is from Hisn). The commas after the first lillah were removed to match the sources. 'Abu Dawud 5071' kept; Muslim 2723 added as the main source. Sources give no count: repetitions stays 1. Removed the unsourced 'sets the foundation for blessings' claim. Translation of su' al-kibar follows Hisn al-Muslim ('old age'); sunnah.com's Muslim English says 'vanity' (open point).",
    repetitions: 1,
    bestTime: "Morning",
    difficulty: "intermediate",
    estDurationSec: 60,
    rizqBenefit: "You ask Allah for the good of the day ahead and what follows it, and seek His protection from its evil, from laziness and from the misery of old age.",
    propheticContext: "Abdullah ibn Mas'ud reported that when evening came the Prophet (ﷺ) said this dhikr, and in the morning he said the same, beginning \"Asbahnaa wa asbahal-mulku lillah\" (Muslim 2723). Hisn al-Muslim 77 gives the full morning wording.",
    xpValue: 15,
    words: [
      { ar: "أَصْبَحْنَا", tr: "asbahnaa", en: "we have entered the morning" },
      { ar: "وَأَصْبَحَ", tr: "wa asbaha", en: "and has entered the morning" },
      { ar: "الْمُلْكُ", tr: "al-mulku", en: "the dominion" },
      { ar: "لِلَّهِ", tr: "lillahi", en: "belongs to Allah" },
      { ar: "وَالْحَمْدُ", tr: "wal-hamdu", en: "and all praise" },
      { ar: "لِلَّهِ", tr: "lillah", en: "is for Allah" },
      { ar: "لَا", tr: "laa", en: "there is no" },
      { ar: "إِلَٰهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "اللَّهُ", tr: "Allahu", en: "Allah" },
      { ar: "وَحْدَهُ", tr: "wahdahu", en: "alone" },
      { ar: "لَا", tr: "laa", en: "no" },
      { ar: "شَرِيكَ", tr: "shareeka", en: "partner" },
      { ar: "لَهُ", tr: "lah", en: "has He" },
      { ar: "لَهُ", tr: "lahu", en: "to Him belongs" },
      { ar: "الْمُلْكُ", tr: "al-mulku", en: "the dominion" },
      { ar: "وَلَهُ", tr: "wa lahu", en: "and to Him belongs" },
      { ar: "الْحَمْدُ", tr: "al-hamdu", en: "the praise" },
      { ar: "وَهُوَ", tr: "wa huwa", en: "and He" },
      { ar: "عَلَى", tr: "'alaa", en: "over" },
      { ar: "كُلِّ", tr: "kulli", en: "every" },
      { ar: "شَيْءٍ", tr: "shay'in", en: "thing" },
      { ar: "قَدِيرٌ", tr: "qadeer", en: "has power" },
      { ar: "رَبِّ", tr: "Rabbi", en: "my Lord" },
      { ar: "أَسْأَلُكَ", tr: "as'aluka", en: "I ask You for" },
      { ar: "خَيْرَ", tr: "khayra", en: "the good" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "فِي", tr: "fee", en: "is in" },
      { ar: "هَذَا", tr: "haadhaa", en: "this" },
      { ar: "الْيَوْمِ", tr: "al-yawmi", en: "day" },
      { ar: "وَخَيْرَ", tr: "wa khayra", en: "and the good" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "بَعْدَهُ", tr: "ba'dah", en: "comes after it" },
      { ar: "وَأَعُوذُ", tr: "wa a'oodhu", en: "and I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنْ", tr: "min", en: "from" },
      { ar: "شَرِّ", tr: "sharri", en: "the evil" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "فِي", tr: "fee", en: "is in" },
      { ar: "هَذَا", tr: "haadhaa", en: "this" },
      { ar: "الْيَوْمِ", tr: "al-yawmi", en: "day" },
      { ar: "وَشَرِّ", tr: "wa sharri", en: "and the evil" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "بَعْدَهُ", tr: "ba'dah", en: "comes after it" },
      { ar: "رَبِّ", tr: "Rabbi", en: "my Lord" },
      { ar: "أَعُوذُ", tr: "a'oodhu", en: "I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنَ", tr: "mina", en: "from" },
      { ar: "الْكَسَلِ", tr: "al-kasali", en: "laziness" },
      { ar: "وَسُوءِ", tr: "wa soo'i", en: "and the misery" },
      { ar: "الْكِبَرِ", tr: "al-kibar", en: "of old age" },
      { ar: "رَبِّ", tr: "Rabbi", en: "my Lord" },
      { ar: "أَعُوذُ", tr: "a'oodhu", en: "I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنْ", tr: "min", en: "from" },
      { ar: "عَذَابٍ", tr: "'adhaabin", en: "a punishment" },
      { ar: "فِي", tr: "fee", en: "in" },
      { ar: "النَّارِ", tr: "an-naari", en: "the Fire" },
      { ar: "وَعَذَابٍ", tr: "wa 'adhaabin", en: "and a punishment" },
      { ar: "فِي", tr: "fee", en: "in" },
      { ar: "الْقَبْرِ", tr: "al-qabr", en: "the grave" },
    ],
    wordsSources: [
      "sunnah.com English: Hisn al-Muslim 77, Muslim 2723",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 2,
    categoryId: 2,
    collectionId: 1,
    titleEn: "Seeking Protection",
    titleAr: "الاستعاذة",
    arabicText: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    transliteration: "A'oodhu bi-kalimaatillahit-taammaati min sharri maa khalaq.",
    translationEn: "I seek refuge in the perfect words of Allah from the evil of what He has created.",
    source: "Tirmidhi 3604b, Muslim 2708, Muslim 2709, Hisn al-Muslim 97",
    sourceReference: [
      { book: "Tirmidhi", number: "3604b", grade: "Sahih (Darussalam)" },
      { book: "Muslim", number: "2708", grade: "Sahih" },
      { book: "Muslim", number: "2709", grade: "Sahih" },
      { book: "Hisn al-Muslim", number: "97" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic matches the sources. Source was only 'Sahih Muslim'; added numbers. bestTime was 'After Fajr', which no source says: the 3-times count is for the evening (Tirmidhi 3604b, note the letter b; plain 3604 is a different hadith; Hisn al-Muslim 97). Moved from the Morning category and the Morning Warrior journey to Evening.",
    repetitions: 3,
    bestTime: "Evening (3 times); also when stopping at a place",
    difficulty: "beginner",
    estDurationSec: 15,
    rizqBenefit: "Protection from harm. Whoever says it three times in the evening, no poisonous sting will harm them that night (Tirmidhi 3604b).",
    propheticContext: "The Prophet (ﷺ) said that whoever stops at a place and says these words, nothing will harm him until he leaves it (Muslim 2708). He told a man stung by a scorpion that if he had said it in the evening, it would not have harmed him (Muslim 2709).",
    xpValue: 15,
    words: [
      { ar: "أَعُوذُ", tr: "a'oodhu", en: "I seek refuge" },
      { ar: "بِكَلِمَاتِ", tr: "bi-kalimaati", en: "in the words" },
      { ar: "اللَّهِ", tr: "Allahi", en: "of Allah" },
      { ar: "التَّامَّاتِ", tr: "at-taammaati", en: "the perfect" },
      { ar: "مِنْ", tr: "min", en: "from" },
      { ar: "شَرِّ", tr: "sharri", en: "the evil" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "خَلَقَ", tr: "khalaq", en: "He created" },
    ],
    wordsSources: [
      "sunnah.com English: Muslim 2708, Tirmidhi 3604b",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 3,
    categoryId: 3,
    collectionId: 1,
    titleEn: "Seeking Rizq",
    titleAr: "دعاء الرزق",
    arabicText: "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ",
    transliteration: "Allahummak-finee bi-halaalika 'an haraamika wa aghninee bi-fadlika 'amman siwaak.",
    translationEn: "O Allah, suffice me with what You have made lawful instead of what You have made unlawful, and by Your bounty make me free of need of anyone other than You.",
    source: "Tirmidhi 3563, Hisn al-Muslim 136",
    sourceReference: [
      { book: "Tirmidhi", number: "3563", grade: "Hasan (Darussalam)" },
      { book: "Hisn al-Muslim", number: "136" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic matches Tirmidhi 3563. Added the number and grade. The hadith is about paying off debt, not general provision; context rewritten. The hadith gives no count: repetitions 3 changed to 1.",
    repetitions: 1,
    bestTime: "Anytime",
    difficulty: "intermediate",
    estDurationSec: 15,
    rizqBenefit: "You ask for lawful provision that is enough, and to depend on Allah instead of people. Ali (may Allah be pleased with him) taught it to a man who could not pay what he owed, and said that if he had a debt as large as a mountain, Allah would pay it for him (Tirmidhi 3563).",
    propheticContext: "Ali ibn Abi Talib said the Messenger of Allah (ﷺ) taught him these words (Tirmidhi 3563; at-Tirmidhi: hasan gharib).",
    xpValue: 20,
    words: [
      { ar: "اللَّهُمَّ", tr: "Allahumma", en: "O Allah" },
      { ar: "اكْفِنِي", tr: "ikfinee", en: "suffice me" },
      { ar: "بِحَلَالِكَ", tr: "bi-halaalika", en: "with what You made lawful" },
      { ar: "عَنْ", tr: "'an", en: "instead of" },
      { ar: "حَرَامِكَ", tr: "haraamika", en: "what You made unlawful" },
      { ar: "وَأَغْنِنِي", tr: "wa aghninee", en: "and make me free of need" },
      { ar: "بِفَضْلِكَ", tr: "bi-fadlika", en: "by Your bounty" },
      { ar: "عَمَّنْ", tr: "'amman", en: "of anyone" },
      { ar: "سِوَاكَ", tr: "siwaak", en: "other than You" },
    ],
    wordsSources: [
      "sunnah.com English: Tirmidhi 3563",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 4,
    categoryId: 4,
    collectionId: 1,
    titleEn: "Gratitude Upon Waking",
    titleAr: "الحمد",
    arabicText: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ",
    transliteration: "Al-hamdu lillahil-ladhee ahyaanaa ba'da maa amaatanaa wa ilayhin-nushoor.",
    translationEn: "All praise is for Allah, who gave us life after He had caused us to die, and to Him is the rising.",
    source: "Bukhari 6312, Muslim 2711, Hisn al-Muslim 1",
    sourceReference: [
      { book: "Bukhari", number: "6312", grade: "Sahih" },
      { book: "Muslim", number: "2711", grade: "Sahih" },
      { book: "Hisn al-Muslim", number: "1" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic matches Bukhari 6312 and Muslim 2711. Source was only 'Bukhari'; added numbers. Count and time match the source.",
    repetitions: 1,
    bestTime: "Upon waking",
    difficulty: "beginner",
    estDurationSec: 10,
    rizqBenefit: "You begin the day by thanking Allah for life itself.",
    propheticContext: "Hudhayfah reported that when the Prophet (ﷺ) woke up he said this (Bukhari 6312).",
    xpValue: 10,
    words: [
      { ar: "الْحَمْدُ", tr: "al-hamdu", en: "all praise" },
      { ar: "لِلَّهِ", tr: "lillahi", en: "is for Allah" },
      { ar: "الَّذِي", tr: "alladhee", en: "who" },
      { ar: "أَحْيَانَا", tr: "ahyaanaa", en: "gave us life" },
      { ar: "بَعْدَ", tr: "ba'da", en: "after" },
      { ar: "مَا", tr: "maa", en: "(that)" },
      { ar: "أَمَاتَنَا", tr: "amaatanaa", en: "He caused us to die" },
      { ar: "وَإِلَيْهِ", tr: "wa ilayhi", en: "and to Him" },
      { ar: "النُّشُورُ", tr: "an-nushoor", en: "is the rising" },
    ],
    wordsSources: [
      "sunnah.com English: Bukhari 6312",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 5,
    categoryId: 2,
    collectionId: 1,
    titleEn: "Evening Protection",
    titleAr: "أذكار المساء",
    arabicText: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
    transliteration: "Amsaynaa wa amsal-mulku lillahi wal-hamdu lillah. Laa ilaaha illallahu wahdahu laa shareeka lah. Lahul-mulku wa lahul-hamdu wa huwa 'alaa kulli shay'in qadeer. Rabbi as'aluka khayra maa fee haadhihil-laylati wa khayra maa ba'dahaa, wa a'oodhu bika min sharri maa fee haadhihil-laylati wa sharri maa ba'dahaa. Rabbi a'oodhu bika minal-kasali wa soo'il-kibar. Rabbi a'oodhu bika min 'adhaabin fin-naari wa 'adhaabin fil-qabr.",
    translationEn: "We have entered the evening, and the whole dominion belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, with no partner. His is the dominion and His is the praise, and He has power over all things. My Lord, I ask You for the good of this night and the good of what comes after it, and I seek refuge in You from the evil of this night and the evil of what comes after it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.",
    source: "Muslim 2723, Abu Dawud 5071, Hisn al-Muslim 77",
    sourceReference: [
      { book: "Muslim", number: "2723", grade: "Sahih" },
      { book: "Abu Dawud", number: "5071", grade: "Sahih (al-Albani)" },
      { book: "Hisn al-Muslim", number: "77" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic was cut short at qadeer; restored the full evening dhikr in the wording of Muslim 2723b (rabbi form) and Abu Dawud 5071. Removed the commas after the first lillah. Muslim 2723 added as the main source. No count in the sources: repetitions stays 1. Removed the unsourced 'brings protection and blessings through the night' claim. su' al-kibar: Abu Dawud 5071 has al-kibr aw al-kufr (narrator doubt); Muslim has al-kibar (open point).",
    repetitions: 1,
    bestTime: "Evening",
    difficulty: "intermediate",
    estDurationSec: 60,
    rizqBenefit: "You ask Allah for the good of the night ahead and what follows it, and seek His protection from its evil, from laziness and from the misery of old age.",
    propheticContext: "Abdullah ibn Mas'ud reported that when evening came the Prophet (ﷺ) would say this (Muslim 2723; Abu Dawud 5071).",
    xpValue: 15,
    words: [
      { ar: "أَمْسَيْنَا", tr: "amsaynaa", en: "we have entered the evening" },
      { ar: "وَأَمْسَى", tr: "wa amsaa", en: "and has entered the evening" },
      { ar: "الْمُلْكُ", tr: "al-mulku", en: "the dominion" },
      { ar: "لِلَّهِ", tr: "lillahi", en: "belongs to Allah" },
      { ar: "وَالْحَمْدُ", tr: "wal-hamdu", en: "and all praise" },
      { ar: "لِلَّهِ", tr: "lillah", en: "is for Allah" },
      { ar: "لَا", tr: "laa", en: "there is no" },
      { ar: "إِلَٰهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "اللَّهُ", tr: "Allahu", en: "Allah" },
      { ar: "وَحْدَهُ", tr: "wahdahu", en: "alone" },
      { ar: "لَا", tr: "laa", en: "no" },
      { ar: "شَرِيكَ", tr: "shareeka", en: "partner" },
      { ar: "لَهُ", tr: "lah", en: "has He" },
      { ar: "لَهُ", tr: "lahu", en: "to Him belongs" },
      { ar: "الْمُلْكُ", tr: "al-mulku", en: "the dominion" },
      { ar: "وَلَهُ", tr: "wa lahu", en: "and to Him belongs" },
      { ar: "الْحَمْدُ", tr: "al-hamdu", en: "the praise" },
      { ar: "وَهُوَ", tr: "wa huwa", en: "and He" },
      { ar: "عَلَى", tr: "'alaa", en: "over" },
      { ar: "كُلِّ", tr: "kulli", en: "every" },
      { ar: "شَيْءٍ", tr: "shay'in", en: "thing" },
      { ar: "قَدِيرٌ", tr: "qadeer", en: "has power" },
      { ar: "رَبِّ", tr: "Rabbi", en: "my Lord" },
      { ar: "أَسْأَلُكَ", tr: "as'aluka", en: "I ask You for" },
      { ar: "خَيْرَ", tr: "khayra", en: "the good" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "فِي", tr: "fee", en: "is in" },
      { ar: "هَذِهِ", tr: "haadhihi", en: "this" },
      { ar: "اللَّيْلَةِ", tr: "al-laylati", en: "night" },
      { ar: "وَخَيْرَ", tr: "wa khayra", en: "and the good" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "بَعْدَهَا", tr: "ba'dahaa", en: "comes after it" },
      { ar: "وَأَعُوذُ", tr: "wa a'oodhu", en: "and I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنْ", tr: "min", en: "from" },
      { ar: "شَرِّ", tr: "sharri", en: "the evil" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "فِي", tr: "fee", en: "is in" },
      { ar: "هَذِهِ", tr: "haadhihi", en: "this" },
      { ar: "اللَّيْلَةِ", tr: "al-laylati", en: "night" },
      { ar: "وَشَرِّ", tr: "wa sharri", en: "and the evil" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "بَعْدَهَا", tr: "ba'dahaa", en: "comes after it" },
      { ar: "رَبِّ", tr: "Rabbi", en: "my Lord" },
      { ar: "أَعُوذُ", tr: "a'oodhu", en: "I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنَ", tr: "mina", en: "from" },
      { ar: "الْكَسَلِ", tr: "al-kasali", en: "laziness" },
      { ar: "وَسُوءِ", tr: "wa soo'i", en: "and the misery" },
      { ar: "الْكِبَرِ", tr: "al-kibar", en: "of old age" },
      { ar: "رَبِّ", tr: "Rabbi", en: "my Lord" },
      { ar: "أَعُوذُ", tr: "a'oodhu", en: "I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنْ", tr: "min", en: "from" },
      { ar: "عَذَابٍ", tr: "'adhaabin", en: "a punishment" },
      { ar: "فِي", tr: "fee", en: "in" },
      { ar: "النَّارِ", tr: "an-naari", en: "the Fire" },
      { ar: "وَعَذَابٍ", tr: "wa 'adhaabin", en: "and a punishment" },
      { ar: "فِي", tr: "fee", en: "in" },
      { ar: "الْقَبْرِ", tr: "al-qabr", en: "the grave" },
    ],
    wordsSources: [
      "sunnah.com English: Muslim 2723, Abu Dawud 5071",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 6,
    categoryId: 2,
    collectionId: 2,
    titleEn: "Ayatul Kursi",
    titleAr: "آية الكرسي",
    arabicText: "ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَـٰوَٰتِ وَمَا فِى ٱلْأَرْضِ ۗ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ ۚ وَسِعَ كُرْسِيُّهُ ٱلسَّمَـٰوَٰتِ وَٱلْأَرْضَ ۖ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا ۚ وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ",
    transliteration: "Allahu laa ilaaha illaa huwal-Hayyul-Qayyoom. Laa ta'khudhuhu sinatun wa laa nawm. Lahu maa fis-samaawaati wa maa fil-ard. Man dhal-ladhee yashfa'u 'indahoo illaa bi-idhnih. Ya'lamu maa bayna aydeehim wa maa khalfahum, wa laa yuheetoona bi-shay'in min 'ilmihee illaa bimaa shaa'. Wasi'a kursiyyuhus-samaawaati wal-ard, wa laa ya'ooduhu hifdhuhumaa, wa huwal-'Aliyyul-'Adheem.",
    translationEn: "Allah: there is no god except Him, the Ever-Living, the Sustainer of all. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission? He knows what is before them and what will be after them, and they encompass nothing of His knowledge except what He wills. His Kursi extends over the heavens and the earth, and guarding them does not tire Him. And He is the Most High, the Most Great.",
    source: "Quran 2:255",
    sourceReference: [
      { book: "Quran", number: "2:255" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic replaced with the quran.com Uthmani text of 2:255, letter for letter. Translation checked against Sahih International (quran.com). 'Greatest verse' now cites Muslim 810. Before-sleep virtue cites Bukhari 2311 (also 3275, 5010). The after-prayer hadith is not on sunnah.com; cited from an-Nasa'i al-Kubra 9848 with al-Albani's grade (some scholars grade it hasan). Removed 'provides complete protection and blessings'.",
    repetitions: 1,
    bestTime: "Before sleep; after each obligatory prayer",
    difficulty: "intermediate",
    estDurationSec: 60,
    rizqBenefit: "When Ubayy ibn Ka'b named Ayat al-Kursi as the greatest verse in the Book of Allah, the Prophet (ﷺ) affirmed his answer (Muslim 810).",
    propheticContext: "Abu Hurayrah was told that whoever recites Ayat al-Kursi when going to bed will have a guardian from Allah, and no devil will come near until morning; the Prophet (ﷺ) confirmed it was true (Bukhari 2311). Abu Umamah reported that the Prophet (ﷺ) said: whoever recites it after every obligatory prayer, nothing prevents him from entering Paradise except death (an-Nasa'i, as-Sunan al-Kubra 9848; graded sahih by al-Albani, Sahih al-Jami' 6464).",
    xpValue: 35,
    words: [
      { ar: "ٱللَّهُ", tr: "Allahu", en: "Allah" },
      { ar: "لَآ", tr: "laa", en: "there is no" },
      { ar: "إِلَـٰهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "هُوَ", tr: "huwa", en: "Him" },
      { ar: "ٱلْحَىُّ", tr: "al-Hayyu", en: "the Ever-Living" },
      { ar: "ٱلْقَيُّومُ", tr: "al-Qayyoom", en: "the Sustainer of all" },
      { ar: "لَا", tr: "laa", en: "does not" },
      { ar: "تَأْخُذُهُۥ", tr: "ta'khudhuhu", en: "overtake Him" },
      { ar: "سِنَةٌ", tr: "sinatun", en: "drowsiness" },
      { ar: "وَلَا", tr: "wa laa", en: "nor" },
      { ar: "نَوْمٌ", tr: "nawm", en: "sleep" },
      { ar: "لَّهُۥ", tr: "lahu", en: "to Him belongs" },
      { ar: "مَا", tr: "maa", en: "whatever" },
      { ar: "فِى", tr: "fee", en: "is in" },
      { ar: "ٱلسَّمَـٰوَٰتِ", tr: "as-samaawaati", en: "the heavens" },
      { ar: "وَمَا", tr: "wa maa", en: "and whatever" },
      { ar: "فِى", tr: "fee", en: "is in" },
      { ar: "ٱلْأَرْضِ", tr: "al-ard", en: "the earth" },
      { ar: "مَن", tr: "man", en: "who" },
      { ar: "ذَا", tr: "dhaa", en: "is it" },
      { ar: "ٱلَّذِى", tr: "alladhee", en: "that" },
      { ar: "يَشْفَعُ", tr: "yashfa'u", en: "can intercede" },
      { ar: "عِندَهُۥٓ", tr: "'indahoo", en: "with Him" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "بِإِذْنِهِۦ", tr: "bi-idhnih", en: "by His permission" },
      { ar: "يَعْلَمُ", tr: "ya'lamu", en: "He knows" },
      { ar: "مَا", tr: "maa", en: "what" },
      { ar: "بَيْنَ", tr: "bayna", en: "is between" },
      { ar: "أَيْدِيهِمْ", tr: "aydeehim", en: "their hands (before them)" },
      { ar: "وَمَا", tr: "wa maa", en: "and what" },
      { ar: "خَلْفَهُمْ", tr: "khalfahum", en: "is behind them" },
      { ar: "وَلَا", tr: "wa laa", en: "and not" },
      { ar: "يُحِيطُونَ", tr: "yuheetoona", en: "they encompass" },
      { ar: "بِشَىْءٍ", tr: "bi-shay'in", en: "anything" },
      { ar: "مِّنْ", tr: "min", en: "of" },
      { ar: "عِلْمِهِۦٓ", tr: "'ilmihee", en: "His knowledge" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "بِمَا", tr: "bimaa", en: "what" },
      { ar: "شَآءَ", tr: "shaa'", en: "He wills" },
      { ar: "وَسِعَ", tr: "wasi'a", en: "extends over" },
      { ar: "كُرْسِيُّهُ", tr: "kursiyyuhu", en: "His Kursi" },
      { ar: "ٱلسَّمَـٰوَٰتِ", tr: "as-samaawaati", en: "the heavens" },
      { ar: "وَٱلْأَرْضَ", tr: "wal-ard", en: "and the earth" },
      { ar: "وَلَا", tr: "wa laa", en: "and does not" },
      { ar: "يَـُٔودُهُۥ", tr: "ya'ooduhu", en: "tire Him" },
      { ar: "حِفْظُهُمَا", tr: "hifdhuhumaa", en: "guarding them both" },
      { ar: "وَهُوَ", tr: "wa huwa", en: "and He is" },
      { ar: "ٱلْعَلِىُّ", tr: "al-'Aliyyu", en: "the Most High" },
      { ar: "ٱلْعَظِيمُ", tr: "al-'Adheem", en: "the Most Great" },
    ],
    wordsSources: [
      "quran.com word by word, 2:255",
      "Sahih International, 2:255 (quran.com)",
      "Glosses shortened by the RIZQ content review from the quran.com word by word",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 7,
    categoryId: 3,
    collectionId: 1,
    titleEn: "Istighfar for Rizq",
    titleAr: "الاستغفار للرزق",
    arabicText: "أَسْتَغْفِرُ اللَّهَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ",
    transliteration: "Astaghfirullahal-ladhee laa ilaaha illaa huwal-Hayyul-Qayyoomu wa atoobu ilayh.",
    translationEn: "I seek the forgiveness of Allah, other than whom there is no god, the Ever-Living, the Sustainer of all, and I repent to Him.",
    source: "Abu Dawud 1517, Tirmidhi 3577, Hisn al-Muslim 250",
    sourceReference: [
      { book: "Abu Dawud", number: "1517", grade: "Sahih (al-Albani)" },
      { book: "Tirmidhi", number: "3577", grade: "Hasan (Darussalam)" },
      { book: "Hisn al-Muslim", number: "250" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic matches Abu Dawud 1517 word for word (Tirmidhi 3577 adds al-'Adheem). Added numbers and grades. The old propheticContext ('relief from every worry, provision from where he does not expect') is Abu Dawud 1518 / Ibn Majah 3819, graded da'if; removed. The rizq link now rests on Quran 71:10-12. No count in the source: repetitions 3 changed to 1 (the only 3-times version, Tirmidhi 3397, is da'if).",
    repetitions: 1,
    bestTime: "Anytime",
    difficulty: "beginner",
    estDurationSec: 15,
    rizqBenefit: "The Quran links asking forgiveness with provision: \"Ask forgiveness of your Lord. Indeed, He is ever a Perpetual Forgiver. He will send [rain from] the sky upon you in [continuing] showers. And give you increase in wealth and children\" (Quran 71:10-12).",
    propheticContext: "The Prophet (ﷺ) said that whoever says this will be forgiven, even if he had fled from the battlefield (Abu Dawud 1517; Tirmidhi 3577).",
    xpValue: 15,
    words: [
      { ar: "أَسْتَغْفِرُ", tr: "astaghfiru", en: "I seek forgiveness of" },
      { ar: "اللَّهَ", tr: "Allaha", en: "Allah" },
      { ar: "الَّذِي", tr: "alladhee", en: "the One who" },
      { ar: "لَا", tr: "laa", en: "there is no" },
      { ar: "إِلَهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "هُوَ", tr: "huwa", en: "Him" },
      { ar: "الْحَيُّ", tr: "al-Hayyu", en: "the Ever-Living" },
      { ar: "الْقَيُّومُ", tr: "al-Qayyoomu", en: "the Sustainer of all" },
      { ar: "وَأَتُوبُ", tr: "wa atoobu", en: "and I repent" },
      { ar: "إِلَيْهِ", tr: "ilayh", en: "to Him" },
    ],
    wordsSources: [
      "sunnah.com English: Abu Dawud 1517",
      "quran.com word by word, 2:255 (shared words)",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 8,
    categoryId: 1,
    collectionId: 1,
    titleEn: "Sayyidul Istighfar",
    titleAr: "سيد الاستغفار",
    arabicText: "اللَّهُمَّ أَنْتَ رَبِّي، لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    transliteration: "Allahumma anta Rabbee, laa ilaaha illaa ant. Khalaqtanee wa anaa 'abduk, wa anaa 'alaa 'ahdika wa wa'dika mastata't. A'oodhu bika min sharri maa sana't. Aboo'u laka bi-ni'matika 'alayya wa aboo'u laka bi-dhanbee, faghfir lee, fa innahu laa yaghfirudh-dhunooba illaa ant.",
    translationEn: "O Allah, You are my Lord. There is no god except You. You created me and I am Your servant, and I keep Your covenant and promise as much as I can. I seek refuge in You from the evil of what I have done. I acknowledge before You Your favour upon me, and I acknowledge before You my sin, so forgive me, for none forgives sins except You.",
    source: "Bukhari 6306, Hisn al-Muslim 79",
    sourceReference: [
      { book: "Bukhari", number: "6306", grade: "Sahih" },
      { book: "Hisn al-Muslim", number: "79" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Bukhari 6306 confirmed. Added laka in 'wa aboo'u laka bi-dhanbee' to match Bukhari (the old text matched Hisn al-Muslim 79, which omits it). Punctuation follows Bukhari. Removed 'it guarantees Paradise' (the hadith ties it to firm faith and dying that day/night) and the unsourced 'opens doors of provision'; the rizq link now cites Quran 71:10-12.",
    repetitions: 1,
    bestTime: "Morning and evening",
    difficulty: "intermediate",
    estDurationSec: 45,
    rizqBenefit: "The Prophet (ﷺ) called this the best way to ask forgiveness (Bukhari 6306). The Quran links asking forgiveness with provision (Quran 71:10-12).",
    propheticContext: "The Prophet (ﷺ) said: whoever says it during the day with firm faith in it and dies that day before evening will be among the people of Paradise, and whoever says it at night with firm faith in it and dies before morning will be among the people of Paradise (Bukhari 6306).",
    xpValue: 40,
    words: [
      { ar: "اللَّهُمَّ", tr: "Allahumma", en: "O Allah" },
      { ar: "أَنْتَ", tr: "anta", en: "You are" },
      { ar: "رَبِّي", tr: "Rabbee", en: "my Lord" },
      { ar: "لَا", tr: "laa", en: "there is no" },
      { ar: "إِلَهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "أَنْتَ", tr: "ant", en: "You" },
      { ar: "خَلَقْتَنِي", tr: "khalaqtanee", en: "You created me" },
      { ar: "وَأَنَا", tr: "wa anaa", en: "and I am" },
      { ar: "عَبْدُكَ", tr: "'abduk", en: "Your servant" },
      { ar: "وَأَنَا", tr: "wa anaa", en: "and I am" },
      { ar: "عَلَى", tr: "'alaa", en: "upon" },
      { ar: "عَهْدِكَ", tr: "'ahdika", en: "Your covenant" },
      { ar: "وَوَعْدِكَ", tr: "wa wa'dika", en: "and Your promise" },
      { ar: "مَا", tr: "maa", en: "as much as" },
      { ar: "اسْتَطَعْتُ", tr: "istata't", en: "I am able" },
      { ar: "أَعُوذُ", tr: "a'oodhu", en: "I seek refuge" },
      { ar: "بِكَ", tr: "bika", en: "in You" },
      { ar: "مِنْ", tr: "min", en: "from" },
      { ar: "شَرِّ", tr: "sharri", en: "the evil" },
      { ar: "مَا", tr: "maa", en: "of what" },
      { ar: "صَنَعْتُ", tr: "sana't", en: "I have done" },
      { ar: "أَبُوءُ", tr: "aboo'u", en: "I acknowledge" },
      { ar: "لَكَ", tr: "laka", en: "before You" },
      { ar: "بِنِعْمَتِكَ", tr: "bi-ni'matika", en: "Your favour" },
      { ar: "عَلَيَّ", tr: "'alayya", en: "upon me" },
      { ar: "وَأَبُوءُ", tr: "wa aboo'u", en: "and I acknowledge" },
      { ar: "لَكَ", tr: "laka", en: "before You" },
      { ar: "بِذَنْبِي", tr: "bi-dhanbee", en: "my sin" },
      { ar: "فَاغْفِرْ", tr: "faghfir", en: "so forgive" },
      { ar: "لِي", tr: "lee", en: "me" },
      { ar: "فَإِنَّهُ", tr: "fa innahu", en: "for indeed" },
      { ar: "لَا", tr: "laa", en: "none" },
      { ar: "يَغْفِرُ", tr: "yaghfiru", en: "forgives" },
      { ar: "الذُّنُوبَ", tr: "adh-dhunooba", en: "sins" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "أَنْتَ", tr: "ant", en: "You" },
    ],
    wordsSources: [
      "sunnah.com English: Bukhari 6306",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 9,
    categoryId: 4,
    collectionId: 1,
    titleEn: "Praising Allah",
    titleAr: "التسبيح والتحميد",
    arabicText: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ",
    transliteration: "SubhaanAllahi wa bi-hamdih, SubhaanAllahil-'Adheem.",
    translationEn: "Glory be to Allah and with His praise; glory be to Allah, the Most Great.",
    source: "Bukhari 7563, Muslim 2694",
    sourceReference: [
      { book: "Bukhari", number: "7563", grade: "Sahih" },
      { book: "Muslim", number: "2694", grade: "Sahih" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic matches Bukhari 7563 and 6682 and Muslim 2694 (Bukhari 6406 has the two phrases in the other order). Added numbers. The hadith gives no count: repetitions 10 changed to 1 (repeat freely).",
    repetitions: 1,
    bestTime: "Anytime",
    difficulty: "beginner",
    estDurationSec: 10,
    rizqBenefit: "Two phrases light on the tongue, heavy on the scale, and beloved to the Most Merciful (Bukhari 7563).",
    propheticContext: "The Prophet (ﷺ) said: \"Two words are light on the tongue, heavy on the scale, and beloved to the Most Merciful: SubhaanAllahi wa bi-hamdih, SubhaanAllahil-'Adheem\" (Bukhari 7563; Muslim 2694).",
    xpValue: 20,
    words: [
      { ar: "سُبْحَانَ", tr: "subhaana", en: "glory be to" },
      { ar: "اللَّهِ", tr: "Allahi", en: "Allah" },
      { ar: "وَبِحَمْدِهِ", tr: "wa bi-hamdih", en: "and with His praise" },
      { ar: "سُبْحَانَ", tr: "subhaana", en: "glory be to" },
      { ar: "اللَّهِ", tr: "Allahi", en: "Allah" },
      { ar: "الْعَظِيمِ", tr: "al-'Adheem", en: "the Most Great" },
    ],
    wordsSources: [
      "sunnah.com English: Bukhari 7563",
      "Quranic Arabic Corpus 17:1, 17:44, 56:74 (checked, not copied)",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 10,
    categoryId: 3,
    collectionId: 1,
    titleEn: "Dua for Debt Relief",
    titleAr: "دعاء قضاء الدين",
    arabicText: "اقْضِ عَنِّي الدَّيْنَ وَأَغْنِنِي مِنَ الْفَقْرِ",
    transliteration: "Iqdi 'annid-dayna wa aghninee minal-faqr.",
    translationEn: "Settle my debt for me and free me from poverty.",
    source: "Tirmidhi 3400",
    sourceReference: [
      { book: "Tirmidhi", number: "3400", grade: "Sahih (Darussalam)" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "The source 'Ahmad' was not confirmed. The singular wording is the ending of Tirmidhi 3400 (Sahih, Darussalam); Muslim 2713 and Ibn Majah 3831 have the plural. In the hadith the words are not preceded by Allahumma, so Allahumma was removed to match the source exactly. bestTime 'After Salah' and 3 repetitions had no source: changed to Before sleep, 1. Consider replacing with the full bedtime dua (Muslim 2713) or adding Bukhari 6369.",
    repetitions: 1,
    bestTime: "Before sleep",
    difficulty: "beginner",
    estDurationSec: 10,
    rizqBenefit: "You ask Allah directly to settle your debts and to free you from poverty.",
    propheticContext: "These are the closing words of a dua the Prophet (ﷺ) taught for bedtime, which begins \"Allahumma Rabbas-samaawaati wa Rabbal-ard\" (Tirmidhi 3400). Muslim 2713 has the same dua with \"settle our debts and free us from poverty\".",
    xpValue: 15,
    words: [
      { ar: "اقْضِ", tr: "iqdi", en: "settle" },
      { ar: "عَنِّي", tr: "'annee", en: "for me" },
      { ar: "الدَّيْنَ", tr: "ad-dayna", en: "the debt" },
      { ar: "وَأَغْنِنِي", tr: "wa aghninee", en: "and free me of need" },
      { ar: "مِنَ", tr: "mina", en: "from" },
      { ar: "الْفَقْرِ", tr: "al-faqr", en: "poverty" },
    ],
    wordsSources: [
      "sunnah.com English: Tirmidhi 3400, Muslim 2713",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 11,
    categoryId: 1,
    collectionId: 1,
    titleEn: "Tahleel - Declaration of Tawheed",
    titleAr: "التهليل - كلمة التوحيد",
    arabicText: "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    transliteration: "Laa ilaaha illallahu wahdahu laa shareeka lah, lahul-mulku wa lahul-hamd, wa huwa 'alaa kulli shay'in qadeer.",
    translationEn: "None has the right to be worshipped except Allah alone, with no partner. His is the dominion and His is the praise, and He has power over all things.",
    source: "Bukhari 6403, Muslim 2691",
    sourceReference: [
      { book: "Bukhari", number: "6403", grade: "Sahih" },
      { book: "Muslim", number: "2691", grade: "Sahih" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic and every virtue confirmed in Bukhari 6403 / Muslim 2691. The hadith says '100 times in a day', not 'morning'; bestTime changed. The protection is 'that day until evening', so a morning slot still fits.",
    repetitions: 100,
    bestTime: "During the day (the protection lasts until evening)",
    difficulty: "intermediate",
    estDurationSec: 600,
    rizqBenefit: "One of the most rewarded daily adhkar: it erases sins and protects from Shaytan for the rest of the day (Bukhari 6403).",
    propheticContext: "The Prophet (ﷺ) said: whoever says this 100 times in a day will have the reward of freeing ten slaves, a hundred good deeds will be written for him, a hundred bad deeds will be erased, and it will be a protection for him from Shaytan that day until evening. No one will bring anything better, except someone who did more (Bukhari 6403; Muslim 2691).",
    xpValue: 50,
    words: [
      { ar: "لَا", tr: "laa", en: "there is no" },
      { ar: "إِلَٰهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "اللَّهُ", tr: "Allahu", en: "Allah" },
      { ar: "وَحْدَهُ", tr: "wahdahu", en: "alone" },
      { ar: "لَا", tr: "laa", en: "no" },
      { ar: "شَرِيكَ", tr: "shareeka", en: "partner" },
      { ar: "لَهُ", tr: "lah", en: "has He" },
      { ar: "لَهُ", tr: "lahu", en: "to Him belongs" },
      { ar: "الْمُلْكُ", tr: "al-mulku", en: "the dominion" },
      { ar: "وَلَهُ", tr: "wa lahu", en: "and to Him belongs" },
      { ar: "الْحَمْدُ", tr: "al-hamd", en: "the praise" },
      { ar: "وَهُوَ", tr: "wa huwa", en: "and He" },
      { ar: "عَلَى", tr: "'alaa", en: "over" },
      { ar: "كُلِّ", tr: "kulli", en: "every" },
      { ar: "شَيْءٍ", tr: "shay'in", en: "thing" },
      { ar: "قَدِيرٌ", tr: "qadeer", en: "has power" },
    ],
    wordsSources: [
      "sunnah.com English: Bukhari 6403",
      "Quranic Arabic Corpus 47:19, 7:70, 6:163, 64:1 (checked, not copied)",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 12,
    categoryId: 5,
    collectionId: 1,
    titleEn: "Bismillah - In Allah's Name",
    titleAr: "بِسْمِ اللَّهِ",
    arabicText: "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ",
    transliteration: "Bismillahir-Rahmaanir-Raheem.",
    translationEn: "In the name of Allah, the Most Gracious, the Most Merciful.",
    source: "Quran 1:1",
    sourceReference: [
      { book: "Quran", number: "1:1" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic replaced with the quran.com Uthmani text of 1:1. The old claim 'Any important matter that does not begin with Bismillah is devoid of blessing' is graded very weak by al-Albani (Irwa' al-Ghalil 1/29); removed and replaced with Bukhari 5376 and Muslim 2018. No count in the sources: 3 changed to 1.",
    repetitions: 1,
    bestTime: "Before you begin something (eating, entering the home)",
    difficulty: "beginner",
    estDurationSec: 5,
    rizqBenefit: "Mentioning Allah's name before you start. The Prophet (ﷺ) told a boy: \"Mention the name of Allah, and eat with your right hand\" (Bukhari 5376).",
    propheticContext: "The Prophet (ﷺ) said that when a man mentions Allah on entering his home and at his meal, Satan says to his companions that they have no place to stay and no dinner (Muslim 2018).",
    xpValue: 10,
    encouragementMessage: "This is where every journey begins: one simple phrase, said in Allah's name.",
    words: [
      { ar: "بِسْمِ", tr: "bismi", en: "in the name" },
      { ar: "ٱللَّهِ", tr: "Allahi", en: "of Allah" },
      { ar: "ٱلرَّحْمَـٰنِ", tr: "ar-Rahmaani", en: "the Most Gracious" },
      { ar: "ٱلرَّحِيمِ", tr: "ar-Raheem", en: "the Most Merciful" },
    ],
    wordsSources: [
      "quran.com word by word, 1:1",
      "Sahih International, 1:1 (quran.com)",
      "Glosses shortened by the RIZQ content review from the quran.com word by word",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 13,
    categoryId: 5,
    collectionId: 1,
    titleEn: "Alhamdulillah - All Praise to Allah",
    titleAr: "الْحَمْدُ لِلَّهِ",
    arabicText: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ",
    transliteration: "Al-hamdu lillahi Rabbil-'aalameen.",
    translationEn: "All praise is for Allah, Lord of the worlds.",
    source: "Quran 1:2",
    sourceReference: [
      { book: "Quran", number: "1:2" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Arabic replaced with the quran.com Uthmani text of 1:2. Context confirmed: Muslim 2734 (number added) and Quran 14:7 (verse added). No count in the sources: 3 changed to 1.",
    repetitions: 1,
    bestTime: "Anytime, and after eating or drinking",
    difficulty: "beginner",
    estDurationSec: 5,
    rizqBenefit: "Allah says: \"If you are grateful, I will surely increase you\" (Quran 14:7).",
    propheticContext: "The Prophet (ﷺ) said: Allah is pleased with His servant who eats a meal and praises Him for it, or drinks and praises Him for it (Muslim 2734).",
    xpValue: 10,
    encouragementMessage: "Gratitude transforms the heart. Even on hard days, there's always something to be thankful for.",
    words: [
      { ar: "ٱلْحَمْدُ", tr: "al-hamdu", en: "all praise" },
      { ar: "لِلَّهِ", tr: "lillahi", en: "is for Allah" },
      { ar: "رَبِّ", tr: "Rabbi", en: "Lord" },
      { ar: "ٱلْعَـٰلَمِينَ", tr: "al-'aalameen", en: "of the worlds" },
    ],
    wordsSources: [
      "quran.com word by word, 1:2",
      "Sahih International, 1:2 (quran.com)",
      "Glosses shortened by the RIZQ content review from the quran.com word by word",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 14,
    categoryId: 5,
    collectionId: 1,
    titleEn: "SubhanAllah - Glory to Allah",
    titleAr: "سُبْحَانَ اللَّهِ",
    arabicText: "سُبْحَانَ اللَّهِ",
    transliteration: "SubhaanAllah.",
    translationEn: "Glory be to Allah (He is free of every imperfection).",
    source: "Muslim 2698",
    sourceReference: [
      { book: "Muslim", number: "2698", grade: "Sahih" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Source was 'Bukhari, Muslim'; the thousand-deeds hadith is Muslim 2698 only. The hadith says 'or' (aw), not 'and'; fixed. Removed 'plants trees in Paradise': the tree narrations (Tirmidhi 3462, 3464, 3465; Ibn Majah 3807) are graded da'if and none is about SubhanAllah alone.",
    repetitions: 100,
    bestTime: "Anytime",
    difficulty: "beginner",
    estDurationSec: 120,
    rizqBenefit: "Saying it 100 times earns a thousand good deeds, or a thousand sins are wiped away (Muslim 2698).",
    propheticContext: "The Prophet (ﷺ) asked: \"Is any of you unable to earn a thousand good deeds each day?\" He said: glorify Allah a hundred times, and a thousand good deeds will be written for you, or a thousand sins will be wiped away (Muslim 2698).",
    xpValue: 15,
    encouragementMessage: "Just one word, said with presence. You're doing beautifully.",
    words: [
      { ar: "سُبْحَانَ", tr: "subhaana", en: "glory be to" },
      { ar: "اللَّهِ", tr: "Allah", en: "Allah" },
    ],
    wordsSources: [
      "sunnah.com English: Muslim 2698",
      "Quranic Arabic Corpus 17:1 (checked, not copied)",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 15,
    categoryId: 5,
    collectionId: 1,
    titleEn: "La ilaha illallah - Declaration of Faith",
    titleAr: "لَا إِلَٰهَ إِلَّا اللَّهُ",
    arabicText: "لَا إِلَٰهَ إِلَّا اللَّهُ",
    transliteration: "Laa ilaaha illallah.",
    translationEn: "There is no god except Allah.",
    source: "Tirmidhi 3383, Ibn Majah 3800",
    sourceReference: [
      { book: "Tirmidhi", number: "3383", grade: "Hasan (Darussalam)" },
      { book: "Ibn Majah", number: "3800", grade: "Hasan (Darussalam)" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Source was 'Bukhari, Muslim'; the 'best dhikr' hadith is Tirmidhi 3383 and Ibn Majah 3800 (Hasan, Darussalam). Removed 'the key to Paradise': the only Prophetic wording found (Ahmad, via Mishkat 40) has a weak chain. No count in the source: 10 changed to 1. Encouragement no longer says 'the most beloved words'.",
    repetitions: 1,
    bestTime: "Anytime",
    difficulty: "beginner",
    estDurationSec: 5,
    rizqBenefit: "The Prophet (ﷺ) called it the best remembrance (Tirmidhi 3383).",
    propheticContext: "The Prophet (ﷺ) said: \"The best remembrance is La ilaaha illallah, and the best supplication is Al-hamdu lillah\" (Tirmidhi 3383; Ibn Majah 3800).",
    xpValue: 20,
    encouragementMessage: "These words are the heart of the faith. Speaking them is returning home.",
    words: [
      { ar: "لَا", tr: "laa", en: "there is no" },
      { ar: "إِلَٰهَ", tr: "ilaaha", en: "god" },
      { ar: "إِلَّا", tr: "illaa", en: "except" },
      { ar: "اللَّهُ", tr: "Allah", en: "Allah" },
    ],
    wordsSources: [
      "sunnah.com English: Tirmidhi 3383",
      "Quranic Arabic Corpus 47:19 (checked, not copied)",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
  {
    id: 16,
    categoryId: 5,
    collectionId: 1,
    titleEn: "Astaghfirullah - Seeking Forgiveness",
    titleAr: "أَسْتَغْفِرُ اللَّهَ",
    arabicText: "أَسْتَغْفِرُ اللَّهَ",
    transliteration: "Astaghfirullah.",
    translationEn: "I seek the forgiveness of Allah.",
    source: "Muslim 591, Muslim 2702",
    sourceReference: [
      { book: "Muslim", number: "591", grade: "Sahih" },
      { book: "Muslim", number: "2702", grade: "Sahih" },
    ],
    reviewStatus: "source-checked",
    reviewNotes: "Source was 'Bukhari, Muslim'; now Muslim 591 (three times after prayer) and Muslim 2702 (a hundred times a day). Bukhari 6307 says 'more than seventy times a day'. In Muslim 591 the exact words 'astaghfirullah' are given by the narrator al-Awza'i. Repetitions 10 changed to 3 to match Muslim 591.",
    repetitions: 3,
    bestTime: "After each obligatory prayer (3 times), and often through the day",
    difficulty: "beginner",
    estDurationSec: 10,
    rizqBenefit: "Asking forgiveness brings relief and, as the Quran says, provision: \"Ask forgiveness of your Lord ... And give you increase in wealth and children\" (Quran 71:10-12).",
    propheticContext: "When the Prophet (ﷺ) finished his prayer he asked forgiveness three times (Muslim 591). He said: \"I seek forgiveness from Allah a hundred times a day\" (Muslim 2702).",
    xpValue: 15,
    encouragementMessage: "There is no sin too great for Allah's mercy. Every moment is a fresh start.",
    words: [
      { ar: "أَسْتَغْفِرُ", tr: "astaghfiru", en: "I seek forgiveness of" },
      { ar: "اللَّهَ", tr: "Allah", en: "Allah" },
    ],
    wordsSources: [
      "sunnah.com English: Muslim 2702",
      "Quranic Arabic Corpus 19:47, 7:70 (checked, not copied)",
      "Glosses written by the RIZQ content review from standard meanings; not yet checked entry by entry against a printed dictionary",
    ],
    wordsReviewStatus: "source-checked",
    wordsReviewedBy: null,
  },
];

const journeys = [
  {
    id: 1,
    name: "Rizq Seeker",
    slug: "rizq-seeker",
    description: "A daily practice of duas from the Sunnah for lawful provision, forgiveness and relief from debt.",
    emoji: "💰",
    estimatedMinutes: 15,
    dailyXp: 50,
    isPremium: false,
    isFeatured: true,
    sortOrder: 0
  },
  {
    id: 2,
    name: "Morning Warrior",
    slug: "morning-warrior",
    description: "Start your day with the morning remembrance of the Prophet (ﷺ).",
    emoji: "🌅",
    estimatedMinutes: 22,
    dailyXp: 105,
    isPremium: false,
    isFeatured: true,
    sortOrder: 1
  },
  {
    id: 3,
    name: "Debt Freedom",
    slug: "debt-freedom",
    description: "Daily duas from the Sunnah for relief from debt and financial hardship.",
    emoji: "🔓",
    estimatedMinutes: 10,
    dailyXp: 50,
    isPremium: false,
    isFeatured: true,
    sortOrder: 2
  },
  {
    id: 4,
    name: "Evening Peace",
    slug: "evening-peace",
    description: "End your day with the evening remembrance and duas for protection through the night.",
    emoji: "🌙",
    estimatedMinutes: 10,
    dailyXp: 65,
    isPremium: false,
    isFeatured: false,
    sortOrder: 3
  },
  {
    id: 5,
    name: "Gratitude Builder",
    slug: "gratitude-builder",
    description: "Build a habit of thankfulness with duas of gratitude from the Sunnah.",
    emoji: "🤲",
    estimatedMinutes: 10,
    dailyXp: 30,
    isPremium: false,
    isFeatured: false,
    sortOrder: 4
  },
  {
    id: 6,
    name: "New Beginnings",
    slug: "new-beginnings",
    description: "A gentle reintroduction to daily remembrance. Perfect for those reconnecting with their faith — no pressure, just peace.",
    emoji: "🌱",
    estimatedMinutes: 5,
    dailyXp: 70,
    isPremium: false,
    isFeatured: true,
    sortOrder: 5,
    // New Beginnings specific fields
    personaTarget: "returning",
    welcomeMessage: "Welcome back. Every journey begins with a single step. There's no judgment here — only growth.",
    missedDayMessage: "It's okay. Every moment is a chance to reconnect. Pick up where you left off.",
    streakRestorationFree: true
  }
];

const journeyDuas = [
  // Rizq Seeker (Journey 1)
  { journeyId: 1, duaId: 3, timeSlot: "anytime", sortOrder: 1 },
  { journeyId: 1, duaId: 7, timeSlot: "anytime", sortOrder: 2 },
  { journeyId: 1, duaId: 10, timeSlot: "evening", sortOrder: 3 },  // said at bedtime (Tirmidhi 3400)

  // Morning Warrior (Journey 2)
  { journeyId: 2, duaId: 1, timeSlot: "morning", sortOrder: 1 },
  { journeyId: 2, duaId: 8, timeSlot: "morning", sortOrder: 2 },
  { journeyId: 2, duaId: 11, timeSlot: "morning", sortOrder: 3 },

  // Debt Freedom (Journey 3)
  { journeyId: 3, duaId: 10, timeSlot: "evening", sortOrder: 1 },  // said at bedtime (Tirmidhi 3400)
  { journeyId: 3, duaId: 3, timeSlot: "anytime", sortOrder: 2 },
  { journeyId: 3, duaId: 7, timeSlot: "anytime", sortOrder: 3 },

  // Evening Peace (Journey 4)
  { journeyId: 4, duaId: 5, timeSlot: "evening", sortOrder: 1 },
  { journeyId: 4, duaId: 2, timeSlot: "evening", sortOrder: 2 },  // 3 times in the evening (Tirmidhi 3604b)
  { journeyId: 4, duaId: 6, timeSlot: "evening", sortOrder: 3 },

  // Gratitude Builder (Journey 5)
  { journeyId: 5, duaId: 4, timeSlot: "morning", sortOrder: 1 },
  { journeyId: 5, duaId: 9, timeSlot: "anytime", sortOrder: 2 },

  // New Beginnings (Journey 6) - Foundational duas for returning Muslims
  { journeyId: 6, duaId: 12, timeSlot: "anytime", sortOrder: 1 },  // Bismillah
  { journeyId: 6, duaId: 13, timeSlot: "anytime", sortOrder: 2 },  // Alhamdulillah
  { journeyId: 6, duaId: 14, timeSlot: "anytime", sortOrder: 3 },  // SubhanAllah
  { journeyId: 6, duaId: 15, timeSlot: "anytime", sortOrder: 4 },  // La ilaha illallah
  { journeyId: 6, duaId: 16, timeSlot: "anytime", sortOrder: 5 },  // Astaghfirullah
];

// ============================================
// SEED FUNCTIONS
// ============================================

async function seedCollection(collectionName, data, idField = 'id') {
  console.log(`\nSeeding ${collectionName}...`);
  const batch = db.batch();

  for (const item of data) {
    const docId = String(item[idField]);
    const docRef = db.collection(collectionName).doc(docId);

    // Add timestamp
    const docData = {
      ...item,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    batch.set(docRef, docData);
    console.log(`  + ${collectionName}/${docId}`);
  }

  await batch.commit();
  console.log(`✓ Seeded ${data.length} documents to ${collectionName}`);
}

async function seedJourneyDuas() {
  console.log(`\nSeeding journey_duas...`);
  const batch = db.batch();

  for (const item of journeyDuas) {
    // Create composite ID: journeyId_duaId
    const docId = `${item.journeyId}_${item.duaId}`;
    const docRef = db.collection('journey_duas').doc(docId);

    const docData = {
      ...item,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    batch.set(docRef, docData);
    console.log(`  + journey_duas/${docId}`);
  }

  await batch.commit();
  console.log(`✓ Seeded ${journeyDuas.length} documents to journey_duas`);
}

async function main() {
  console.log('='.repeat(50));
  console.log('RIZQ Firestore Seeder');
  console.log('='.repeat(50));
  console.log(`Project: rizq-app-c6468`);
  console.log(`Time: ${new Date().toISOString()}`);

  try {
    initFirestore();

    // Seed all collections
    await seedCollection('categories', categories);
    await seedCollection('duas', duas);
    await seedCollection('journeys', journeys);
    await seedJourneyDuas();

    console.log('\n' + '='.repeat(50));
    console.log('✅ SEEDING COMPLETE!');
    console.log('='.repeat(50));
    console.log('\nYou can now view the data at:');
    console.log('https://console.firebase.google.com/project/rizq-app-c6468/firestore');

  } catch (error) {
    console.error('\n❌ Error seeding data:', error);
    process.exit(1);
  }

  process.exit(0);
}

// Run only as a command. require() gives the data and writes nothing.
if (require.main === module) {
  main();
}

module.exports = { categories, duas, journeys, journeyDuas };
