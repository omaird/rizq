// Mascot.tsx: the RIZQ mascot as layered SVG parts, each on its own group with a pivot.
//
// Back to front: shadow, body (with chin shade, belly and side lines), head (gloss, eyes, mouth),
// then the two arms on top. An arm is an upper arm and a forearm that share one round elbow,
// with a fist at the end. The arms are drawn in two passes (all outlines, then all fills), so
// no joint ever shows a seam.
//
// This component only draws the structure. Every moving value comes in through `attrs`
// (see rig.ts), keyed by `data-part`. The scene clock later writes the same attributes straight
// to the DOM. Ids are prefixed, because SVG ids are global to the page.
import { BODY_LINE, BODY_PATH, BUILD, FIST_LINES, FIST_PATH, INK, type EyeOption } from "./mascotData";
import { rowsToD, type PartAttrs } from "./rig";

interface MascotProps {
  attrs: PartAttrs;
  eyes: EyeOption;
  /** A unique prefix for gradient and clip ids. */
  idPrefix: string;
}

const BODY_D = rowsToD(BODY_PATH);
const BODY_LINE_D = rowsToD(BODY_LINE, false);
const ARM_OUT = BUILD.armW + BUILD.outlineW * 2;
const FIST_D = rowsToD(FIST_PATH);
const FIST_LINES_D = FIST_LINES.map((rows) => rowsToD(rows, false));

