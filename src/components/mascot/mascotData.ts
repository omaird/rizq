// mascotData.ts: every number of the mascot rig and of the Morning Warrior scene.
//
// ONE data file, shared with iOS: `RIZQ-iOS/RIZQ/Views/Components/Mascot/MascotData.swift` holds
// the same fields with the same names and values. That file is GENERATED from this one:
//   node docs/design/mascot/tools/gen-swift-data.mjs
// Run it after every change here. "Slower", "smaller" or "less" is a one-line change in this file.
//
// Units: the scene is a 400 x 400 box. The mascot has its own frame: the centre of its head is
// (0, 0) and y grows down. Times are in ms. Angles are in degrees.
// Colours were sampled from the pixels of `public/images/icons/Morning Warrior.png`.
import type { FlowKeys } from "./engine";

/** A path as rows of numbers: 2 = move (first row) or line, 4 = quad (cx cy x y), 6 = cubic. */
export type PathRows = readonly (readonly number[])[];

export const INK = {
  // The mascot.
  outline: "#B06705",
  rim: "#CD8936",
  skinLight: "#FAD182",
  skin: "#EEBB63",
  skinLow: "#E1A54C",
  skinDeep: "#D9993F",
  skinEdge: "#D08F36",
  bodyLight: "#E8B058",
  body: "#DE9F45",
  bodyDeep: "#D4913A",
  bodyShade: "#CC8A30",
  chin: "#C98528",
  belly: "#F0BC66",
  armRoot: "#D9973B",
  arm: "#E3A64D",
  fist: "#E6AB52",
  gloss: "#FCE3B4",
  line: "#4E240A",
  mouth: "#5F2B13",
  tongue: "#D58C6E",
  tongueShade: "#B96D51",
  eyeWhite: "#FFFDF8",
  pupil: "#3A1D0E",
  shadow: "#8F5934",
  // The Morning Warrior scene.
  skyGlow: "#FDF5E6",
  sky: "#F6E6D1",
  ray: "#F0DFC6",
  sunTop: "#FCC01A",
  sunLow: "#F1A920",
  sunEdge: "#E59C22",
  tick: "#FEC82B",
  duneSun: "#EDAE45",
  duneRight: "#FAD796",
  duneRightMid: "#EEC585",
  duneRightLow: "#D4AE76",
  duneFar: "#DDB677",
  duneMid: "#E6C184",
  duneNear: "#BF9056",
  foot: "#98673A",
  grain: "#FFF3D6",
} as const;

export const BUILD = {
  headR: 81,
  // Where the head meets the body (no neck): the head tilts around this point.
  neckX: 6,
  neckY: 70,
  // The hip: the body leans, squashes and breathes around this point.
  hipX: 8,
  hipY: 264,
  // The face: its centre in head units, its built-in tilt, and how far a head turn slides it.
  faceX: 16,
  faceY: -10,
  faceTilt: -5,
  yawSlide: 16,
  glossSlide: 8,
  // Eyes, in face units (the face centre is 0, 0).
  eyeDX: 24,
  eyeY: -19,
  // Option A: the closed happy arc.
  arcHalf: 13.4,
  arcRise: 6.6,
  arcRiseCalm: 4.2,
  arcWidth: 4.4,
  // Option B: a white pill with a live pupil.
  eyeW: 19,
  eyeH: 23,
  pupilW: 13,
  pupilH: 16,
  pupilTop: 4,
  shine: 2.4,
  // Mouth, in face units: the middle of the upper lip, the full width and the rest dip.
  mouthX: 8,
  mouthY: 1,
  mouthW: 60,
  mouthDip: 2,
  mouthLine: 3.4,
  // The gloss on the head, in head units.
  glossX: -49,
  glossY: -43.5,
  glossLen: 38,
  glossW: 10,
  glossAngle: -44,
  glossDotX: -29,
  glossDotY: -59,
  glossDotR: 4.5,
  // Belly patch and chin shade, in mascot units.
  bellyX: 26,
  bellyY: 124,
  bellyRX: 46,
  bellyRY: 42,
  chinX: 6,
  chinY: 86,
  chinRX: 74,
  chinRY: 30,
  // Arms: shoulders (inside the body), two segments that share one round elbow, a fist.
  shoulderLX: -47,
  shoulderLY: 78,
  shoulderRX: 66,
  shoulderRY: 88,
  armW: 35,
  fistScale: 0.9,
  upper: 70,
  fore: 70,
  outlineW: 4.6,
  // The arm fades into the body at the shoulder: its fill appears first, then its outline
  // (each from / to a share of the upper arm's length).
  rootFill: 0.1,
  rootLineFrom: 0.05,
  rootLineTo: 0.22,
  // The shadow on the floor: a thin pill (flat view).
  shadowY: 266,
  shadowW: 230,
  shadowH: 16,
  shadowHeight: 220,
} as const;

