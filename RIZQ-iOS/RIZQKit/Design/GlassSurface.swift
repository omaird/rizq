import SwiftUI
import UIKit

// MARK: - RIZQ Glass Surface ("sand glass")
//
// The one entry point for glass in the app. Use it only for floating chrome
// (tab bar, sheets, pinned bars). Never for dua cards or Arabic text.
//
// Paths:
//   • iOS 26+            native Liquid Glass (`glassEffect`) with a faint sand tint
//   • iOS 17 to 25       material + warm cream tint + rim (also when `glassForceFallback` is set)
//   • Reduce Transparency solid `rizqCard` + border
//
// Rules:
//   • Text and icons on glass use `Color.rizqText` or `Color.glassInkAccent`.
//   • Glass shapes that sit together go in one `GlassSurfaceGroup`.
//   • At most 3 regular/strong glass surfaces on screen at once.
//   • `glassEffect`, `Glass`, `GlassEffectContainer` and materials are named only in this file.

public enum GlassSurfaceStyle: Sendable {
  /// Bars and floating controls.
  case regular
  /// Sheets and surfaces that carry more text. Adds a cream underlay for legibility.
  case strong
  /// Small in-flow chips. No material, so it costs nothing.
  case chip
}

// MARK: - Environment

private struct GlassForceFallbackKey: EnvironmentKey {
  static let defaultValue = false
}

public extension EnvironmentValues {
  /// Forces the iOS 17 to 25 material path on any OS. For tests and previews.
  var glassForceFallback: Bool {
    get { self[GlassForceFallbackKey.self] }
    set { self[GlassForceFallbackKey.self] = newValue }
  }
}

// MARK: - Ink

public extension Color {
  /// Accent colour that stays readable on sand glass: mocha in light, light gold in dark.
  static let glassInkAccent = Color(
    UIColor { traits in
      traits.userInterfaceStyle == .dark
        ? UIColor(red: 0.894, green: 0.773, blue: 0.502, alpha: 1)  // #E4C580
        : UIColor(red: 0.420, green: 0.267, blue: 0.137, alpha: 1)  // #6B4423 (mocha)
    }
  )
}

// MARK: - Modifier

private struct GlassSurfaceModifier<S: Shape>: ViewModifier {
  let style: GlassSurfaceStyle
  let shape: S
  let tint: Color?
  let interactive: Bool

  @Environment(\.glassForceFallback) private var forceFallback
  @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
  @Environment(\.colorScheme) private var colorScheme

  func body(content: Content) -> some View {
    if reduceTransparency {
      content.background { solidBackground }
    } else if style == .chip {
      content.background { chipBackground }
    } else {
      #if compiler(>=6.2)
      if #available(iOS 26.0, *), !forceFallback {
        content
          .background {
            if style == .strong {
              shape.fill(Color.rizqCard.opacity(0.35))
            }
          }
          .glassEffect(nativeGlass, in: shape)
      } else {
        content.background { materialBackground }
      }
      #else
      content.background { materialBackground }
      #endif
    }
  }

  #if compiler(>=6.2)
  @available(iOS 26.0, *)
  private var nativeGlass: Glass {
    // A faint sand tint keeps the glass warm over plain cream. A primary action
    // passes its own stronger tint.
    Glass.regular
      .tint(tint ?? warmTint)
      .interactive(interactive)
  }
  #endif

  private var warmTint: Color {
    colorScheme == .dark
      ? Color.sandDeep.opacity(0.18)
      : Color.sandLight.opacity(0.22)
  }

  private var rim: LinearGradient {
    LinearGradient(
      colors: [
        Color.white.opacity(colorScheme == .dark ? 0.22 : 0.7),
        Color.sandLight.opacity(0.25),
        Color.white.opacity(0.1),
      ],
      startPoint: .top,
      endPoint: .bottom
    )
  }

  /// iOS 17 to 25: material, warm tint, rim, soft shadow.
  @ViewBuilder
  private var materialBackground: some View {
    if let tint {
      shape
        .fill(tint.gradient)
        .overlay(shape.stroke(rim, lineWidth: 1))
        .shadow(color: tint.opacity(0.4), radius: 12, x: 0, y: 4)
    } else {
      ZStack {
        if style == .strong {
          shape.fill(.regularMaterial)
        } else {
          shape.fill(.ultraThinMaterial)
        }
        shape.fill(Color.rizqCard.opacity(0.5))
        shape.fill(warmTint)
        shape.stroke(rim, lineWidth: 1)
      }
      .compositingGroup()
      .shadow(color: Color.mocha.opacity(0.14), radius: 10, x: 0, y: 5)
    }
  }

  private var chipBackground: some View {
    ZStack {
      shape.fill(Color.rizqCard.opacity(0.85))
      shape.stroke(rim, lineWidth: 1)
    }
  }

  private var solidBackground: some View {
    ZStack {
      shape.fill(tint ?? Color.rizqCard)
      shape.stroke(Color.rizqBorder, lineWidth: 1)
    }
  }
}

