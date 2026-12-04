// pose.ts: the mascot's pose and the scene's values as PURE functions of time.
//
// `scenePose(elapsed, eyes)` and `sceneFrame(elapsed, eyes)` take the scene's elapsed time in ms
// and return numbers. No DOM, no state, no random values. iOS mirrors this file line for line in
// `MascotPose.swift`. Because a frame depends only on the time, a frozen time gives an exact
// frame: that is how the still frame, the contact sheets and the videos are made.
//
// Every acting channel is layered the way the motion skill asks (section 5, rule 3):
//   key pose (`flow`) + idle (`wave`s, never off) + follow-through (the parent, read a moment
//   earlier) + accents (a `wave` inside a window).
import { bell, flow, loop, seeded, seg, track, wave, type Key } from "./engine";
import { ACT, BEATS, BUILD, IDLE, LOOP, SCENE, SUN_TICKS, type EyeOption } from "./mascotData";

export interface ArmPose {
  /** Shoulder angle: 0 hangs down, 90 points out, 180 points up. */
  a: number;
  /** Elbow bend: the forearm points at `a + e`. */
  e: number;
  /** Wrist: the fist's own small turn. */
  wrist: number;
}

export interface Pose {
  lift: number;
  sy: number;
  lean: number;
  shift: number;
  yaw: number;
  headTilt: number;
  armL: ArmPose;
  armR: ArmPose;
  lookX: number;
  lookY: number;
  /** 0 open, 1 closed. Option A reads it as a squeeze of the arc. */
  lid: number;
  /** 0 eyes open (or a calm arc), 1 the happy squint. */
  cheek: number;
  /** Depth of the open mouth. */
  mouth: number;
  /** Width of the mouth, 1 = the full cheer. */
  mouthW: number;
}

export interface Grain {
  x: number;
  y: number;
  r: number;
  opacity: number;
}

export interface SceneFrame {
  rayRot: number;
  sunDy: number;
  sunGlow: number;
  tickOn: number;
  tickScale: number[];
  grains: Grain[];
  pose: Pose;
}

/** The time of the still frame: the intro is done and the loop is at 0. Reduced motion shows it. */
export const STILL_MS = SCENE.introMs;

/** Elapsed time → the intro's time, the idle time (negative during the intro) and the loop's time. */
export function sceneTime(elapsed: number) {
  const introT = Math.min(Math.max(elapsed, 0), SCENE.introMs);
  const idleT = elapsed - SCENE.introMs;
  const loopT = idleT <= 0 ? 0 : idleT % SCENE.periodMs;
  return { introT, idleT, loopT };
}

/** Blink keys from the times the blinks start: close, hold, reopen (slower, eased out). */
function blinks(at: readonly (readonly [number, number])[]): Key[] {
  const keys: Key[] = [[0, 0]];
  for (const [start] of at) {
    const shut = start + IDLE.blinkClose;
    const hold = shut + IDLE.blinkHold;
    keys.push([start, 0], [shut, 1], [hold, 1], [hold + IDLE.blinkOpen, 0, "out"]);
  }
  return keys;
}

const INTRO_LID = blinks(ACT.blinkAt);
const LOOP_LID = blinks(LOOP.blinkAt);

/** A channel's key pose at an elapsed time: the intro's keys, then the loop's (if it has any). */
function key(name: string, elapsed: number): number {
  const { introT, loopT } = sceneTime(elapsed);
  const loopKeys = LOOP[name];
  if (elapsed > SCENE.introMs && loopKeys) return flow(loopT, loopKeys);
  return flow(introT, ACT[name]);
}

/** The fist pump: a short wave inside a window. Once in the intro, once in every loop. */
function pump(elapsed: number, phase: number): number {
  const { loopT } = sceneTime(elapsed);
  const since = elapsed > SCENE.introMs ? loopT - LOOP.pumpAt[0][0] : elapsed - BEATS.pump[0];
  const p = since / IDLE.pumpWindow;
  if (p <= 0 || p >= 1) return 0;
  return IDLE.pumpAmp * wave(since, IDLE.pumpMs, phase) * bell(p);
}

function shiftAt(elapsed: number): number {
  return key("shift", elapsed) + IDLE.shiftAmp * wave(elapsed - SCENE.introMs, IDLE.shiftMs, 0.25);
}

/** The body leans a little into its weight shift, on top of its own keys and sway. */
function leanAt(elapsed: number): number {
  return (
    key("lean", elapsed) +
    IDLE.leanAmp * wave(elapsed - SCENE.introMs, IDLE.leanMs, 0.1) +
    IDLE.leanPerShift * shiftAt(elapsed)
  );
}

/** Shoulder angle. Left and right get different amplitudes, periods and phases. */
function armA(side: -1 | 1, elapsed: number): number {
  const idleT = elapsed - SCENE.introMs;
  if (side < 0) {
    return (
      key("armLA", elapsed) +
      IDLE.armAAmp * wave(idleT, IDLE.armAMs) +
      IDLE.armA2Amp * wave(idleT, IDLE.armA2Ms, 0.3) +
      pump(elapsed, 0)
    );
  }
  return (
    key("armRA", elapsed) +
    IDLE.armRAAmp * wave(idleT, IDLE.armAMs, IDLE.armRPhase) +
    IDLE.armRA2Amp * wave(idleT, IDLE.armRA2Ms, 0.1) +
    pump(elapsed, IDLE.pumpRPhase)
  );
}

