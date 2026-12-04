# Mascot proof: files for the owner to review

Date: 2026-12-03. Scope: the redrawn mascot and ONE scene (Morning Warrior), on web and iOS.
Nothing in the app uses it yet. No PNG was replaced.

## Look at these, in this order

| File | What it shows |
|---|---|
| `frame0-compare.png` | The original PNG, the web redraw and the iOS redraw, side by side, at frame 0 |
| `pose-sheet.png` | The still pose sheet: original beside the redraw, eye options A and B, and the small sizes |
| `morning-warrior-web.mp4` | The web scene: the intro, then one full idle loop (27 s) |
| `morning-warrior-web.gif` | The first 9 s of the same, small |
| `morning-warrior-ios.mp4` | The iOS scene, rendered offline from the SwiftUI code |
| `eyes-b-glance-web.mp4` | Eye option B: it opens its eyes, looks at the sun, blinks and squints again |
| `contact-sheet-web-intro.png` | Every 4th frame of the intro (web) |
| `contact-sheet-web-loop.png` | One frame every 0.8 s of the idle loop (web) |
| `contact-sheet-ios-intro.png` | Every 4th frame of the intro (iOS) |

## Two decisions for the owner

1. **Is this the mascot?** If not, say what is off (shape, colour, face, fists).
2. **Eyes A or B?**
   - A (default): closed happy arcs, as in the original art. It blinks by squeezing the arc flat.
   - B: open eyes with pupils that look around. It squints into the same arcs when it cheers.

## See it move yourself

Run this from the checkout that has this branch:

```bash
npx vite --config docs/design/mascot/tools/vite.preview.config.ts --port 8097 --strictPort
```

Then open `http://localhost:8097/src/components/mascot/preview/index.html`.
Add `?sheet=1` for the pose sheet. This page is dev-only and is not in the production build.

On iOS, watch `morning-warrior-ios.mp4`. The Xcode previews in
`RIZQ-iOS/RIZQ/Views/Components/Mascot/MascotPreviews.swift` need the app to build, and on
2026-12-03 it does not build on Xcode 27.2 (the pinned TCA 1.25.5 fails in its own code).

## How close is the redraw

Close in build, pose, colours and layout. Different in finish:

- The original is a soft painting with grain and airbrushed shading. The redraw is clean vector shapes with smooth gradients.
- The fists and the footprints are simpler shapes than the original's.
- The dunes are simpler bands.
- The tongue and the gloss are simpler.

The notes for developers are in `src/components/mascot/MOTION.md`.