public extension View {
  /// Sand glass behind this view. Apply it last, after frame and other appearance modifiers.
  /// - Parameters:
  ///   - tint: Only for a primary action (for example `Color.rizqPrimary`).
  ///   - interactive: Lets native glass react to touch (iOS 26+).
  func glassSurface<S: Shape>(
    _ style: GlassSurfaceStyle = .regular,
    in shape: S = RoundedRectangle(cornerRadius: RIZQRadius.islamic, style: .continuous),
    tint: Color? = nil,
    interactive: Bool = false
  ) -> some View {
    modifier(GlassSurfaceModifier(style: style, shape: shape, tint: tint, interactive: interactive))
  }

  /// Sheet chrome. Put it on the root view of a sheet.
  /// iOS 26+ keeps the system sheet glass and adds a thin warm wash. Below that it
  /// sets a warm material presentation background.
  func rizqSheetChrome(_ style: GlassSurfaceStyle = .strong) -> some View {
    modifier(SheetChromeModifier(style: style))
  }
}

// MARK: - Sheet chrome

private struct SheetChromeModifier: ViewModifier {
  let style: GlassSurfaceStyle

  @Environment(\.glassForceFallback) private var forceFallback
  @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
  @Environment(\.colorScheme) private var colorScheme

  func body(content: Content) -> some View {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *), !forceFallback {
      // The system gives sheets Liquid Glass, but its tint is neutral grey.
      // A thin warm wash on top keeps the system blur and makes it sand glass.
      // Under Reduce Transparency the system sheet is already solid, so the wash is solid too.
      content.background {
        if reduceTransparency {
          Color.rizqCard.ignoresSafeArea()
        } else {
          warmWash.ignoresSafeArea()
        }
      }
    } else {
      fallback(content)
    }
    #else
    fallback(content)
    #endif
  }

  private var warmWash: some View {
    ZStack {
      Color.rizqCard.opacity(0.45)
      LinearGradient(
        colors: [
          (colorScheme == .dark ? Color.sandDeep : Color.goldBright).opacity(0.10),
          (colorScheme == .dark ? Color.sandDeep : Color.sandWarm).opacity(0.22),
        ],
        startPoint: .top,
        endPoint: .bottom
      )
    }
  }

  @ViewBuilder
  private func fallback(_ content: Content) -> some View {
    if reduceTransparency {
      content.presentationBackground(Color.rizqCard)
    } else {
      content.presentationBackground {
        ZStack {
          if style == .strong {
            Rectangle().fill(.regularMaterial)
          } else {
            Rectangle().fill(.ultraThinMaterial)
          }
          Color.rizqCard.opacity(0.5)
          Color.sandLight.opacity(0.12)
        }
      }
    }
  }
}

// MARK: - Group

/// Holds glass shapes that sit together (for example the tab bar and its centre button).
/// `GlassEffectContainer` on iOS 26+, plain passthrough below.
public struct GlassSurfaceGroup<Content: View>: View {
  private let spacing: CGFloat?
  private let content: Content

  public init(spacing: CGFloat? = nil, @ViewBuilder content: () -> Content) {
    self.spacing = spacing
    self.content = content()
  }

  public var body: some View {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      GlassEffectContainer(spacing: spacing) { content }
    } else {
      content
    }
    #else
    content
    #endif
  }
}

// MARK: - Previews

private struct GlassSurfaceGallery: View {
  var body: some View {
    VStack(spacing: RIZQSpacing.xl) {
      Text("Regular")
        .font(.rizqSansSemiBold(.headline))
        .foregroundStyle(Color.rizqText)
        .frame(maxWidth: .infinity)
        .frame(height: 64)
        .glassSurface(.regular, in: RoundedRectangle(cornerRadius: 28, style: .continuous))

      Text("Strong")
        .font(.rizqSansSemiBold(.headline))
        .foregroundStyle(Color.glassInkAccent)
        .frame(maxWidth: .infinity)
        .frame(height: 96)
        .glassSurface(.strong)

      HStack(spacing: RIZQSpacing.lg) {
        Text("Chip")
          .font(.rizqSansMedium(.subheadline))
          .foregroundStyle(Color.rizqText)
          .padding(.horizontal, RIZQSpacing.lg)
          .padding(.vertical, RIZQSpacing.sm)
          .glassSurface(.chip, in: Capsule())

        Image(systemName: "sun.max.fill")
          .font(.system(size: 22, weight: .bold))
          .foregroundStyle(Color.mocha)
          .frame(width: 56, height: 56)
          .glassSurface(.regular, in: Circle(), tint: Color.rizqPrimary, interactive: true)
      }
    }
    .padding(RIZQSpacing.xl)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(DawnLightBackdrop().ignoresSafeArea())
  }
}

#Preview("Glass - Light") {
  GlassSurfaceGallery().preferredColorScheme(.light)
}

#Preview("Glass - Dark") {
  GlassSurfaceGallery().preferredColorScheme(.dark)
}

#Preview("Glass - Forced fallback (iOS 17 to 25 look)") {
  GlassSurfaceGallery()
    .environment(\.glassForceFallback, true)
    .preferredColorScheme(.light)
}
