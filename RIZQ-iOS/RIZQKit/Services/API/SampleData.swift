import Foundation

// MARK: - Sample Data for Previews and Testing

public enum SampleData {
  // MARK: - Categories

  public static let categories: [DuaCategory] = [
    DuaCategory(id: 1, name: "Morning", slug: .morning, description: "Adhkar for the morning"),
    DuaCategory(id: 2, name: "Evening", slug: .evening, description: "Adhkar for the evening"),
    DuaCategory(id: 3, name: "Rizq", slug: .rizq, description: "Duas for sustenance and provision"),
    DuaCategory(id: 4, name: "Gratitude", slug: .gratitude, description: "Duas of thankfulness"),
  ]

  // MARK: - Collections

  public static let collections: [DuaCollection] = [
    DuaCollection(id: 1, name: "Essential Adhkar", slug: "essential", description: "Core daily remembrances"),
    DuaCollection(id: 2, name: "Fortress of the Muslim", slug: "fortress", description: "From Hisnul Muslim"),
  ]

  // MARK: - Duas

  // Duas 1-6 copied from scripts/seed-firestore.cjs (content review, 2026-12-03).
  public static let duas: [Dua] = [
    Dua(
      id: 1,
      categoryId: 1,
      collectionId: 1,
      titleEn: "Morning Dhikr",
      titleAr: "أذكار الصباح",
      arabicText: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
      transliteration: "Asbahnaa wa asbahal-mulku lillahi wal-hamdu lillah. Laa ilaaha illallahu wahdahu laa shareeka lah. Lahul-mulku wa lahul-hamdu wa huwa 'alaa kulli shay'in qadeer. Rabbi as'aluka khayra maa fee haadhal-yawmi wa khayra maa ba'dah, wa a'oodhu bika min sharri maa fee haadhal-yawmi wa sharri maa ba'dah. Rabbi a'oodhu bika minal-kasali wa soo'il-kibar. Rabbi a'oodhu bika min 'adhaabin fin-naari wa 'adhaabin fil-qabr.",
      translationEn: "We have entered the morning, and the whole dominion belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, with no partner. His is the dominion and His is the praise, and He has power over all things. My Lord, I ask You for the good of this day and the good of what comes after it, and I seek refuge in You from the evil of this day and the evil of what comes after it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.",
      source: "Muslim 2723, Abu Dawud 5071, Hisn al-Muslim 77",
      repetitions: 1,
      bestTime: "Morning",
      difficulty: .intermediate,
      estDurationSec: 60,
      rizqBenefit: "You ask Allah for the good of the day ahead and what follows it, and seek His protection from its evil, from laziness and from the misery of old age.",
      propheticContext: "Abdullah ibn Mas'ud reported that when evening came the Prophet (ﷺ) said this dhikr, and in the morning he said the same, beginning \"Asbahnaa wa asbahal-mulku lillah\" (Muslim 2723). Hisn al-Muslim 77 gives the full morning wording.",
      xpValue: 15
    ),
    Dua(
      id: 2,
      categoryId: 2,
      collectionId: 1,
      titleEn: "Seeking Protection",
      titleAr: "الاستعاذة",
      arabicText: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
      transliteration: "A'oodhu bi-kalimaatillahit-taammaati min sharri maa khalaq.",
      translationEn: "I seek refuge in the perfect words of Allah from the evil of what He has created.",
      source: "Tirmidhi 3604b, Muslim 2708, Muslim 2709, Hisn al-Muslim 97",
      repetitions: 3,
      bestTime: "Evening (3 times); also when stopping at a place",
      difficulty: .beginner,
      estDurationSec: 15,
      rizqBenefit: "Protection from harm. Whoever says it three times in the evening, no poisonous sting will harm them that night (Tirmidhi 3604b).",
      propheticContext: "The Prophet (ﷺ) said that whoever stops at a place and says these words, nothing will harm him until he leaves it (Muslim 2708). He told a man stung by a scorpion that if he had said it in the evening, it would not have harmed him (Muslim 2709).",
      xpValue: 15
    ),
    Dua(
      id: 3,
      categoryId: 3,
      collectionId: 1,
      titleEn: "Seeking Rizq",
      titleAr: "دعاء الرزق",
      arabicText: "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ",
      transliteration: "Allahummak-finee bi-halaalika 'an haraamika wa aghninee bi-fadlika 'amman siwaak.",
      translationEn: "O Allah, suffice me with what You have made lawful instead of what You have made unlawful, and by Your bounty make me free of need of anyone other than You.",
      source: "Tirmidhi 3563, Hisn al-Muslim 136",
      repetitions: 1,
      bestTime: "Anytime",
      difficulty: .intermediate,
      estDurationSec: 15,
      rizqBenefit: "You ask for lawful provision that is enough, and to depend on Allah instead of people. Ali (may Allah be pleased with him) taught it to a man who could not pay what he owed, and said that if he had a debt as large as a mountain, Allah would pay it for him (Tirmidhi 3563).",
      propheticContext: "Ali ibn Abi Talib said the Messenger of Allah (ﷺ) taught him these words (Tirmidhi 3563; at-Tirmidhi: hasan gharib).",
      xpValue: 20
    ),
    Dua(
      id: 4,
      categoryId: 4,
      collectionId: 1,
      titleEn: "Gratitude Upon Waking",
      titleAr: "الحمد",
      arabicText: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ",
      transliteration: "Al-hamdu lillahil-ladhee ahyaanaa ba'da maa amaatanaa wa ilayhin-nushoor.",
      translationEn: "All praise is for Allah, who gave us life after He had caused us to die, and to Him is the rising.",
      source: "Bukhari 6312, Muslim 2711, Hisn al-Muslim 1",
      repetitions: 1,
      bestTime: "Upon waking",
      difficulty: .beginner,
      estDurationSec: 10,
      rizqBenefit: "You begin the day by thanking Allah for life itself.",
      propheticContext: "Hudhayfah reported that when the Prophet (ﷺ) woke up he said this (Bukhari 6312).",
      xpValue: 10
    ),
    Dua(
      id: 5,
      categoryId: 2,
      collectionId: 1,
      titleEn: "Evening Protection",
      titleAr: "أذكار المساء",
      arabicText: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
      transliteration: "Amsaynaa wa amsal-mulku lillahi wal-hamdu lillah. Laa ilaaha illallahu wahdahu laa shareeka lah. Lahul-mulku wa lahul-hamdu wa huwa 'alaa kulli shay'in qadeer. Rabbi as'aluka khayra maa fee haadhihil-laylati wa khayra maa ba'dahaa, wa a'oodhu bika min sharri maa fee haadhihil-laylati wa sharri maa ba'dahaa. Rabbi a'oodhu bika minal-kasali wa soo'il-kibar. Rabbi a'oodhu bika min 'adhaabin fin-naari wa 'adhaabin fil-qabr.",
      translationEn: "We have entered the evening, and the whole dominion belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, with no partner. His is the dominion and His is the praise, and He has power over all things. My Lord, I ask You for the good of this night and the good of what comes after it, and I seek refuge in You from the evil of this night and the evil of what comes after it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.",
      source: "Muslim 2723, Abu Dawud 5071, Hisn al-Muslim 77",
      repetitions: 1,
      bestTime: "Evening",
      difficulty: .intermediate,
      estDurationSec: 60,
      rizqBenefit: "You ask Allah for the good of the night ahead and what follows it, and seek His protection from its evil, from laziness and from the misery of old age.",
      propheticContext: "Abdullah ibn Mas'ud reported that when evening came the Prophet (ﷺ) would say this (Muslim 2723; Abu Dawud 5071).",
      xpValue: 15
    ),
    Dua(
      id: 6,
      categoryId: 2,
      collectionId: 2,
      titleEn: "Ayatul Kursi",
      titleAr: "آية الكرسي",
      arabicText: "ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَـٰوَٰتِ وَمَا فِى ٱلْأَرْضِ ۗ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ ۚ وَسِعَ كُرْسِيُّهُ ٱلسَّمَـٰوَٰتِ وَٱلْأَرْضَ ۖ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا ۚ وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ",
      transliteration: "Allahu laa ilaaha illaa huwal-Hayyul-Qayyoom. Laa ta'khudhuhu sinatun wa laa nawm. Lahu maa fis-samaawaati wa maa fil-ard. Man dhal-ladhee yashfa'u 'indahoo illaa bi-idhnih. Ya'lamu maa bayna aydeehim wa maa khalfahum, wa laa yuheetoona bi-shay'in min 'ilmihee illaa bimaa shaa'. Wasi'a kursiyyuhus-samaawaati wal-ard, wa laa ya'ooduhu hifdhuhumaa, wa huwal-'Aliyyul-'Adheem.",
      translationEn: "Allah: there is no god except Him, the Ever-Living, the Sustainer of all. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission? He knows what is before them and what will be after them, and they encompass nothing of His knowledge except what He wills. His Kursi extends over the heavens and the earth, and guarding them does not tire Him. And He is the Most High, the Most Great.",
      source: "Quran 2:255",
      repetitions: 1,
      bestTime: "Before sleep; after each obligatory prayer",
      difficulty: .intermediate,
      estDurationSec: 60,
      rizqBenefit: "When Ubayy ibn Ka'b named Ayat al-Kursi as the greatest verse in the Book of Allah, the Prophet (ﷺ) affirmed his answer (Muslim 810).",
      propheticContext: "Abu Hurayrah was told that whoever recites Ayat al-Kursi when going to bed will have a guardian from Allah, and no devil will come near until morning; the Prophet (ﷺ) confirmed it was true (Bukhari 2311). Abu Umamah reported that the Prophet (ﷺ) said: whoever recites it after every obligatory prayer, nothing prevents him from entering Paradise except death (an-Nasa'i, as-Sunan al-Kubra 9848; graded sahih by al-Albani, Sahih al-Jami' 6464).",
      xpValue: 35
    ),
  ]