export function Mascot({ attrs, eyes, idPrefix }: MascotProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const part = (name: string) => ({ "data-part": name, ...attrs[name] });

  const arm = (name: "armL" | "armR", side: -1 | 1, pass: "o" | "f") => {
    const outline = pass === "o";
    return (
      <g {...part(`${name}-${pass}-upper`)}>
        <line
          x1={0}
          y1={0}
          x2={0}
          y2={BUILD.upper}
          stroke={url(outline ? "armOutline" : "armFill")}
          strokeWidth={outline ? ARM_OUT : BUILD.armW}
          strokeLinecap="round"
        />
        <g {...part(`${name}-${pass}-fore`)}>
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={BUILD.fore}
            stroke={outline ? INK.outline : INK.arm}
            strokeWidth={outline ? ARM_OUT : BUILD.armW}
            strokeLinecap="round"
          />
          <g {...part(`${name}-${pass}-fist`)}>
            {/* The fist is drawn for an inner side of +x; the left arm mirrors it. */}
            <g transform={`scale(${side * BUILD.fistScale} ${BUILD.fistScale})`}>
              <path
                d={FIST_D}
                fill={outline ? INK.outline : INK.fist}
                stroke={outline ? INK.outline : "none"}
                strokeWidth={outline ? BUILD.outlineW * 2 : 0}
                strokeLinejoin="round"
              />
              {!outline && (
                <g fill="none" stroke={INK.outline} strokeWidth={BUILD.outlineW * 0.9} strokeLinecap="round">
                  {FIST_LINES_D.map((d) => (
                    <path key={d} d={d} />
                  ))}
                </g>
              )}
            </g>
          </g>
        </g>
      </g>
    );
  };

  const eyeB = (name: "eyeL" | "eyeR", side: -1 | 1) => {
    const cx = side * BUILD.eyeDX;
    const cy = BUILD.eyeY + 1;
    const w = BUILD.eyeW;
    const h = BUILD.eyeH;
    return (
      <g key={name}>
        <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={w / 2} fill={INK.eyeWhite} />
        <g clipPath={url(`${name}-white`)}>
          <g {...part(`${name}-pupil`)}>
            <rect
              x={cx - BUILD.pupilW / 2}
              y={cy - h / 2 + BUILD.pupilTop}
              width={BUILD.pupilW}
              height={BUILD.pupilH}
              rx={BUILD.pupilW / 2}
              fill={INK.pupil}
            />
            <circle
              cx={cx - BUILD.pupilW * 0.2}
              cy={cy - h / 2 + BUILD.pupilTop + BUILD.shine + 1.6}
              r={BUILD.shine}
              fill={INK.eyeWhite}
            />
          </g>
        </g>
        {/* The skin that slides over the eye: clipped 2 units LARGER than the white, so no ring shows. */}
        <g clipPath={url(`${name}-lidClip`)}>
          <rect {...part(`${name}-lid`)} x={cx - w / 2 - 2} y={cy - h / 2 - 2} width={w + 4} fill={url("faceSkin")} />
          <rect {...part(`${name}-cheek`)} x={cx - w / 2 - 2} width={w + 4} fill={url("faceSkin")} />
          <line
            {...part(`${name}-lash`)}
            x1={cx - w / 2 - 2}
            x2={cx + w / 2 + 2}
            stroke={INK.line}
            strokeWidth={BUILD.arcWidth * 0.6}
          />
        </g>
        <path
          {...part(`${name}-closed`)}
          d={`M${cx - BUILD.arcHalf * 0.8} ${cy} Q${cx} ${cy + 6} ${cx + BUILD.arcHalf * 0.8} ${cy}`}
          fill="none"
          stroke={INK.line}
          strokeWidth={BUILD.arcWidth}
          strokeLinecap="round"
        />
        <path {...part(`${name}-happy`)} fill="none" stroke={INK.line} strokeWidth={BUILD.arcWidth} strokeLinecap="round" />
      </g>
    );
  };

  return (
    <g data-part="mascot">
      <defs>
        <radialGradient id={id("head")} gradientUnits="userSpaceOnUse" cx={0} cy={-75} r={140}>
          <stop offset="0.04" stopColor={INK.skinLight} />
          <stop offset="0.25" stopColor={INK.skin} />
          <stop offset="0.58" stopColor={INK.skinLow} />
          <stop offset="0.78" stopColor={INK.skinDeep} />
          <stop offset="0.92" stopColor={INK.skinEdge} />
        </radialGradient>
        <radialGradient id={id("headRim")} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={BUILD.headR}>
          <stop offset="0.9" stopColor={INK.rim} stopOpacity={0} />
          <stop offset="1" stopColor={INK.rim} stopOpacity={0.55} />
        </radialGradient>
        <radialGradient id={id("faceSkin")} href={`#${id("head")}`} {...part("faceSkin")} />
        <radialGradient id={id("body")} gradientUnits="userSpaceOnUse" cx={70} cy={170} r={190}>
          <stop offset="0.08" stopColor={INK.bodyLight} />
          <stop offset="0.4" stopColor={INK.body} />
          <stop offset="0.63" stopColor={INK.bodyDeep} />
          <stop offset="1" stopColor={INK.bodyShade} />
        </radialGradient>
        <radialGradient id={id("belly")}>
          <stop offset="0" stopColor={INK.belly} stopOpacity={0.7} />
          <stop offset="0.8" stopColor={INK.belly} stopOpacity={0.45} />
          <stop offset="1" stopColor={INK.belly} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={id("chin")}>
          <stop offset="0" stopColor={INK.chin} stopOpacity={0.4} />
          <stop offset="1" stopColor={INK.chin} stopOpacity={0} />
        </radialGradient>
        {/* An arm fades into the body at the shoulder: first the fill appears, then its outline. */}
        <linearGradient id={id("armFill")} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={BUILD.upper}>
          <stop offset="0" stopColor={INK.armRoot} stopOpacity={0} />
          <stop offset={BUILD.rootFill} stopColor={INK.armRoot} />
          <stop offset="1" stopColor={INK.arm} />
        </linearGradient>
        <linearGradient
          id={id("armOutline")}
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={BUILD.upper * BUILD.rootLineFrom}
          x2={0}
          y2={BUILD.upper * BUILD.rootLineTo}
        >
          <stop offset="0" stopColor={INK.outline} stopOpacity={0} />
          <stop offset="1" stopColor={INK.outline} />
        </linearGradient>
        <clipPath id={id("mouthClip")}>
          <path {...part("mouthClip")} />
        </clipPath>
        {eyes === "B" &&
          ([["eyeL", -1], ["eyeR", 1]] as const).map(([name, side]) => {
            const cx = side * BUILD.eyeDX;
            const cy = BUILD.eyeY + 1;
            const w = BUILD.eyeW;
            const h = BUILD.eyeH;
            return (
              <g key={name}>
                <clipPath id={id(`${name}-white`)}>
                  <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={w / 2} />
                </clipPath>
                <clipPath id={id(`${name}-lidClip`)}>
                  <rect x={cx - w / 2 - 1} y={cy - h / 2 - 1} width={w + 2} height={h + 2} rx={w / 2 + 1} />
                </clipPath>
              </g>
            );
          })}
      </defs>

      <ellipse {...part("shadow")} rx={BUILD.shadowW / 2} ry={BUILD.shadowH / 2} fill={INK.shadow} opacity={0.22} />

      <g {...part("rig")}>
        <g {...part("body")}>
          <path d={BODY_D} fill={url("body")} />
          <ellipse cx={BUILD.chinX} cy={BUILD.chinY} rx={BUILD.chinRX} ry={BUILD.chinRY} fill={url("chin")} />
          <ellipse cx={BUILD.bellyX} cy={BUILD.bellyY} rx={BUILD.bellyRX} ry={BUILD.bellyRY} fill={url("belly")} />
          <path d={BODY_LINE_D} fill="none" stroke={INK.outline} strokeWidth={BUILD.outlineW} strokeLinecap="round" />
        </g>

        <g {...part("upper")}>
          <g {...part("head")}>
            <circle r={BUILD.headR} fill={url("head")} />
            <circle r={BUILD.headR} fill={url("headRim")} />
            <g {...part("gloss")} fill={INK.gloss} opacity={0.62}>
              <rect
                x={BUILD.glossX - BUILD.glossLen / 2}
                y={BUILD.glossY - BUILD.glossW / 2}
                width={BUILD.glossLen}
                height={BUILD.glossW}
                rx={BUILD.glossW / 2}
                transform={`rotate(${BUILD.glossAngle} ${BUILD.glossX} ${BUILD.glossY})`}
              />
              <circle cx={BUILD.glossDotX} cy={BUILD.glossDotY} r={BUILD.glossDotR} />
            </g>
            <g {...part("face")}>
              {eyes === "A" ? (
                <g fill="none" stroke={INK.line} strokeWidth={BUILD.arcWidth} strokeLinecap="round">
                  <path {...part("eyeL-arc")} />
                  <path {...part("eyeR-arc")} />
                </g>
              ) : (
                <>
                  {eyeB("eyeL", -1)}
                  {eyeB("eyeR", 1)}
                </>
              )}
              <path
                {...part("mouth")}
                fill={INK.mouth}
                stroke={INK.line}
                strokeWidth={BUILD.mouthLine}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <g clipPath={url("mouthClip")}>
                <ellipse {...part("tongueL")} fill={INK.tongue} />
                <ellipse {...part("tongueR")} fill={INK.tongue} />
              </g>
            </g>
          </g>

          <g>
            {arm("armL", -1, "o")}
            {arm("armR", 1, "o")}
          </g>
          <g>
            {arm("armL", -1, "f")}
            {arm("armR", 1, "f")}
          </g>
        </g>
      </g>
    </g>
  );
}
