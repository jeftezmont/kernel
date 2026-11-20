# Prompt 17 · NULLWALL lore terminal + large desktop mode + desktop fullscreen (F11)

> For Codex. Run it as a **multi-agent task**: one lead agent plans, splits and merges; three worker agents run in parallel on separate files. Spanish UI text stays exactly as written below.

## Context

- Repo: KERNEL (Vite + TypeScript + Canvas). Build: `npm run build`. Dev: `npm run dev`.
- Source of truth for design: the Craft doc **KERNEL · Wiki** (mirrored at `public/wiki/wiki.md`). Do not change gameplay numbers that are not listed here.
- The working tree already contains uncommitted work from prompt 15 and prompt 16 (F to interact, visible keys on desktop, `src/game/input.ts`, `src/game/battle.ts`, `src/game/proxy.ts`). Build on top of it. Do not revert or reformat it.
- Logical arena is `W = 1080`, `H = 600` (`src/data/catalog.ts`). `resizeCanvas()` and the frame loop live in `src/main.ts`. On desktop the arena is drawn with a non-uniform `setTransform(canvas.width / W, canvas.height / H)` inside `.viewport` (`aspect-ratio: 1.8` while playing) and `main` is capped at `min(1390px, 100%)` with large side padding, so on a big monitor the game looks small.
- `enterFullscreen()` / `exitFullscreen()` in `src/main.ts` return early unless `pointer: coarse`, so desktop never goes fullscreen today.
- The NULLWALL secret room is in code (prompt 15). Its terminal (`readTerminal()` in `src/game/sim.ts`) only sets `terminalRead = true` and plays a sound; the game shows placeholder text.

## Multi-agent plan

| Agent | Owns (only these files) | Task |
| --- | --- | --- |
| **Lead** | plan, merge, `src/main.ts` wiring conflicts, final QA | Split work, review each diff, resolve conflicts, run build and the checklist below, write the summary. |
| **A · Lore** | `src/data/lore.ts` (new), `src/game/sim.ts` (terminal only), `src/game/save.ts`, lore modal markup/CSS | Section 1. |
| **B · Large desktop mode** | `src/style.css`, `index.html` (layout only), `resizeCanvas()` and the draw transform in `src/main.ts` | Section 2. |
| **C · Desktop fullscreen** | `enterFullscreen()` / `exitFullscreen()`, key handling for F11 in `src/main.ts` or `src/game/input.ts`, fullscreen button | Section 3. |

Rules: workers never edit files owned by another agent; anything shared goes through the lead. Each worker ends with a short diff summary and how it tested.

## 1 · Lore terminal (Agent A)

Status in the wiki: **Aprobado, en implementación** (approved by Jefté on 2026-11-20).

- Add `src/data/lore.ts` exporting the 7 logs **verbatim** (keep lowercase, accents and punctuation):

| id | title | text |
| --- | --- | --- |
| 1 | `LOG 01/07 · nodo huérfano` | si lees esto, rompiste el muro sin quemarte. bien. yo no tuve tanta suerte. me decían operadora cero. este cuarto no sale en ningún mapa de ROOT: aquí guardo lo que el kernel borra. toma los fragmentos. a mí ya no me sirven. |
| 2 | `LOG 02/07 · calor` | el calor no es un bug. lo diseñaron así: mientras más rápido matas, más te pareces a ellos. a 100 °C el sistema te apaga para que no recuerdes lo que viste a 99. yo aprendí a no ventilar. |
| 3 | `LOG 03/07 · nullwall` | la NULLWALL no protege a la red de nosotros. nos protege de lo que hay del otro lado. cada brecha me quitó un pedazo. contaba mis corazones como quien cuenta los dedos después de una explosión. |
| 4 | `LOG 04/07 · daemons` | los jefes no son guardias. son copias. PROXY tenía mi voz. FORK caminaba como yo. ROOT los compila con lo que deja cada runner que cae. no mueras aquí abajo: le das material. |
| 5 | `LOG 05/07 · ripperdoc` | la Ripperdoc vende backups de conciencia a 60 CR. nunca pregunta de quién es la conciencia que te devuelve. yo desperté tres veces. no estoy segura de que la tercera fuera yo. |
| 6 | `LOG 06/07 · sector rosa` | allá abajo la luz no falla. ROOT apagó las lámparas para no tener que verse. GHOST es lo que queda de alguien que casi lo logra. si lo encuentras, no lo mires mucho tiempo. |
| 7 | `LOG 07/07 · fin de archivo` | ROOT // KERNEL no es el final. es la puerta. cuando lo venzas, el sistema te dirá que ganaste. fíjate bien quién escribe la pantalla de victoria. — op. cero |

