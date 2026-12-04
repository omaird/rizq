import XCTest
import ComposableArchitecture
@testable import RIZQKit
@testable import RIZQ

/// Tests for the App Store compliance work: Sign in with Apple and the
/// account-deletion exit path.
@MainActor
final class StoreComplianceTests: XCTestCase {

  private func makeResponse(id: String = "apple-user") -> AuthResponse {
    AuthResponse(
      user: AuthUser(id: id, email: "relay@privaterelay.appleid.com", name: "Apple User"),
      session: AuthSession(
        id: "session",
        userId: id,
        token: "token",
        expiresAt: Date(timeIntervalSince1970: 2_000_000)
      )
    )
  }

  // MARK: - Sign in with Apple

  func testSignInWithAppleSuccess() async {
    let response = makeResponse()
    let requestedProviders = LockIsolated<[AuthProvider]>([])

    let store = TestStore(initialState: AuthFeature.State()) {
      AuthFeature()
    } withDependencies: {
      $0.authClient.signInWithOAuth = { provider in
        requestedProviders.withValue { $0.append(provider) }
        return response
      }
    }

    await store.send(.signInWithApple) {
      $0.isLoading = true
    }
    await store.receive(\.authResponse.success) {
      $0.isLoading = false
      $0.user = response.user
    }
    await store.receive(\.authSuccess)
    XCTAssertEqual(requestedProviders.value, [.apple])
  }

  func testSignInWithAppleClearsOldError() async {
    var initialState = AuthFeature.State()
    initialState.errorMessage = "Old error"
    let response = makeResponse()

    let store = TestStore(initialState: initialState) {
      AuthFeature()
    } withDependencies: {
      $0.authClient.signInWithOAuth = { _ in response }
    }

    await store.send(.signInWithApple) {
      $0.isLoading = true
      $0.errorMessage = nil
    }
    await store.receive(\.authResponse.success) {
      $0.isLoading = false
      $0.user = response.user
    }
    await store.receive(\.authSuccess)
  }

  func testSignInWithAppleCancelled() async {
    let store = TestStore(initialState: AuthFeature.State()) {
      AuthFeature()
    } withDependencies: {
      $0.authClient.signInWithOAuth = { _ in throw RIZQAuthError.oauthCancelled }
    }

    await store.send(.signInWithApple) {
      $0.isLoading = true
    }
    await store.receive(\.authResponse.failure) {
      $0.isLoading = false
      $0.errorMessage = "Sign in was cancelled"
    }
  }

  func testSignInWithAppleFailure() async {
    let store = TestStore(initialState: AuthFeature.State()) {
      AuthFeature()
    } withDependencies: {
      $0.authClient.signInWithOAuth = { _ in
        throw RIZQAuthError.oauthFailed("Unable to get Apple ID token")
      }
    }

    await store.send(.signInWithApple) {
      $0.isLoading = true
    }
    await store.receive(\.authResponse.failure) {
      $0.isLoading = false
      $0.errorMessage = "Sign in failed: Unable to get Apple ID token"
    }
  }

  // MARK: - Account deletion returns the app to the auth screen

  func testAccountDeletionSignsTheAppOut() async {
    var initialState = AppFeature.State()
    initialState.isAuthenticated = true

    let store = TestStore(initialState: initialState) {
      AppFeature()
    } withDependencies: {
      $0.accountDeletionClient.deleteAccount = { }
    }
    store.exhaustivity = .off

    await store.send(.settings(.confirmDeleteAccount))
    await store.receive(\.settings.accountDeleted)
    await store.receive(\.settings.signedOut) {
      $0.isAuthenticated = false
    }
  }

  // MARK: - Recent sign-in rule

  func testRecentSignInWindow() {
    let now = Date(timeIntervalSince1970: 1_000_000)

    XCTAssertTrue(FirebaseAuthService.isRecentSignIn(now.addingTimeInterval(-60), now: now))
    XCTAssertFalse(FirebaseAuthService.isRecentSignIn(now.addingTimeInterval(-10 * 60), now: now))
    XCTAssertFalse(FirebaseAuthService.isRecentSignIn(nil, now: now))
  }

  func testRequiresRecentLoginMessage() {
    XCTAssertEqual(
      RIZQAuthError.requiresRecentLogin.localizedDescription,
      "For your security, please sign in again before you do this."
    )
  }
}
