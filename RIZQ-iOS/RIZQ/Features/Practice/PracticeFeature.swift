import ComposableArchitecture
import Foundation
import os.log
import RIZQKit

private let logger = Logger(subsystem: "com.rizq.app", category: "PracticeFeature")

@Reducer
struct PracticeFeature {
  @ObservableState
  struct State: Equatable {
    // User ID for persisting XP (set by parent feature)
    var userId: String?

    var dua: Dua?
    var currentCount: Int = 0
    var targetCount: Int = 1
    var showCelebration: Bool = false
    var isCompleted: Bool = false
    var selectedTab: ContextTab = .practice
    var showTransliteration: Bool = true
    var alreadyCompletedToday: Bool = false

    // XP persistence state
    var isSavingCompletion: Bool = false
    var xpEarned: Int = 0

    // By Heart proof hook (debug builds, dua 3 only): see Practice/ByHeart/.
    var byHeart: ByHeartFeature.State?

    // Computed properties
    var progress: Double {
      guard targetCount > 0 else { return 0 }
      return min(Double(currentCount) / Double(targetCount), 1.0)
    }

    var canTap: Bool {
      !isCompleted && !alreadyCompletedToday
    }

    var hasContext: Bool {
      guard let dua = dua else { return false }
      return dua.source != nil ||
             dua.rizqBenefit != nil ||
             dua.propheticContext != nil
    }
  }

  enum ContextTab: String, CaseIterable, Identifiable {
    case practice
    case context

    var id: String { rawValue }

    var title: String {
      switch self {
      case .practice: return "Practice"
      case .context: return "Context"
      }
    }

    var icon: String {
      switch self {
      case .practice: return "book.fill"
      case .context: return "info.circle.fill"
      }
    }
  }

  enum Action: Equatable {
    case onAppear
    case setDua(Dua)
    case setUserId(String?)
    case incrementCounter
    case decrementCounter
    case resetCounter
    case completionReached
    case completionSaved(UserProfile)
    case completionSaveFailed(String)
    case dismissCelebration
    case tabSelected(ContextTab)
    case toggleTransliteration
    case navigateBack
    case navigateToNext
    case byHeart(ByHeartFeature.Action) // By Heart proof hook

    // Delegate action for parent to listen to
    case delegate(Delegate)

    enum Delegate: Equatable {
      case duaCompleted(duaId: Int, xpEarned: Int)
      case profileUpdated(UserProfile)
    }
  }

  @Dependency(\.continuousClock) var clock
  @Dependency(\.haptics) var haptics
  @Dependency(\.sound) var sound
  @Dependency(\.firestoreUserClient) var userClient

