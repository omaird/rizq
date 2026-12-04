import ComposableArchitecture
import Foundation
import RIZQKit
import UIKit

/// TCA dependency for permanent account deletion.
/// Kept apart from `AuthClient` so the deletion flow can be tested alone.
struct AccountDeletionClient: Sendable {
  /// Deletes the user's Firestore data, then the Firebase Auth user, then the
  /// local data on this device.
  /// Throws `RIZQAuthError.requiresRecentLogin` when the user must sign in again.
  var deleteAccount: @Sendable () async throws -> Void
}

// MARK: - Dependency Key

extension AccountDeletionClient: DependencyKey {
  static let liveValue = AccountDeletionClient(
    deleteAccount: {
      let presentingWindow = await MainActor.run {
        UIApplication.shared.connectedScenes
          .compactMap { $0 as? UIWindowScene }
          .flatMap { $0.windows }
          .first { $0.isKeyWindow }
      }

      try await ServiceContainer.shared.authService.deleteAccount(
        presentingWindow: presentingWindow,
        deleteUserData: { userId in
          try await UserDataDeletionService().deleteAllUserData(userId: userId)
        }
      )

      // The account is gone. Remove what this device still holds.
      await ServiceContainer.shared.clearAllLocalData()
      WidgetDataManager.shared.updateDailyProgress(
        completedCount: 0,
        totalCount: 0,
        streak: 0,
        currentXp: 0,
        xpToNextLevel: 100,
        level: 1
      )
      WidgetDataManager.shared.updateStreakData(streak: 0, bestStreak: 0, totalDuasCompleted: 0)
    }
  )

  static let previewValue = AccountDeletionClient(
    deleteAccount: { }
  )

  static let testValue = AccountDeletionClient(
    deleteAccount: unimplemented("\(Self.self).deleteAccount")
  )
}

extension DependencyValues {
  var accountDeletionClient: AccountDeletionClient {
    get { self[AccountDeletionClient.self] }
    set { self[AccountDeletionClient.self] = newValue }
  }
}
