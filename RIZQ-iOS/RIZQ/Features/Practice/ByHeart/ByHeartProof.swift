import ComposableArchitecture
import Foundation
import RIZQKit

/// By Heart proof (Feature 1): debug builds only, ONE dua (dua 3).
///
/// Word meanings come from the dua's own `words` (content/content.json).
/// They show only when they line up word for word with the Arabic text.
enum ByHeartProof {
  static let duaId = 3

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
      words: dua.words,
      wordsUnreviewed: dua.wordsReviewStatus != "reviewed",
      userId: userId,
      forcedLevel: ByHeartProof.launchLevel
    )
    return .send(.byHeart(.load))
    #else
    return .none
    #endif
  }
}
