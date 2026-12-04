import ComposableArchitecture
import Foundation
import os
import RIZQKit

private let logger = Logger(subsystem: "com.rizq.app", category: "ByHeart")

/// One word's meaning, aligned with the splitter's tokens.
struct ByHeartWord: Equatable, Sendable {
  let ar: String
  let tr: String
  let en: String
}

/// By Heart on one dua: which words hide, the "I knew it" / "Show me" rule,
/// peek, and the word meaning card. Child of `PracticeFeature`.
/// State is saved on the device only (`ByHeartClient`).
@Reducer
struct ByHeartFeature {
  @ObservableState
  struct State: Equatable {
    let duaId: Int
    let tokens: [ArabicWords.Token]
    /// Word meanings aligned with `tokens`, or nil (then words are not tappable).
    let words: [ByHeartWord]?
    let wordsUnreviewed: Bool
    var userId: String?
    /// Debug only: a level forced for review. It wins over the stored record.
    var forcedLevel: Int?

    var record: ByHeartRecord = .empty
    var isRevealed = false
    var isPeeking = false
    var message: String?
    var selectedWordIndex: Int?

    init(
      duaId: Int,
      arabicText: String,
      words: [ByHeartWord]?,
      wordsUnreviewed: Bool,
      userId: String?,
      forcedLevel: Int? = nil
    ) {
      self.duaId = duaId
      let tokens = ArabicWords.tokenize(arabicText)
      self.tokens = tokens
      self.wordsUnreviewed = wordsUnreviewed
      self.userId = userId
      self.forcedLevel = forcedLevel
      if let forcedLevel { self.record = ByHeartRecord(level: forcedLevel, nextReview: nil, ratedDay: nil) }
      // Never show meanings that do not line up word for word.
      let aligned = words.map { words in
        words.count == tokens.count
          && zip(words, tokens).allSatisfy { $0.ar.precomposedStringWithCanonicalMapping == $1.core.precomposedStringWithCanonicalMapping }
      } ?? false
      self.words = aligned ? words : nil
    }

    var hiddenIndices: Set<Int> {
      guard !isRevealed, !isPeeking else { return [] }
      return Set(ArabicWords.hiddenIndices(count: tokens.count, duaId: duaId, level: record.level))
    }

    var visibility: ByHeartRule.Visibility { ByHeartRule.visibility(level: record.level) }
    var showsAll: Bool { isRevealed || isPeeking }
    var hidesTransliteration: Bool { visibility.hidesTransliteration && !showsAll }
    var hidesTranslation: Bool { visibility.hidesTranslation && !showsAll }
    var canPeek: Bool { visibility.hidesTransliteration }
  }

  enum Action: Equatable {
    case load
    case recordLoaded(ByHeartRecord)
    case knewTapped
    case showMeTapped
    case peekChanged(Bool)
    case wordTapped(Int?)
    case debugLevelSet(Int)
  }

  @Dependency(\.byHeartClient) var byHeartClient
  @Dependency(\.date.now) var now
  @Dependency(\.calendar) var calendar
  @Dependency(\.haptics) var haptics

  var body: some ReducerOf<Self> {
    Reduce { state, action in
      switch action {
      case .load:
        guard state.forcedLevel == nil, let userId = state.userId else { return .none }
        return .run { [duaId = state.duaId, byHeartClient] send in
          await send(.recordLoaded(byHeartClient.load(userId)[duaId] ?? .empty))
        }

      case .recordLoaded(let record):
        state.record = record
        return .none

      case .knewTapped:
        let (record, outcome) = ByHeartRule.apply(state.record, rating: .knew, now: now, calendar: calendar)
        state.record = record
        state.isRevealed = false
        state.selectedWordIndex = nil
        let weekday = Self.weekday(record.nextReview, calendar: calendar)
        switch outcome {
        case .promoted where record.level == ByHeartRule.maxLevel:
          state.message = "Known by heart. Next check on \(weekday)."
        case .promoted:
          state.message = "Well done. Next step on \(weekday)."
        case .maintained:
          state.message = "Still known by heart. Next check on \(weekday)."
        case .notDue, .steppedBack, .unchanged:
          state.message = "Well done. Your next step is on \(weekday)."
        }
        return save(state, changed: outcome == .promoted || outcome == .maintained)

      case .showMeTapped:
        let (record, outcome) = ByHeartRule.apply(state.record, rating: .show, now: now, calendar: calendar)
        state.record = record
        state.isRevealed = true
        state.message = "All words shown"
        return save(state, changed: outcome == .steppedBack)

      case .peekChanged(let isPeeking):
        state.isPeeking = isPeeking
        if isPeeking { state.selectedWordIndex = nil }
        return .none

      case .wordTapped(let index):
        guard let index else {
          state.selectedWordIndex = nil
          return .none
        }
        // Hidden words never open: that would give the answer away.
        guard state.words != nil, !state.hiddenIndices.contains(index) else { return .none }
        state.selectedWordIndex = index
        return .run { [haptics] _ in haptics.selection() }

      case .debugLevelSet(let level):
        state.forcedLevel = max(0, min(ByHeartRule.maxLevel, level))
        state.record = ByHeartRecord(level: state.forcedLevel ?? 0, nextReview: nil, ratedDay: nil)
        state.isRevealed = false
        state.isPeeking = false
        state.message = nil
        state.selectedWordIndex = nil
        return .none
      }
    }
  }

  private func save(_ state: State, changed: Bool) -> Effect<Action> {
    let userId = state.userId
    let duaId = state.duaId
    let record = state.record
    return .run { [byHeartClient, haptics] _ in
      haptics.selection()
      guard changed, let userId else { return }
      byHeartClient.save(userId, duaId, record)
      logger.debug("Saved By Heart level \(record.level) for dua \(duaId)")
    }
  }

  /// "Friday" for a `yyyy-MM-dd` local day.
  static func weekday(_ day: String?, calendar: Calendar) -> String {
    guard let day else { return "" }
    let formatter = DateFormatter()
    formatter.calendar = calendar
    formatter.timeZone = calendar.timeZone
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.dateFormat = "yyyy-MM-dd"
    guard let date = formatter.date(from: day) else { return "" }
    formatter.dateFormat = "EEEE"
    return formatter.string(from: date)
  }
}