  // MARK: - Journeys (matches Neon database)

  public static let journeys: [Journey] = [
    Journey(
      id: 1,
      name: "Rizq Seeker",
      slug: "rizq-seeker",
      description: "A comprehensive daily practice focused on increasing provision and blessings in your life.",
      emoji: "/images/icons/The Rizq Seeker.png",
      estimatedMinutes: 15,
      dailyXp: 270,
      isPremium: false,
      isFeatured: true,
      sortOrder: 0
    ),
    Journey(
      id: 2,
      name: "Morning Warrior",
      slug: "morning-warrior",
      description: "Start your day with powerful duas for protection and blessings.",
      emoji: "/images/icons/Morning Warrior.png",
      estimatedMinutes: 12,
      dailyXp: 250,
      isPremium: false,
      isFeatured: true,
      sortOrder: 1
    ),
    Journey(
      id: 3,
      name: "Debt Freedom",
      slug: "debt-freedom",
      description: "Daily duas specifically for relief from debt and financial hardship.",
      emoji: "/images/icons/default-journey.png",
      estimatedMinutes: 10,
      dailyXp: 125,
      isPremium: false,
      isFeatured: true,
      sortOrder: 2
    ),
    Journey(
      id: 4,
      name: "Evening Peace",
      slug: "evening-peace",
      description: "End your day with duas for gratitude and protection through the night.",
      emoji: "/images/icons/Evening Peace.png",
      estimatedMinutes: 10,
      dailyXp: 195,
      isPremium: false,
      isFeatured: false,
      sortOrder: 3
    ),
    Journey(
      id: 5,
      name: "Gratitude Builder",
      slug: "gratitude-builder",
      description: "Build a habit of thankfulness with these powerful duas of gratitude.",
      emoji: "/images/icons/Gratitude Builder.png",
      estimatedMinutes: 10,
      dailyXp: 155,
      isPremium: false,
      isFeatured: false,
      sortOrder: 4
    ),
    Journey(
      id: 6,
      name: "Tahajjud Night Warrior",
      slug: "tahajjud-night-warrior",
      description: "Embrace the blessed night prayers and strengthen your connection with Allah.",
      emoji: "/images/icons/Tahajjud Night Warrior.png",
      estimatedMinutes: 8,
      dailyXp: 180,
      isPremium: false,
      isFeatured: true,
      sortOrder: 5
    ),
    Journey(
      id: 7,
      name: "Salawat on Prophet",
      slug: "salawat-on-prophet",
      description: "Send blessings upon the Prophet Muhammad ﷺ and earn immense rewards.",
      emoji: "/images/icons/Salawat on Prophet.png",
      estimatedMinutes: 5,
      dailyXp: 120,
      isPremium: false,
      isFeatured: false,
      sortOrder: 6
    ),
    Journey(
      id: 8,
      name: "Salah Companion",
      slug: "salah-companion",
      description: "Perfect your prayer with essential duas before, during, and after Salah.",
      emoji: "/images/icons/Salah Companion.png",
      estimatedMinutes: 10,
      dailyXp: 200,
      isPremium: false,
      isFeatured: true,
      sortOrder: 7
    ),
    Journey(
      id: 9,
      name: "Quran Reflection",
      slug: "quran-reflection",
      description: "Deepen your connection with the Quran through daily reflection and study.",
      emoji: "/images/icons/Quran Reflection.png",
      estimatedMinutes: 15,
      dailyXp: 220,
      isPremium: false,
      isFeatured: false,
      sortOrder: 8
    ),
    Journey(
      id: 10,
      name: "New Muslim Starter",
      slug: "new-muslim-starter",
      description: "Essential duas and practices for those beginning their Islamic journey.",
      emoji: "/images/icons/New Muslim Starter.png",
      estimatedMinutes: 8,
      dailyXp: 150,
      isPremium: false,
      isFeatured: true,
      sortOrder: 9
    ),
    Journey(
      id: 11,
      name: "Morning Adhkar",
      slug: "morning-adhkar",
      description: "Comprehensive morning remembrance to start your day with barakah.",
      emoji: "/images/icons/Morning Adhkar.png",
      estimatedMinutes: 12,
      dailyXp: 230,
      isPremium: false,
      isFeatured: false,
      sortOrder: 10
    ),
    Journey(
      id: 12,
      name: "Job Seeker",
      slug: "job-seeker",
      description: "Powerful supplications for finding halal employment and career success.",
      emoji: "/images/icons/Job Seeker.png",
      estimatedMinutes: 10,
      dailyXp: 160,
      isPremium: false,
      isFeatured: false,
      sortOrder: 11
    ),
    Journey(
      id: 13,
      name: "Istighfar Habit",
      slug: "istighfar-habit",
      description: "Build a consistent practice of seeking forgiveness and purifying your heart.",
      emoji: "/images/icons/Istighfar Habit.png",
      estimatedMinutes: 7,
      dailyXp: 140,
      isPremium: false,
      isFeatured: false,
      sortOrder: 12
    ),
    Journey(
      id: 14,
      name: "Family Provider",
      slug: "family-provider",
      description: "Duas for those striving to provide for their families and loved ones.",
      emoji: "/images/icons/Family provider.png",
      estimatedMinutes: 10,
      dailyXp: 175,
      isPremium: false,
      isFeatured: false,
      sortOrder: 13
    ),
  ]

