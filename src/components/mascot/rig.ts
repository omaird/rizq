// rig.ts: turns a pose into SVG attributes, part by part.
//
// Each moving part of the drawing is a group (or one shape) with a `data-part` name. This file
// says, for one pose, which attributes each part gets: a `transform` around its pivot, or a path
// `d` for the eyes and the mouth. React writes them once on the first render; after that the
// scene clock writes them straight to the DOM, with no React render per frame.
import { BUILD, SCENE, SUN_TICKS, type EyeOption, type PathRows } from "./mascotData";
import type { Pose, SceneFrame } from "./pose";

export type PartAttrs = Record<string, Record<string, string>>;

/** Two decimals are plenty for a 400-unit drawing and keep the attribute strings short. */
const n = (v: number) => String(Math.round(v * 100) / 100);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Rows of numbers → an SVG path: 2 = move (first) or line, 4 = quad, 6 = cubic. */
export function rowsToD(rows: PathRows, close = true): string {
  const parts = rows.map((r, i) => {
    if (r.length === 2) return `${i === 0 ? "M" : "L"}${r[0]} ${r[1]}`;
    if (r.length === 4) return `Q${r[0]} ${r[1]} ${r[2]} ${r[3]}`;
    return `C${r[0]} ${r[1]} ${r[2]} ${r[3]} ${r[4]} ${r[5]}`;
  });
  return parts.join(" ") + (close ? " Z" : "");
}

/** The happy arc of one eye, in face units. `lid` squeezes it flat (the blink of option A). */
export function eyeArcD(side: -1 | 1, pose: Pose, slide: number): string {
  const cx = side * BUILD.eyeDX + pose.lookX * slide;
  const y = BUILD.eyeY + 3 + 2 * pose.lid + pose.lookY * slide;
  const rise = lerp(BUILD.arcRiseCalm, BUILD.arcRise, pose.cheek) * (1 - 0.72 * pose.lid);
  return `M${n(cx - BUILD.arcHalf)} ${n(y)} Q${n(cx)} ${n(y - 2 * rise)} ${n(cx + BUILD.arcHalf)} ${n(y)}`;
}

/** The mouth, in face units: a smile line that opens into a D. It never fully closes. */
export function mouthShape(pose: Pose) {
  const half = (BUILD.mouthW * pose.mouthW) / 2;
  const x0 = BUILD.mouthX - half;
  const x1 = BUILD.mouthX + half;
  const y = BUILD.mouthY;
  const depth = pose.mouth;
  // A closed mouth curves more (a smile); an open one has a flatter upper lip.
  const dip = BUILD.mouthDip + 3 * (1 - clamp01(depth / 20));
  const bottom = y + dip + depth;
  const d =
    `M${n(x0)} ${n(y)} Q${n(BUILD.mouthX)} ${n(y + 2 * dip)} ${n(x1)} ${n(y)} ` +
    `Q${n(x1 + 2)} ${n(bottom)} ${n(BUILD.mouthX)} ${n(bottom)} ` +
    `Q${n(x0 - 2)} ${n(bottom)} ${n(x0)} ${n(y)} Z`;
  const rx = Math.min(depth * 0.55, half * 0.6);
  const ry = rx * 0.62;
  return { d, tongueX: BUILD.mouthX + 1, tongueY: bottom - ry * 0.45, rx, ry };
}

function armAttrs(out: PartAttrs, name: "armL" | "armR", side: -1 | 1, arm: Pose["armL"]) {
  const sx = side < 0 ? BUILD.shoulderLX : BUILD.shoulderRX;
  const sy = side < 0 ? BUILD.shoulderLY : BUILD.shoulderRY;
  // A capsule is drawn hanging down. Turning it by -side * a swings it outward and up.
  const upper = `translate(${sx} ${sy}) rotate(${n(-side * arm.a)})`;
  const fore = `translate(0 ${BUILD.upper}) rotate(${n(-side * arm.e)})`;
  const fist = `translate(0 ${BUILD.fore}) rotate(${n(-side * arm.wrist)})`;
  // The outline pass and the fill pass share the same transforms, so joints have no seams.
  for (const pass of ["o", "f"]) {
    out[`${name}-${pass}-upper`] = { transform: upper };
    out[`${name}-${pass}-fore`] = { transform: fore };
    out[`${name}-${pass}-fist`] = { transform: fist };
  }
}

