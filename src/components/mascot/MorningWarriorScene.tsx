// MorningWarriorScene.tsx: the Morning Warrior journey picture as a small living scene.
//
// ONE main action, once: the sun clears the dune, the mascot glances at it, then both arms rise
// into a V and it cheers. Then the idle loops: the sky rays turn slowly, sand drifts, the sun's
// ticks glow, and the mascot breathes, sways and blinks.
//
// The picture is a pure function of the scene's elapsed time (pose.ts). React draws the
// structure once; the scene clock writes attributes to the parts. The box never changes size.
import { useCallback, useId, useLayoutEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { Mascot } from "./Mascot";
import { DUNES, FOOTPRINTS, INK, SCENE, SUN_TICKS, type EyeOption } from "./mascotData";
import { STILL_MS, sceneFrame } from "./pose";
import { applyAttrs, collectParts, rowsToD, sceneAttrs } from "./rig";
import { usePrefersReducedMotion, useSceneClock } from "./useSceneClock";

interface MorningWarriorSceneProps {
  /** Width and height in px. The drawing itself is always 400 x 400 units. */
  size?: number;
  /** A: closed happy arcs (the original look). B: open eyes with live pupils. */
  eyes?: EyeOption;
  /** A fixed elapsed time in ms: the scene shows that frame and no clock runs. */
  frozenAt?: number;
  className?: string;
  title?: string;
}

const HALF = SCENE.size / 2;

/** The tinted sky wedges: every other one of `rayCount`, from the ray centre. */
function rayWedges(): string[] {
  const step = 360 / SCENE.rayCount;
  const wedges: string[] = [];
  for (let i = 0; i < SCENE.rayCount; i += 2) {
    const a0 = ((SCENE.rayStart + i * step) * Math.PI) / 180;
    const a1 = ((SCENE.rayStart + (i + 1) * step) * Math.PI) / 180;
    const p = (a: number) =>
      `${(SCENE.rayX + Math.cos(a) * SCENE.rayR).toFixed(1)} ${(SCENE.rayY + Math.sin(a) * SCENE.rayR).toFixed(1)}`;
    wedges.push(`M${SCENE.rayX} ${SCENE.rayY} L${p(a0)} L${p(a1)} Z`);
  }
  return wedges;
}

const RAYS = rayWedges();

export function MorningWarriorScene({
  size = 240,
  eyes = "A",
  frozenAt,
  className,
  title = "Morning Warrior: the mascot cheers as the sun rises over the dunes",
}: MorningWarriorSceneProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (name: string) => `mw${uid}-${name}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const parts = useRef<Map<string, Element>>(new Map());
  const last = useRef<Map<string, string>>(new Map());
  const reduced = usePrefersReducedMotion();

  // What React draws: the frozen frame, the still frame (reduced motion), or the intro's start.
  const firstMs = frozenAt ?? (reduced ? STILL_MS : 0);
  const attrs = useMemo(() => sceneAttrs(sceneFrame(firstMs, eyes), eyes), [firstMs, eyes]);
  const part = (name: string) => ({ "data-part": name, ...attrs[name] });

  const draw = useCallback(
    (elapsedMs: number) => applyAttrs(parts.current, last.current, sceneAttrs(sceneFrame(elapsedMs, eyes), eyes)),
    [eyes],
  );

  // After every React render, find the parts again and forget what was written before.
  useLayoutEffect(() => {
    if (svgRef.current) parts.current = collectParts(svgRef.current);
    last.current.clear();
  });

  const live = useSceneClock({ target: svgRef, frozenAt, stillMs: STILL_MS, onFrame: draw });

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SCENE.size} ${SCENE.size}`}
      width={size}
      height={size}
      role="img"
      aria-label={title}
      data-live={live ? "true" : "false"}
      className={cn("shrink-0", className)}
      style={{ display: "block" }}
    >
      <defs>
        <clipPath id={id("circle")}>
          <circle cx={HALF} cy={HALF} r={HALF} />
        </clipPath>
        <radialGradient id={id("sky")} gradientUnits="userSpaceOnUse" cx={SCENE.rayX} cy={SCENE.rayY} r={230}>
          <stop offset="0" stopColor={INK.skyGlow} />
          <stop offset="1" stopColor={INK.sky} />
        </radialGradient>
        <linearGradient id={id("sun")} x1={0} y1={0} x2={0} y2={1}>
          <stop offset="0" stopColor={INK.sunTop} />
          <stop offset="0.3" stopColor={INK.sunLow} />
          <stop offset="0.5" stopColor={INK.sunEdge} />
        </linearGradient>
        <radialGradient id={id("sunGlow")}>
          <stop offset="0.6" stopColor={INK.tick} stopOpacity={0.2} />
          <stop offset="1" stopColor={INK.tick} stopOpacity={0} />
        </radialGradient>
        {DUNES.filter((dune) => dune.fill2).map((dune) => (
          <linearGradient key={dune.id} id={id(`dune-${dune.id}`)} x1={0} y1={0} x2={0} y2={1}>
            <stop offset="0" stopColor={INK[dune.fill]} />
            <stop offset="0.3" stopColor={INK[dune.fill2 ?? dune.fill]} />
          </linearGradient>
        ))}
      </defs>

      <g clipPath={`url(#${id("circle")})`}>
        <rect width={SCENE.size} height={SCENE.size} fill={`url(#${id("sky")})`} />

        <g {...part("rays")} fill={INK.ray} opacity={0.6}>
          {RAYS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>

        <g {...part("sun")}>
          <circle {...part("sunGlow")} cx={SCENE.sunX} cy={SCENE.sunY} fill={`url(#${id("sunGlow")})`} />
          <g {...part("ticks")} stroke={INK.tick} strokeWidth={SCENE.tickW} strokeLinecap="round">
            {SUN_TICKS.map((angle, i) => {
              const rad = (angle * Math.PI) / 180;
              return (
                <line
                  key={angle}
                  {...part(`tick-${i}`)}
                  x1={SCENE.sunX + Math.cos(rad) * SCENE.tickIn}
                  y1={SCENE.sunY + Math.sin(rad) * SCENE.tickIn}
                />
              );
            })}
          </g>
          <circle cx={SCENE.sunX} cy={SCENE.sunY} r={SCENE.sunR} fill={`url(#${id("sun")})`} />
        </g>

        {DUNES.map((dune) => (
          <path
            key={dune.id}
            d={rowsToD(dune.rows)}
            fill={dune.fill2 ? `url(#${id(`dune-${dune.id}`)})` : INK[dune.fill]}
          />
        ))}

        <g fill={INK.foot} opacity={0.9}>
          {FOOTPRINTS.map((print) => (
            <g key={`${print.x}-${print.y}`} transform={`translate(${print.x} ${print.y}) rotate(${print.angle}) scale(${print.size})`}>
              <ellipse cx={0} cy={0} rx={11} ry={5.5} />
              <ellipse cx={-9} cy={1} rx={5} ry={4} />
              <circle cx={13.5} cy={-5.5} r={2.3} />
              <circle cx={15.5} cy={-1} r={2.1} />
              <circle cx={15} cy={3.4} r={1.9} />
            </g>
          ))}
        </g>

        <g fill={INK.grain}>
          {Array.from({ length: SCENE.grainCount }, (_, i) => (
            <circle key={i} {...part(`grain-${i}`)} />
          ))}
        </g>

        <g transform={`translate(${SCENE.mascotX} ${SCENE.mascotY}) scale(${SCENE.mascotScale})`}>
          <Mascot key={eyes} attrs={attrs} eyes={eyes} idPrefix={`mw${uid}`} />
        </g>
      </g>
    </svg>
  );
}
