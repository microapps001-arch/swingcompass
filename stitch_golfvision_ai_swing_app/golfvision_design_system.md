---
name: "GolfVision Telemetry System"
description: "High-end sports telemetry meets minimalist bento-grid UI for AI golf swing analysis."
---

## Overview

GolfVision is an AI-powered golf swing analysis app built for golfers who want tour-grade computer-vision telemetry without visual clutter. The aesthetic pairs a deep forest charcoal canvas with frosted dark olive bento cards, crisp off-white contrast metric cards, and high-visibility emerald, neon lime, and soft amber telemetry accents. Every screen enforces strict content economy: generous 20px+ margins, at most three primary UI components per viewport, large tabular numerals, and zero dense paragraphs.

## Colors

The palette is anchored in a dark forest charcoal canvas (`#0F1713`) with dark olive glass cards (`#1A2620`) and crisp off-white contrast cards (`#F5F7F6`) for hero metrics. Accents are strictly functional:

- **Emerald (`#10B981`):** Positive metrics, active navigation states, and strength indicators.
- **Lime (`#A3E635`):** Primary CTAs, swing trajectory lines, and AR computer-vision overlays.
- **Amber (`#F59E0B`):** Focus areas and biomechanical metrics to improve.

```yaml
colors:
  primary: "#A3E635"
  on-primary: "#0F1713"
  surface: "#0F1713"
  on-surface: "#F5F7F6"
  on-surface-muted: "#9CA8A1"
  surface-container: "#1A2620"
  on-surface-container: "#F5F7F6"
  surface-container-high: "#22312A"
  on-surface-container-high: "#F5F7F6"
  contrast-card: "#F5F7F6"
  on-contrast-card: "#0F1713"
  on-contrast-card-muted: "#4A5951"
  emerald: "#10B981"
  on-emerald: "#002113"
  emerald-container: "#0F2920"
  on-emerald-container: "#6FFBBE"
  lime: "#A3E635"
  on-lime: "#0F1713"
  amber: "#F59E0B"
  on-amber: "#0F1713"
  amber-container: "#291E0B"
  on-amber-container: "#FCD34D"
  outline: "#2A3A32"
  outline-variant: "#1E2B24"
  error: "#FF5449"
  on-error: "#410002"
```

## Typography

GolfVision pairs **Plus Jakarta Sans** for display metrics and screen titles with **Inter** for UI controls, labels, and conversational coaching. All numeric telemetry (`245y`, `3.0:1`, `142 mph`, `84%`) uses `tabular-nums` so figures align cleanly across cards and states.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.75px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
```

## Layout & Spacing

Mobile-first single-column and 2-column bento grid with generous 20px (`page-margin`) horizontal padding and 16px–24px vertical gaps between bento modules. Floating bottom navigation bars sit 20px above the bottom edge with matching bottom clearance on `<main>` so content never hides behind the dock.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  page-margin: 20px
```

## Elevation & Depth

Depth is achieved through tonal layering (`#0F1713` canvas → `#1A2620` frosted olive cards → `#22312A` interactive pills) paired with subtle 1px hairline borders (`outline`). Frosted surfaces use `backdrop-blur-md` with semi-transparent fills, and primary lime/emerald CTAs carry a soft tinted glow rather than heavy drop shadows.

## Shapes

Generous, modern rounded corners soften the technical telemetry feel: 24px (`xl`) for bento cards and camera dropzones, 16px (`lg`) for nested metric tiles, and full pill (`9999px`) for segmented toggles, filter pills, and primary action buttons.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp and athletic: 120ms ease-out for button presses and pill toggles, 220ms cubic-bezier for card expansions and view transitions. Only `transform`, `opacity`, and color properties animate.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, data-backed, encouraging—like a tour caddie or biomechanics coach.
- **Copy:** Ultra-concise. Single-line drill instructions, crisp metric labels (`Avg Carry`, `Tempo`, `Est. Carry`), and verb-led CTAs (`New Swing Session`, `Analyze 5-Shot Batch`).
- **Numbers:** Tabular figures everywhere (`238y`, `84%`, `3.0:1`, `142 mph`, `+4cm`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
