import Foundation
import FirebaseFirestore
import os

private let logger = Logger(subsystem: "com.rizq.app", category: "UserDataDeletion")

/// Removes every Firestore document that belongs to one user.
/// Used by account deletion (App Store Review Guideline 5.1.1(v)).
///
/// Collections removed:
/// - `user_activity/{userId}/dates/*`
/// - `user_progress/{userId}/duas/*`
/// - `user_routines/{userId}`
/// - `user_profiles/{userId}` (last, so a failed run can be started again)
public struct UserDataDeletionService: Sendable {
  /// Firestore allows 500 writes in one batch. Stay below it.
  static let batchSize = 400

  public init() {}

  public func deleteAllUserData(userId: String) async throws {
    let db = Firestore.firestore()

    try await deleteAllDocuments(
      in: db.collection("user_activity").document(userId).collection("dates")
    )
    try await deleteAllDocuments(
      in: db.collection("user_progress").document(userId).collection("duas")
    )
    try await db.collection("user_routines").document(userId).delete()

    // The profile goes last. If an earlier step fails, the profile is still
    // there and the user can run the deletion again.
    try await db.collection("user_profiles").document(userId).delete()
    logger.info("Deleted all Firestore data for the current user")
  }

  /// Deletes a collection in batches until the server reports it empty.
  /// Reads from the server (not the offline cache) so that an offline device
  /// fails fast instead of reporting an empty collection.
  private func deleteAllDocuments(in collection: CollectionReference) async throws {
    while true {
      let snapshot = try await collection
        .limit(to: Self.batchSize)
        .getDocuments(source: .server)
      guard !snapshot.documents.isEmpty else { return }

      let batch = collection.firestore.batch()
      snapshot.documents.forEach { batch.deleteDocument($0.reference) }
      try await batch.commit()

      if snapshot.documents.count < Self.batchSize { return }
    }
  }
}
