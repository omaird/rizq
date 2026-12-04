import ComposableArchitecture
import Foundation
import RIZQKit

/// By Heart proof (Feature 1): debug builds only, ONE dua (dua 3).
///
/// The word data is copied unchanged from dua 3 in `scripts/seed-firestore.cjs`
/// (content review, status "source-checked", not "reviewed").
/// `ByHeartFeatureTests` fails if it stops lining up with the Arabic text.
/// Do not write meanings here by hand.
enum ByHeartProof {
  static let duaId = 3

  #if DEBUG
  static let wordsStatus = "source-checked"

  static let words: [ByHeartWord] = [
    ByHeartWord(ar: "اللَّهُمَّ", tr: "Allahumma", en: "O Allah"),
    ByHeartWord(ar: "اكْفِنِي", tr: "ikfinee", en: "suffice me"),
    ByHeartWord(ar: "بِحَلَالِكَ", tr: "bi-halaalika", en: "with what You made lawful"),
    ByHeartWord(ar: "عَنْ", tr: "'an", en: "instead of"),
    ByHeartWord(ar: "حَرَامِكَ", tr: "haraamika", en: "what You made unlawful"),
    ByHeartWord(ar: "وَأَغْنِنِي", tr: "wa aghninee", en: "and make me free of need"),
    ByHeartWord(ar: "بِفَضْلِكَ", tr: "bi-fadlika", en: "by Your bounty"),
    ByHeartWord(ar: "عَمَّنْ", tr: "'amman", en: "of anyone"),
    ByHeartWord(ar: "سِوَاكَ", tr: "siwaak", en: "other than You"),
  ]
  #endif

  /// Launch with `-byHeartProof YES` to open dua 3 straight away (no sign-in,
  /// stub user client). Add `-byHeartLevel N` to force a level.
  static var isProofLaunch: Bool {
    #if DEBUG
    UserDefaults.standard.bool(forKey: "byHeartProof")
    #else
    false
    #endif
  }

  static var launchLevel: Int? {
    UserDefaults.standard.object(forKey: "byHeartLevel") == nil
      ? nil
      : UserDefaults.standard.integer(forKey: "byHeartLevel")
  }
}

extension PracticeFeature.State {
  /// By Heart proof hook: debug builds and dua 3 only. Everything else is unchanged.
  mutating func attachByHeartProofIfNeeded() -> Effect<PracticeFeature.Action> {
    #if DEBUG
    guard let dua, dua.id == ByHeartProof.duaId else {
      byHeart = nil
      return .none
    }
    byHeart = ByHeartFeature.State(
      duaId: dua.id,
      arabicText: dua.arabicText,
      words: ByHeartProof.words,
      wordsUnreviewed: ByHeartProof.wordsStatus != "reviewed",
      userId: userId,
      forcedLevel: ByHeartProof.launchLevel
    )
    return .send(.byHeart(.load))
    #else
    return .none
    #endif
  }
}
