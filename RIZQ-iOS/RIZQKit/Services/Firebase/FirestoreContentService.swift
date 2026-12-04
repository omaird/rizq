import FirebaseFirestore
import Foundation

// MARK: - Firestore Content Service Protocol

/// Protocol for fetching content data (duas, categories, journeys) from Firestore
public protocol FirestoreContentServiceProtocol: Sendable {
  func fetchAllDuas() async throws -> [Dua]
  func fetchDuasByCategory(_ slug: CategorySlug) async throws -> [Dua]
  func fetchAllCategories() async throws -> [DuaCategory]
  func fetchAllJourneys() async throws -> [Journey]
  func fetchJourneyDuas(_ journeyId: Int) async throws -> [JourneyDua]
  /// Fetch every journey-dua mapping in one query. Replaces N per-journey
  /// `fetchJourneyDuas(_:)` round trips when callers need the full graph
  /// (e.g. AdkharService building habits across all subscribed journeys).
  func fetchAllJourneyDuas() async throws -> [JourneyDua]
}

// MARK: - Live Implementation

/// Firestore service for fetching content data (duas, categories, journeys, collections)
/// This replaces the Neon database for read-only content that doesn't need user-specific data
public final class FirestoreContentService: FirestoreContentServiceProtocol, Sendable {
  /// Lazy Firestore reference - ensures Firebase is configured before accessing
  private var db: Firestore {
    Firestore.firestore()
  }

  // Collection names matching Firestore structure
  private let duasCollection = "duas"
  private let categoriesCollection = "categories"
  private let collectionsCollection = "collections"
  private let journeysCollection = "journeys"
  private let journeyDuasCollection = "journey_duas"

  public init() {
    // Firestore is accessed lazily to ensure FirebaseApp.configure() has been called
  }

  // MARK: - Duas

  public func fetchAllDuas() async throws -> [Dua] {
    let snapshot = try await db.collection(duasCollection)
      .order(by: "id")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> Dua? in
      try? mapDocumentToDua(doc.data(), documentId: doc.documentID)
    }
  }

  public func fetchDuasByCategory(_ slug: CategorySlug) async throws -> [Dua] {
    // First get the category ID for the given slug
    let categories = try await fetchAllCategories()
    guard let category = categories.first(where: { $0.slug == slug }) else {
      return []
    }

    let snapshot = try await db.collection(duasCollection)
      .whereField("categoryId", isEqualTo: category.id)
      .order(by: "id")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> Dua? in
      try? mapDocumentToDua(doc.data(), documentId: doc.documentID)
    }
  }

  public func fetchDua(id: Int) async throws -> Dua? {
    let snapshot = try await db.collection(duasCollection)
      .whereField("id", isEqualTo: id)
      .limit(to: 1)
      .getDocuments()

    guard let doc = snapshot.documents.first else { return nil }
    return try? mapDocumentToDua(doc.data(), documentId: doc.documentID)
  }

  // MARK: - Categories

  public func fetchAllCategories() async throws -> [DuaCategory] {
    let snapshot = try await db.collection(categoriesCollection)
      .order(by: "id")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> DuaCategory? in
      try? mapDocumentToCategory(doc.data(), documentId: doc.documentID)
    }
  }

  // MARK: - Collections

  public func fetchAllCollections() async throws -> [DuaCollection] {
    let snapshot = try await db.collection(collectionsCollection)
      .order(by: "id")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> DuaCollection? in
      try? mapDocumentToCollection(doc.data(), documentId: doc.documentID)
    }
  }

  // MARK: - Journeys

  public func fetchAllJourneys() async throws -> [Journey] {
    let snapshot = try await db.collection(journeysCollection)
      .order(by: "sortOrder")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> Journey? in
      try? mapDocumentToJourney(doc.data(), documentId: doc.documentID)
    }
  }

  public func fetchFeaturedJourneys() async throws -> [Journey] {
    let snapshot = try await db.collection(journeysCollection)
      .whereField("isFeatured", isEqualTo: true)
      .order(by: "sortOrder")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> Journey? in
      try? mapDocumentToJourney(doc.data(), documentId: doc.documentID)
    }
  }

  public func fetchJourney(id: Int) async throws -> Journey? {
    let snapshot = try await db.collection(journeysCollection)
      .whereField("id", isEqualTo: id)
      .limit(to: 1)
      .getDocuments()

    guard let doc = snapshot.documents.first else { return nil }
    return try? mapDocumentToJourney(doc.data(), documentId: doc.documentID)
  }

  // MARK: - Journey Duas

  public func fetchJourneyDuas(_ journeyId: Int) async throws -> [JourneyDua] {
    let snapshot = try await db.collection(journeyDuasCollection)
      .whereField("journeyId", isEqualTo: journeyId)
      .order(by: "sortOrder")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> JourneyDua? in
      try? mapDocumentToJourneyDua(doc.data(), documentId: doc.documentID)
    }
  }

  public func fetchAllJourneyDuas() async throws -> [JourneyDua] {
    let snapshot = try await db.collection(journeyDuasCollection)
      .order(by: "sortOrder")
      .getDocuments()

    return snapshot.documents.compactMap { doc -> JourneyDua? in
      try? mapDocumentToJourneyDua(doc.data(), documentId: doc.documentID)
    }
  }

  // MARK: - Content Version

  /// `meta/content.version`. A missing document counts as version 0.
  public func fetchContentVersion() async throws -> Int {
    let snapshot = try await db.collection("meta").document("content").getDocument()
    guard snapshot.exists, let data = snapshot.data() else { return 0 }
    return data["version"] as? Int ?? 0
  }

  // MARK: - Mapping Functions

  private func mapDocumentToDua(_ data: [String: Any], documentId: String) throws -> Dua {
    try FirestoreContentMapper.dua(data)
  }

  private func mapDocumentToCategory(_ data: [String: Any], documentId: String) throws -> DuaCategory {
    try FirestoreContentMapper.category(data)
  }

  private func mapDocumentToCollection(_ data: [String: Any], documentId: String) throws -> DuaCollection {
    try FirestoreContentMapper.collection(data)
  }

  private func mapDocumentToJourney(_ data: [String: Any], documentId: String) throws -> Journey {
    try FirestoreContentMapper.journey(data)
  }

  private func mapDocumentToJourneyDua(_ data: [String: Any], documentId: String) throws -> JourneyDua {
    try FirestoreContentMapper.journeyDua(data)
  }
}

// MARK: - Mock Implementation for Testing/Preview

public final class MockFirestoreContentService: FirestoreContentServiceProtocol, @unchecked Sendable {
  public init() {}

  public func fetchAllDuas() async throws -> [Dua] {
    Dua.demoData
  }

  public func fetchDuasByCategory(_ slug: CategorySlug) async throws -> [Dua] {
    Dua.demoData.filter { dua in
      // Match by category ID based on slug
      switch slug {
      case .morning: return dua.categoryId == 1
      case .evening: return dua.categoryId == 2
      case .rizq: return dua.categoryId == 3
      case .gratitude: return dua.categoryId == 4
      }
    }
  }

  public func fetchAllCategories() async throws -> [DuaCategory] {
    DuaCategory.demoData
  }

  public func fetchAllJourneys() async throws -> [Journey] {
    []
  }

  public func fetchJourneyDuas(_ journeyId: Int) async throws -> [JourneyDua] {
    []
  }

  public func fetchAllJourneyDuas() async throws -> [JourneyDua] {
    []
  }
}
