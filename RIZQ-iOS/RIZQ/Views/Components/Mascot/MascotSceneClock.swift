// MascotSceneClock.swift: ONE clock per scene, on one `TimelineView`.
//
// The clock only runs while the scene can be seen. It is paused (the timeline stops asking for
// frames) when:
//   - the view is off screen (`onDisappear`: a lazy row scrolled away, another tab selected);
//   - the app is not active (`scenePhase`);
//   - Reduce Motion is on (then the scene shows its still frame);
//   - a frozen time is given (previews, snapshot tests, offline renders).
// When it comes back it continues from where it stopped, so nothing jumps.
import SwiftUI

struct MascotSceneClock<Content: View>: View {
  /// The elapsed time of the still frame, shown with Reduce Motion.
  let stillMs: Double
  /// A fixed elapsed time. When set, the clock never runs.
  var frozenAt: Double?
  @ViewBuilder let content: (Double) -> Content

  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.scenePhase) private var scenePhase
  @State private var isVisible = false
  /// Time played before the current run, in ms.
  @State private var played: Double = 0
  @State private var runStart: Date?

  private var paused: Bool {
    frozenAt != nil || reduceMotion || !isVisible || scenePhase != .active
  }

  var body: some View {
    TimelineView(.animation(minimumInterval: nil, paused: paused)) { context in
      content(elapsed(at: context.date))
    }
    .onAppear { isVisible = true }
    .onDisappear { isVisible = false }
    .onChange(of: paused, initial: true) { _, nowPaused in
      if nowPaused {
        if let start = runStart { played += Date().timeIntervalSince(start) * 1000 }
        runStart = nil
      } else {
        runStart = Date()
      }
    }
  }

  private func elapsed(at date: Date) -> Double {
    if let frozenAt { return frozenAt }
    if reduceMotion { return stillMs }
    guard let runStart else { return played }
    return played + max(0, date.timeIntervalSince(runStart) * 1000)
  }
}
