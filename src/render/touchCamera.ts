// Prompt 21 · Touch camera. On phones the whole 1080×600 room drew at about half size, so
// enemies and bullets were tiny. On touch the camera zooms in and follows the player, with
// arrows at the screen edge for enemies that are out of view and a bracket on the auto-aim target.
import { W, H } from "../data/catalog";
import type { Foe, Game } from "../game/sim";
import { arenaTransform, arenaBottomReserve } from "./desktopLayout";

// Target size: about this many CSS pixels per arena unit on touch screens.
const TARGET_CSS_SCALE = 0.85;
const MAX_ZOOM = 1.8;
// Let the walls show a little past the room edge when the camera reaches it.
const EDGE_MARGIN = 28;

const cam = { x: W / 2, y: H / 2, ready: false };

export type View = { scale: number; x: number; y: number; zoomed: boolean };

export function touchView(g: Game, cw: number, ch: number, dpr: number, dt: number): View {
  const base = arenaTransform(cw, ch);
  const zoom = Math.min(MAX_ZOOM, Math.max(1, (TARGET_CSS_SCALE * dpr) / base.scale));
  if (zoom <= 1.02) {
    cam.ready = false;
    return { ...base, zoomed: false };
  }
  const s = base.scale * zoom;
  const usable = ch * (1 - arenaBottomReserve());
  const viewW = cw / s, viewH = usable / s;
  // The camera may look past the walls (the floor keeps going) so the player never ends up under
  // the thumb controls at the screen edges: up to 30 % of the view sideways, 18 % vertically.
  const clampAxis = (v: number, view: number, size: number, slack: number) => {
    const margin = Math.max(EDGE_MARGIN, view * slack);
    return view >= size + margin * 2 ? size / 2 : Math.max(view / 2 - margin, Math.min(size - view / 2 + margin, v));
  };
  const tx = clampAxis(g.p.x, viewW, W, 0.3), ty = clampAxis(g.p.y, viewH, H, 0.18);
  // Snap on room changes (the player jumps to the door), ease otherwise.
  if (!cam.ready || Math.hypot(tx - cam.x, ty - cam.y) > 260) {
    cam.x = tx; cam.y = ty; cam.ready = true;
  } else {
    const k = Math.min(1, dt * 9);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
  }
  return { scale: s, x: cw / 2 - cam.x * s, y: usable / 2 - cam.y * s, zoomed: true };
}

const visibleFoe = (g: Game, f: Foe) => f.hp > 0 && f.spawn <= 0 && f.k !== "rootkit";

// Arrows at the edge of the screen for enemies outside the view (screen space, backing pixels).
export function drawOffscreenMarkers(c: CanvasRenderingContext2D, g: Game, view: View, dpr: number) {
  if (!view.zoomed) return;
  const cw = c.canvas.width, ch = c.canvas.height * (1 - arenaBottomReserve());
  const pad = 22 * dpr, size = 9 * dpr;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  type Mark = { x: number; y: number; color: string };
  const marks: Mark[] = g.foes.filter((f) => visibleFoe(g, f))
    .map((f) => ({ x: f.x, y: f.y, color: f.k === "boss" ? "#ff9842" : "#ff347b" }));
  // Open doors out of view get a cyan arrow, so you always know where to go.
  if (g.room.clear && g.bounds.left === 0) {
    const doors = [[W / 2, 12], [W - 12, H / 2], [W / 2, H - 12], [12, H / 2]];
    g.neighbors().forEach((r, i) => {
      if (r) marks.push({ x: doors[i][0], y: doors[i][1], color: r.type === "boss" ? "#ff9842" : "#53f8ed" });
    });
  }
  for (const f of marks) {
    const sx = f.x * view.scale + view.x, sy = f.y * view.scale + view.y;
    if (sx >= 0 && sx <= cw && sy >= 0 && sy <= ch) continue;
    const cx = cw / 2, cy = ch / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    // Push the arrow out from the center until it meets the padded screen edge.
    const kx = (cw / 2 - pad) / Math.max(1e-6, Math.abs(Math.cos(a)));
    const ky = (ch / 2 - pad) / Math.max(1e-6, Math.abs(Math.sin(a)));
    const r = Math.min(kx, ky);
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.moveTo(size, 0);
    c.lineTo(-size * 0.8, size * 0.75);
    c.lineTo(-size * 0.8, -size * 0.75);
    c.closePath();
    c.fillStyle = f.color;
    c.globalAlpha = 0.9;
    c.shadowColor = c.fillStyle;
    c.shadowBlur = 8 * dpr;
    c.fill();
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  c.restore();
}

// Corner brackets around the enemy the auto-aim is locked on (arena space).
export function drawAutoAimBracket(c: CanvasRenderingContext2D, f: Foe | undefined, time: number) {
  if (!f || f.hp <= 0) return;
  const r = 24 + Math.sin(time * 6) * 2, l = 8;
  c.save();
  c.strokeStyle = "#a8ff35";
  c.lineWidth = 2;
  c.globalAlpha = 0.85;
  c.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = f.x + sx * r, y = f.y + sy * r;
    c.moveTo(x - sx * l, y);
    c.lineTo(x, y);
    c.lineTo(x, y - sy * l);
  }
  c.stroke();
  c.restore();
}
