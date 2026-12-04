import ComposableArchitecture
import Foundation
import os
import RIZQKit

private let logger = Logger(subsystem: "com.rizq.app", category: "HomeFeature")

// MARK: - HomeFeature
/// The main dashboard feature for the RIZQ iOS app.
///
/// ## Feature Requirements
/// The home page displays the user's daily progress and gamification stats:
/// - **Greeting Section**: Time-based greeting with user name and motivational phrase
/// - **Streak Badge**: Current consecutive days of practice (animated on increase)
/// - **Level & XP Progress**: Current level with progress bar to next level
/// - **Week Calendar**: Past 7 days of activity with completion indicators
/// - **Today's Progress**: Summary of completed duas and XP earned today
/// - **Daily Adkhar Summary**: Link to today's habits with completion percentage
/// - **Daily Quote**: Inspirational Islamic quote with daily rotation
/// - **Motivational Progress**: Dynamic encouragement based on daily completion
/// - **Achievement Unlock**: Evaluates achievements against user stats and shows unlock celebrations
/// - **Navigation CTAs**: Quick access to Journeys and Library
///
/// ## User States
/// - **Loading**: Shows loading overlay while fetching data
/// - **Error**: Shows error overlay with retry button when data fails to load
/// - **Empty**: New user with no activity shows welcome state
/// - **Active**: User with profile data shows full dashboard
///
/// ## Achievement Unlock System
/// Achievements are evaluated deterministically from user stats (streak, level, XP, duas completed).
/// No Firestore persistence needed — unlock status is computed each time profile/activity loads.
/// When a new achievement is unlocked (wasn't unlocked before), a celebration overlay is shown.
///
/// ## New Component Integration (Feature 5)
/// - `dailyQuote` computed property: Deterministic daily rotation via IslamicQuote.quoteForToday()
/// - `motivationState` computed property: TCA "dumb view" pattern - view receives pre-computed state
/// - `nextAchievement` computed property: First locked achievement for upcoming badge preview
/// - `shareQuoteTapped` action: Triggers quote share (view handles haptics)
/// - `motivationActionTapped` action: Routes based on state (noHabits→journeys, others→adkhar)
/// - `achievementTapped` action: Achievement interaction (view handles haptics)
///
/// ## Acceptance Criteria
/// 1. ✅ Displays personalized greeting based on time of day
/// 2. ✅ Shows current streak with celebratory animation when streak increases
/// 3. ✅ Displays accurate XP progress toward next level
/// 4. ✅ Pull-to-refresh reloads all data
/// 5. ✅ Error state allows retry without leaving the screen
/// 6. ✅ All interactive elements have VoiceOver accessibility labels
/// 7. ✅ Daily quote computed property returns consistent quote for same day
/// 8. ✅ Motivation state computed correctly for all 5 states
/// 9. ✅ motivationActionTapped routes intelligently based on state
/// 10. ✅ Unit tests cover all new computed properties and actions
/// 11. ✅ Achievements evaluated against user stats on profile/activity load
/// 12. ✅ Newly unlocked achievements trigger celebration overlay
///
/// ## Related Files
/// - HomeView.swift: SwiftUI view consuming this feature
/// - RIZQKit/Models/Achievement.swift: Achievement model with defaults
/// - RIZQKit/Models/IslamicQuote.swift: Quote model with daily rotation
/// - RIZQKit/Models/MotivationState.swift: Extracted motivation state enum
/// - RIZQTests/RIZQTests.swift: Unit tests for HomeFeature integration
@Reducer
struct HomeFeature {
  @ObservableState
  struct State: Equatable {
    // User ID for fetching data (set by parent feature)
    var userId: String?
    /// The user whose cloud state was loaded this session. `.onAppear` loads
    /// only when this differs from `userId`; `.refreshData` always loads.
    var cloudLoadedForUserId: String?

    // Auth user data (from Firebase Auth - name and photo from Google)
    var authUserName: String?
    var authUserImageURL: URL?

    // User profile data (from Firestore)
    var profileDisplayName: String?
    var streak: Int = 0
    var totalXp: Int = 0
    var level: Int = 1