/** Every attribute of the mascot for one pose. */
export function mascotAttrs(pose: Pose, eyes: EyeOption): PartAttrs {
  const out: PartAttrs = {};
  const sx = 1 / Math.pow(pose.sy, 0.6); // keep the volume when the height changes
  const rise = (BUILD.hipY - BUILD.neckY) * (pose.sy - 1);
  const shadow = Math.max(0.2, 1 - pose.lift / BUILD.shadowHeight);

  out.shadow = { transform: `translate(${BUILD.hipX} ${BUILD.shadowY}) scale(${n(shadow)})` };
  out.rig = {
    transform: `translate(${n(pose.shift)} ${n(-pose.lift)}) rotate(${n(pose.lean)} ${BUILD.hipX} ${BUILD.hipY})`,
  };
  out.body = {
    transform: `translate(${BUILD.hipX} ${BUILD.hipY}) scale(${n(sx)} ${n(pose.sy)}) translate(${-BUILD.hipX} ${-BUILD.hipY})`,
  };
  out.upper = { transform: `translate(0 ${n(-rise)})` };
  out.head = { transform: `rotate(${n(pose.headTilt)} ${BUILD.neckX} ${BUILD.neckY})` };
  out.gloss = { transform: `translate(${n(-pose.yaw * BUILD.glossSlide)} 0)` };

  const faceX = BUILD.faceX + pose.yaw * BUILD.yawSlide;
  out.face = { transform: `translate(${n(faceX)} ${BUILD.faceY}) rotate(${BUILD.faceTilt})` };
  // The head's skin gradient, seen from inside the face group (for the lids of option B).
  out.faceSkin = { gradientTransform: `rotate(${-BUILD.faceTilt}) translate(${n(-faceX)} ${-BUILD.faceY})` };

  if (eyes === "A") {
    out["eyeL-arc"] = { d: eyeArcD(-1, pose, 0.35) };
    out["eyeR-arc"] = { d: eyeArcD(1, pose, 0.35) };
  } else {
    const h = BUILD.eyeH;
    const lidH = h + 4;
    const cy = BUILD.eyeY + 1;
    const top = cy - h / 2 - 2;
    const lashOn = clamp01(pose.lid / 0.06) * clamp01((0.95 - pose.lid) / 0.08);
    const closedOn = clamp01((pose.lid - 0.88) / 0.12);
    const happyOn = clamp01((pose.cheek - 0.86) / 0.14);
    const happy: Pose = { ...pose, lid: 0, cheek: 1 };
    for (const [name, side] of [["eyeL", -1], ["eyeR", 1]] as const) {
      const lashY = top + pose.lid * lidH;
      out[`${name}-pupil`] = { transform: `translate(${n(pose.lookX)} ${n(pose.lookY)})` };
      out[`${name}-lid`] = { height: n(pose.lid * lidH) };
      out[`${name}-cheek`] = { y: n(cy + h / 2 + 2 - pose.cheek * lidH), height: n(pose.cheek * lidH) };
      out[`${name}-lash`] = { y1: n(lashY), y2: n(lashY), opacity: n(lashOn) };
      out[`${name}-closed`] = { opacity: n(closedOn * (1 - happyOn)) };
      out[`${name}-happy`] = { d: eyeArcD(side, happy, 0), opacity: n(happyOn) };
    }
  }

  const m = mouthShape(pose);
  out.mouth = { d: m.d };
  out.mouthClip = { d: m.d };
  // The tongue is two lobes that overlap, so its top edge dips in the middle.
  out.tongueL = { cx: n(m.tongueX - m.rx * 0.42), cy: n(m.tongueY), rx: n(m.rx * 0.7), ry: n(m.ry) };
  out.tongueR = { cx: n(m.tongueX + m.rx * 0.42), cy: n(m.tongueY + m.ry * 0.08), rx: n(m.rx * 0.7), ry: n(m.ry) };

  armAttrs(out, "armL", -1, pose.armL);
  armAttrs(out, "armR", 1, pose.armR);
  return out;
}

/** Every attribute of the Morning Warrior scene for one frame (the mascot's included). */
export function sceneAttrs(frame: SceneFrame, eyes: EyeOption): PartAttrs {
  const out = mascotAttrs(frame.pose, eyes);
  out.rays = { transform: `rotate(${n(frame.rayRot)} ${SCENE.rayX} ${SCENE.rayY})` };
  out.sun = { transform: `translate(0 ${n(frame.sunDy)})` };
  out.sunGlow = { r: n(SCENE.sunR * 1.5 * frame.sunGlow) };
  out.ticks = { opacity: n(frame.tickOn) };
  SUN_TICKS.forEach((angle, i) => {
    const rad = (angle * Math.PI) / 180;
    const outer = SCENE.tickIn + (SCENE.tickOut - SCENE.tickIn) * (frame.tickScale[i] + (frame.tickOn - 1) * 0.5);
    out[`tick-${i}`] = {
      x2: n(SCENE.sunX + Math.cos(rad) * outer),
      y2: n(SCENE.sunY + Math.sin(rad) * outer),
    };
  });
  frame.grains.forEach((g, i) => {
    out[`grain-${i}`] = { cx: n(g.x), cy: n(g.y), r: n(g.r), opacity: n(g.opacity) };
  });
  return out;
}

/** Writes attributes to the parts under `root`, skipping the ones that did not change. */
export function applyAttrs(parts: Map<string, Element>, last: Map<string, string>, attrs: PartAttrs) {
  for (const name in attrs) {
    const el = parts.get(name);
    if (!el) continue;
    const set = attrs[name];
    for (const attr in set) {
      const cacheKey = name + "|" + attr;
      const value = set[attr];
      if (last.get(cacheKey) !== value) {
        el.setAttribute(attr, value);
        last.set(cacheKey, value);
      }
    }
  }
}

/** Finds every named part under a root element. */
export function collectParts(root: Element): Map<string, Element> {
  const parts = new Map<string, Element>();
  root.querySelectorAll("[data-part]").forEach((el) => {
    parts.set(el.getAttribute("data-part") ?? "", el);
  });
  return parts;
}
