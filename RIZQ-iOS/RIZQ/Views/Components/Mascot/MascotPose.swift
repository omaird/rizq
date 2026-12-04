// MascotPose.swift: the mascot's pose and the scene's values as PURE functions of time.
//
// A line-for-line mirror of `src/components/mascot/pose.ts`. `scenePose` and `sceneFrame` take
// the scene's elapsed time in ms and return numbers: no views, no state, no random values.
// Because a frame depends only on the time, a frozen time gives an exact frame.
//
// Every acting channel is layered the way the motion skill asks (section 5, rule 3):
//   key pose (`flow`) + idle (`wave`s, never off) + follow-through (the parent, read a moment
//   earlier) + accents (a `wave` inside a window).
import SwiftUI

struct MascotArmPose {
  /// Shoulder angle: 0 hangs down, 90 points out, 180 points up.
  var a: Double
  /// Elbow bend: the forearm points at `a + e`.
  var e: Double
  /// Wrist: the fist's own small turn.
  var wrist: Double
}

struct MascotPose {
  var lift: Double
  var sy: Double
  var lean: Double
  var shift: Double
  var yaw: Double
  var headTilt: Double
  var armL: MascotArmPose
  var armR: MascotArmPose
  var lookX: Double
  var lookY: Double
  /// 0 open, 1 closed. Option A reads it as a squeeze of the arc.
  var lid: Double
  /// 0 eyes open (or a calm arc), 1 the happy squint.
  var cheek: Double
  /// Depth of the open mouth.
  var mouth: Double
  /// Width of the mouth, 1 = the full cheer.
  var mouthW: Double
}

struct MascotGrain {
  var x: Double
  var y: Double
  var r: Double
  var opacity: Double
}

struct MascotSceneFrame {
  var rayRot: Double
  var sunDy: Double
  var sunGlow: Double
  var tickOn: Double
  var tickScale: [Double]
  var grains: [MascotGrain]
  var pose: MascotPose
}

enum MascotMotion {
  /// The time of the still frame: the intro is done and the loop is at 0. Reduce Motion shows it.
  static let stillMs = MascotScene.introMs

  /// Elapsed time → the intro's time, the idle time (negative during the intro) and the loop's time.
  static func sceneTime(_ elapsed: Double) -> (introT: Double, idleT: Double, loopT: Double) {
    let introT = min(max(elapsed, 0), MascotScene.introMs)
    let idleT = elapsed - MascotScene.introMs
    let loopT = idleT <= 0 ? 0 : idleT.truncatingRemainder(dividingBy: MascotScene.periodMs)
    return (introT, idleT, loopT)
  }

  /// Blink keys from the times the blinks start: close, hold, reopen (slower, eased out).
  private static func blinks(_ at: FlowKeys) -> Keys {
    var keys: Keys = [Key(0, 0)]
    for (start, _) in at {
      let shut = start + MascotIdle.blinkClose
      let hold = shut + MascotIdle.blinkHold
      keys.append(contentsOf: [Key(start, 0), Key(shut, 1), Key(hold, 1), Key(hold + MascotIdle.blinkOpen, 0, out: true)])
    }
    return keys
  }

  private static let introLid = blinks(MascotAct.keys["blinkAt"] ?? [])
  private static let loopLid = blinks(MascotLoop.keys["blinkAt"] ?? [])
  private static let pumpLoopStart = MascotLoop.keys["pumpAt"]?.first?.0 ?? 0

  /// A channel's key pose at an elapsed time: the intro's keys, then the loop's (if it has any).
  private static func key(_ name: String, _ elapsed: Double) -> Double {
    let time = sceneTime(elapsed)
    if elapsed > MascotScene.introMs, let loopKeys = MascotLoop.keys[name] { return flow(time.loopT, loopKeys) }
    guard let keys = MascotAct.keys[name] else { return 0 }
    return flow(time.introT, keys)
  }

  /// The fist pump: a short wave inside a window. Once in the intro, once in every loop.
  private static func pump(_ elapsed: Double, _ phase: Double) -> Double {
    let since = elapsed > MascotScene.introMs ? sceneTime(elapsed).loopT - pumpLoopStart : elapsed - MascotBeats.pump.0
    let p = since / MascotIdle.pumpWindow
    if p <= 0 || p >= 1 { return 0 }
    return MascotIdle.pumpAmp * wave(since, period: MascotIdle.pumpMs, phase: phase) * bell(p)
  }

  private static func shiftAt(_ elapsed: Double) -> Double {
    key("shift", elapsed) + MascotIdle.shiftAmp * wave(elapsed - MascotScene.introMs, period: MascotIdle.shiftMs, phase: 0.25)
  }

  /// The body leans a little into its weight shift, on top of its own keys and sway.
  private static func leanAt(_ elapsed: Double) -> Double {
    key("lean", elapsed)
      + MascotIdle.leanAmp * wave(elapsed - MascotScene.introMs, period: MascotIdle.leanMs, phase: 0.1)
      + MascotIdle.leanPerShift * shiftAt(elapsed)
  }

  /// Shoulder angle. Left and right get different amplitudes, periods and phases.
  private static func armA(_ side: Double, _ elapsed: Double) -> Double {
    let idleT = elapsed - MascotScene.introMs
    if side < 0 {
      return key("armLA", elapsed)
        + MascotIdle.armAAmp * wave(idleT, period: MascotIdle.armAMs)
        + MascotIdle.armA2Amp * wave(idleT, period: MascotIdle.armA2Ms, phase: 0.3)
        + pump(elapsed, 0)
    }
    return key("armRA", elapsed)
      + MascotIdle.armRAAmp * wave(idleT, period: MascotIdle.armAMs, phase: MascotIdle.armRPhase)
      + MascotIdle.armRA2Amp * wave(idleT, period: MascotIdle.armRA2Ms, phase: 0.1)
      + pump(elapsed, MascotIdle.pumpRPhase)
  }