    // Computed display name: prefer auth user name, then profile, then "Friend"
    var displayName: String {
      if let name = authUserName, !name.isEmpty {
        // Extract first name from full name
        return name.components(separatedBy: " ").first ?? name
      }
      if let profileName = profileDisplayName, !profileName.isEmpty, profileName != "Friend" {
        return profileName.components(separatedBy: " ").first ?? profileName
      }
      return "Friend"
    }

    // Computed profile image: prefer auth user image
    var profileImageURL: URL? {
      authUserImageURL
    }

    // Today's activity
    var todayActivity: UserActivity?

    // Week activities for calendar
    var weekActivities: [UserActivity] = []

    // Today's habits progress
    var todaysProgress: TodayProgress = TodayProgress(completed: 0, total: 0, xpEarned: 0)
    var todaysHabits: [UserHabit] = []

    // Achievements — evaluated from user stats (streak, level, duas completed)
    var achievements: [Achievement] = Achievement.defaults

    // Achievement unlock celebration — set when a new achievement is unlocked
    var newlyUnlockedAchievement: Achievement?

    // UI state
    var isLoading: Bool = false
    var isStreakAnimating: Bool = false
    var showWelcomeSheet: Bool = false
    var loadError: String?

    // MARK: - Parent-Pushed Content
    //
    // Mirrored from ContentFeature via .contentUpdated. Used to compute the
    // total habit count (todaysProgress.total) without re-fetching master data.
    var availableDuas: [Dua] = []
    var availableJourneyDuas: [JourneyDua] = []

    // Share sheet state - text to share (nil when not showing)
    var shareText: String?

    // Achievement detail sheet state
    var selectedAchievement: Achievement?

    // MARK: - Achievement Evaluation

    /// Builds the evaluation context from current user stats
    var achievementEvaluationContext: AchievementEvaluationContext {
      let totalDuasCompleted = todayActivity?.duasCompleted.count ?? 0
      // perfectWeekCount: count how many of the last 7 days were completed
      let perfectWeekDays = weekActivities.filter { !$0.duasCompleted.isEmpty }.count
      let perfectWeekCount = perfectWeekDays >= 7 ? 1 : 0
      return AchievementEvaluationContext(
        currentStreak: streak,
        totalDuasCompleted: totalDuasCompleted,
        currentLevel: level,
        perfectWeekCount: perfectWeekCount
      )
    }

    // Computed properties
    var greeting: String {
      let hour = Calendar.current.component(.hour, from: Date())
      if hour < 12 { return "Good morning" }
      if hour < 17 { return "Good afternoon" }
      return "Good evening"
    }

    /// Rotating inspirational Islamic quotes about beginning and Allah
    var inspirationalQuote: String {
      InspirationalQuotes.quoteForCurrentMinute()
    }

    var xpProgress: XPProgress {
      XPProgress(totalXp: totalXp, level: level)
    }

    // Week activity items for the calendar
    var weekActivityItems: [DailyActivityItem] {
      DailyActivityItem.weekItems(from: weekActivities)
    }

    // MARK: - New Component Computed Properties

    /// Daily quote computed from IslamicQuote's deterministic rotation
    var dailyQuote: IslamicQuote {
      IslamicQuote.quoteForToday()
    }

    /// Motivation state computed from today's progress (TCA "dumb view" pattern)
    var motivationState: MotivationState {
      MotivationState(
        habitsCompleted: todaysProgress.completed,
        totalHabits: todaysProgress.total
      )
    }

    /// Next achievement to unlock (first locked achievement by category priority)
    var nextAchievement: Achievement? {
      achievements.first { !$0.isUnlocked }
    }
  }

