# MOTION.md: living illustrations in this project

> The `rossark-motion-skill` reads this file first. Part 2 overrides the skill's defaults.
> The skill lives at `~/Projects/Brain/library/upstream/rossark0-rossark-motion-skill/`.

---

## Part 1. The method

**The goal:** anything drawn (a character, a plant, a flame, a street, a logo, a chart) feels alive and calm. Nothing teleports, nothing bounces, nothing shouts.

### Principles
1. **Never teleport:** interpolate everything; never swap drawings.
2. **Calm by default:** strong curves, no bouncy overshoot.
3. **Small amplitudes:** when unsure, halve it.
4. **Arcs and pivots:** each moving part is a layer rotating around its joint (stem base, hinge, neck, hook).
5. **Overlap and follow-through:** tips and trailing parts move later and further; give each part the same wave with a growing phase delay.
6. **Variety without chaos:**
   - repeated items get a seeded phase, speed and size;
   - nothing moves in sync, and there's no random value per frame.
7. **One main action per scene, plus two or three idle loops.** Side things stay quiet.
8. **Opacity only to appear or disappear.**
9. **The layout never moves:** motion lives inside the drawing.
10. **Reduced motion:** loops freeze on a good frame 0, and one-shots show their final frame.
11. **Nothing runs unseen:** pause off screen, when hidden and in the background.
12. **Enough frames:** anything under ~100 ms flickers at 30 fps; render and export at 60 when you can. Blinks close in ~110 ms and reopen in ~190 ms.
13. **Interface rules:**
    - frequency decides how much (often seen = barely moves; rare moments get the delight);
    - every motion has a purpose;
    - shared elements travel, never teleport;
    - interface moves stay under 300 ms;
    - exits are faster than entrances;
    - nothing appears from scale 0;
    - interruptions continue from the current value.

### The engine
- **Clocks:** a loop clock for idle life, a one-shot clock for a scene that tells an action. One per character, group or scene.
- **Tracks:** keyframes `[ms, value, 'out'?]` read with `track(t, keys)`. The last key equals the first. `track` stops at every key, so use it for one move (a blink, a lid). For acting (a chain of poses), use `flow(t, keys)`, which passes through the keys without stopping and never overshoots.
- **Helpers:**
  - `wave` (−1 to 1), for sway and breathing;
  - `loop` (0 to 1), for drift and falling;
  - `bell`, to fade in and out;
  - `seg`, for one beat of a one-shot;
  - `seeded(i)`, for per-item variety.
- **Curves:**
  - travel uses ease-in-out `(0.77, 0, 0.175, 1)`;
  - open and arrive use ease-out `(0.23, 1, 0.32, 1)`;
  - leaving uses ease-in;
  - endless loops are linear.

### Quick recipes
| Subject | Recipe |
|---|---|
| Character | breathing 1–2 units over 3–5 s; a blink every 3–4 s; pupils glide; head tilt 3–6° |
| Waiting to be tapped | a jiggle every ~270 ms: squash 2%, widen 2%, the bulge trading sides |
| Floating figure | rises in from 30% of its height below, drifts 5% down and up, leaves rising |
| Tail, hair, ears | rotation around the root, phase delayed along the chain, 4–10° |
| Plant | sway 1.5–4° around the base over 3–6 s; leaves on seeded phases |
| Cloth, flag | a wave that travels along the length, growing away from the fixed edge |
| Fire | a lean of 2–4° and a 3–6% stretch on two waves of different periods |
| Smoke, steam | rises 8–14 units and fades in and out with `bell` |
| Water | ripples grow and fade; floating things bob 1–2 units and rock 2° |
| Rain, snow | seeded `loop`s; snow sways sideways |
| Sky | clouds drift over 20–60 s with parallax; sun rays take 30–60 s per turn |
| Lights | a glow of 2–5% over 2–4 s; stars twinkle at seeded times |
| Machines | gears turn linearly by ratio; a clock hand steps with ease-out |
| Phone | ±3° bursts, then a pause |
| Icon, logo | plays once on appear, then rests |
| Chart | a one-shot draw-on, with bars staggered 40–80 ms |

### Acting (a whole character)
- **Every channel:** key pose (`flow`) + idle (`wave`s, never off while on stage) + follow-through (the parent read 90–140 ms earlier) + accents (a `wave` inside a `seg` window).
- **Arms:** an upper arm and a forearm share a round elbow; the forearm points at shoulder angle + elbow bend.
- **Head turns:** slide the face toward the turn (eyes 10, nose 13 in a 100-wide head) and the ears the other way. Blink on the turn.
- **Weight:** the hips shift and carry the upper body, and the legs angle to keep the feet under it.
- **Landing:** hover, then fall with gravity and stretch; squash hard (0.8) on contact and keep the volume (`width = 1 / height^0.6`).
- **In the air:** limp feet (toes down, one knee folded, trading slowly). The shadow stays on the floor and scales with the height.
- **Props:** enter from off screen already moving and roll by distance / radius. The eyes follow them. A kick hits at the middle of the swing; the prop leaves as a throw, spinning, with a short squash.
- **Asymmetry:** the arms never mirror each other.
- **Camera:** a view from a little above is a whole build, not a tweak: the head is 40–50% of the height, the torso is short and narrower than the head, the legs are short, the feet are round from above, and the shadow is a wide oval with the feet in its lower half. Keep it in one `build` object. A flat view keeps a thin pill shadow.
- **Framing:** on a phone, as big as the screen allows, with the feet low.

