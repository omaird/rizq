import FirebaseFirestore
import Foundation

// MARK: - Firestore Content Mapper

/// Turns a camelCase content dictionary into a model. The same dictionaries come
/// from two places: a Firestore document (`doc.data()`) and one element of the
/// bundled `content.json` (parsed with `JSONSerialization`). The models' own
/// `Codable` keys are snake_case, so neither source is decoded with `JSONDecoder`.
public enum FirestoreContentMapper {
  public static func dua(_ data: [String: Any]) throws -> Dua {
    guard let id = data["id"] as? Int,
          let titleEn = data["titleEn"] as? String,
          let arabicText = data["arabicText"] as? String,
          let translationEn = data["translationEn"] as? String
    else {
      throw FirestoreError.invalidData
    }

    return Dua(
      id: id,
      categoryId: data["categoryId"] as? Int,
      collectionId: data["collectionId"] as? Int,
      titleEn: titleEn,
      titleAr: data["titleAr"] as? String,
      arabicText: arabicText,
      transliteration: data["transliteration"] as? String,
      translationEn: translationEn,
      source: data["source"] as? String,
      repetitions: data["repetitions"] as? Int ?? 1,
      bestTime: data["bestTime"] as? String,
      difficulty: difficulty(data["difficulty"] as? String),
      estDurationSec: data["estDurationSec"] as? Int,
      rizqBenefit: data["rizqBenefit"] as? String,
      propheticContext: data["propheticContext"] as? String,
      xpValue: data["xpValue"] as? Int ?? 10,
      audioUrl: data["audioUrl"] as? String,
      createdAt: (data["createdAt"] as? Timestamp)?.dateValue(),
      updatedAt: (data["updatedAt"] as? Timestamp)?.dateValue(),
      words: (data["words"] as? [[String: Any]])?.compactMap { w in
        guard let ar = w["ar"] as? String else { return nil }
        return DuaWord(ar: ar, tr: w["tr"] as? String ?? "", en: w["en"] as? String ?? "")
      },
      wordsSources: data["wordsSources"] as? [String],
      wordsReviewStatus: data["wordsReviewStatus"] as? String,
      sourceReference: (data["sourceReference"] as? [[String: Any]])?.compactMap { r in
        guard let book = r["book"] as? String else { return nil }
        let number = (r["number"] as? String) ?? (r["number"] as? Int).map(String.init) ?? ""
        return DuaSourceReference(book: book, number: number, grade: r["grade"] as? String)
      },
      reviewStatus: data["reviewStatus"] as? String,
      reviewNotes: data["reviewNotes"] as? String
    )
  }

  /// Content stores `"beginner"`; the enum's raw values are `"Beginner"`.
  public static func difficulty(_ raw: String?) -> DuaDifficulty? {
    guard let raw else { return nil }
    let wanted = raw.lowercased()
    return DuaDifficulty.allCases.first { $0.rawValue.lowercased() == wanted }
  }

  /// The `foundation` slug has no `CategorySlug` case, so that category is
  /// dropped (throws) on iOS. Known and kept on purpose.
  public static func category(_ data: [String: Any]) throws -> DuaCategory {
    guard let id = data["id"] as? Int,
          let name = data["name"] as? String,
          let slugString = data["slug"] as? String,
          let slug = CategorySlug(rawValue: slugString)
    else {
      throw FirestoreError.invalidData
    }

    return DuaCategory(
      id: id,
      name: name,
      slug: slug,
      description: data["description"] as? String
    )
  }

  public static func collection(_ data: [String: Any]) throws -> DuaCollection {
    guard let id = data["id"] as? Int,
          let name = data["name"] as? String,
          let slug = data["slug"] as? String
    else {
      throw FirestoreError.invalidData
    }

    return DuaCollection(
      id: id,
      name: name,
      slug: slug,
      description: data["description"] as? String,
      // Firestore writes camelCase; very old documents used snake_case.
      isPremium: data["isPremium"] as? Bool ?? data["is_premium"] as? Bool ?? false
    )
  }

  public static func journey(_ data: [String: Any]) throws -> Journey {
    guard let id = data["id"] as? Int,
          let name = data["name"] as? String,
          let slug = data["slug"] as? String
    else {
      throw FirestoreError.invalidData
    }

    return Journey(
      id: id,
      name: name,
      slug: slug,
      description: data["description"] as? String,
      emoji: data["emoji"] as? String ?? "📿",
      estimatedMinutes: data["estimatedMinutes"] as? Int ?? 10,
      dailyXp: data["dailyXp"] as? Int ?? 50,
      isPremium: data["isPremium"] as? Bool ?? false,
      isFeatured: data["isFeatured"] as? Bool ?? false,
      sortOrder: data["sortOrder"] as? Int ?? 0
    )
  }

  public static func journeyDua(_ data: [String: Any]) throws -> JourneyDua {
    guard let journeyId = data["journeyId"] as? Int,
          let duaId = data["duaId"] as? Int
    else {
      throw FirestoreError.invalidData
    }

    let timeSlotString = data["timeSlot"] as? String ?? "anytime"
    let timeSlot = TimeSlot(rawValue: timeSlotString) ?? .anytime

    return JourneyDua(
      journeyId: journeyId,
      duaId: duaId,
      timeSlot: timeSlot,
      sortOrder: data["sortOrder"] as? Int ?? 0
    )
  }
}

// MARK: - Firestore Errors

public enum FirestoreError: Error, LocalizedError {
  case userNotFound
  case documentNotFound
  case invalidData
  case transactionFailed(String)

  public var errorDescription: String? {
    switch self {
    case .userNotFound:
      return "User profile not found"
    case .documentNotFound:
      return "Document not found"
    case .invalidData:
      return "Invalid data format"
    case .transactionFailed(let message):
      return "Transaction failed: \(message)"
    }
  }
}