  enum Action: Equatable {
    case onAppear
    case refreshData
    /// The session load result (server, or the device copy when offline).
    case userStateLoaded(UserStateSnapshot)
    /// A completion made on Adkhar or Practice (forwarded by AppFeature).
    case completionRecorded(CompletionResult)
    /// Parent-pushed master content. Stored locally and used to recompute the
    /// total habit count whenever it (or user-data) updates.
    case contentUpdated(duas: [Dua], journeyDuas: [JourneyDua])
    case setUserId(String?)
    case setAuthUser(id: String, name: String?, imageURL: String?)
    case profileLoaded(UserProfile)
    case profileLoadFailed(String)
    case activityLoaded(UserActivity?)
    case weekActivitiesLoaded([UserActivity])
    case habitsProgressLoaded(TodayProgress)
    /// Forwarded by AppFeature from AdkharFeature's habitsLoaded. Home no
    /// longer computes its own habit count — it consumes the one AdkharFeature
    /// already produced from parent-pushed content.
    case habitsCountUpdated(Int)
    case todaysHabitsLoaded([UserHabit])
    case streakIncremented
    case streakAnimationCompleted
    case dismissWelcomeSheet
    case navigateToPractice(TimeSlot)
    case navigateToAdkhar
    case navigateToLibrary
    case navigateToJourneys

    // Achievement unlock actions
    case evaluateAchievements
    case dismissAchievementUnlock

    // New component actions
    case shareQuoteTapped
    case dismissShare
    case motivationActionTapped
    case achievementTapped(Achievement)
    case dismissAchievementDetail
  }

  @Dependency(\.continuousClock) var clock
  @Dependency(\.date.now) var now
  @Dependency(\.calendar) var calendar
  @Dependency(\.firestoreUserClient) var userClient
  @Dependency(\.adkharService) var adkharService

