# DESIGN.md — AI Game Skills Design System

## Aesthetic Direction

**Hybrid Graph-Paper Manual + Dark CRT Arcade + Genre-Colored ROM Cartridges**
Inspired by _Pixel Picnic_ (playable arcade bezel embedded in crisp blueprint grid) and _Game Over_ (collectible color-coded game cartridges with hard offset shadows).

## Color Palette (OKLCH)

- **Canvas (Graph-Paper Light)**: `oklch(0.965 0.006 270)` with subtle `1px` grid lines at `oklch(0.91 0.01 270)`
- **Surface Elevated (Cartridge Shell)**: `oklch(0.99 0.003 270)`
- **Ink Primary**: `oklch(0.16 0.02 275)` (never `#000`)
- **Ink Secondary**: `oklch(0.42 0.02 275)`
- **Void CRT Bezel (Playground & CLI)**: `oklch(0.14 0.018 280)` with phosphor text `oklch(0.95 0.01 160)`
- **Primary CTA Accent (Arcade Coin Amber)**: `oklch(0.79 0.17 82)` with dark ink text and `4px` hard offset shadow
- **Mana / Credit Accent (Potion Cyan)**: `oklch(0.74 0.15 215)`
- **6 Skill Class Cartridge Colors**:
  - `visuals` (Sprites & Tiles): `oklch(0.64 0.23 16)`
  - `audio` (SFX & BGM): `oklch(0.78 0.17 80)`
  - `roguelike` (ProcGen & Loot): `oklch(0.71 0.18 152)`
  - `balance` (Math & Economy): `oklch(0.66 0.17 245)`
  - `narrative` (Interactive Fiction): `oklch(0.63 0.20 302)`
  - `engines` (Godot / Unity / Web): `oklch(0.74 0.14 192)`

## Typography

- **Display EN & Numeric Stamps**: `'Jersey 10'`, fallback `'PingFang SC'`, `'Noto Sans SC'`, sans-serif (`line-height: 1.05`, fluid `clamp()`)
- **HUD Labels, Slot Numbers & Stat Pips**: `'Silkscreen'`, `'JetBrains Mono'`, monospace (`11px–13px`, uppercase for EN HUD badges only)
- **Body Copy & Chinese Headings**: `'Bricolage Grotesque'`, `'PingFang SC'`, `'Hiragino Sans GB'`, `'Noto Sans SC'`, sans-serif (`max-width: 70ch`, never set paragraphs in bitmap fonts)
- **Code & SKILL.md Snippets**: `'JetBrains Mono'`, monospace

## Borders, Shadows & Elevation

- Sharp `0px` border-radius on cartridges, buttons, badges, and CRT frames (`2px solid oklch(0.16 0.02 275)`).
- Tactile pressable buttons: `box-shadow: 4px 4px 0px oklch(0.16 0.02 275)`, translating `(2px, 2px)` with `2px 2px 0px` shadow on `:active`.
- Segmented 10-pip pixel stat bars (`TOKEN EFF.`, `AUTONOMY`, `COMPLEXITY`) rendered with crisp CSS grid cells.

## Admin Surface (`/admin`)

- Strictly isolated route layout powered by `@cloudflare/kumo` (`@cloudflare/kumo/styles/tailwind`) + `@phosphor-icons/react`.
