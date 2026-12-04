// engine.ts: the motion engine for living illustrations on the web.
//
// A port of the rossark-motion-skill engine (templates/swiftui/Motion.swift), function for
// function, with the same names and argument order so the two files read side by side.
// Everything that moves reads a clock's time `t` (ms) and computes its value from keyframe
// tracks and a few shaping helpers. Nothing here touches the DOM.
import { cubicBezier } from "framer-motion";

// MARK: - Curves

/** Things that travel (gaze, sway, a head turning, a lid closing): a strong ease-in-out. */
export const easeInOut = cubicBezier(0.77, 0, 0.175, 1);
/** Things that open or arrive (a mouth, a lid reopening, a prop appearing): a strong ease-out. */
export const easeOut = cubicBezier(0.23, 1, 0.32, 1);

// MARK: - Tracks and shaping

/** A keyframe: time (ms), value, and "out" when the segment ARRIVING here eases out. */
export type Key = readonly [ms: number, value: number, ease?: "out"];
export type Keys = readonly Key[];

/** The value of a track at time `t` (ms). The last key should equal the first, so loops never jump. */
export function track(t: number, keys: Keys): number {
  if (keys.length === 0) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k1 = keys[i];
    if (t <= k1[0]) {
      const k0 = keys[i - 1];
      const span = k1[0] - k0[0];
      const p = span > 0 ? (t - k0[0]) / span : 1;
      const e = (k1[2] === "out" ? easeOut : easeInOut)(p);
      return k0[1] + (k1[1] - k0[1]) * e;
    }
  }
  return keys[keys.length - 1][1];
}

/** Key poses for `flow`: [ms, value], sorted by time. */
export type FlowKeys = readonly (readonly [ms: number, value: number])[];

/**
 * A smooth track through key poses, for acting (a body, arms, a head turn). `track` stops at
 * every key, which reads as a robot in a chain of poses. `flow` passes through the keys with a
 * continuous speed and never overshoots one (a monotone cubic). Repeat a value to hold.
 */
export function flow(t: number, k: FlowKeys): number {
  const n = k.length;
  if (t <= k[0][0]) return k[0][1];
  if (t >= k[n - 1][0]) return k[n - 1][1];
  let i = 0;
  while (k[i + 1][0] < t) i += 1;
  const slope = (j: number) => (k[j + 1][1] - k[j][1]) / (k[j + 1][0] - k[j][0]);
  const tangent = (j: number) => {
    if (j <= 0 || j >= n - 1) return 0;
    const a = slope(j - 1);
    const b = slope(j);
    if (a * b <= 0) return 0;
    const h0 = k[j][0] - k[j - 1][0];
    const h1 = k[j + 1][0] - k[j][0];
    const w0 = 2 * h1 + h0;
    const w1 = h1 + 2 * h0;
    return (w0 + w1) / (w0 / a + w1 / b);
  };
  const h = k[i + 1][0] - k[i][0];
  const s = (t - k[i][0]) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * k[i][1] +
    (s3 - 2 * s2 + s) * h * tangent(i) +
    (-2 * s3 + 3 * s2) * k[i + 1][1] +
    (s3 - s2) * h * tangent(i + 1)
  );
}

/** 0 → 1 inside the window [a, b] of a clock (eased), 0 before it, 1 after. One beat of a scene. */
export function seg(t: number, a: number, b: number, useEaseOut = true): number {
  if (t <= a) return 0;
  if (t >= b) return 1;
  const p = (t - a) / (b - a);
  return (useEaseOut ? easeOut : easeInOut)(p);
}

/** A smooth back-and-forth from -1 to 1. `phase` (0 to 1) offsets one item from the next. */
export function wave(t: number, period: number, phase = 0): number {
  return Math.sin((t / period + phase) * Math.PI * 2);
}

/** Progress through a loop, 0 to 1, with a phase (for drifting or falling items). */
export function loop(t: number, period: number, phase = 0): number {
  const p = (t / period + phase) % 1;
  return p < 0 ? p + 1 : p;
}

/** 0 at both ends of a loop and 1 in the middle: fade in and out (steam, sparkles, ripples). */
export function bell(p: number): number {
  return Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
}

/** A stable pseudo-random number in [0, 1) for item `i`: variety that is the same every frame. */
export function seeded(i: number, salt = 0): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