  var body: some ReducerOf<Self> {
    Reduce { state, action in
      switch action {
      case .onAppear, .refreshData:
        guard let userId = state.userId else {
          // No user ID yet, wait for it to be set.
          return .none
        }
        // Tab returns send `.onAppear` every time. Load the cloud state once
        // per session per user; pull to refresh (`.refreshData`) forces it.
        if case .onAppear = action, state.cloudLoadedForUserId == userId {
          return .none
        }
        state.cloudLoadedForUserId = userId
        state.isLoading = true
        state.loadError = nil

        return .run { [userId] send in
          do {
            // Profile (1 read, created if missing) + the week (one query);
            // today's activity is taken from the week.
            let snapshot = try await userClient.loadUserState(userId)
            await send(.userStateLoaded(snapshot))
          } catch {
            await send(.profileLoadFailed(error.localizedDescription))
          }
        }

      case let .userStateLoaded(snapshot):
        let today = snapshot.todayActivity(now: now, calendar: calendar)
        return .concatenate(
          .send(.profileLoaded(snapshot.profile)),
          .send(.weekActivitiesLoaded(snapshot.week)),
          .send(.activityLoaded(today))
        )

      case let .completionRecorded(result):
        guard result.xpAwarded > 0 else { return .none }
        // Add the completion to today's activity and the week, then show the
        // new profile (XP, level, streak).
        let todayString = StreakRule.dayString(from: now, calendar: calendar)
        let item = OutboxItem(
          date: result.date,
          duaId: result.duaId,
          xp: result.xpAwarded,
          at: Int64(now.timeIntervalSince1970 * 1000)
        )
        let week = OutboxMath.overlay([item], on: state.weekActivities, userId: state.userId ?? "", calendar: calendar)
        let today = week.first { StreakRule.dayString(from: $0.date, calendar: calendar) == todayString }
        return .concatenate(
          .send(.weekActivitiesLoaded(week)),
          .send(.activityLoaded(today)),
          .send(.profileLoaded(result.profile))
        )

      case let .contentUpdated(duas, journeyDuas):
        // Content only feeds local computations; it never triggers a cloud load.
        state.availableDuas = duas
        state.availableJourneyDuas = journeyDuas
        return .none

      case .setUserId(let userId):
        state.userId = userId
        // Trigger data load if userId is set
        if userId != nil {
          return .send(.onAppear)
        }
        return .none

      case .setAuthUser(let id, let name, let imageURL):
        if state.userId != id { state.cloudLoadedForUserId = nil }
        state.userId = id
        state.authUserName = name
        if let urlString = imageURL, let url = URL(string: urlString) {
          state.authUserImageURL = url
        }
        // Trigger data load
        return .send(.onAppear)

      case .profileLoaded(let profile):
        let previousStreak = state.streak
        // The streak to SHOW: 0 when the last active day is older than
        // yesterday (local). Computed here, never written to Firestore.
        let shownStreak = profile.currentStreak(now: now, calendar: calendar)
        state.isLoading = false
        state.loadError = nil
        state.profileDisplayName = profile.displayName
        state.streak = shownStreak
        state.totalXp = profile.totalXp
        state.level = profile.level

        // Trigger streak animation if streak increased
        if previousStreak > 0 && shownStreak > previousStreak {
          state.isStreakAnimating = true
          return .merge(
            .send(.evaluateAchievements),
            .run { send in
              do {
                try await clock.sleep(for: .seconds(2))
              } catch {
                // Sleep was cancelled or failed - still complete animation
              }
              await send(.streakAnimationCompleted)
            }
          )
        }
        // Evaluate achievements with updated profile stats
        return .send(.evaluateAchievements)

      case .profileLoadFailed(let error):
        state.isLoading = false
        state.loadError = error
        // Nothing loaded and no device copy: let the next appearance retry.
        state.cloudLoadedForUserId = nil
        return .none

      case .activityLoaded(let activity):
        state.todayActivity = activity
        if let activity = activity {
          // Update today's progress based on activity. Preserve `total` from
          // whichever source got there first (.habitsCountUpdated from
          // AdkharFeature, or .todaysHabitsLoaded). If neither has fired yet,
          // fall back to duasCount so the progress bar isn't visibly broken.
          let duasCount = activity.duasCompleted.count
          let existingTotal = state.todaysProgress.total
          state.todaysProgress = TodayProgress(
            completed: duasCount,
            total: max(existingTotal, duasCount),
            xpEarned: activity.xpEarned
          )
        }
        // Re-evaluate achievements with updated activity data (totalDuasCompleted)
        return .send(.evaluateAchievements)

      case .weekActivitiesLoaded(let activities):
        state.weekActivities = activities
        // Re-evaluate achievements with updated week data (perfectWeekCount)
        return .send(.evaluateAchievements)

      case .habitsProgressLoaded(let progress):
        state.todaysProgress = progress
        return .none

      case .habitsCountUpdated(let total):
        // Adkhar finished computing today's habit list — adopt its total.
        // Preserve the existing completed/xpEarned values (those come from
        // .activityLoaded, which runs on its own schedule).
        state.todaysProgress = TodayProgress(
          completed: state.todaysProgress.completed,
          total: total,
          xpEarned: state.todaysProgress.xpEarned
        )
        return .none

      case .todaysHabitsLoaded(let habits):
        state.todaysHabits = habits
        // Update progress total
        let completed = state.todayActivity?.duasCompleted.count ?? state.todaysProgress.completed
        state.todaysProgress = TodayProgress(
          completed: completed,
          total: habits.count,
          xpEarned: state.todaysProgress.xpEarned
        )
        return .none

      case .streakIncremented:
        state.isStreakAnimating = true
        return .run { send in
          // Use do-catch to ensure animation completes even if sleep throws
          do {
            try await clock.sleep(for: .seconds(2))
          } catch {
            // Sleep was cancelled or failed - still complete animation
          }
          await send(.streakAnimationCompleted)
        }

      case .streakAnimationCompleted:
        state.isStreakAnimating = false
        return .none

      case .dismissWelcomeSheet:
        state.showWelcomeSheet = false
        return .none

      case .navigateToPractice, .navigateToAdkhar, .navigateToLibrary, .navigateToJourneys:
        // Handled by parent feature for navigation
        return .none

      // MARK: - Achievement Unlock Actions

      case .evaluateAchievements:
        let context = state.achievementEvaluationContext
        let previouslyUnlockedIds = Set(state.achievements.filter { $0.isUnlocked }.map(\.id))

        // Evaluate each achievement and unlock if criteria met
        let updatedAchievements = state.achievements.map { achievement -> Achievement in
          if achievement.isUnlocked {
            return achievement  // Already unlocked, keep as-is
          }
          if achievement.shouldUnlock(with: context) {
            logger.debug("Achievement unlocked: \(achievement.name) (id: \(achievement.id))")
            return achievement.unlocked()
          }
          return achievement
        }

        state.achievements = updatedAchievements

        // Find the first newly unlocked achievement (wasn't unlocked before)
        let newlyUnlocked = updatedAchievements.first { achievement in
          achievement.isUnlocked && !previouslyUnlockedIds.contains(achievement.id)
        }

        // Only show celebration if there's a new unlock and we're not already showing one
        if let newlyUnlocked, state.newlyUnlockedAchievement == nil {
          state.newlyUnlockedAchievement = newlyUnlocked
          logger.debug("Showing unlock celebration for: \(newlyUnlocked.name)")
        }

        return .none

      case .dismissAchievementUnlock:
        state.newlyUnlockedAchievement = nil
        return .none

      // MARK: - New Component Actions

      case .shareQuoteTapped:
        // Set share text to trigger share sheet in the view
        let quote = state.dailyQuote
        state.shareText = "\"\(quote.englishText)\"\n\n— \(quote.source)\n\nShared from Razzaq App"
        return .none

      case .dismissShare:
        state.shareText = nil
        return .none

      case .motivationActionTapped:
        // Navigate based on motivation state
        switch state.motivationState {
        case .noHabits:
          // Navigate to journeys to subscribe
          return .send(.navigateToJourneys)
        case .notStarted, .lightDay, .productiveDay:
          // Navigate to adkhar to continue practice
          return .send(.navigateToAdkhar)
        case .perfectDay:
          // No action needed - celebrate!
          return .none
        }

      case .achievementTapped(let achievement):
        // Show achievement detail sheet
        state.selectedAchievement = achievement
        return .none

      case .dismissAchievementDetail:
        state.selectedAchievement = nil
        return .none
      }
    }
  }
}