### From a reference video
- Contact sheets at the full frame rate (`tools/sheet.sh`).
- Measure motion with numbers (`tools/track_edges.py`): a 2% jiggle or a 5% float doesn't show to the eye.
- Sample colors from pixels (`tools/sample_colors.py`).
- Go part by part: feet, shadow, hands, head.
- Compare proportions as ratios of one unit (head widths). "Stretched" means a ratio is far off.
- Compare your render with the reference at the same moments.
- Don't publish a copy of someone else's art.

### Performance
- Everything is a function of one clock's time.
- Draw many items in one SVG or `Canvas`.
- Reset repeating animations to 0 before starting, and cancel them on cleanup.
- Declare curves at the top of the module.

### Workflow
1. Read Part 2 and the art file's header comments.
2. List what could live in the drawing.
3. Pick one main action and two or three idle loops.
4. Split the art into layers at their pivots.
5. Put the numbers in tokens.
6. Check frame 0, the final frames and the loop seams. For a character, look at a contact sheet of every 4th frame of your own render.
7. Run the checks.
8. Hand off: what moves, and what hasn't been seen on a real device.

---

## Part 2. This project

Status on 2026-12-03: this is the PROOF only. One rig, one scene (Morning Warrior), web and iOS.
No app screen uses it yet. No PNG was replaced. The owner must approve the look first.

### Where the code is

- **Platforms:** web (React + SVG, one `requestAnimationFrame` clock per scene) and iOS (SwiftUI `Canvas` in one `TimelineView` per scene).
- **Web, all in `src/components/mascot/`:**
  - `engine.ts`: the skill's engine (`track`, `flow`, `seg`, `wave`, `loop`, `bell`, `seeded`), ported from `Motion.swift` with the same names.
  - `mascotData.ts`: THE data file. Colours, build numbers, key poses, idle tokens, the scene.
  - `pose.ts`: pose and scene values as pure functions of the elapsed time.
  - `rig.ts`: a pose turned into SVG attributes per part.
  - `Mascot.tsx`: the layered parts. `MorningWarriorScene.tsx`: the scene. `MascotFigure.tsx`: the mascot alone, still.
  - `useSceneClock.ts`: the clock, reduced motion, off-screen pause.
  - `preview/`: the dev-only preview page.
- **iOS, all in `RIZQ-iOS/RIZQ/Views/Components/Mascot/`:**
  - `Motion.swift`: the skill's `templates/swiftui/Motion.swift`, copied unchanged.
  - `MascotData.swift`: GENERATED from `mascotData.ts`. Never edit it by hand.
  - `MascotPose.swift`, `MascotRig.swift`, `MorningWarriorSceneView.swift`, `MascotSceneClock.swift`: mirrors of the web files.
  - `MascotPreviews.swift`: the `#Preview`s.
- **Tools, in `docs/design/mascot/tools/`:** `gen-swift-data.mjs` (data to Swift), `capture.mjs` (frames at exact times), `check.mjs` (behaviour checks), `vite.preview.config.ts` (dev server with its own cache).
- **Coordinates:** the scene is a 400 x 400 box, clipped to a circle. The mascot's own frame has the head centre at (0, 0), y down. Head radius 81. Neck pivot (6, 70). Hip pivot (8, 264). Shoulders (-47, 78) and (66, 88).
- **Scene time:** `elapsed < introMs` plays the intro (3200 ms). After that the idle loop runs (24000 ms). The still frame is `elapsed = introMs`.
- **Existing animated pieces:** `src/components/illustrations/DawnIllustration.tsx` is unused. Do not copy its `Math.random()` variety, its one Framer loop per element, or its global SVG ids.

### The one exception to "Framer Motion for all animations"

Scenes use the scene clock, not Framer Motion. Reason: one loop per scene, no React render per frame, and the same math as iOS. Framer Motion stays for interface moves.

### The owner's rules

- 2026-12-03: "the app is very still". The characters should move.
- 2026-12-03: decided direction: redraw the mascot once as layered vector parts with pivots, drive it from one clock, make each journey picture a small living scene with ONE main action and two or three idle loops.
- 2026-12-03: build the proof first. Do not replace any PNG and do not edit `JourneyCard`, `JourneyIconView` or any screen until the owner approves the look.
- The art must be our own redraw of this project's own mascot. Copy no outside character.
- **Gate 1 passed, 2026-12-03:** the owner approved the redrawn mascot and chose **eyes A** ("Yes, eyes A"). Eyes A stays the default. Eyes B stays in the code behind the prop, unused.
- **Gate 2 (the motion on a phone): NOT ANSWERED YET.**

### Eye options (the owner picks one)