  // MARK: - Journey Duas

  public static let journeyDuas: [JourneyDuaFull] = [
    // Morning Routine (Journey 1)
    JourneyDuaFull(
      journeyDua: JourneyDua(journeyId: 1, duaId: 1, timeSlot: .morning, sortOrder: 1),
      dua: duas[0]
    ),
    JourneyDuaFull(
      journeyDua: JourneyDua(journeyId: 1, duaId: 2, timeSlot: .morning, sortOrder: 2),
      dua: duas[1]
    ),
    JourneyDuaFull(
      journeyDua: JourneyDua(journeyId: 1, duaId: 4, timeSlot: .morning, sortOrder: 3),
      dua: duas[3]
    ),
    // Evening Serenity (Journey 2)
    JourneyDuaFull(
      journeyDua: JourneyDua(journeyId: 2, duaId: 5, timeSlot: .evening, sortOrder: 1),
      dua: duas[4]
    ),
    JourneyDuaFull(
      journeyDua: JourneyDua(journeyId: 2, duaId: 6, timeSlot: .evening, sortOrder: 2),
      dua: duas[5]
    ),
    // Rizq Path (Journey 3)
    JourneyDuaFull(
      journeyDua: JourneyDua(journeyId: 3, duaId: 3, timeSlot: .anytime, sortOrder: 1),
      dua: duas[2]
    ),
  ]

  // MARK: - User Profile

  public static let userProfile = UserProfile(
    id: UUID().uuidString,
    userId: UUID().uuidString,
    displayName: "Test User",
    streak: 7,
    totalXp: 350,
    level: 3,
    lastActiveDate: Date(),
    isAdmin: false
  )

  // MARK: - User Habits

  public static let userHabits: [UserHabit] = [
    UserHabit.from(dua: duas[0], journeyId: 1, timeSlot: .morning),
    UserHabit.from(dua: duas[1], journeyId: 1, timeSlot: .morning),
    UserHabit.from(dua: duas[3], journeyId: 1, timeSlot: .morning),
    UserHabit.from(dua: duas[2], journeyId: 3, timeSlot: .anytime),
    UserHabit.from(dua: duas[4], journeyId: 2, timeSlot: .evening),
    UserHabit.from(dua: duas[5], journeyId: 2, timeSlot: .evening),
  ]
}