  private static func arm(_ side: Double, _ elapsed: Double) -> MascotArmPose {
    let idleT = elapsed - MascotScene.introMs
    let a = armA(side, elapsed)
    // Follow-through by delay: the forearm and the fist trail the shoulder, then catch up.
    let trail = armA(side, elapsed - MascotIdle.jointLagMs) - a
    let wristTrail = armA(side, elapsed - MascotIdle.wristLagMs) - a
    if side < 0 {
      return MascotArmPose(
        a: a,
        e: key("armLE", elapsed) + MascotIdle.elbowAmp * wave(idleT, period: MascotIdle.elbowMs, phase: 0.6) + MascotIdle.jointTrail * trail,
        wrist: MascotIdle.wristAmp * wave(idleT, period: MascotIdle.wristMs, phase: 0.2) + MascotIdle.wristTrail * wristTrail
      )
    }
    return MascotArmPose(
      a: a,
      e: key("armRE", elapsed) + MascotIdle.elbowRAmp * wave(idleT, period: MascotIdle.elbowRMs, phase: 0.15) + MascotIdle.jointTrail * trail,
      wrist: MascotIdle.wristAmp * wave(idleT, period: MascotIdle.wristMs, phase: 0.7) + MascotIdle.wristTrail * wristTrail
    )
  }

  /// The mascot's pose at an elapsed scene time.
  static func scenePose(_ elapsed: Double, eyes: MascotEyes = .a) -> MascotPose {
    let time = sceneTime(elapsed)
    let squint = key("cheek", elapsed)
    let mouth = key("mouth", elapsed)
    return MascotPose(
      lift: 0,
      sy: key("sy", elapsed)
        + (MascotIdle.breathAmp / (MascotBuild.hipY - MascotBuild.neckY)) * wave(time.idleT, period: MascotIdle.breathMs),
      lean: leanAt(elapsed),
      shift: shiftAt(elapsed),
      yaw: key("yaw", elapsed) + MascotIdle.yawAmp * wave(time.idleT, period: MascotIdle.yawMs),
      // The head rights itself a beat after the body leans.
      headTilt: key("headTilt", elapsed)
        + MascotIdle.headTiltAmp * wave(time.idleT, period: MascotIdle.headTiltMs)
        - MascotIdle.headCounter * leanAt(elapsed - MascotIdle.headLagMs),
      armL: arm(-1, elapsed),
      armR: arm(1, elapsed),
      lookX: key("lookX", elapsed),
      lookY: key("lookY", elapsed),
      lid: max(track(time.introT, introLid), elapsed > MascotScene.introMs ? track(time.loopT, loopLid) : 0),
      // Option A never opens its eyes: the arc only calms a little when it looks away.
      cheek: eyes == .a ? 0.45 + 0.55 * squint : squint,
      mouth: max(1, mouth + MascotIdle.mouthAmp * (mouth / 31) * wave(time.idleT, period: MascotIdle.mouthMs, phase: 0.2)),
      mouthW: key("mouthW", elapsed)
    )
  }

  /// Everything the Morning Warrior scene needs for one frame.
  static func sceneFrame(_ elapsed: Double, eyes: MascotEyes = .a) -> MascotSceneFrame {
    let time = sceneTime(elapsed)
    let periods = [8000.0, 12000.0, 6000.0]
    var grains: [MascotGrain] = []
    for i in 0..<Int(MascotScene.grainCount) {
      let p = loop(time.idleT, period: periods[i % 3], phase: seeded(i, salt: 1))
      grains.append(MascotGrain(
        x: -20 + p * (MascotScene.size + 40),
        y: MascotScene.grainTop + seeded(i, salt: 2) * MascotScene.grainBand - MascotScene.grainRise * p
          + 3 * wave(time.idleT, period: 3000, phase: seeded(i, salt: 3)),
        r: 1.2 + seeded(i, salt: 4) * 1.2,
        opacity: 0.75 * bell(p)
      ))
    }
    return MascotSceneFrame(
      // The wedge pattern repeats every two wedges, so the turn wraps there and the loop closes.
      rayRot: (720 / MascotScene.rayCount) * loop(time.idleT, period: MascotScene.rayTurnMs * 2 / MascotScene.rayCount),
      sunDy: MascotScene.sunDrop * (1 - seg(time.introT, MascotBeats.dawn.0, MascotBeats.dawn.1)),
      sunGlow: 1 + MascotScene.tickGlow * wave(time.idleT, period: MascotScene.tickGlowMs, phase: 0.5),
      tickOn: seg(time.introT, MascotBeats.ticks.0, MascotBeats.ticks.1),
      tickScale: MascotShapes.sunTicks.indices.map { i in
        1 + MascotScene.tickGlow * wave(time.idleT, period: MascotScene.tickGlowMs, phase: seeded(i, salt: 5))
      },
      grains: grains,
      pose: scenePose(elapsed, eyes: eyes)
    )
  }

  /// A calm standing pose with the arms down, for previews.
  static func restPose(eyes: MascotEyes = .a) -> MascotPose {
    var pose = scenePose(0, eyes: eyes)
    pose.mouth = 3
    pose.mouthW = 0.6
    pose.cheek = eyes == .a ? 0.45 : 0
    return pose
  }
}
