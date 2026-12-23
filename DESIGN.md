---
version: alpha
name: Fluid
description: Live backgrounds for websites. The site is black and white so the only colour on screen is the background it is wearing.
colors:
  background: "#000000"
  surface: "#0D0D0D"
  surface-raised: "#1A1A1A"
  on-surface: "#FFFFFF"
  muted: "#B3B3B3"
  subtle: "#8F8F8F"
  line: "#2B2B2B"
  line-strong: "#454545"
  primary: "#FFFFFF"
  on-primary: "#000000"
  error: "#FFACA4"
  sheet: "#000000D6"
  glass: "#0D0D0DC7"
  scrim: "#000000A8"
typography:
  headline-display:
    fontFamily: Space Grotesk
    fontSize: clamp(2.6rem, 6.2vw, 6rem)
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: -0.055em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: clamp(1.8rem, 3vw, 3rem)
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: -0.045em
  body-md:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label-sm:
    fontFamily: DM Sans
    fontSize: 11px
    fontWeight: 550
    lineHeight: 1.3
    letterSpacing: 0.1em
  code:
    fontFamily: ui-monospace
    fontSize: 12px
    lineHeight: 1.7
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
  xxl: 64px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  background-swap:
    duration: 450ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    height: 46px
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 32px
  glass-card:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
---

# Fluid: DESIGN.md

## Overview

**Idea.** Fluid is live backgrounds for websites, and the homepage proves it by running one behind itself: you change the page you are reading, then copy the three lines that do the same to yours.

**Signature move.** Trying one on. Point at any background in the wall and the whole page changes into it; click and the headline, the code and the links all follow.

**References.** Our own page preview (`site/backgrounds.html`): we keep its scrim behind copy and its glass card, and depart by making the site itself the demo instead of a mock landing page. No outside references were collected for this pass; add them here before the next redesign.

**Mood.** Quiet (black and white chrome, no accent colour), alive (the only colour and motion come from the background), exact (the code on screen is the code that is running).

## Colors

The interface has no colour of its own. White is the single accent and carries action and focus. Three translucent blacks exist only because text sits on a live background: `sheet` for long content, `glass` for cards with backdrop blur, `scrim` for the gradient behind hero copy. Text on a sheet meets 4.5:1 over any background. Hero copy meets it at the default dim of 0.3; a visitor who drags dim to zero on a pale background is seeing what that setting does. Tokens live in `site/styles.css` `:root`; homepage-only ones in `site/explore.css` `:root`.

## Typography

Space Grotesk for headlines, DM Sans for everything else, the system monospace for code only. Both families are bundled as variable fonts; nothing loads from a font service.

## Layout

One column up to 1440px. The hero is two columns (copy, then the glass card with the live code). The wall is a sheet of backgrounds beside a clear, sticky window onto the page, so a preview is never hidden by the list. Under 1000px the window goes away and a bar with the name and the copy button follows the visitor instead. Check 390px first, then 1440px.

## Elevation & Depth

Depth is tone, not shadow: page background, then sheet, then surface cards with a one pixel line. Shadows are used only under the two floating glass cards.

## Shapes

`lg` for sheets and floating cards, `md` for thumbnails and inner cards, `sm` for buttons, `full` for chips.

## Motion & Micro-interaction

The background is the motion. Chrome moves only for feedback (160ms). Swapping backgrounds is a 450ms fade between two stacked canvases; only the front one runs. Reduced motion draws a still and removes transitions. Pause is always in the header.

## Voice & Content Strategy

Plain and specific. Say what is true of the product in numbers (58 backgrounds, 32 KB, three lines). Buttons say what happens ("Copy the code", "Try another"). The page speaks about itself ("This page is wearing Bloom").

## Components

Background cards are buttons with a pressed state for the one on the page. Every control has hover, focus-visible, active and disabled states from `styles.css`; touch targets are at least 44px. Without WebGL the look's still image stands in and the Pause control is hidden.

## Do's and Don'ts

- Do keep a live background and its name on the first screen.
- Do keep the code on screen identical to what the page is drawing.
- Don't add an accent colour, a glow or a gradient to the chrome; colour belongs to the backgrounds.
- Don't advertise side tools (photo effects, camera, text, dither) on the homepage. They live in the Studio.
- Don't use raw colour or size values in homepage CSS; use the tokens.
