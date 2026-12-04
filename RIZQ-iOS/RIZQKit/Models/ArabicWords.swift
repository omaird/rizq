import Foundation

/// The Arabic word splitter and the hidden-word order for By Heart.
/// See `.agents/plans/by-heart-and-meanings.md`, "The Arabic word splitter".
///
/// Pure: no SwiftUI, no Firestore. The web twin is `src/lib/arabicWords.ts`.
/// Keep the two in step: both pass the same test vectors.
public enum ArabicWords {

  public struct Token: Equatable, Sendable {
    /// Position of the word in the dua, from 0.
    public let index: Int
    /// The word itself, diacritics included. This is what hides.
    public let core: String
    /// Punctuation or Quranic pause marks after the word. Always visible.
    public var trailing: String

    public init(index: Int, core: String, trailing: String) {
      self.index = index
      self.core = core
      self.trailing = trailing
    }
  }

  /// Share of words hidden at each level 0 to 5.
  public static let hideShare: [Double] = [0, 0.25, 0.5, 0.75, 1, 1]

  private static let trailingPunctuation: Set<Character> = ["،", "؛", ",", ".", "۔"]

  /// Split on U+0020 only, so diacritics always stay with their word.
  /// Splits on Unicode scalars, not `Character`s: a space followed by a
  /// combining pause mark is ONE grapheme cluster, and splitting by Character
  /// would glue the mark to the word before it (the web splits by code unit).
  public static func tokenize(_ text: String) -> [Token] {
    var tokens: [Token] = []
    let pieces = text.unicodeScalars
      .split(separator: " ", omittingEmptySubsequences: true)
      .map { scalars -> Substring in
        var view = String.UnicodeScalarView()
        view.append(contentsOf: scalars)
        return Substring(String(view))
      }
    for piece in pieces {
      if isMarkOnly(piece), !tokens.isEmpty {
        tokens[tokens.count - 1].trailing += " " + piece
        continue
      }
      var core = Substring(piece)
      while let last = core.last, trailingPunctuation.contains(last), core.count > 1 {
        core.removeLast()
      }
      let trailing = String(piece.dropFirst(core.count))
      tokens.append(Token(index: tokens.count, core: String(core), trailing: trailing))
    }
    return tokens
  }

  /// True when every scalar is a combining mark or a Quranic annotation sign.
  static func isMarkOnly(_ piece: Substring) -> Bool {
    piece.unicodeScalars.allSatisfy { scalar in
      switch scalar.properties.generalCategory {
      case .nonspacingMark, .spacingMark, .enclosingMark: return true
      default: return (0x06D6...0x06ED).contains(scalar.value)
      }
    }
  }

  /// The order key of word `index` in dua `duaId`, an unsigned 32-bit integer.
  public static func orderKey(index: Int, duaId: Int) -> UInt32 {
    (UInt32(truncatingIfNeeded: index + 1) &* 0x9E37_79B1) ^ (UInt32(truncatingIfNeeded: duaId) &* 0x85EB_CA77)
  }

  /// The word indices hidden at `level`, sorted ascending.
  /// Levels 1 to 3 keep the first word as a cue. Levels 4 and 5 hide all words.
  /// A higher level always hides a superset of a lower level.
  public static func hiddenIndices(count n: Int, duaId: Int, level: Int) -> [Int] {
    let level = max(0, min(5, level))
    guard n > 0, level > 0 else { return [] }
    if level >= 4 { return Array(0..<n) }
    let hideCount = min(n - 1, Int((Double(n) * hideShare[level]).rounded(.up)))
    let ranked = (1..<max(n, 1)).sorted { a, b in
      let ka = orderKey(index: a, duaId: duaId)
      let kb = orderKey(index: b, duaId: duaId)
      return ka != kb ? ka < kb : a < b
    }
    return Array(ranked.prefix(hideCount)).sorted()
  }
}