  var body: some ReducerOf<Self> {
    Reduce { state, action in
      switch action {
      case .onAppear:
        // Pre-warm audio so the first counter tap has no decode latency.
        // By Heart proof hook: attach when the dua was set without setDua.
        let byHeartEffect: Effect<Action> = state.byHeart == nil ? state.attachByHeartProofIfNeeded() : .none
        return .merge(.run { [sound] _ in sound.prepare() }, byHeartEffect)

      case .setDua(let dua):
        state.dua = dua
        state.targetCount = dua.repetitions
        state.currentCount = 0
        state.isCompleted = false
        state.showCelebration = false
        state.selectedTab = .practice
        state.xpEarned = 0
        return state.attachByHeartProofIfNeeded() // By Heart proof hook

      case .setUserId(let userId):
        state.userId = userId
        // By Heart proof hook: reload the device record for this user.
        guard state.byHeart != nil else { return .none }
        state.byHeart?.userId = userId
        return .send(.byHeart(.load))

      case .incrementCounter:
        guard state.canTap else { return .none }

        state.currentCount += 1

        // Check if completed
        if state.currentCount >= state.targetCount {
          // Trigger completion haptic
          return .run { send in
            await send(.completionReached)
          }
        }

        // Tap feedback: haptic + soft bead sound
        return .run { [haptics, sound] _ in
          haptics.counterIncrement()
          sound.beadTap()
        }

      case .decrementCounter:
        guard state.currentCount > 0 else { return .none }
        state.currentCount -= 1
        return .run { _ in
          haptics.lightTap()
        }

      case .resetCounter:
        state.currentCount = 0
        state.isCompleted = false
        state.showCelebration = false
        state.xpEarned = 0
        return .run { _ in
          haptics.warning()
        }

      case .completionReached:
        state.isCompleted = true
        state.showCelebration = true

        guard let dua = state.dua else {
          // Trigger celebration even without dua
          return .run { [haptics, sound] _ in
            sound.completion()
            haptics.counterComplete()
            try? await clock.sleep(for: .milliseconds(300))
            haptics.celebration()
          }
        }

        let xp = dua.xpValue
        state.xpEarned = xp

        // Persist XP if we have a user ID
        guard let userId = state.userId else {
          // No user ID, just trigger celebration haptics + sound
          return .run { [haptics, sound] send in
            sound.completion()
            haptics.counterComplete()
            try? await clock.sleep(for: .milliseconds(300))
            haptics.celebration()
            // Still notify delegate even without persistence
            await send(.delegate(.duaCompleted(duaId: dua.id, xpEarned: xp)))
          }
        }

        state.isSavingCompletion = true

        return .run { [userId, duaId = dua.id, xp, haptics, sound] send in
          // Audio + haptic land together with the visual celebration
          sound.completion()
          haptics.counterComplete()
          try? await clock.sleep(for: .milliseconds(300))
          haptics.celebration()

          // Persist completion to Firestore using recordPracticeCompletion
          // This atomically updates user_activity, user_progress, AND user_profiles.totalXp
          do {
            let updatedProfile = try await userClient.recordPracticeCompletion(userId, duaId, xp)
            await send(.completionSaved(updatedProfile))
            await send(.delegate(.duaCompleted(duaId: duaId, xpEarned: xp)))
            await send(.delegate(.profileUpdated(updatedProfile)))
          } catch {
            await send(.completionSaveFailed(error.localizedDescription))
            // Still notify delegate of completion even if save failed
            await send(.delegate(.duaCompleted(duaId: duaId, xpEarned: xp)))
          }
        }

      case .completionSaved:
        state.isSavingCompletion = false
        // Profile updated successfully - parent will be notified via delegate
        return .none

      case .completionSaveFailed(let error):
        state.isSavingCompletion = false
        // Log error but don't show to user - completion still counts locally
        logger.error("Failed to save completion: \(error, privacy: .public)")
        return .none

      case .dismissCelebration:
        state.showCelebration = false
        return .none

      case .tabSelected(let tab):
        // Only allow context tab if there's context to show
        if tab == .context && !state.hasContext {
          return .none
        }
        state.selectedTab = tab
        return .run { _ in
          haptics.tabSwitch()
        }

      case .toggleTransliteration:
        state.showTransliteration.toggle()
        return .run { _ in
          haptics.selection()
        }

      case .navigateBack, .navigateToNext:
        // Handled by parent feature
        return .none

      case .delegate:
        // Delegate actions are handled by parent feature
        return .none

      case .byHeart:
        return .none
      }
    }
    .ifLet(\.byHeart, action: \.byHeart) { ByHeartFeature() } // By Heart proof hook
  }
}

// MARK: - Sample Data for Previews

extension PracticeFeature.State {
  static var preview: Self {
    var state = Self()
    state.dua = SampleData.duas.first
    state.targetCount = state.dua?.repetitions ?? 3
    return state
  }

  static var previewCompleted: Self {
    var state = Self()
    state.dua = SampleData.duas.first
    state.targetCount = state.dua?.repetitions ?? 3
    state.currentCount = state.targetCount
    state.isCompleted = true
    return state
  }
}
