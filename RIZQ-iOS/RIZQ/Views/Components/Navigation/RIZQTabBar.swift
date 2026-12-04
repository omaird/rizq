import SwiftUI
import RIZQKit

struct RIZQTabBar: View {
  @Binding var selectedTab: AppFeature.Tab

  var body: some View {
    // Bar and centre button are glass shapes that sit together, so they share one group.
    GlassSurfaceGroup {
      HStack(spacing: 0) {
        TabBarItem(tab: .home, selectedTab: selectedTab) {
          selectedTab = .home
        }
        TabBarItem(tab: .journeys, selectedTab: selectedTab) {
          selectedTab = .journeys
        }
        AdkharFABItem(isSelected: selectedTab == .adkhar) {
          selectedTab = .adkhar
        }
        TabBarItem(tab: .library, selectedTab: selectedTab) {
          selectedTab = .library
        }
        TabBarItem(tab: .settings, selectedTab: selectedTab) {
          selectedTab = .settings
        }
      }
      .frame(height: 68)
      .glassSurface(.regular, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
    }
    .padding(.horizontal, RIZQSpacing.md)
    .padding(.bottom, RIZQSpacing.xs)
  }
}

private struct TabBarItem: View {
  let tab: AppFeature.Tab
  let selectedTab: AppFeature.Tab
  let action: () -> Void

  private var isSelected: Bool { tab == selectedTab }

  var body: some View {
    Button(action: action) {
      VStack(spacing: 3) {
        Image(systemName: tab.icon)
          .font(.system(size: 20, weight: isSelected ? .semibold : .regular))
          .frame(height: 24)
        Text(tab.title)
          .font(.system(size: 10, weight: isSelected ? .bold : .medium))
      }
      .foregroundStyle(isSelected ? Color.glassInkAccent : Color.rizqText.opacity(0.75))
      .frame(maxWidth: .infinity)
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}

private struct AdkharFABItem: View {
  let isSelected: Bool
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      VStack(spacing: 3) {
        fabCircle
          .offset(y: -18)
          .padding(.bottom, -18)

        Text(AppFeature.Tab.adkhar.title)
          .font(.system(size: 10, weight: .semibold))
          .foregroundStyle(isSelected ? Color.glassInkAccent : Color.rizqText.opacity(0.75))
      }
      .frame(maxWidth: .infinity)
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }

  /// Sand-tinted glass on iOS 26+, sand fill below that. The icon is mocha so it
  /// keeps contrast on the sand tint in both light and dark.
  private var fabCircle: some View {
    Image(systemName: AppFeature.Tab.adkhar.icon)
      .font(.system(size: 24, weight: .bold))
      .foregroundStyle(Color.mocha)
      .frame(width: 56, height: 56)
      .glassSurface(.regular, in: Circle(), tint: Color.rizqPrimary, interactive: true)
      .scaleEffect(isSelected ? 1.08 : 1.0)
      .animation(.spring(response: 0.35, dampingFraction: 0.7), value: isSelected)
  }
}

#Preview("Light") {
  TabBarPreview(tab: .adkhar)
    .preferredColorScheme(.light)
}

#Preview("Dark") {
  TabBarPreview(tab: .home)
    .preferredColorScheme(.dark)
}

#Preview("Forced fallback (iOS 17 to 25 look)") {
  TabBarPreview(tab: .library)
    .environment(\.glassForceFallback, true)
    .preferredColorScheme(.light)
}

private struct TabBarPreview: View {
  let tab: AppFeature.Tab

  var body: some View {
    StatefulPreviewWrapper(tab) { tab in
      ScrollView {
        VStack(spacing: RIZQSpacing.md) {
          ForEach(0..<12, id: \.self) { index in
            Text("Content row \(index + 1)")
              .foregroundStyle(Color.rizqText)
              .frame(maxWidth: .infinity)
              .padding(RIZQSpacing.xl)
              .rizqCard()
          }
        }
        .padding(RIZQSpacing.lg)
      }
      .rizqPageBackground()
      .safeAreaInset(edge: .bottom, spacing: 0) {
        RIZQTabBar(selectedTab: tab)
      }
    }
  }
}

/// Tiny helper for previews that need a mutable binding.
private struct StatefulPreviewWrapper<Value, Content: View>: View {
  @State private var value: Value
  let content: (Binding<Value>) -> Content

  init(_ initialValue: Value, @ViewBuilder content: @escaping (Binding<Value>) -> Content) {
    self._value = State(initialValue: initialValue)
    self.content = content
  }

  var body: some View { content($value) }
}