/** The body: a bell with a round base, in mascot units. The head covers its top edge. */
export const BODY_PATH: PathRows = [
  [-50, 40],
  [-62, 70, -72, 120, -80, 170],
  [-84, 200, -86, 225, -84, 238],
  [-82, 262, -50, 264],
  [68, 264],
  [100, 262, 101, 238],
  [100, 215, 97, 190, 93, 160],
  [88, 115, 84, 80, 70, 40],
];

/**
 * The fist, in its own frame: (0, 0) is its centre at the end of the forearm, +y points away
 * from the elbow, +x is the inner side (toward the head). The left arm mirrors it.
 */
export const FIST_PATH: PathRows = [
  [-19, -26],
  [-24, -18, -29, -8, -28, 4],
  [-27, 18, -18, 27, -6, 27],
  [0, 27, 3, 25, 4, 21],
  [8, 26, 16, 27, 21, 23],
  [28, 17, 28, 4, 26, -6],
  [24, -16, 21, -22, 19, -26],
];

/** The fist's three finger lines: the notch between thumb and fingers, and two shallow curls. */
export const FIST_LINES: readonly PathRows[] = [
  [[4, 21], [0, 12, 3, 4]],
  [[-13, 5], [-6, -5, 3, 4]],
  [[3, 4], [10, -5, 17, 2]],
];

/** The body's outline: its two sides and base as one open line (the head hides the top). */
export const BODY_LINE: PathRows = [
  [-62, 76],
  [-67, 100, -75, 140, -80, 170],
  [-84, 200, -86, 225, -84, 238],
  [-82, 262, -50, 264],
  [68, 264],
  [100, 262, 101, 238],
  [100, 215, 97, 190, 93, 160],
  [90, 132, 88, 104, 84, 78],
];

export const SCENE = {
  slug: "morning-warrior",
  size: 400,
  // The main action plays once (the intro), then the idle loop runs for ever.
  introMs: 3200,
  periodMs: 24000,
  // Where the mascot's head centre sits in the scene, and its scale.
  mascotX: 206,
  mascotY: 168,
  mascotScale: 1,
  // Sky rays: 12 wedges, every other one tinted. One turn in 48 s.
  rayX: 200,
  rayY: 199,
  rayR: 320,
  rayCount: 12,
  rayStart: -90,
  rayTurnMs: 48000,
  // The sun and its ticks.
  sunX: 365,
  sunY: 254,
  sunR: 32,
  sunDrop: 44,
  tickIn: 43,
  tickOut: 58,
  tickW: 5.4,
  tickGlow: 0.03,
  tickGlowMs: 3000,
  // Sand grains that drift across the dunes.
  grainCount: 6,
  grainTop: 276,
  grainBand: 96,
  grainRise: 14,
} as const;

/** Sun tick angles, in degrees (0 points right, -90 points up). */
export const SUN_TICKS: readonly number[] = [-168, -145, -121, -94, -67, -45];

/** The beats of the intro, in ms. */
export const BEATS = {
  dawn: [0, 1500],
  ticks: [1000, 1900],
  pump: [2000, 2840],
} as const;

/** The dunes, back to front, in scene units. `fill` names an ink; `fill2` makes a top-down blend. */
export const DUNES: readonly { id: string; fill: keyof typeof INK; fill2?: keyof typeof INK; rows: PathRows }[] = [
  { id: "right", fill: "duneSun", fill2: "duneRight", rows: [[270, 264], [330, 252, 400, 257], [400, 400], [270, 400]] },
  { id: "far", fill: "duneFar", rows: [[0, 271], [70, 266, 140, 256], [185, 252, 230, 262], [230, 400], [0, 400]] },
  { id: "rightMid", fill: "duneRightMid", rows: [[270, 300], [340, 292, 400, 316], [400, 400], [270, 400]] },
  { id: "mid", fill: "duneMid", rows: [[0, 296], [90, 300, 160, 322], [230, 334], [230, 400], [0, 400]] },
  { id: "rightLow", fill: "duneRightLow", rows: [[270, 338], [340, 326, 400, 346], [400, 400], [270, 400]] },
  { id: "near", fill: "duneNear", rows: [[40, 400], [100, 352, 230, 338], [230, 400]] },
];

/** Footprints on the far dune: centre, angle of travel (degrees) and size. */
export const FOOTPRINTS: readonly { x: number; y: number; angle: number; size: number }[] = [
  { x: 58, y: 277, angle: -52, size: 1.25 },
  { x: 95, y: 303, angle: -66, size: 1.3 },
];

/**
 * The intro: key poses per channel, read with `flow` (never `track`), so poses flow and never
 * stop dead. The last key of every channel is the still frame: arms up in a V, sun on the horizon.
 * Channels that other parts trail (arms, lean, shift) settle about 150 ms before the end, so
 * the hand-over to the idle loop has no step.
 */
