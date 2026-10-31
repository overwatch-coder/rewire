# Rewire Design System

Crafted under the `interface-design` principles for high-polish, distraction-free habit rewiring and on-device impulse reset.

---

## 1. Direction & Intent
- **Human**: Someone striving to break late-night dopaminergic browsing loops, regain presence, and protect their streak.
- **Tone**: Quiet command, high clarity, trustworthy on-device encryption. Zero visual noise or generic gradient bloat.
- **Depth Strategy**: Whispering layered borders with subtle tone elevation (`0 0 0 1px` inset outlines, no muddy drop shadows).

---

## 2. Color World & Tokens
- **Canvas Base**: Pure `#FFFFFF` (Light) / Obsidian `#0B0B0F` (Dark).
- **Surface Elevation**: 
  - `bgSurface`: `#F7F7FA` (Light) / `#16161E` (Dark)
  - `bgSurfaceRaised`: `#ECEBF3` (Light) / `#22222E` (Dark)
  - `borderSubtle`: `#ECEBF2` (Light) / `#232330` (Dark)
- **Primary Brand Accent**: Royal Violet (`#7C5CFC`) — deliberate, focused, premium.
- **Success & Recovery Mint**: `#22C55E` on `rgba(34, 197, 94, 0.14)` — for completed streaks, verified checkmarks, and passed urges.
- **Urge SOS Accent**: `#F43F5E` — reserved exclusively for emergency interruption.
- **Text Hierarchy**:
  - Primary: `#111827` (Light) / `#FFFFFF` (Dark)
  - Secondary: `#6B7280` (Light) / `#A1A1B5` (Dark)
  - Muted / Caption: `#9CA3AF` (Light) / `#6E6E82` (Dark)

---

## 3. Typography & Hierarchy
- **Scale**: Minor Third (~1.25 ratio)
  - Display: `32px / 700 / tracking -0.9`
  - Headline: `27–28px / 700 / tracking -0.7`
  - Section Title: `15–16px / 700 / tracking -0.2`
  - Body: `14–15px / 400–500 / line-height 21`
  - Meta & Labels: `11–12.5px / 600 / tracking 0.1`
- **Tabular Numbers**: Enabled on all streak counters, timers, and days clean (`fontVariant: ['tabular-nums']`).
- **Weight Beats Size**: Primary values use 700 bold; labels use 600 secondary; captions use 500 muted.

---

## 4. Key Component Patterns
- **Primary Action Button**: `height: 52–54px`, `borderRadius: 14px`, `backgroundColor: #7C5CFC`, `color: #FFFFFF`, `fontWeight: 700`.
- **TopNav Action Targets**: Circular `38×38px`, `borderRadius: 19px` with centered icons.
- **Calendar Cells**: Exact 7-column rows, `height: 38px`, `borderRadius: 9px`. Tapping inspects date details; slips are logged strictly through dedicated reflection modals.
- **Confirmation Bottom Sheet**: Scalloped 12-lobe mint check seal (`#4ADE80`), bold centered header, `#7C5CFC` primary CTA pill, clean text secondary action.
- **Touch Feedback**: `scale(0.97)` spring on active press with light/medium haptic triggers (`Haptics.impactAsync`).

