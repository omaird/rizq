import XCTest
@testable import RIZQKit

/// The By Heart word splitter and hidden-word order (`ArabicWords`).
/// The web twin is `tests/unit/arabicWords.test.ts`; both use the same vectors.
/// The Arabic strings are copied from `scripts/seed-firestore.cjs`.
final class ArabicWordsTests: XCTestCase {

  private let dua3 = "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ"
  private let dua12 = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ"
  private let dua9 = "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ"

  func testDua3HasNineWordsMatchingTheContentReview() {
    XCTAssertEqual(
      ArabicWords.tokenize(dua3).map(\.core),
      ["اللَّهُمَّ", "اكْفِنِي", "بِحَلَالِكَ", "عَنْ", "حَرَامِكَ", "وَأَغْنِنِي", "بِفَضْلِكَ", "عَمَّنْ", "سِوَاكَ"]
    )
  }

  func testSuperscriptAlefStaysInsideOneWord() {
    let tokens = ArabicWords.tokenize(dua12)
    XCTAssertEqual(tokens.count, 4)
    XCTAssertTrue(tokens[2].core.unicodeScalars.contains { $0.value == 0x0670 })
  }

  func testTrailingPunctuationIsSplitOff() {
    let tokens = ArabicWords.tokenize(dua9)
    XCTAssertEqual(tokens.count, 6)
    XCTAssertEqual(tokens[2].core, "وَبِحَمْدِهِ")
    XCTAssertEqual(tokens[2].trailing, "،")
  }

  func testPauseMarksAttachToThePreviousWord() {
    // Ayatul Kursi opening with a Quranic pause mark (U+06DA) as its own piece.
    let tokens = ArabicWords.tokenize("ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ ۚ ٱلْحَىُّ")
    XCTAssertEqual(tokens.count, 6)
    XCTAssertEqual(tokens[4].core, "هُوَ")
    XCTAssertEqual(tokens[4].trailing, " ۚ")
  }

  func testCoreAndTrailingRebuildTheText() {
    for text in [dua3, dua12, dua9] {
      XCTAssertEqual(ArabicWords.tokenize(text).map { $0.core + $0.trailing }.joined(separator: " "), text)
    }
  }

  func testSpotKeys() {
    XCTAssertEqual(ArabicWords.orderKey(index: 1, duaId: 12), 2_070_122_230)
    XCTAssertEqual(ArabicWords.orderKey(index: 0, duaId: 12), 3_644_458_021)
  }

  func testSharedVectors() {
    let vectors: [(n: Int, duaId: Int, l1: [Int], l2: [Int], l3: [Int])] = [
      (4, 12, [3], [1, 3], [1, 2, 3]),
      (6, 9, [2, 5], [1, 2, 5], [1, 2, 3, 4, 5]),
      (9, 3, [2, 5, 8], [2, 4, 5, 7, 8], [1, 2, 4, 5, 6, 7, 8]),
      (23, 1, [5, 8, 13, 16, 18, 21], [2, 5, 7, 8, 10, 12, 13, 15, 16, 18, 20, 21],
       [1, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22]),
    ]
    for v in vectors {
      XCTAssertEqual(ArabicWords.hiddenIndices(count: v.n, duaId: v.duaId, level: 1), v.l1, "dua \(v.duaId) L1")
      XCTAssertEqual(ArabicWords.hiddenIndices(count: v.n, duaId: v.duaId, level: 2), v.l2, "dua \(v.duaId) L2")
      XCTAssertEqual(ArabicWords.hiddenIndices(count: v.n, duaId: v.duaId, level: 3), v.l3, "dua \(v.duaId) L3")
    }
  }

  func testLevelEdges() {
    XCTAssertEqual(ArabicWords.hiddenIndices(count: 9, duaId: 3, level: 0), [])
    XCTAssertEqual(ArabicWords.hiddenIndices(count: 9, duaId: 3, level: 4), Array(0..<9))
    XCTAssertEqual(ArabicWords.hiddenIndices(count: 9, duaId: 3, level: 5), Array(0..<9))
    XCTAssertEqual(ArabicWords.hiddenIndices(count: 1, duaId: 3, level: 2), [])
    for level in 1...4 {
      let lower = Set(ArabicWords.hiddenIndices(count: 23, duaId: 1, level: level))
      let higher = Set(ArabicWords.hiddenIndices(count: 23, duaId: 1, level: level + 1))
      XCTAssertTrue(lower.isSubset(of: higher))
    }
  }
}