export const ACT: Record<string, FlowKeys> = {
  yaw: [[0, 0], [300, 0], [720, 0.55], [1250, 0.55], [1750, 0.08], [3200, 0]],
  lookX: [[0, 0], [220, 0], [600, 5], [1200, 5], [1620, 0], [3200, 0]],
  lookY: [[0, 0], [220, 0], [600, 1.5], [1200, 1.5], [1620, 0], [3200, 0]],
  headTilt: [[0, 0], [720, 3], [1300, 2], [1950, -4.5], [2550, -2], [3200, -1]],
  lean: [[0, 0], [900, 1], [1300, -1.6], [2000, 1.6], [2600, 0.5], [3080, 0], [3200, 0]],
  shift: [[0, 0], [900, 2], [1500, -2], [2300, 1], [3080, 0], [3200, 0]],
  sy: [[0, 1], [900, 1], [1260, 0.955], [1760, 1.035], [2300, 0.992], [3200, 1]],
  armLA: [[0, 24], [900, 22], [1250, 16], [1900, 149], [2450, 144], [3040, 145], [3200, 145]],
  armLE: [[0, -8], [900, -10], [1300, -24], [1700, -18], [2100, -4], [3200, -8]],
  armRA: [[0, 20], [1000, 19], [1380, 13], [2020, 156], [2550, 150], [3040, 151], [3200, 151]],
  armRE: [[0, 6], [1000, 8], [1420, -20], [1820, -12], [2250, 15], [3200, 12]],
  mouth: [[0, 3], [1450, 3], [1720, 10], [2100, 34], [2600, 30], [3200, 31]],
  mouthW: [[0, 0.6], [1500, 0.6], [2100, 1.03], [3200, 1]],
  cheek: [[0, 0], [1650, 0], [2050, 1], [3200, 1]],
  blinkAt: [[480, 0], [1500, 0]],
};

/**
 * The idle loop's own acting, over one period: a glance at the sun with a head turn (and a
 * blink on the turn), one weight shift from side to side, and the mouth easing as it looks.
 * Every channel starts and ends on the same value, so the loop never jumps.
 */
export const LOOP: Record<string, FlowKeys> = {
  yaw: [[0, 0], [15800, 0], [16500, 0.55], [18300, 0.55], [19000, 0], [24000, 0]],
  lookX: [[0, 0], [15650, 0], [16250, 5], [18200, 5], [18800, 0], [24000, 0]],
  lookY: [[0, 0], [15650, 0], [16250, 1.5], [18200, 1.5], [18800, 0], [24000, 0]],
  shift: [[0, 0], [4800, 0], [6400, 3], [10400, 3], [12200, -3], [19600, -3], [21800, 0], [24000, 0]],
  mouth: [[0, 31], [15600, 31], [16400, 20], [18600, 20], [19400, 31], [24000, 31]],
  // 1 = the happy squint, 0 = eyes open (option B) or a calmer arc (option A).
  cheek: [[0, 1], [15300, 1], [15750, 0], [19400, 0], [19900, 1], [24000, 1]],
  blinkAt: [[2600, 0], [6100, 0], [9300, 0], [9650, 0], [13200, 0], [16150, 0], [19000, 0], [22300, 0]],
  pumpAt: [[7000, 0]],
};

/** The idle layer: small, never off. Every period divides the scene's period, so loops close. */
export const IDLE = {
  breathAmp: 1.5,
  breathMs: 4000,
  armAAmp: 3.5,
  armAMs: 3000,
  armA2Amp: 1.8,
  armA2Ms: 2000,
  armRAAmp: 3,
  armRA2Amp: 2,
  armRA2Ms: 2400,
  armRPhase: 0.45,
  elbowAmp: 4.5,
  elbowMs: 2400,
  elbowRAmp: 4,
  elbowRMs: 3000,
  wristAmp: 5,
  wristMs: 2000,
  headTiltAmp: 2,
  headTiltMs: 6000,
  shiftAmp: 1.5,
  shiftMs: 6000,
  leanAmp: 0.8,
  leanMs: 8000,
  leanPerShift: 0.45,
  yawAmp: 0.05,
  yawMs: 8000,
  mouthAmp: 1.2,
  mouthMs: 4000,
  // Follow-through by delay (never springs).
  headLagMs: 110,
  headCounter: 0.45,
  jointLagMs: 90,
  jointTrail: 0.45,
  wristLagMs: 150,
  wristTrail: 0.5,
  // A blink: close, hold, reopen (reopening is slower than closing).
  blinkClose: 110,
  blinkHold: 40,
  blinkOpen: 190,
  // The fist pump: a small accent on both arms.
  pumpAmp: 6,
  pumpMs: 420,
  pumpWindow: 840,
  pumpRPhase: 0.15,
} as const;

export type EyeOption = "A" | "B";
