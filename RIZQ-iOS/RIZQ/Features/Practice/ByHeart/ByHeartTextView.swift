import ComposableArchitecture
import RIZQKit
import SwiftUI

/// The Arabic line of a dua as separate words. A hidden word keeps its width
/// (the glyphs fade to opacity 0) and shows a small dot in its place.
/// VoiceOver hears "hidden word" instead of the Arabic.
struct ByHeartTextView: View {
  @Bindable var store: StoreOf<ByHeartFeature>
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private let arabicFont = Font.custom("Amiri-Regular", size: 28)

  var body: some View {
    let hidden = store.hiddenIndices
    let hiddenOrder = hidden.sorted()
    WordFlowLayout(spacing: 7, lineSpacing: 12) {
      ForEach(store.tokens, id: \.index) { token in
        tokenView(token, isHidden: hidden.contains(token.index), order: hiddenOrder.firstIndex(of: token.index) ?? 0)
      }
    }
    .environment(\.layoutDirection, .leftToRight) // WordFlowLayout places right to left itself
    .frame(maxWidth: .infinity)
    .padding(.horizontal, RIZQSpacing.sm)
    .accessibilityElement(children: hidden.isEmpty && store.words == nil ? .combine : .contain)
  }

  @ViewBuilder
  private func tokenView(_ token: ArabicWords.Token, isHidden: Bool, order: Int) -> some View {
    let word = store.words?[token.index]
    let hasButton = word != nil && !isHidden
    HStack(spacing: 0) {
      ZStack {
        Text(token.core)
          .font(arabicFont)
          .foregroundStyle(Color.rizqText)
          .opacity(isHidden ? 0 : 1)
          .scaleEffect(isHidden ? 0.6 : 1)
        Circle()
          .fill(Color.sandDeep)
          .frame(width: 6, height: 6)
          .opacity(isHidden ? 1 : 0)
          .scaleEffect(isHidden ? 1 : 0.4)
      }
      // The glyphs speak as one element ("hidden word" when hidden). With a word
      // button on top, the button speaks instead (transliteration + hint).
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(isHidden ? "hidden word" : token.core + token.trailing)
      .accessibilityHidden(hasButton)
      .overlay {
        if let word, hasButton {
          wordButton(word, index: token.index)
        }
      }

      if !token.trailing.isEmpty {
        Text(token.trailing)
          .font(arabicFont)
          .foregroundStyle(Color.rizqText)
          .accessibilityHidden(true)
      }
    }
    .environment(\.layoutDirection, .rightToLeft) // trailing marks sit left of their word
    .animation(
      reduceMotion
        ? nil
        : .timingCurve(0.23, 1, 0.32, 1, duration: 0.32).delay(min(Double(order) * 0.03, 0.4)),
      value: isHidden
    )
  }

  private func wordButton(_ word: ByHeartWord, index: Int) -> some View {
    Button {
      store.send(.wordTapped(index))
    } label: {
      RoundedRectangle(cornerRadius: 6, style: .continuous)
        .fill(store.selectedWordIndex == index ? Color.rizqPrimary.opacity(0.12) : Color.clear)
        .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityLabel(word.tr)
    .accessibilityHint("Shows meaning")
    .popover(
      isPresented: Binding(
        get: { store.selectedWordIndex == index },
        set: { if !$0, store.selectedWordIndex == index { store.send(.wordTapped(nil)) } }
      ),
      attachmentAnchor: .rect(.bounds),
      arrowEdge: .top
    ) {
      WordMeaningCard(word: word, unreviewed: store.wordsUnreviewed)
        .presentationCompactAdaptation(.popover)
    }
  }
}
