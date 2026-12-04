import SwiftUI

// MARK: - Dawn Light Backdrop
//
// A slow, soft "dawn light" behind pages so sand glass has colour to pick up.
// Radial gradients only (no blur). Still when Reduce Motion is on or when
// `dawnBackdropAnimated` is false (snapshot tests).

private struct DawnBackdropAnimatedKey: EnvironmentKey {
  static let defaultValue = true
}

public extension EnvironmentValues {
  /// Set to false to freeze the dawn backdrop (snapshot tests).
  var dawnBackdropAnimated: Bool {
    get { self[DawnBackdropAnimatedKey.self] }
    set { self[DawnBackdropAnimatedKey.self] = newValue }
  }
}

public struct DawnLightBackdrop: View {
  @Environment(\.colorScheme) private var colorScheme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.dawnBackdropAnimated) private var isAnimated

  /// View-local animation phase, not domain state.
  @State private var drifted = false

  public init() {}

  public var body: some View {
    GeometryReader { proxy in
      let side = max(proxy.size.width, proxy.size.height)

      ZStack {
        Color.rizqBackground

        // Sand, top right
        blob(sandColor, diameter: side * 0.95)
          .position(x: proxy.size.width * 0.95, y: proxy.size.height * 0.08)
          .offset(x: drifted ? -side * 0.06 : 0, y: drifted ? side * 0.05 : 0)

        // Gold, left middle
        blob(goldColor, diameter: side * 0.9)
          .position(x: proxy.size.width * -0.05, y: proxy.size.height * 0.55)
          .offset(x: drifted ? side * 0.06 : 0, y: drifted ? -side * 0.04 : 0)

        // Light, bottom right
        blob(lightColor, diameter: side * 0.9)
          .position(x: proxy.size.width * 0.85, y: proxy.size.height * 1.02)
          .offset(x: drifted ? -side * 0.05 : 0, y: drifted ? -side * 0.06 : 0)
      }
    }
    .allowsHitTesting(false)
    .accessibilityHidden(true)
    .onAppear {
      guard isAnimated, !reduceMotion else { return }
      withAnimation(.easeInOut(duration: 48).repeatForever(autoreverses: true)) {
        drifted = true
      }
    }
  }

  private func blob(_ color: Color, diameter: CGFloat) -> some View {
    Circle()
      .fill(
        RadialGradient(
          colors: [color, color.opacity(0)],
          center: .center,
          startRadius: 0,
          endRadius: diameter * 0.5 * 0.85
        )
      )
      .frame(width: diameter, height: diameter)
  }

  private var sandColor: Color {
    colorScheme == .dark ? Color.sandDeep.opacity(0.18) : Color.sandWarm.opacity(0.34)
  }

  private var goldColor: Color {
    colorScheme == .dark ? Color.mocha.opacity(0.25) : Color.goldBright.opacity(0.5)
  }

  private var lightColor: Color {
    colorScheme == .dark ? Color.sandDeep.opacity(0.12) : Color.creamWarm.opacity(0.7)
  }
}

#Preview("Dawn - Light") {
  DawnLightBackdrop().ignoresSafeArea().preferredColorScheme(.light)
}

#Preview("Dawn - Dark") {
  DawnLightBackdrop().ignoresSafeArea().preferredColorScheme(.dark)
}
