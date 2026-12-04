import XCTest
@testable import RIZQ
@testable import RIZQKit

final class BundledContentStoreTests: XCTestCase {
  /// The test host is RIZQ.app, so `Bundle.main` holds the real content.json.
  func testBundledContentDecodesExpectedCounts() throws {
    let content = try XCTUnwrap(BundledContentStore(bundle: .main).load())

    XCTAssertGreaterThanOrEqual(content.version, 1)
    XCTAssertEqual(content.duas.count, 16)
    XCTAssertEqual(content.journeys.count, 6)
    XCTAssertEqual(content.journeyDuas.count, 19)
    // The `foundation` category has no CategorySlug case and is dropped.
    XCTAssertEqual(content.categories.count, 4)
  }

  func testBundledDuasKeepContentReviewFields() throws {
    let content = try XCTUnwrap(BundledContentStore(bundle: .main).load())
    for dua in content.duas {
      XCTAssertFalse(dua.words?.isEmpty ?? true, "dua \(dua.id) lost its words")
      XCTAssertNotNil(dua.reviewStatus, "dua \(dua.id) lost its review status")
    }
    XCTAssertTrue(content.duas.contains { !($0.sourceReference ?? []).isEmpty })
  }

  func testBundledDuasHaveDifficulty() throws {
    let content = try XCTUnwrap(BundledContentStore(bundle: .main).load())
    for dua in content.duas {
      XCTAssertNotNil(dua.difficulty, "dua \(dua.id) has no difficulty")
    }
  }

  func testBadElementIsSkippedAndTheRestLoad() throws {
    let json = """
    {
      "version": 3,
      "duas": [
        { "id": 1, "titleEn": "Good", "arabicText": "a", "translationEn": "t", "difficulty": "Intermediate" },
        { "id": "not a number", "titleEn": "Bad" },
        "not an object",
        { "id": 2, "titleEn": "Also good", "arabicText": "b", "translationEn": "u" }
      ],
      "journeys": [],
      "categories": [{ "id": 9, "name": "Unknown", "slug": "unknown" }],
      "journeyDuas": [{ "journeyId": 1, "duaId": 1, "timeSlot": "evening", "sortOrder": 2 }]
    }
    """
    let content = try XCTUnwrap(BundledContentStore.parse(data: Data(json.utf8)))

    XCTAssertEqual(content.version, 3)
    XCTAssertEqual(content.duas.map(\.id), [1, 2])
    XCTAssertEqual(content.duas.first?.difficulty, .intermediate)
    XCTAssertNil(content.duas.last?.difficulty)
    XCTAssertTrue(content.categories.isEmpty)
    XCTAssertEqual(content.journeyDuas.first?.timeSlot, .evening)
  }

  func testNonObjectFileReturnsNil() {
    XCTAssertNil(BundledContentStore.parse(data: Data("[1,2]".utf8)))
  }

  func testDifficultyMatchIsCaseInsensitive() {
    XCTAssertEqual(FirestoreContentMapper.difficulty("beginner"), .beginner)
    XCTAssertEqual(FirestoreContentMapper.difficulty("ADVANCED"), .advanced)
    XCTAssertNil(FirestoreContentMapper.difficulty("expert"))
  }

  func testCollectionReadsCamelCaseThenSnakeCasePremium() throws {
    let camel = try FirestoreContentMapper.collection(["id": 1, "name": "A", "slug": "a", "isPremium": true])
    let snake = try FirestoreContentMapper.collection(["id": 2, "name": "B", "slug": "b", "is_premium": true])
    XCTAssertTrue(camel.isPremium)
    XCTAssertTrue(snake.isPremium)
  }
}
