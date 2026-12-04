import SwiftUI
import ComposableArchitecture
import RIZQKit
import FirebaseAppCheck
import FirebaseCore
import FirebaseAuth
import FirebaseFirestore
import GoogleSignIn
import os.log

private let logger = Logger(subsystem: "com.rizq.app", category: "Config")

// MARK: - App Check

/// App Attest provider for release builds. iOS 17 is the minimum, so no
/// DeviceCheck fallback. Only used when `RIZQAppCheckEnabled` is YES.
final class RIZQAppCheckProviderFactory: NSObject, AppCheckProviderFactory {
  func createProvider(with app: FirebaseApp) -> AppCheckProvider? {
    AppAttestProvider(app: app)
  }
}

// MARK: - App Delegate for Firebase + Google Sign-In
final class AppDelegate: NSObject, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    #if DEBUG
    let useEmulator = ProcessInfo.processInfo.environment["USE_FIREBASE_EMULATOR"] == "true"
    #else
    let useEmulator = false
    #endif

    // App Check runs when Info.plist `RIZQAppCheckEnabled` is YES. The factory
    // must be set before FirebaseApp.configure(). Never with the emulator, and
    // never in hosted unit tests. Enforcement is set in the Firebase console.
    let appCheckEnabled = Bundle.main.object(forInfoDictionaryKey: "RIZQAppCheckEnabled") as? Bool ?? false
    let runningTests = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
    if appCheckEnabled && !useEmulator && !runningTests {
      #if DEBUG
      AppCheck.setAppCheckProviderFactory(AppCheckDebugProviderFactory())
      #else
      AppCheck.setAppCheckProviderFactory(RIZQAppCheckProviderFactory())
      #endif
      logger.info("App Check provider factory set")
    }

    // Firebase is configured here instead of in RIZQApp.init()
    FirebaseApp.configure()

    // Configure emulator for local development (must happen after FirebaseApp.configure)

    if useEmulator {
      #if DEBUG
      Auth.auth().useEmulator(withHost: "localhost", port: 9099)
      let settings = Firestore.firestore().settings
      settings.host = "localhost:8080"
      settings.isSSLEnabled = false
      Firestore.firestore().settings = settings
      logger.info("Firebase emulators configured")
      #endif
    } else {
      // Enable an explicit on-disk persistent cache so the app works offline
      // (airplane mode, flaky network) without falling back to UserDefaults.
      // Settings MUST be written before any other Firestore call.
      let settings = FirestoreSettings()
      settings.cacheSettings = PersistentCacheSettings()
      Firestore.firestore().settings = settings
      logger.info("Firestore persistent cache enabled")
    }

    return true
  }

  func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    // Handle Google Sign-In callback URLs
    return GIDSignIn.sharedInstance.handle(url)
  }
}

@main
struct RIZQApp: App {
  // Bridge SwiftUI with UIApplicationDelegate for Firebase/Google Sign-In
  @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate

  @MainActor
  static let store = Store(initialState: AppFeature.State()) {
    AppFeature()
  }

  init() {
    // Note: Firebase is configured in AppDelegate.didFinishLaunchingWithOptions
    // Emulator configuration is also handled there (must happen after FirebaseApp.configure)

    // Configure ServiceContainer with Firebase only
    // Neon PostgreSQL is deprecated - all data now uses Firebase Firestore
    let firebaseConfig = FirebaseConfiguration(
      projectId: "rizq-app-c6468",
      useEmulator: false
    )
    let configuration = AppConfiguration(firebase: firebaseConfig)
    ServiceContainer.shared.configure(with: configuration)
    logger.info("ServiceContainer configured with Firebase: \(ServiceContainer.shared.isConfigured, privacy: .public)")
  }

  /// Unit tests are hosted in this app. Under XCTest the app shows nothing,
  /// so launch work (auth restore, Firestore reads, outbox flush) never runs
  /// against the live project during tests.
  private static let isRunningUnitTests =
    ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil

  var body: some Scene {
    WindowGroup {
      if Self.isRunningUnitTests {
        Color.clear
      } else {
        #if DEBUG
        // By Heart proof hook: `-byHeartProof YES` opens dua 3 for review.
        if ByHeartProof.isProofLaunch {
          ByHeartProofHostView()
        } else {
          AppView(store: Self.store)
        }
        #else
        AppView(store: Self.store)
        #endif
      }
    }
  }
}
