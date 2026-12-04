import ComposableArchitecture
import Foundation
import os.log
import RIZQKit

private let appLogger = Logger(subsystem: "com.rizq.app", category: "AppFeature")

@Reducer
struct AppFeature {
  @ObservableState
  struct State: Equatable {
    var selectedTab: Tab = .home
    var isAuthenticated: Bool = false
    /// Shared read-only content (duas/journeys/categories) fetched once on launch
    /// and refreshable on demand. Child features consume this instead of fetching
    /// independently.
    var content = ContentFeature.State()
    var home = HomeFeature.State()
    var library = LibraryFeature.State()
    var adkhar = AdkharFeature.State()
    var journeys = JourneysFeature.State()
    var settings = SettingsFeature.State()
    var auth = AuthFeature.State()

    // Admin Panel Presentation
    @Presents var admin: AdminFeature.State?

    /// Signed-in user, for the outbox and routine sync.
    var currentUserId: String?
    /// "Saved on this device. Syncing when the connection is back." Shown when
    /// the cloud is paused or blocked, or a completion has waited over a minute.
    var showSyncNotice: Bool = false
    /// Last time a flush asked Home to re-read a provisional profile.
    var profileReloadRequestedAt: Date?
    /// True while a "send at most 5 minutes after the first completion" timer runs.
    var flushMaxWaitArmed = false
  }

  enum Tab: String, CaseIterable, Identifiable {
    case home
    case journeys
    case adkhar
    case library
    case settings

    var id: String { rawValue }

    var title: String {
      switch self {
      case .home: return "Home"
      case .library: return "Library"
      case .adkhar: return "Adkhar"
      case .journeys: return "Journeys"
      case .settings: return "Settings"
      }
    }

    var icon: String {
      switch self {
      case .home: return "house.fill"
      case .library: return "book.fill"
      case .adkhar: return "sun.max.fill"
      case .journeys: return "map.fill"
      case .settings: return "gearshape.fill"
      }
    }
  }

  enum Action {
    case onAppear
    case tabSelected(Tab)
    case content(ContentFeature.Action)
    case home(HomeFeature.Action)
    case library(LibraryFeature.Action)
    case adkhar(AdkharFeature.Action)
    case journeys(JourneysFeature.Action)
    case settings(SettingsFeature.Action)
    case auth(AuthFeature.Action)
    case authStateChanged(Bool)
    case userIdUpdated(String?)
    case authUserUpdated(id: String, name: String?, imageURL: String?)

    // Admin Panel
    case admin(PresentationAction<AdminFeature.Action>)

    // Sync (outbox + routines)
    case appMovedToBackground
    case completionRecorded(CompletionResult)
    case flushNow
    case flushFinished(FlushResult)
    case checkSyncStatus
    case syncStatusLoaded(SyncStatus)
    case routinesSynced(changed: Bool)
  }

  private enum CancelID {
    case flushDebounce
    case flushMaxWait
    case syncStatusTimer
  }

  /// A batch goes 60 s after the last completion, and at most 5 minutes after
  /// the first waiting one (and when the app goes to the background). A whole
  /// practice session then costs one batch: 7 writes for 5 duas, not 3 each.
  static let flushDebounce: Duration = .seconds(60)
  static let flushMaxWait: Duration = .seconds(300)
  static let syncNoticeAfter: Duration = .seconds(361)

  @Dependency(\.continuousClock) var clock
  @Dependency(\.date.now) var now
  @Dependency(\.syncClient) var sync

