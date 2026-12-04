// preview/main.tsx: a dev-only page to look at the mascot. It is not part of the app.
//
//   (no query)                         the living scene, eye options A and B, at three sizes
//   ?sheet=1                           the still pose sheet (original PNG beside the redraw)
//   ?frame=1&t=3200&eyes=A&size=400    one frozen frame; `window.__mascotSetT(ms)` moves the time
//
// It imports only the mascot files: no auth, no database, no app styles.
/* eslint-disable react-refresh/only-export-components -- a dev entry file, not a component module */
import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MascotFigure } from "../MascotFigure";
import { MorningWarriorScene } from "../MorningWarriorScene";
import type { EyeOption } from "../mascotData";
import { STILL_MS, restPose, scenePose } from "../pose";

declare global {
  interface Window {
    __mascotSetT?: (ms: number) => void;
  }
}

const ORIGINAL = "/images/icons/Morning Warrior.png";
/** The original picture's circle, in its own pixels: centre and radius (measured). */
const ORIGINAL_CIRCLE = { x: 300, y: 292, r: 285 };
/** A moment in the idle loop when the mascot looks at the sun (option B has its eyes open). */
const GLANCE_MS = STILL_MS + 17400;

function Original({ size }: { size: number }) {
  const k = size / (ORIGINAL_CIRCLE.r * 2);
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", position: "relative" }}>
      <img
        src={ORIGINAL}
        alt="Original Morning Warrior picture"
        style={{
          position: "absolute",
          left: -(ORIGINAL_CIRCLE.x - ORIGINAL_CIRCLE.r) * k,
          top: -(ORIGINAL_CIRCLE.y - ORIGINAL_CIRCLE.r) * k,
          width: 602 * k,
          maxWidth: "none",
        }}
      />
    </div>
  );
}

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      {children}
      <figcaption style={{ fontSize: 15, textAlign: "center", maxWidth: 300, lineHeight: 1.3 }}>{label}</figcaption>
    </figure>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 34 }}>
      <h2 style={{ fontSize: 19, margin: "0 0 14px", fontWeight: 600 }}>{title}</h2>
      <div style={{ display: "flex", gap: 26, alignItems: "flex-start", flexWrap: "wrap" }}>{children}</div>
    </section>
  );
}

function Sheet() {
  const big = 300;
  const mid = 186;
  return (
    <div id="shot" style={{ padding: 32, width: 1320, background: "#f5efe7" }}>
      <h1 style={{ fontSize: 26, margin: "0 0 6px" }}>RIZQ mascot: still pose sheet</h1>
      <p style={{ margin: "0 0 26px", fontSize: 15 }}>
        Left: the original PNG. The rest: the redraw as layered vector parts. Frame 0 is the still frame that reduced
        motion shows.
      </p>
      <Row title="1. Frame 0 beside the original">
        <Cell label="Original PNG">
          <Original size={big} />
        </Cell>
        <Cell label="Redraw, eyes A (default): closed happy arcs">
          <MorningWarriorScene size={big} eyes="A" frozenAt={STILL_MS} />
        </Cell>
        <Cell label="Redraw, eyes B: same frame (B squints when it cheers)">
          <MorningWarriorScene size={big} eyes="B" frozenAt={STILL_MS} />
        </Cell>
        <Cell label="Redraw, eyes B: open eyes with live pupils, looking at the sun">
          <MorningWarriorScene size={big} eyes="B" frozenAt={GLANCE_MS} />
        </Cell>
      </Row>
      <Row title="2. Eye options, close up (the owner picks one)">
        <Cell label="A at rest: calm arcs">
          <MascotFigure pose={restPose("A")} eyes="A" size={mid} />
        </Cell>
        <Cell label="A blink: the arc squeezes flat">
          <MascotFigure pose={{ ...restPose("A"), lid: 1 }} eyes="A" size={mid} />
        </Cell>
        <Cell label="A looking at the sun">
          <MascotFigure pose={scenePose(GLANCE_MS, "A")} eyes="A" size={mid} y={210} scale={0.8} />
        </Cell>
        <Cell label="B at rest: open eyes">
          <MascotFigure pose={restPose("B")} eyes="B" size={mid} />
        </Cell>
        <Cell label="B half blink">
          <MascotFigure pose={{ ...restPose("B"), lid: 0.55 }} eyes="B" size={mid} />
        </Cell>
        <Cell label="B looking at the sun">
          <MascotFigure pose={scenePose(GLANCE_MS, "B")} eyes="B" size={mid} y={210} scale={0.8} />
        </Cell>
      </Row>
      <Row title="3. The sizes the app uses (160, 80 and 56 px)">
        {[160, 80, 56].map((size) => (
          <div key={size} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <Cell label={`Original ${size}`}>
              <Original size={size} />
            </Cell>
            <Cell label={`A ${size}`}>
              <MorningWarriorScene size={size} eyes="A" frozenAt={STILL_MS} />
            </Cell>
            <Cell label={`B ${size}`}>
              <MorningWarriorScene size={size} eyes="B" frozenAt={STILL_MS} />
            </Cell>
          </div>
        ))}
      </Row>
    </div>
  );
}

function Frame({ t0, eyes, size }: { t0: number; eyes: EyeOption; size: number }) {
  const [t, setT] = useState(t0);
  useEffect(() => {
    window.__mascotSetT = setT;
    return () => {
      delete window.__mascotSetT;
    };
  }, []);
  return (
    <div id="shot" data-t={t} style={{ width: size, height: size, background: "#f5efe7" }}>
      <MorningWarriorScene size={size} eyes={eyes} frozenAt={t} />
    </div>
  );
}

function Live() {
  const [run, setRun] = useState(0);
  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>RIZQ mascot: Morning Warrior (dev preview)</h1>
      <p style={{ margin: "0 0 16px" }}>
        The intro plays once, then the idle loop runs. Scroll down: the clock stops when a scene is off screen.{" "}
        <button type="button" onClick={() => setRun((n) => n + 1)}>
          Play the intro again
        </button>
      </p>
      <div key={run} style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-end" }}>
        <Cell label="Eyes A (default), 320 px">
          <MorningWarriorScene size={320} eyes="A" />
        </Cell>
        <Cell label="Eyes B, 320 px">
          <MorningWarriorScene size={320} eyes="B" />
        </Cell>
        <Cell label="160 px">
          <MorningWarriorScene size={160} eyes="A" />
        </Cell>
        <Cell label="56 px">
          <MorningWarriorScene size={56} eyes="A" />
        </Cell>
        <Cell label="Original PNG">
          <Original size={320} />
        </Cell>
      </div>
      <div style={{ height: 1600 }} />
      <Cell label="Far down the page: this one only runs while you can see it">
        <MorningWarriorScene size={240} eyes="A" />
      </Cell>
    </div>
  );
}

function App() {
  const query = new URLSearchParams(window.location.search);
  const eyes: EyeOption = query.get("eyes") === "B" ? "B" : "A";
  if (query.has("sheet")) return <Sheet />;
  if (query.has("frame")) {
    return <Frame t0={Number(query.get("t") ?? STILL_MS)} eyes={eyes} size={Number(query.get("size") ?? 400)} />;
  }
  return <Live />;
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
