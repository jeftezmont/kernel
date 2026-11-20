# Prompt 18 · Doors: walk through, no F prompt

> For Codex. Small, single-agent change. Run it after prompt 17 lands (or on top of it if it is still in progress); do not touch prompt 17's files beyond what is listed here.

## Why

Jefté's call (2026-11-20): showing `F · SALIR` at every door is annoying. Moving between rooms should just be walking: WASD/arrows on desktop, the move joystick on touch.

## Context

- Walking into an open door already crosses it: near the end of the update step in `src/game/sim.ts`, when the player pushes against a wall inside `DOOR_HALF_WIDTH` of a door that has a neighbor room, it calls `crossDoor()`.
- On top of that, the nearby-interaction builder in `src/game/sim.ts` adds a door candidate (`consider({ kind: "door", side, destination, ...point, offset: 10, label: "SALIR" })`), so the world prompt and the interact toast show `F · SALIR` at every door, and F also crosses it (`case "door": return this.crossDoor(...)`).

## Task

- Remove the door candidate from the nearby-interaction list so no key prompt, label or interact toast appears at doors.
- Remove the `"door"` case from the interact handler and the `{ kind: "door" … }` member of the interaction union if nothing else uses it. F does nothing at a door.
- Keep walk-through crossing exactly as it is (same width, same push-into-the-wall rule) for keyboard and touch joystick.
- Keep F prompts for real actions: chests, Bóveda, Ripperdoc, terminal, NULLWALL wall, pickups, and the boss-room exit to the next floor (`kind: "exit"`, label `SALIR`).
- Doors that are closed (room not cleared) stay blocked and show no prompt.
- If the visible-keys panel or tutorial text says F is used for doors, update it to say you walk through doors.

## Acceptance checklist

- [ ] `npm run build` passes with no new TypeScript errors.
- [ ] Standing at an open door shows no F prompt or toast, on desktop and on touch.
- [ ] Walking into an open door with WASD/arrows changes room; the same with the touch joystick.
- [ ] Pressing F at a door does nothing.
- [ ] Chests, Bóveda, Ripperdoc, terminal, NULLWALL wall, pickups and the boss exit still show their F prompt and work.
- [ ] Closed doors stay closed and show nothing.

## Deliverable

Short summary of the diff, what was tested (desktop and touch), and one line for the wiki under **Estado de implementación** (prompt 18).
