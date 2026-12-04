# Sand glass: foundation slice

First slice of the warm glass plan. It covers the glass foundation, the bottom
navigation and bottom sheets on web, and the tab bar and sheets on iOS.

## Rules

- Glass is for floating chrome only: navigation, sheets. Never dua cards or Arabic text.
- Text on glass is `text-foreground` or `text-glass-ink` (web), `Color.rizqText` or
  `Color.glassInkAccent` (iOS). No muted or sand text on glass.
- At most 3 blurred layers on screen at 375px. Chips and scrims have no blur.
- Never dark-neutral or blue glass. Dark theme glass is warm mocha.

## Web

| Thing | Where |
|---|---|
| Tokens (`--glass-*`, `--scrim`, `--dawn-*`) | `src/index.css`, `:root` and `.dark` |
| Classes `glass-sand`, `glass-sand-strong`, `glass-sand-chip`, `glass-scrim` | `src/index.css`, `@layer components` |
| `text-glass-ink` colour, `dawn-drift-*` animations | `tailwind.config.ts` |
| `DawnBackdrop`, `GlassSheet`, `GlassSheetContent` | `src/components/glass/` |

Fallbacks: the blur classes are solid by default. They turn translucent only inside
`@supports (backdrop-filter)`. They turn solid again under
`prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and
`<html data-glass="off">`. Under reduced motion the dawn blobs do not move.

Backdrop mount: `BottomNav` renders `<DawnBackdrop pattern={false} />`. The backdrop
portals to one host element at the start of `<body>`, so it paints above the flat page
fill and below page content. Pages with the nav need no edit. `JourneysPage` and
`JourneyDetailPage` have no nav, so they mount `<DawnBackdrop />` directly.

### Measured at 375 x 812 (Chrome)

| Screen | Blurred layers |
|---|---|
| Home | 1 (nav) |
| Library with Add to Adkhar sheet open | 2 (nav, sheet) |
| Daily Adkhar with Quick Practice sheet open | 2 (nav, sheet) |
| Any screen with `data-glass="off"` | 0, nav background alpha 0.97 |
| Any screen with `prefers-contrast: more` | 0 |

Reduced motion: all three blobs report `animation-name: none`.

### Contrast (WCAG ratio, 4.5 is the AA minimum)

Computed by compositing the glass tint at its alpha over a solid worst-case colour.
The glass has a top tint and a warmer bottom tint; the lower ratio of the two is shown.
Real content behind the glass is blurred, so real ratios are higher.

| Light: behind the glass | nav foreground | nav glass-ink | nav foreground/80 | sheet foreground | sheet glass-ink |
|---|---|---|---|---|---|
| cream background | 11.91 | 7.19 | 6.58 | 10.94 | 6.61 |
| sand blob `#D4A574` | 10.13 | 6.12 | 5.90 | 10.11 | 6.10 |
| sand-deep `#A67C52` | 9.20 | 5.56 | 5.53 | 9.66 | 5.83 |
| mocha text `#6B4423` | 8.04 | 4.85 | 5.04 | 9.07 | 5.48 |
| foreground text | 7.49 | 4.52 | 4.80 | 8.78 | 5.30 |

| Dark: behind the glass | nav foreground | nav glass-ink | nav foreground/80 | sheet foreground | sheet glass-ink |
|---|---|---|---|---|---|
| dark background | 12.31 | 8.37 | 8.42 | 12.18 | 8.28 |
| dawn sand | 10.04 | 6.82 | 7.07 | 11.07 | 7.52 |
| dawn gold | 9.36 | 6.37 | 6.65 | 10.72 | 7.29 |
| gold primary | 8.31 | 5.65 | 6.00 | 10.15 | 6.90 |
| light text | 6.96 | 4.73 | 5.15 | 9.35 | 6.36 |

Two changes from the plan came out of these numbers:

- Light `--glass-alpha` is 0.76, not 0.72. At 0.72 mocha text fell to 4.16 over the darkest backdrop.
- Dark `--accent` cannot reach 4.5 on glass (3.3 over the dawn blobs). `--glass-ink-accent`
  is a lighter gold in dark and plain mocha in light.

## iOS

| Thing | Where |
|---|---|
| `glassSurface(_:in:tint:interactive:)`, `rizqSheetChrome()`, `GlassSurfaceGroup`, `glassForceFallback`, `Color.glassInkAccent` | `RIZQ-iOS/RIZQKit/Design/GlassSurface.swift` |
| `DawnLightBackdrop`, `dawnBackdropAnimated` | `RIZQ-iOS/RIZQKit/Design/DawnLightBackdrop.swift` |
| Page hook | `rizqPageBackground()` in `Spacing.swift` |

Paths: iOS 26 and later use native `glassEffect` inside `GlassEffectContainer`.
iOS 17 to 25 use a material plus cream tint plus rim. Reduce Transparency gives a solid card.
The API names were checked against the iOS 27.2 SDK interface files in Xcode 27.2:
`glassEffect(_:in:)`, `Glass.regular`, `Glass.tint(_:)`, `Glass.interactive(_:)`,
`GlassEffectContainer(spacing:content:)`, all iOS 26.0+.

## Screenshots

- `web-before-*` and `web-after-*`: 375 x 812, light theme unless the name says dark.
- `ios-before-*` and `ios-after-*`: iPhone 17 simulator, iOS 27.2.
- `ios-after-fallback-*`: the iOS 17 to 25 material path, forced on iOS 27.2 with `glassForceFallback`.
