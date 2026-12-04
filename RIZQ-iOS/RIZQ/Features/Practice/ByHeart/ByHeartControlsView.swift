import ComposableArchitecture
import RIZQKit
import SwiftUI

/// "I knew it", "Show me" and (when lines are hidden) "Peek". Sits outside the
/// counting card, so a control tap can never count a repetition.
struct ByHeartControlsView: View {
  @Bindable var store: StoreOf<ByHeartFeature>

  var body: some View {
    VStack(spacing: RIZQSpacing.sm) {
      HStack {
        Text("BY HEART")
          .font(.rizqSans(.caption))
          .fontWeight(.medium)
          .tracking(1.0)
        Spacer()
        Text("Level \(store.record.level) of 5")
          .font(.rizqMonoMedium(.caption))
      }
      .foregroundStyle(Color.rizqTextSecondary)
      .accessibilityElement(children: .combine)

      GlassSurfaceGroup(spacing: RIZQSpacing.sm) {
        HStack(spacing: RIZQSpacing.sm) {
          Button {
            store.send(.knewTapped)
          } label: {
            chipLabel("I knew it", systemImage: "checkmark")
          }
          .buttonStyle(.plain)

          Button {
            store.send(.showMeTapped)
            AccessibilityNotification.Announcement("All words shown").post()
          } label: {
            chipLabel("Show me", systemImage: "eye")
          }
          .buttonStyle(.plain)

          if store.canPeek {
            peekControl
          }
        }
      }

      Text(store.message ?? " ")
        .font(.rizqSans(.caption))
        .foregroundStyle(Color.rizqTextSecondary)
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .accessibilityHidden(store.message == nil)

      #if DEBUG
      // Review only: force a level (0 to 5). Not in release builds.
      Stepper(
        "Debug level \(store.record.level)",
        value: Binding(get: { store.record.level }, set: { store.send(.debugLevelSet($0)) }),
        in: 0...5
      )
      .font(.rizqSans(.caption))
      .foregroundStyle(Color.rizqTextSecondary)
      #endif
    }
  }

  /// Shows everything while held. VoiceOver activate toggles it.
  private var peekControl: some View {
    chipLabel("Peek", systemImage: store.isPeeking ? "eye.slash" : "eye", grows: false)
      .scaleEffect(store.isPeeking ? 0.97 : 1)
      .animation(.easeOut(duration: 0.12), value: store.isPeeking)
      .onLongPressGesture(minimumDuration: 0, maximumDistance: 40, pressing: { store.send(.peekChanged($0)) }, perform: {})
      .accessibilityElement(children: .combine)
      .accessibilityAddTraits(store.isPeeking ? [.isButton, .isSelected] : .isButton)
      .accessibilityAction { store.send(.peekChanged(!store.isPeeking)) }
  }

  private func chipLabel(_ title: String, systemImage: String, grows: Bool = true) -> some View {
    Label(title, systemImage: systemImage)
      .font(.rizqSansMedium(.subheadline))
      .foregroundStyle(Color.glassInkAccent)
      .padding(.horizontal, RIZQSpacing.lg)
      .frame(maxWidth: grows ? .infinity : nil, minHeight: 44)
      .glassSurface(.regular, in: Capsule(), interactive: true)
      .contentShape(Capsule())
  }
}
