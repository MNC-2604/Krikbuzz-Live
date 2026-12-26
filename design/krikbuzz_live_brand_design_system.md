---
name: "Krikbuzz Live — Brand Design System"
description: "A unified dual-theme (Light + Dark) broadcast-grade cricket analytics design system anchored in Royal Blue (#2447E8 / #4169FF) and Vibrant Orange (#FF7138)."
---

## Overview

Krikbuzz Live is a next-generation live cricket platform built for fans who expect international sports broadcasting authority, fintech-grade telemetry, and native-app polish across both **Light Mode** and **Dark Mode**.

Users can switch seamlessly between **Light**, **Dark**, and **System Default** from the top navigation quick toggle or Settings, with preferences persisted in `localStorage` (`krikbuzz-theme`). Both themes share the exact same layout, typography, and **Royal Blue + Vibrant Orange** brand identity:
- **Light Mode** pairs crisp `#F5F7FC` grounds and `#FFFFFF` cards with `#2447E8` Royal Blue and `#FF7138` Vibrant Orange.
- **Dark Mode** pairs deep `#080B14` / `#0E1422` grounds and `#151E30` / `#1C2940` cards with `#4169FF` Royal Blue and `#FF7138` Vibrant Orange.

### Do's and Don'ts

- **Do** use semantic dual-mode classes (`bg-light-surface dark:bg-dark-surface`, `bg-light-surface-card dark:bg-dark-surface-card`, `text-light-on-surface dark:text-dark-on-surface`) and CSS custom properties for SVG charts so every component adapts instantly between Light and Dark themes.
- **Do** use Royal Blue (`primary`, `deep-blue`) for brand identity, active navigation, and primary analytical series.
- **Do** use Vibrant Orange (`secondary`, `soft-orange`) to highlight live match moments, boundary/wicket events, and primary conversion actions.
- **Do** apply `tabular-nums` to all scores, overs, strike rates, run rates, and leaderboard figures.
- **Don't** hardcode light-only or dark-only hex colors in screens, charts, or components.
- **Don't** use purple, violet, or neon green anywhere in UI chrome or charts.

## Colors

Dual-mode semantic palettes with WCAG AA contrast compliance in both Light and Dark themes:

```yaml
colors:
  light:
    surface: "#F5F7FC"
    surface-secondary: "#FFFFFF"
    surface-card: "#FFFFFF"
    surface-elevated: "#F0F4FF"
    on-surface: "#172033"
    on-surface-variant: "#5A677D"
    outline: "#E5EAF3"
    primary: "#2447E8"
    on-primary: "#FFFFFF"
    deep-blue: "#111B3C"
    on-deep-blue: "#FFFFFF"
    soft-blue: "#EAF0FF"
    on-soft-blue: "#2447E8"
    secondary: "#FF7138"
    on-secondary: "#172033"
    soft-orange: "#FFF0E8"
    on-soft-orange: "#B83B0A"
    success: "#16A36A"
    on-success: "#282828"
    soft-success: "#E6F7F0"
    on-soft-success: "#0E7A4E"
    live: "#E11D48"
    on-live: "#FFFFFF"
    live-container: "#FFE4E6"
    on-live-container: "#BE123C"
  dark:
    surface: "#080B14"
    surface-secondary: "#0E1422"
    surface-card: "#151E30"
    surface-elevated: "#1C2940"
    on-surface: "#F8FAFC"
    on-surface-variant: "#A7B1C2"
    outline: "#26334A"
    primary: "#4169FF"
    on-primary: "#060606"
    deep-blue: "#2447E8"
    on-deep-blue: "#FFFFFF"
    soft-blue: "#17254D"
    on-soft-blue: "#93B0FF"
    secondary: "#FF7138"
    on-secondary: "#080B14"
    soft-orange: "#331B12"
    on-soft-orange: "#FF9A65"
    success: "#20C997"
    on-success: "#080B14"
    soft-success: "#0D2B22"
    on-soft-success: "#20C997"
    live: "#FF4757"
    on-live: "#080B14"
    live-container: "#381219"
    on-live-container: "#FF6B78"
```

## Typography

Krikbuzz Live pairs **Playfair** for editorial match headlines and feature titles, **Poppins** for clean geometric UI labels and large scoreboard figures, and **Red Hat Mono** for overs, ball-by-ball timelines, and tabular statistics.

```yaml
typography:
  display-lg:
    fontFamily: "Poppins"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Poppins"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Playfair"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Playfair"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Playfair"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Poppins"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Poppins"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Poppins"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.15px
  label-sm:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.35px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop (`1440px`) uses a clean top navigation bar (`68px` height) paired with an asymmetrical 12-column editorial grid (`max-w-[1440px]`, `24px` outer margins, `20px` gutters) where the live match hero and win-probability telemetry command 8 columns and live fixtures/leaderboard occupy a 4-column sidebar. Tablet (`768px`) stacks to 2 columns. Mobile (`390px` and `360px`) uses `16px` horizontal padding, swipeable horizontal match-card tracks, a fixed bottom navigation bar, and a floating Ask Krikbuzz AI button with zero horizontal page overflow.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-base: 16px
  gutter-lg: 20px
  gutter-xl: 24px
  section: 32px
  page-margin: 24px
  page-margin-mobile: 16px
```

## Elevation & Depth

Hierarchy is achieved through crisp `#FFFFFF` cards resting on `#F5F7FC` ground, bounded by `1px` `#E5EAF3` borders. Featured broadcast hero modules use Deep Navy (`#111B3C`) for immediate visual weight, while floating mobile navigation and AI assistant buttons use subtle tinted shadows (`0 8px 24px rgba(17, 27, 60, 0.08)`).

## Shapes

Cards use smooth `16px` (`lg`) and `12px` (`md`) radii, buttons and inputs use `10px` (`DEFAULT`), and live status pills, ball-by-ball badges, and avatars use `9999px` (`full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and responsive (`120ms` `ease-out` for tab/button state changes, `220ms` `cubic-bezier(0.2, 0, 0, 1)` for panels and sheets). Only `transform`, `opacity`, and color properties animate.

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
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Crisp, authoritative, and energetic—combining international broadcast commentary with quantitative clarity.
- **Capitalisation:** Sentence case for navigation and section titles; uppercase `label-sm` for live status pills (`LIVE`, `1ST INN`, `T20I`) and table headers.
- **Terminology:** Standard international cricket notation (`IND 194/4 (18.2 ov)`, `CRR 10.58`, `RRR 11.40`, `SR 168.4`).

## Components

- `components/button.html` — `button-primary`, `button-secondary`, `button-primary-disabled`, `button-icon`, `button-with-icon`
- `components/typography.html` — `typography-display`, `typography-body`, `typography-label`
- `components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- `components/badge.html` — `badge-numeric`, `badge-dot`, `badge-status`
- `components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