// MARK: - Inspirational Quotes

/// Rotating inspirational Islamic quotes about beginning and Allah.
/// Quotes rotate every minute for gentle variety.
enum InspirationalQuotes {
  static let quotes = [
    "Bismillah — In the name of Allah, begin your journey",
    "Every good deed starts with intention and ends with gratitude",
    "The journey of a thousand prayers begins with a single step",
    "Trust in Allah, but tie your camel — begin with purpose",
    "With Allah's name, nothing is impossible",
    "Start each day remembering the One who gave it to you",
    "Your rizq is written — walk towards it with faith",
    "Begin with Bismillah, end with Alhamdulillah",
    "The best provision for the journey is taqwa",
    "When you call upon Allah, know that He hears you",
    "Take the first step, and Allah will guide your path",
    "Patience and prayer — your companions on this journey",
  ]

  /// Returns a quote that rotates every minute
  static func quoteForCurrentMinute() -> String {
    let minutesSinceEpoch = Int(Date().timeIntervalSince1970 / 60)
    let index = minutesSinceEpoch % quotes.count
    return quotes[index]
  }
}

// MARK: - XP Progress Calculation

struct XPProgress: Equatable {
  let current: Int
  let needed: Int
  let percentage: Double
  let xpToNextLevel: Int

  init(totalXp: Int, level: Int) {
    let currentLevelXp = level > 1 ? LevelCalculator.xpNeeded(for: level - 1) : 0
    let nextLevelXp = LevelCalculator.xpNeeded(for: level)
    let xpInCurrentLevel = totalXp - currentLevelXp
    let xpNeededForNext = nextLevelXp - currentLevelXp

    self.current = xpInCurrentLevel
    self.needed = xpNeededForNext
    self.percentage = xpNeededForNext > 0 ? min(Double(xpInCurrentLevel) / Double(xpNeededForNext), 1.0) : 0
    self.xpToNextLevel = max(0, nextLevelXp - totalXp)
  }
}
