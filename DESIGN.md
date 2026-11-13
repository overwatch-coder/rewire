---
name: Rewire
description: A private, steady recovery companion for choosing the next helpful step.
colors:
  violet: "#7C5CFC"
  violet-soft: "rgba(124, 92, 252, 0.11)"
  canvas-dark: "#0D0D12"
  surface-dark: "#16161E"
  canvas-light: "#FFFFFF"
  surface-light: "#F7F7FA"
  text-dark: "#FFFFFF"
  text-light: "#111827"
  danger: "#EF4444"
  success: "#22C55E"
  link-blue: "#2E78B7"
  overlay-scrim: "rgba(0, 0, 0, 0.58)"
  vault-overlay: "rgba(9, 9, 11, 0.96)"
  game-cyan: "#06B6D4"
  game-amber: "#F59E0B"
  game-pink: "#EC4899"
  game-blue: "#3B82F6"
  game-violet: "#8B5CF6"
  game-green: "#10B981"
  game-rose: "#F43F5E"
  game-indigo: "#6366F1"
  game-teal: "#14B8A6"
  game-yellow: "#EAB308"
  game-magenta: "#D946EF"
  game-sky: "#0284C7"
  game-lime: "#84CC16"
rounded:
  sm: "10px"
  md: "14px"
  lg: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.violet}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
  surface-group:
    rounded: "{rounded.lg}"
---

# Design System: Rewire

## Overview

**Creative North Star: Quiet Momentum**

Rewire should feel like a private place to pause, reflect, and make one manageable recovery choice. The interface should be steady and respectful, without making recovery feel like a competition or dressing routine controls as decoration.

Keep the existing violet identity and light/dark appearances. Let clear headings, useful instructions, and a small number of meaningful actions lead each screen. SOS is the only surface that should use urgent red as a strong action color.

**Key characteristics:** calm, direct, private, encouraging.

## Colors

Violet identifies primary actions and selected states. Neutral surfaces carry most content; red signals urgent SOS actions or errors, and green marks positive outcomes.

### Primary
- **Rewire Violet** (#7C5CFC): Primary actions, selected navigation, and active controls.
- **Soft Violet** (rgba(124, 92, 252, 0.11)): Quiet selected-state background.

### Secondary
- **Urgent Red** (#EF4444): SOS entry and error states. Do not use as decoration.
- **Recovery Green** (#22C55E): Success and completed recovery actions.
- **Game Wheel Colors** (#06B6D4, #F59E0B, #EC4899, #3B82F6, #8B5CF6, #10B981, #F43F5E, #6366F1, #14B8A6, #EAB308, #D946EF, #0284C7, #84CC16): Reserved for distinct game segments and game stimuli where color is part of the task.
- **Link Blue** (#2E78B7): Links on the not-found screen.
- **Overlay Scrim** (rgba(0, 0, 0, 0.58)) and **Vault Overlay** (rgba(9, 9, 11, 0.96)): Modal and protected-content layers.

### Neutral
- **Night Canvas** (#0D0D12) and **Night Surface** (#16161E): Dark appearance background and grouped content.
- **Day Canvas** (#FFFFFF) and **Day Surface** (#F7F7FA): Light appearance background and grouped content.
- Text and divider colors come from the matching `Palette.dark` or `Palette.light` theme roles in `constants/Theme.ts`.

### Named Rules
**The One Accent Rule.** Violet carries selection and primary action. Red is reserved for urgent SOS or errors; green is reserved for positive outcomes.

## Typography

**Display Font:** Native system sans-serif.
**Body Font:** Native system sans-serif.
**Label/Mono Font:** Space Mono only for values where fixed-width numerals improve comparison.

**Character:** Familiar and readable. Keep headings short, body copy plain, and instructions large enough to scan during a difficult moment.

### Hierarchy
- **Headline** (bold, 24–30): Screen purpose or the main recovery prompt.
- **Title** (semibold, 16–20): A section or focused task.
- **Body** (regular, 15–17): Instructions, reflection, and supporting context.
- **Label** (medium, 12–14): Secondary metadata and compact control labels.

## Layout

Use an 8-point rhythm: 8 for related controls, 12–16 within a group, and 24 between sections. Keep screen content inside safe areas and align shared navigation to a consistent 20–22 point horizontal inset. Use one surface per content group; do not put a bordered card inside another card. Let long pages scroll, and keep persistent navigation clear of the home indicator.

## Elevation & Depth

Prefer flat tonal surfaces and spacing. Do not combine a border, shadow, blur, and decorative sheen to distinguish the same group. Reserve elevation for controls that must visibly float, such as the active SOS entry, and keep it subtle.

## Shapes

Grouped surfaces use a 12–16 point radius. Buttons and input controls use 10–14 points. Use pills only for short status labels or compact choices. Prefer one quiet surface distinction over stacked outlines.

## Components

### Buttons
- **Primary:** Violet fill, white label, 48 point minimum height, 10–14 point radius.
- **Secondary:** Surface fill with a subtle theme border; use only for a real alternative action.
- **Icon action:** Use the shared icon library, an accessible label, and a 44 point minimum touch target.

### Cards / Containers
- **Grouped surface:** A single solid theme surface, up to 16 point radius, without inner border or decorative sheen.
- **List rows:** Group related settings and habits with separators only where they clarify scanning.

### Navigation
- Keep the five primary destinations recognizable by consistent icon and label pairs. SOS is the one visually prominent action because it provides immediate support.
- Use the same back and action alignment in every secondary screen.

## Do's and Don'ts

- Do explain what a recovery exercise does before asking someone to start it.
- Do preserve private reflection and clear consent around public community activity.
- Do make one primary next step obvious on each screen.
- Do use haptic feedback only when the user enables it.
- Don't add a badge, metric, glow, gradient, or icon unless it communicates state or helps a task.
- Don't imply that a streak or setback defines the user's recovery.
- Don't nest cards or repeat the same fact in a heading, badge, and body label.