- Order: one log per secret-room terminal read, **in order across runs, not by floor**. Persist the next index in the existing progression save (localStorage, with a safe default for old saves). The first terminal ever read shows LOG 01 even on floor 6. After all 7 have been read, the terminal always shows LOG 07.
- Reading the same terminal twice in a run shows the same log again and does not advance the counter.
- UI: on interact (F / tap / click on the terminal prompt) open a terminal modal over the arena, consistent with existing dialogs: dark panel, amber accent, monospace, header `> LOG 0N/07 · title`, body with a typewriter effect (~45 chars/s). Any input skips to the full text; F, Esc, click or tap closes. With `prefers-reduced-motion: reduce`, show the text at once.
- The game is paused while the modal is open (same as the other dialogs) and the player cannot take damage.
- Keep `terminalRead = true` and the pickup sound. Remove the placeholder text.

## 2 · Large desktop mode (Agent B)

Goal: on PC/Mac the arena should use the screen. Today it is small.

- New setting **Modo grande** (on by default on non-touch devices, persisted in localStorage). Toggle from the settings/pause menu and with the **G** key (G is free; do not reuse WASD, 1–4, Q, E, F, Tab, M, Esc, C, R, ?, Space).
- In Modo grande while playing on a non-coarse pointer:
  - The viewport grows to the largest 1.8:1 box that fits the window: `width = min(100vw - small gutter, (100dvh - header - bottom rail) × 1.8)`. Remove the 1390px cap and the big side padding in this mode. Center it.
  - Side rails/HUD that sit outside the arena move to compact overlays on top of the arena edges so they do not steal width.
  - Use a **uniform** scale with letterboxing, like the touch branch already does (`Math.min(canvas.width / W, canvas.height / H)` plus centering). No stretching on any window shape.
- Off (classic): the current layout stays exactly as it is.
- Rendering stays sharp: keep `devicePixelRatio`, but cap the backing store at 2× and at about 3840×2160 total so 4K and 5K screens hold 60 fps.
- Must work at 1280×720, 1440×900, 1920×1080, 2560×1440 and ultrawide 3440×1440 (letterboxed), plus macOS Safari and Chrome. Phones and iPad keep their current layouts.

## 3 · Desktop fullscreen, exit with F11 (Agent C)

- Allow real fullscreen on desktop, not only on touch: drop the `coarse` guard when the request comes from a user gesture on desktop. Keep the current touch behavior (auto on start, landscape lock).
- Enter: a **⛶ Pantalla completa** button in the top bar and in the pause menu, and the **F11** key.
- **Exit with F11**: on `keydown` with `code === "F11"`, call `preventDefault()` and toggle the Fullscreen API (enter if not fullscreen, exit if fullscreen). Use `webkitRequestFullscreen` / `webkitExitFullscreen` fallbacks for Safari. Esc keeps its browser behavior (exits fullscreen) and also pauses the game, as today.
- On macOS, where F11 is often taken by the system, the button is the main path. Also show a hint in the visible keys: `F11 · pantalla completa`.
- Fullscreen always uses the Modo grande layout (arena fills the screen, letterboxed to 1.8:1, overlays for HUD), even if the setting is off.
- If the user is already in the browser's own F11 fullscreen (outside the API), detect it (`matchMedia("(display-mode: fullscreen)")` or `innerHeight === screen.height`) and use the same layout.
- `fullscreenchange` already calls `resizeCanvas()`; make sure the canvas, the modals (Ripperdoc, Terminal, Vestidor, lore) and the toasts resize and stay centered.

## Acceptance checklist (lead runs all of it)

- [ ] `npm run build` passes with no new TypeScript errors.
- [ ] New save: the first secret terminal shows LOG 01; the next ones show 02…07 across runs; afterwards it repeats LOG 07. Old saves load without errors.
- [ ] Lore modal: typewriter, skip with any input, close with F, Esc, click or tap; game paused while open; reduced motion shows the text at once.
- [ ] Desktop 1920×1080: in Modo grande the arena is at least 1700 px wide; G toggles it; the setting survives reload.
- [ ] No stretching at any window size; ultrawide shows bars on the sides.
- [ ] F11 enters fullscreen and F11 exits it in Chrome, Edge and Firefox; the ⛶ button works in Safari; Esc exits and pauses.
- [ ] 60 fps on a 4K/5K display in fullscreen (check the existing FPS counter).
- [ ] iPhone, iPad and Android layouts and controls unchanged.
- [ ] Visible keys on desktop list G (modo grande) and F11 (pantalla completa).

## Deliverable

One summary from the lead: files changed per agent, what was tested and on which sizes/browsers, anything not done, and one line for the wiki under **Estado de implementación** (prompt 17).
