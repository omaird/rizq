// MorningWarriorSceneView.swift: the Morning Warrior journey picture as a small living scene.
//
// ONE main action, once: the sun clears the dune, the mascot glances at it, then both arms rise
// into a V and it cheers. Then the idle loops: the sky rays turn slowly, sand drifts, the sun's
// ticks glow, and the mascot breathes, sways and blinks.
//
// `MorningWarriorCanvas` is a pure function of the elapsed time: one `Canvas`, no state.
// `MorningWarriorSceneView` puts it on one clock. The view's box never changes size.
// The mirror of `src/components/mascot/MorningWarriorScene.tsx`.
import SwiftUI

/// One frame of the scene, drawn in one `Canvas`.
struct MorningWarriorCanvas: View {
  /// Elapsed scene time in ms: the intro first, then the idle loop.
  let elapsed: Double
  var eyes: MascotEyes = .a

  private typealias S = MascotScene

  var body: some View {
    Canvas { context, size in
      let frame = MascotMotion.sceneFrame(elapsed, eyes: eyes)
      var c = context
      c.scaleBy(x: size.width / S.size, y: size.height / S.size)
      c.clip(to: Path(ellipseIn: CGRect(x: 0, y: 0, width: S.size, height: S.size)))
      Self.drawSky(c, frame: frame)
      Self.drawSun(c, frame: frame)
      Self.drawDunes(c, frame: frame)
      var mascot = c
      mascot.translateBy(x: S.mascotX, y: S.mascotY)
      mascot.scaleBy(x: S.mascotScale, y: S.mascotScale)
      MascotRig.draw(mascot, pose: frame.pose, eyes: eyes)
    }
  }

  private static func drawSky(_ c: GraphicsContext, frame: MascotSceneFrame) {
    let box = CGRect(x: 0, y: 0, width: S.size, height: S.size)
    let centre = CGPoint(x: S.rayX, y: S.rayY)
    c.fill(Path(box), with: .radialGradient(
      Gradient(colors: [MascotInk.skyGlow, MascotInk.sky]), center: centre, startRadius: 0, endRadius: 230))

    // The tinted wedges: every other one, turning slowly around the ray centre.
    var rays = c
    rays.translateBy(x: S.rayX, y: S.rayY)
    rays.rotate(by: .degrees(frame.rayRot))
    let step = 360 / S.rayCount
    for i in stride(from: 0, to: Int(S.rayCount), by: 2) {
      let a0 = (S.rayStart + Double(i) * step) * .pi / 180
      let a1 = (S.rayStart + Double(i + 1) * step) * .pi / 180
      var wedge = Path()
      wedge.move(to: .zero)
      wedge.addLine(to: CGPoint(x: cos(a0) * S.rayR, y: sin(a0) * S.rayR))
      wedge.addLine(to: CGPoint(x: cos(a1) * S.rayR, y: sin(a1) * S.rayR))
      wedge.closeSubpath()
      rays.fill(wedge, with: .color(MascotInk.ray.opacity(0.6)))
    }
  }