- **A (default):** closed happy arcs, as in the original art. A blink is a squeeze: the arc goes flat for a moment. A glance slides the arcs a little.
- **B:** open eyes: a white pill with a pupil that slides, a lid from above, a cheek from below. It squints into the same arcs when it cheers, so frame 0 is the same picture as A.

### Rig limits

- No feet are drawn. The body is a bell with a round base, cropped by the scene's circle.
- The hands are fists only. Open mittens (dua hands, holding a prop) are not drawn yet.
- Front view only. The three-quarter view and the seated or kneeling lower body are not built.
- A head turn is a 2.5D slide of the face (16 units) and the gloss (8 units the other way). The outline does not move.
- An arm fades into the body at the shoulder (fill first, then outline). An arm pulled far across the chest will look soft at its root.
- The redraw is flat vector shading. The original has a soft painted grain that is not copied.

### Morning Warrior: what moves

- **Main action (once, 3200 ms):** the sun rises from behind the dune (0 to 1500), the mascot glances at it with a blink on the turn (300 to 1250), dips, then both arms rise into the V and the mouth opens (1250 to 2100), with a small fist pump (2000 to 2840).
- **Idle loops (24 s):** sky rays turn (one turn in 48 s); six sand grains drift on seeded phases; the sun's ticks and glow breathe 3% over 3 s.
- **The mascot's own life (not counted as scene loops):** breathing, arm, elbow and wrist sway (left and right differ), weight drift, head tilt, eight blinks, one glance at the sun per loop with a head turn and a blink, one weight shift from side to side, one small fist pump.
- **Left still on purpose:** dunes, footprints, the sun's position after the intro.

### The "alive" checklist (skill section 5), for this scene

Frames refer to `docs/design/mascot/contact-sheet-web-intro.png` (every 4th frame at 30 fps, 133 ms apart, 8 per row) and `contact-sheet-web-loop.png` (one frame every 800 ms).

- [x] Nothing is frozen while on screen. Every channel carries a wave; `check.mjs` reads two different arm transforms 700 ms apart.
- [x] No moment where every part stops at once. The idle periods are 2000, 2400, 3000, 4000, 6000 and 8000 ms.
- [x] The head and the outer parts of the limbs arrive after the body. Head counter-motion reads the lean 110 ms earlier; forearm 90 ms; fist 150 ms. Intro frames 11 to 15.
- [x] Left and right do not mirror. Different key angles (145 and 151), periods and phases.
- [x] The weight moves from one side to the other. Loop: +3 units at 6.4 s, -3 units at 12.2 s.
- [x] The head turns at least once and blinks on the turn. Intro at 480 ms; loop at 16150 ms.
- [ ] Landings squash and keep the volume. Not applicable: this scene has no jump. The dip before the cheer does keep volume (`sx = 1 / sy^0.6`).
- [ ] Hanging feet, shadow changes with height. Not applicable: no feet, and the body never leaves the ground here. The shadow part exists and scales with `lift`.
- [ ] Props enter from off screen and the eyes follow. Partly: the sun enters from behind the dune already moving and the mascot looks at it. No held prop.

### How changes are checked

- Web type check, lint, build: `npx tsc --noEmit -p tsconfig.app.json`, `npm run lint`, `npm run build`. Root `npx tsc --noEmit` checks nothing here (`files: []`).
- Preview: `npx vite --config docs/design/mascot/tools/vite.preview.config.ts --port 8097 --strictPort`, then open `http://localhost:8097/src/components/mascot/preview/index.html`. Add `?sheet=1` for the pose sheet. It is a separate HTML entry, so it is not in the production build.
- That config gives the dev server its own dependency cache. Plain `npm run dev` also serves the page, but in a git worktree that shares `node_modules` it loaded two copies of React.
- Behaviour: `node docs/design/mascot/tools/check.mjs` (motion, reduced motion, off-screen pause, loop seam).
- After any change to `mascotData.ts`: `node docs/design/mascot/tools/gen-swift-data.mjs`.
- iOS: the `#Preview`s in `MascotPreviews.swift` (they need the app target to build, see the known problem below). Offline frames: compile the Mascot Swift files with a small `@main` render file for macOS (`ImageRenderer`), as the skill's `demo/render.swift` does.
- Known problem on 2026-12-03, before this work: the iOS app does not build on Xcode 27.2. The pinned TCA 1.25.5 fails in its own code (`NavigationStack+Observation.swift:149`).

### Upstream code and licence

`Motion.swift` is a copy and `engine.ts` is a port of the engine in `rossark-motion-skill`, MIT License, Copyright (c) 2026 rossark0. Keep this notice with those two files. The mascot art, the poses and the scene are this project's own.

### Cut from the plan for this proof

The size tiers and the 30 fps cap for cards; the generic scene language (the scene is code plus data); the Vitest, XCTest and Playwright suites (there is `check.mjs` and a manual web and Swift number comparison instead); the three-quarter view; open mittens; the 5 x 3 pose sheet.

### Not seen on a real device yet

- Everything. The web scene was seen in headless Chromium only.
- iOS: only the pure `Canvas` was rendered, offline on macOS with `ImageRenderer`. `MascotSceneClock` (pause off screen, Reduce Motion, resume) has never run. No `#Preview`, no simulator, no phone.
