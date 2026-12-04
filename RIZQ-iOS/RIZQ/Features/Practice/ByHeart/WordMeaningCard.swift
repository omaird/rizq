import RIZQKit
import SwiftUI

/// The meaning card for one Arabic word. Solid card surface: it holds Arabic.
struct WordMeaningCard: View {
  let word: ByHeartWord
  let unreviewed: Bool

  var body: some View {
    VStack(spacing: RIZQSpacing.xs) {
      Text(word.ar)
        .font(.custom("Amiri-Regular", size: 24))
        .environment(\.layoutDirection, .rightToLeft)
      Text(word.tr)
        .font(.rizqSans(.subheadline))
        .italic()
      Text(word.en)
        .font(.rizqSans(.body))
        .multilineTextAlignment(.center)
      if unreviewed {
        Text("Unreviewed draft")
          .font(.rizqSans(.caption2))
          .foregroundStyle(Color.rizqTextSecondary)
          .padding(.horizontal, RIZQSpacing.sm)
          .padding(.vertical, 2)
          .background(Capsule().fill(Color.rizqMuted.opacity(0.25)))
          .padding(.top, RIZQSpacing.xs)
      }
    }
    .foregroundStyle(Color.rizqText)
    .padding(RIZQSpacing.lg)
    .frame(minWidth: 170, maxWidth: 240)
    .background(Color.rizqCard)
    .accessibilityElement(children: .combine)
  }
}
