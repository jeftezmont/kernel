# Prompt 20 · Immersive desktop: no more "small window" look

> Done by Claude directly (not sent to Codex), 2026-11-20. Kept here so the prompt history stays complete.

## Problem (Jefté, screenshot on a 16:10 MacBook in Chrome)

In Modo grande the game still looks like a small window inside the page:

- A title bar (brand + tools) sits above the arena and eats height, so the 1.8:1 arena gets smaller and leaves black bars on both sides.
- The bars are flat black, so the arena reads as a framed box.
- The key strip (`Salto · PEM · Inv. · Usar`) sits on top of the bottom wall and the doors.
- The extra row `G · modo grande / F11 · pantalla completa` is crammed under the wall, overlapping the bottom rail text.

## Changes

1. **Full-bleed canvas.** In Modo grande while playing, the canvas and the CRT scan layer cover the whole browser viewport (`position: fixed; inset: 0`). The arena stays 1.8:1 with uniform scale and is centered; mouse mapping already uses the canvas rect plus `arenaTransform()`, so aiming keeps working.
2. **The floor continues past the arena.** `arena()` gets a `fullBleed` flag (same path touch already uses): the background color, the 32-unit grid and the dots are drawn over the whole canvas, not only the 1080×600 rectangle. The side areas look like more floor, darker than the room, not black bars.
3. **Floating tools, no title bar.** The header stops reserving height (`--arena-header: 0`). The brand is hidden while playing; the tools float at the top-right corner over the arena, translucent, and become solid on hover or focus.
4. **Display keys move to the tools.** New header button `▣ Modo grande G` (toggles, shows pressed state) next to `⛶ Pantalla completa F11` (now shows its F11 key). The old `G · modo grande / F11 · pantalla completa` row and the `ENLACE NEURONAL` label are hidden in Modo grande.
5. **Key strip above the wall.** The action strip sits at 5.5 % of the arena height from the bottom, clear of the wall and the door frames, and stays centered.

## Out of scope

Touch layouts (phone, iPad), the title screen layout, gameplay, the arena's own walls and doors.

## Acceptance checklist

- [ ] `npm run build` passes.
- [ ] 1440×900, 1512×945 (MacBook), 1920×1080, 2560×1440 and 3440×1440: no black bars; the side areas show the floor grid; no title bar above the arena.
- [ ] Key strip and display buttons never overlap the walls or doors.
- [ ] `▣ Modo grande` and `⛶ Pantalla completa` work by click and by G / F11; turning Modo grande off returns to the classic layout unchanged.
- [ ] Aiming and clicking hit the right spot in Modo grande and in fullscreen.
- [ ] Phone and iPad layouts unchanged.
- [ ] Deployed to the `kernel` worker (https://kernel.jeftezmont.me), wiki still at `/wiki/`.