  private static func drawSun(_ c: GraphicsContext, frame: MascotSceneFrame) {
    var sun = c
    sun.translateBy(x: 0, y: frame.sunDy)
    let centre = CGPoint(x: S.sunX, y: S.sunY)
    let glowR = S.sunR * 1.5 * frame.sunGlow
    sun.fill(Path(ellipseIn: CGRect(x: S.sunX - glowR, y: S.sunY - glowR, width: glowR * 2, height: glowR * 2)),
             with: .radialGradient(
               Gradient(stops: [
                 .init(color: MascotInk.tick.opacity(0.2), location: 0.6),
                 .init(color: MascotInk.tick.opacity(0), location: 1),
               ]),
               center: centre, startRadius: 0, endRadius: glowR))

    // The ticks appear as the sun clears the dune (opacity only to appear), then glow a little.
    for (i, angle) in MascotShapes.sunTicks.enumerated() {
      let rad = angle * .pi / 180
      let outer = S.tickIn + (S.tickOut - S.tickIn) * (frame.tickScale[i] + (frame.tickOn - 1) * 0.5)
      var tick = Path()
      tick.move(to: CGPoint(x: S.sunX + cos(rad) * S.tickIn, y: S.sunY + sin(rad) * S.tickIn))
      tick.addLine(to: CGPoint(x: S.sunX + cos(rad) * outer, y: S.sunY + sin(rad) * outer))
      sun.stroke(tick, with: .color(MascotInk.tick.opacity(frame.tickOn)), style: StrokeStyle(lineWidth: S.tickW, lineCap: .round))
    }

    sun.fill(Path(ellipseIn: CGRect(x: S.sunX - S.sunR, y: S.sunY - S.sunR, width: S.sunR * 2, height: S.sunR * 2)),
             with: .linearGradient(
               Gradient(stops: [
                 .init(color: MascotInk.sunTop, location: 0),
                 .init(color: MascotInk.sunLow, location: 0.3),
                 .init(color: MascotInk.sunEdge, location: 0.5),
               ]),
               startPoint: CGPoint(x: S.sunX, y: S.sunY - S.sunR), endPoint: CGPoint(x: S.sunX, y: S.sunY + S.sunR)))
  }

  private static func drawDunes(_ c: GraphicsContext, frame: MascotSceneFrame) {
    for dune in MascotShapes.dunes {
      let path = MascotRig.path(dune.rows)
      if let fill2 = dune.fill2 {
        let box = path.boundingRect
        c.fill(path, with: .linearGradient(
          Gradient(stops: [.init(color: dune.fill, location: 0), .init(color: fill2, location: 0.3)]),
          startPoint: CGPoint(x: box.midX, y: box.minY), endPoint: CGPoint(x: box.midX, y: box.maxY)))
      } else {
        c.fill(path, with: .color(dune.fill))
      }
    }

    // Footprints: a sole, a heel and three toes.
    for print in MascotShapes.footprints {
      var foot = c
      foot.translateBy(x: print.x, y: print.y)
      foot.rotate(by: .degrees(print.angle))
      foot.scaleBy(x: print.size, y: print.size)
      foot.opacity = 0.9
      let ink = GraphicsContext.Shading.color(MascotInk.foot)
      foot.fill(Path(ellipseIn: CGRect(x: -11, y: -5.5, width: 22, height: 11)), with: ink)
      foot.fill(Path(ellipseIn: CGRect(x: -14, y: -3, width: 10, height: 8)), with: ink)
      foot.fill(Path(ellipseIn: CGRect(x: 11.2, y: -7.8, width: 4.6, height: 4.6)), with: ink)
      foot.fill(Path(ellipseIn: CGRect(x: 13.4, y: -3.1, width: 4.2, height: 4.2)), with: ink)
      foot.fill(Path(ellipseIn: CGRect(x: 13.1, y: 1.5, width: 3.8, height: 3.8)), with: ink)
    }

    // Sand grains: all drawn here, each from the same clock with its own seeded phase.
    for grain in frame.grains {
      c.fill(Path(ellipseIn: CGRect(x: grain.x - grain.r, y: grain.y - grain.r, width: grain.r * 2, height: grain.r * 2)),
             with: .color(MascotInk.grain.opacity(grain.opacity)))
    }
  }
}

/// The living scene: the canvas on one clock.
struct MorningWarriorSceneView: View {
  var size: CGFloat = 240
  /// A: closed happy arcs (the original look). B: open eyes with live pupils.
  var eyes: MascotEyes = .a
  /// A fixed elapsed time in ms: the scene shows that frame and no clock runs.
  var frozenAt: Double?

  var body: some View {
    MascotSceneClock(stillMs: MascotMotion.stillMs, frozenAt: frozenAt) { elapsed in
      MorningWarriorCanvas(elapsed: elapsed, eyes: eyes)
    }
    .frame(width: size, height: size)
    .allowsHitTesting(false)
    .accessibilityElement()
    .accessibilityLabel("Morning Warrior: the mascot cheers as the sun rises over the dunes")
    .accessibilityAddTraits(.isImage)
  }
}
