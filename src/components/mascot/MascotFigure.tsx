// MascotFigure.tsx: the mascot alone, in one still pose, on a plain circle. No clock.
// It is used by the pose sheet, and it is the shape a mood-driven mascot would take later.
import { useId, useMemo } from "react";
import { Mascot } from "./Mascot";
import { INK, type EyeOption } from "./mascotData";
import type { Pose } from "./pose";
import { mascotAttrs } from "./rig";

interface MascotFigureProps {
  pose: Pose;
  eyes?: EyeOption;
  size?: number;
  /** Where the head centre sits in the 400 x 400 box, and the mascot's scale. */
  x?: number;
  y?: number;
  scale?: number;
  title?: string;
}

export function MascotFigure({ pose, eyes = "A", size = 200, x = 196, y = 150, scale = 0.86, title = "RIZQ mascot" }: MascotFigureProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const attrs = useMemo(() => mascotAttrs(pose, eyes), [pose, eyes]);
  return (
    <svg viewBox="0 0 400 400" width={size} height={size} role="img" aria-label={title} style={{ display: "block" }}>
      <defs>
        <clipPath id={`mf${uid}-circle`}>
          <circle cx={200} cy={200} r={200} />
        </clipPath>
      </defs>
      <g clipPath={`url(#mf${uid}-circle)`}>
        <rect width={400} height={400} fill={INK.skyGlow} />
        <rect y={352} width={400} height={48} fill={INK.duneMid} />
        <g transform={`translate(${x} ${y}) scale(${scale})`}>
          <Mascot key={eyes} attrs={attrs} eyes={eyes} idPrefix={`mf${uid}`} />
        </g>
      </g>
    </svg>
  );
}