  var body: some ReducerOf<Self> {
    Reduce { state, action in
      switch action {
      case .onAppear:
        // Check authentication state on app launch and kick off the shared
        // content fetch in parallel.
        return .merge(
          .send(.auth(.checkExistingSession)),
          .send(.content(.task))
        )

      case .tabSelected(let tab):
        state.selectedTab = tab
        // Notify features when their tab becomes active
        switch tab {
        case .adkhar:
          return .send(.adkhar(.becameActive))
        case .journeys:
          return .send(.journeys(.becameActive))
        default:
          return .none
        }

      case .authStateChanged(let isAuthenticated):
        state.isAuthenticated = isAuthenticated
        return .none

      case .userIdUpdated(let userId):
        // Pass user ID to child features that need it (legacy, use setAuthUser instead)
        return .send(.home(.setUserId(userId)))

      case .authUserUpdated(let id, let name, let imageURL):
        // Pass full auth user info to Home for display name and profile picture
        return .send(.home(.setAuthUser(id: id, name: name, imageURL: imageURL)))

      // Handle navigation from Home
      case .home(.navigateToAdkhar):
        state.selectedTab = .adkhar
        return .send(.adkhar(.becameActive))

      case .home(.navigateToLibrary):
        state.selectedTab = .library
        return .none

      case .home(.navigateToJourneys):
        state.selectedTab = .journeys
        return .run { send in
          try? await Task.sleep(for: .milliseconds(100))
          await send(.journeys(.becameActive))
        }

      case .home(.navigateToPractice(let timeSlot)):
        // Navigate to Adkhar with specific time slot filter
        state.selectedTab = .adkhar
        // First refresh the data, then set the filter for auto-scroll
        return .merge(
          .send(.adkhar(.becameActive)),
          .send(.adkhar(.filterByTimeSlot(timeSlot)))
        )

      // Handle navigation from Adkhar
      case .adkhar(.navigateToJourneys):
        state.selectedTab = .journeys
        // Send becameActive after a short delay to ensure tab switch completes.
        return .run { send in
          try? await Task.sleep(for: .milliseconds(100))
          await send(.journeys(.becameActive))
        }

      // Handle auth state changes
      case .auth(.authSuccess(let user)):
        state.isAuthenticated = true
        state.currentUserId = user.id
        let userId = user.id
        // Pass full auth user info (name, photo) to Home for personalized
        // display; Home's load is the session's cloud read. The launch flush
        // runs after it (see `.home(.userStateLoaded)`), so the read sees
        // pending items unstamped. Routines: one read per session.
        return .merge(
          .send(.authUserUpdated(id: user.id, name: user.name, imageURL: user.image)),
          .run { [sync] send in
            await sync.startSession(userId)
            let changed = await sync.startRoutines(userId)
            await send(.routinesSynced(changed: changed))
          }
        )

      case .settings(.signedOut):
        state.isAuthenticated = false
        state.auth = AuthFeature.State()  // Reset auth state
        state.currentUserId = nil
        state.showSyncNotice = false
        state.profileReloadRequestedAt = nil
        // Drop the old user's data but keep the (local) content.
        var home = HomeFeature.State()
        home.availableDuas = state.home.availableDuas
        home.availableJourneyDuas = state.home.availableJourneyDuas
        state.home = home
        var adkhar = AdkharFeature.State()
        adkhar.availableDuas = state.adkhar.availableDuas
        adkhar.availableJourneyDuas = state.adkhar.availableJourneyDuas
        state.adkhar = adkhar
        return .merge(
          .cancel(id: CancelID.flushDebounce),
          .cancel(id: CancelID.flushMaxWait),
          .cancel(id: CancelID.syncStatusTimer),
          .run { [sync] _ in await sync.stopRoutines() }
        )

      case let .settings(.progressReset(profile)):
        // Settings reset cleared the outbox and device copies; show it.
        return .merge(
          .send(.home(.profileLoaded(profile))),
          .send(.home(.weekActivitiesLoaded([]))),
          .send(.home(.activityLoaded(nil))),
          .send(.adkhar(.completionsRestored([]))),
          .send(.adkhar(.streakLoaded(0))),
          .send(.checkSyncStatus)
        )

      // MARK: - Sync

      case .appMovedToBackground:
        return .send(.flushNow)

      case let .adkhar(.completionRecorded(result)):
        return .send(.completionRecorded(result))

      case let .journeys(.detail(.presented(.practice(.presented(.delegate(.completionRecorded(result))))))):
        return .merge(
          .send(.completionRecorded(result)),
          .send(.adkhar(.cloudStateUpdated(streak: nil, completedToday: [result.duaId])))
        )

      case let .completionRecorded(result):
        guard result.xpAwarded > 0 else { return .none }
        var effects: [Effect<Action>] = [
          .send(.home(.completionRecorded(result))),
          // Flush 60 s after the last completion (one batch per session).
          .run { [clock] send in
            try await clock.sleep(for: Self.flushDebounce)
            await send(.flushNow)
          }
          .cancellable(id: CancelID.flushDebounce, cancelInFlight: true),
          // If it still waits after the max wait, show the notice.
          .run { [clock] send in
            try await clock.sleep(for: Self.syncNoticeAfter)
            await send(.checkSyncStatus)
          }
          .cancellable(id: CancelID.syncStatusTimer, cancelInFlight: true),
        ]
        if !state.flushMaxWaitArmed {
          state.flushMaxWaitArmed = true
          effects.append(
            .run { [clock] send in
              try await clock.sleep(for: Self.flushMaxWait)
              await send(.flushNow)
            }
            .cancellable(id: CancelID.flushMaxWait, cancelInFlight: true)
          )
        }
        return .merge(effects)

      case .flushNow:
        guard let userId = state.currentUserId else { return .none }
        // Not cancellable: a flush that started is never cut off.
        return .run { [sync] send in
          let result = await sync.flush(userId)
          await send(.flushFinished(result))
        }

      case let .flushFinished(result):
        state.flushMaxWaitArmed = false
        appLogger.debug("Flush finished: \(String(describing: result), privacy: .public)")
        if result == .waitingForProfile {
          // The profile was made on the device (first read refused). Ask Home
          // to read it again, at most every 5 minutes; Home's load honours the
          // pause and its result triggers the next flush.
          let due = state.profileReloadRequestedAt.map { now.timeIntervalSince($0) >= 300 } ?? true
          if due {
            state.profileReloadRequestedAt = now
            return .merge(.send(.home(.refreshData)), .send(.checkSyncStatus))
          }
        }
        return .send(.checkSyncStatus)

      case .checkSyncStatus:
        guard let userId = state.currentUserId else { return .none }
        return .run { [sync] send in
          await send(.syncStatusLoaded(await sync.status(userId)))
        }

      case let .syncStatusLoaded(status):
        state.showSyncNotice = status.needsNotice(now: now)
        return .none

      case let .routinesSynced(changed):
        guard changed else { return .none }
        // The server routine replaced the local one: rebuild habit lists.
        return .merge(
          .send(.adkhar(.refreshData)),
          .send(.journeys(.loadSubscribedIds))
        )

      // Home's session load: forward streak + today's ticks to Adkhar (it makes
      // no Firestore calls), then run the launch flush.
      case let .home(.userStateLoaded(snapshot)):
        return .merge(
          .send(.adkhar(.cloudStateUpdated(
            streak: snapshot.profile.currentStreak(now: now),
            completedToday: snapshot.todayDone
          ))),
          .send(.flushNow)
        )

      case .home(.profileLoadFailed):
        // No cloud and no device copy; still try to send anything pending.
        return .send(.flushNow)

      // MARK: - Admin Panel

      case .settings(.adminPanelTapped):
        state.admin = AdminFeature.State()
        return .none

      case .admin(.presented(.closeAdmin)):
        state.admin = nil
        return .none

      case .admin:
        return .none

      // Forward ContentFeature loads down to child features. Each child gets a
      // single setter action; this is the parent-forwarding pattern in lieu of
      // children peeking at sibling state.
      //
      // Note on Adkhar/Home: they need duas AND journey-dua mappings together
      // to compute habit lists, but the two fetches resolve independently. We
      // forward on each event using the action payload for the freshly-arrived
      // value and `state.content.{other}` for whatever's already settled. The
      // last forward of a given fetch cycle has both values populated.
      case let .content(.duasLoaded(duas)):
        return .merge(
          .send(.library(.contentDuasUpdated(duas))),
          .send(.adkhar(.contentUpdated(duas: duas, journeyDuas: state.content.journeyDuas))),
          .send(.home(.contentUpdated(duas: duas, journeyDuas: state.content.journeyDuas)))
        )

      case let .content(.journeysLoaded(journeys)):
        return .send(.journeys(.contentJourneysUpdated(journeys)))

      case let .content(.categoriesLoaded(categories)):
        // Library uses this to build a slug→id map for in-memory filtering
        // (replaces previously-hardcoded category-id literals).
        return .send(.library(.contentCategoriesUpdated(categories)))

      // Forward HomeFeature's profile load to Adkhar so widget updates on
      // habit completion use real XP/level instead of 0/100/1 placeholders.
      case let .home(.profileLoaded(profile)):
        return .send(.adkhar(.profileUpdated(totalXp: profile.totalXp, level: profile.level)))

      // Adkhar finished computing today's habit list — push the count to Home
      // so its progress bar doesn't have to re-do the same computation against
      // Firestore (the call Adkhar already ran).
      case let .adkhar(.habitsLoaded(morning, anytime, evening)):
        let count = morning.count + anytime.count + evening.count
        return .send(.home(.habitsCountUpdated(count)))

      case let .content(.journeyDuasLoaded(mappings)):
        return .merge(
          .send(.adkhar(.contentUpdated(duas: state.content.duas, journeyDuas: mappings))),
          .send(.home(.contentUpdated(duas: state.content.duas, journeyDuas: mappings)))
        )

      case .content(.loadFailed(.duasFailed)),
           .content(.loadFailed(.categoriesFailed)),
           .content(.loadFailed(.journeyDuasFailed)):
        // No per-feature error surface for these yet — logged at ContentFeature.
        return .none

      case .content(.loadFailed(.journeysFailed)):
        return .send(.journeys(.contentJourneysFailed("Couldn't reach the network")))

      // Retry from a child fans out to a real content refresh.
      case .library(.retryTapped), .journeys(.refreshJourneys):
        return .send(.content(.refresh))

      case .content, .home, .library, .adkhar, .journeys, .settings, .auth:
        return .none
      }
    }

    Scope(state: \.content, action: \.content) {
      ContentFeature()
    }

    Scope(state: \.home, action: \.home) {
      HomeFeature()
    }

    Scope(state: \.library, action: \.library) {
      LibraryFeature()
    }

    Scope(state: \.adkhar, action: \.adkhar) {
      AdkharFeature()
    }

    Scope(state: \.journeys, action: \.journeys) {
      JourneysFeature()
    }

    Scope(state: \.settings, action: \.settings) {
      SettingsFeature()
    }

    Scope(state: \.auth, action: \.auth) {
      AuthFeature()
    }

    .ifLet(\.$admin, action: \.admin) {
      AdminFeature()
    }
  }
}
