# Prompt 21 · Mobile made playable: auto-aim, follow camera, floating stick, readable floor

> Done by Claude directly (not sent to Codex), 2026-11-20. Kept so the prompt history stays complete.

## Problem (Jefté)

On phones the twin-stick scheme and the screen were hard to play: two thumbs needed precision while the right thumb also had to reach Salto, PEM and Usar; the whole 1080×600 room drew at about half size, so enemies, bullets and labels were tiny; the floor grid competed with the bullets.

## Changes

1. **Auto-aim and auto-fire on touch** (`src/game/autoAim.ts`, `input()` in `src/main.ts`). The left thumb only moves. The nearest visible enemy is targeted (sticky, so it doesn't flicker; Rootkits only within 180 px unless Córnea táctica) and fired at while within the weapon's range (disc 620, katana 260, shotgun 380, rail 720). Dragging the right pad overrides aim while held. A lime bracket marks the target. Setting in pause: "Apuntado y disparo automáticos" (on by default, saved). The right pad is dimmed while auto-aim is on.
2. **Floating move stick.** The move stick already appeared where you touch; its zone grew to the left 50 % × 86 % of the screen.
3. **Follow camera** (`src/render/touchCamera.ts`). On touch screens where the room would draw under ~0.85 CSS px per unit, the camera zooms in (up to 1.8×) and follows the player with easing, snapping on room changes. It may look past the walls (30 % of the view sideways, 18 % vertically) so the player never sits under the thumb controls. Boss bar, minimap and notices are drawn in screen space. Arrows on the screen edge point at off-screen enemies (pink, boss orange) and at open doors (cyan, boss door orange).
4. **Readable floor.** On touch the floor grid drops to 40 % and the dots are removed; enemy bullets are 1.4× bigger with a dark rim.

## Not changed

Desktop (mouse/keyboard) and the classic layout. Gameplay numbers.

## Acceptance checklist

- [x] `npm run build` passes.
- [x] 740×360 touch: moving only with the left stick clears the first combat room (auto-fire killed the Sentry).
- [x] Door arrow appears when the door is off-screen; crossing works with the stick.
- [x] Minimap and notices stay on screen with the camera.
- [x] Desktop at 1440×900 unchanged.
- [ ] Real iPhone / Android test (not available here).