function arm(side: -1 | 1, elapsed: number): ArmPose {
  const idleT = elapsed - SCENE.introMs;
  const a = armA(side, elapsed);
  // Follow-through by delay: the forearm and the fist trail the shoulder, then catch up.
  const trail = armA(side, elapsed - IDLE.jointLagMs) - a;
  const wristTrail = armA(side, elapsed - IDLE.wristLagMs) - a;
  if (side < 0) {
    return {
      a,
      e: key("armLE", elapsed) + IDLE.elbowAmp * wave(idleT, IDLE.elbowMs, 0.6) + IDLE.jointTrail * trail,
      wrist: IDLE.wristAmp * wave(idleT, IDLE.wristMs, 0.2) + IDLE.wristTrail * wristTrail,
    };
  }
  return {
    a,
    e: key("armRE", elapsed) + IDLE.elbowRAmp * wave(idleT, IDLE.elbowRMs, 0.15) + IDLE.jointTrail * trail,
    wrist: IDLE.wristAmp * wave(idleT, IDLE.wristMs, 0.7) + IDLE.wristTrail * wristTrail,
  };
}

/** The mascot's pose at an elapsed scene time. */
export function scenePose(elapsed: number, eyes: EyeOption = "A"): Pose {
  const { introT, idleT, loopT } = sceneTime(elapsed);
  const squint = key("cheek", elapsed);
  const mouth = key("mouth", elapsed);
  return {
    lift: 0,
    sy: key("sy", elapsed) + (IDLE.breathAmp / (BUILD.hipY - BUILD.neckY)) * wave(idleT, IDLE.breathMs),
    lean: leanAt(elapsed),
    shift: shiftAt(elapsed),
    yaw: key("yaw", elapsed) + IDLE.yawAmp * wave(idleT, IDLE.yawMs),
    // The head rights itself a beat after the body leans.
    headTilt:
      key("headTilt", elapsed) +
      IDLE.headTiltAmp * wave(idleT, IDLE.headTiltMs) -
      IDLE.headCounter * leanAt(elapsed - IDLE.headLagMs),
    armL: arm(-1, elapsed),
    armR: arm(1, elapsed),
    lookX: key("lookX", elapsed),
    lookY: key("lookY", elapsed),
    lid: Math.max(track(introT, INTRO_LID), elapsed > SCENE.introMs ? track(loopT, LOOP_LID) : 0),
    // Option A never opens its eyes: the arc only calms a little when it looks away.
    cheek: eyes === "A" ? 0.45 + 0.55 * squint : squint,
    mouth: Math.max(1, mouth + IDLE.mouthAmp * (mouth / 31) * wave(idleT, IDLE.mouthMs, 0.2)),
    mouthW: key("mouthW", elapsed),
  };
}

/** Everything the Morning Warrior scene needs for one frame. */
export function sceneFrame(elapsed: number, eyes: EyeOption = "A"): SceneFrame {
  const { introT, idleT } = sceneTime(elapsed);
  const grains: Grain[] = [];
  const periods = [8000, 12000, 6000];
  for (let i = 0; i < SCENE.grainCount; i++) {
    const p = loop(idleT, periods[i % 3], seeded(i, 1));
    grains.push({
      x: -20 + p * (SCENE.size + 40),
      y:
        SCENE.grainTop +
        seeded(i, 2) * SCENE.grainBand -
        SCENE.grainRise * p +
        3 * wave(idleT, 3000, seeded(i, 3)),
      r: 1.2 + seeded(i, 4) * 1.2,
      opacity: 0.75 * bell(p),
    });
  }
  return {
    // The wedge pattern repeats every two wedges, so the turn wraps there and the loop closes.
    rayRot: (720 / SCENE.rayCount) * loop(idleT, (SCENE.rayTurnMs * 2) / SCENE.rayCount),
    sunDy: SCENE.sunDrop * (1 - seg(introT, BEATS.dawn[0], BEATS.dawn[1])),
    sunGlow: 1 + SCENE.tickGlow * wave(idleT, SCENE.tickGlowMs, 0.5),
    tickOn: seg(introT, BEATS.ticks[0], BEATS.ticks[1]),
    tickScale: SUN_TICKS.map((_, i) => 1 + SCENE.tickGlow * wave(idleT, SCENE.tickGlowMs, seeded(i, 5))),
    grains,
    pose: scenePose(elapsed, eyes),
  };
}

/** A calm standing pose with the arms down, for the pose sheet. */
export function restPose(eyes: EyeOption = "A"): Pose {
  const p = scenePose(0, eyes);
  return { ...p, mouth: 3, mouthW: 0.6, cheek: eyes === "A" ? 0.45 : 0 };
}
