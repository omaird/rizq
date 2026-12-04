import ComposableArchitecture
import RIZQKit
import SwiftUI

/// The Arabic line of a dua as separate words. A hidden word keeps its width
/// (the glyphs fade to opacity 0) and shows a gold bar of the same width in its place.
/// VoiceOver hears "hidden word" instead of the Arabic.
struct ByHeartTextView: View {
  @Bindable var store: StoreOf<ByHeartFeature>
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private let arabicFont = Font.custom("Amiri-Regular", size: 28)

  /// Warm gold for a hidden word. Mirrors the web `--byheart-bar` token:
  /// hsl(38 65% 45%) in light (3:1 on the card), hsl(38 65% 58%) in dark (about 7:1).
  static let barColor = Color(UIColor { traits in
    traits.userInterfaceStyle == .dark
      ? UIColor(red: 218 / 255, green: 166 / 255, blue: 78 / 255, alpha: 1)
      : UIColor(red: 189 / 255, green: 135 / 255, blue: 40 / 255, alpha: 1)
  })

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
      Text(token.core)
        .font(arabicFont)
        .foregroundStyle(Color.rizqText)
        .opacity(isHidden ? 0 : 1)
        .scaleEffect(isHidden ? 0.6 : 1)
        // The bar takes the real word's size: as wide as the word, 40% of its
        // line height, centred. The word stays in the layout, so lines never move.
        .overlay {
          GeometryReader { geo in
            Capsule()
              .fill(Self.barColor)
              .frame(width: geo.size.width, height: geo.size.height * 0.4)
              .position(x: geo.size.width / 2, y: geo.size.height / 2)
          }
          .opacity(isHidden ? 1 : 0)
          .scaleEffect(isHidden ? 1 : 0.9)
          .allowsHitTesting(false)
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

  private func wordButton(_ word: DuaWord, index: Int) -> some View {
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
