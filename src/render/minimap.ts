// Prompt 37 · Minimap + full floor map.
// The minimap is a node map drawn every frame at the top-right of the arena (in the whole-room
// HUD transform on touch). The full map is a pause dialog ("mapa") with a large canvas and a legend.
import type { Game } from "../game/sim";
import type { Room } from "../levels/floor";
import { W, roomNames, SECTORS, SECTOR_PALETTES } from "../data/catalog";
import { DIFFICULTY } from "../data/difficulty";
import "./minimap.css";
import { describeEvent } from "../game/floorEvents";

/** Box the minimap occupied on the last frame (arena / HUD units). worldPrompt keeps clear of it
 *  and main.ts hit-tests taps against it on touch. `marker` is kept for older callers (always 0). */
export const MINIMAP_LAYOUT = { left: W - 160, top: 40, right: W - 20, bottom: 150, cell: 17, marker: 0 };

export type MapKind =
  | "start" | "combat" | "chest" | "vault" | "clinic" | "boss" | "secret" | "rest"
  | "waves" | "survive" | "core" | "elite" | "cold" | "miniboss";
type NodeState = "current" | "visited" | "known" | "far";

export const MODE_NAMES = {
  waves: "Oleadas", survive: "Sobrevive", core: "Núcleo", elite: "Élite", cold: "Sala fría", miniboss: "Mini-jefe",
} as const;

const KIND_COLOR: Record<MapKind, string> = {
  start: "#e7ffff", combat: "#ff6a88", waves: "#ff6a88", survive: "#ff6a88", core: "#ff6a88",
  cold: "#9fe8ff", elite: "#ffc548", miniboss: "#ff9842", boss: "#ff347b",
  chest: "#a8ff35", vault: "#ffbb55", clinic: "#c385ff", rest: "#7dffc8", secret: "#b48cff",
};
const ROUTE_COLOR = { short: "#5ff0c8", long: "#ffb840" } as const;
const CHECK = "#6fe3a0";
const FONT = '"IBM Plex Mono", Menlo, Consolas, monospace';

export const kindOf = (r: Room): MapKind => (r.type === "combat" ? r.mode ?? "combat" : r.type);
export const kindName = (k: MapKind) => (k in MODE_NAMES ? MODE_NAMES[k as keyof typeof MODE_NAMES] : roomNames[k as Room["type"]]);
const routeOf = (r: Room) => {
  const route = (r as { route?: unknown }).route;
  return route === "short" || route === "long" ? route : undefined;
};
const fights = (r: Room) => r.type === "combat" || r.type === "boss";
const visited = (g: Game, r: Room) => r === g.room || !!r.seen || (fights(r) && r.clear);
const adjacent = (a: Room, b: Room) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const looted = (r: Room) => r.chests.length > 0 && r.chests.every((c) => c.opened);
const sectorNumber = (g: Game) => SECTORS.indexOf(g.sector) + 1;
const pad2 = (n: number) => String(n).padStart(2, "0");
export const floorLabel = (g: Game) => `PISO ${pad2(g.level)} · S${sectorNumber(g)}`;

// Reused between frames: room states for the minimap (no per-frame allocation beyond visibleRooms).
const states: NodeState[] = [];
function computeStates(g: Game, rooms: Room[]) {
  states.length = rooms.length;
  for (let i = 0; i < rooms.length; i++) states[i] = rooms[i] === g.room ? "current" : visited(g, rooms[i]) ? "visited" : "far";
  for (let i = 0; i < rooms.length; i++) {
    if (states[i] !== "far") continue;
    for (let j = 0; j < rooms.length; j++)
      if (states[j] !== "far" && states[j] !== "known" && adjacent(rooms[i], rooms[j])) { states[i] = "known"; break; }
  }
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Vector icon centred on (x, y); `s` is the half-size. */
export function drawIcon(c: CanvasRenderingContext2D, kind: MapKind | "check", x: number, y: number, s: number, color: string) {
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = Math.max(1.1, s * 0.24);
  c.lineJoin = c.lineCap = "round";
  c.beginPath();
  switch (kind) {
    case "start":
      c.moveTo(x - s * 0.55, y - s * 0.8); c.lineTo(x + s * 0.8, y); c.lineTo(x - s * 0.55, y + s * 0.8); c.closePath();
      c.stroke();
      break;
    case "combat":
      c.arc(x, y, s * 0.34, 0, Math.PI * 2); c.fill();
      break;
    case "chest":
    case "vault":
      c.rect(x - s * 0.85, y - s * 0.55, s * 1.7, s * 1.15);
      c.moveTo(x - s * 0.85, y - s * 0.12); c.lineTo(x + s * 0.85, y - s * 0.12);
      c.stroke();
      if (kind === "vault") { c.beginPath(); c.fillRect(x - s * 0.2, y - s * 0.02, s * 0.4, s * 0.42); }
      else { c.beginPath(); c.moveTo(x, y - s * 0.12); c.lineTo(x, y + s * 0.2); c.stroke(); }
      break;
    case "clinic":
      c.lineWidth *= 1.35;
      c.moveTo(x - s * 0.75, y); c.lineTo(x + s * 0.75, y); c.moveTo(x, y - s * 0.75); c.lineTo(x, y + s * 0.75);
      c.stroke();
      break;
    case "rest":
      c.lineWidth *= 1.35;
      c.moveTo(x - s * 0.35, y - s * 0.65); c.lineTo(x - s * 0.35, y + s * 0.65);
      c.moveTo(x + s * 0.35, y - s * 0.65); c.lineTo(x + s * 0.35, y + s * 0.65);
      c.stroke();
      break;
    case "boss":
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        if (i) c.lineTo(x + Math.cos(a) * s * 0.95, y + Math.sin(a) * s * 0.95);
        else c.moveTo(x + Math.cos(a) * s * 0.95, y + Math.sin(a) * s * 0.95);
      }
      c.closePath(); c.stroke();
      c.beginPath();
      c.arc(x - s * 0.32, y - s * 0.08, s * 0.17, 0, Math.PI * 2);
      c.arc(x + s * 0.32, y - s * 0.08, s * 0.17, 0, Math.PI * 2);
      c.fill();
      c.beginPath(); c.moveTo(x - s * 0.22, y + s * 0.42); c.lineTo(x + s * 0.22, y + s * 0.42); c.stroke();
      break;
    case "secret":
      c.moveTo(x - s * 0.9, y - s * 0.45); c.lineTo(x + s * 0.2, y - s * 0.45);
      c.moveTo(x - s * 0.2, y); c.lineTo(x + s * 0.9, y);
      c.moveTo(x - s * 0.7, y + s * 0.45); c.lineTo(x + s * 0.45, y + s * 0.45);
      c.stroke();
      break;
    case "elite":
      c.moveTo(x - s * 0.85, y + s * 0.55); c.lineTo(x - s * 0.85, y - s * 0.4); c.lineTo(x - s * 0.42, y + s * 0.05);
      c.lineTo(x, y - s * 0.7); c.lineTo(x + s * 0.42, y + s * 0.05); c.lineTo(x + s * 0.85, y - s * 0.4);
      c.lineTo(x + s * 0.85, y + s * 0.55); c.closePath();
      c.stroke();
      break;
    case "miniboss":
      c.moveTo(x - s * 0.75, y - s * 0.05); c.lineTo(x, y - s * 0.7); c.lineTo(x + s * 0.75, y - s * 0.05);
      c.moveTo(x - s * 0.75, y + s * 0.6); c.lineTo(x, y - s * 0.05); c.lineTo(x + s * 0.75, y + s * 0.6);
      c.stroke();
      break;
    case "waves":
      c.moveTo(x - s * 0.8, y - s * 0.5); c.lineTo(x + s * 0.8, y - s * 0.5);
      c.moveTo(x - s * 0.55, y); c.lineTo(x + s * 0.55, y);
      c.moveTo(x - s * 0.3, y + s * 0.5); c.lineTo(x + s * 0.3, y + s * 0.5);
      c.stroke();
      break;
    case "survive":
      c.arc(x, y, s * 0.82, 0, Math.PI * 2);
      c.moveTo(x, y - s * 0.5); c.lineTo(x, y); c.lineTo(x + s * 0.38, y + s * 0.2);
      c.stroke();
      break;
    case "core":
      c.arc(x, y, s * 0.82, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(x, y, s * 0.3, 0, Math.PI * 2); c.fill();
      break;
    case "cold":
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 3, dx = Math.cos(a) * s * 0.85, dy = Math.sin(a) * s * 0.85;
        c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy);
      }
      c.stroke();
      break;
    case "check":
      c.moveTo(x - s * 0.7, y); c.lineTo(x - s * 0.15, y + s * 0.55); c.lineTo(x + s * 0.8, y - s * 0.55);
      c.stroke();
      break;
  }
}

type NodeStyle = { fill: string; stroke: string; icon: string; alpha: number; dash: boolean };
function nodeStyle(r: Room, state: NodeState, accent: string): NodeStyle {
  const color = KIND_COLOR[kindOf(r)];
  if (state === "current") return { fill: accent, stroke: accent, icon: "#ffffff", alpha: 1, dash: false };
  if (state === "visited") return { fill: "#16242e", stroke: "#557684", icon: color, alpha: looted(r) ? 0.5 : 1, dash: false };
  if (state === "known") return { fill: "#0a1118", stroke: color, icon: color, alpha: 0.95, dash: true };
  return { fill: "#0a1016", stroke: "#2a3843", icon: "#3b4b56", alpha: 1, dash: false };
}

/** One room cell (shared by the minimap and the full map). */
function drawNode(
  c: CanvasRenderingContext2D, r: Room, state: NodeState, accent: string,
  cx: number, cy: number, w: number, h: number, iconY: number, iconS: number, lw: number,
) {
  const st = nodeStyle(r, state, accent);
  roundRect(c, cx - w / 2, cy - h / 2, w, h, Math.min(w, h) * 0.24);
  if (state === "current") {
    c.globalAlpha = 0.28; c.fillStyle = st.fill; c.fill(); c.globalAlpha = 1;
  } else { c.fillStyle = st.fill; c.fill(); }
  if (st.dash) c.setLineDash([lw * 2.2, lw * 1.6]);
  c.lineWidth = state === "current" ? lw * 1.5 : lw;
  c.strokeStyle = st.stroke;
  c.globalAlpha = state === "known" ? 0.75 : 1;
  c.stroke();
  c.globalAlpha = 1;
  if (st.dash) c.setLineDash([]);
  if (state === "far") return;
  const cleared = fights(r) && r.clear && state !== "current";
  c.globalAlpha = st.alpha;
  if (cleared && r.type === "combat" && !r.mode) drawIcon(c, "check", cx, iconY, iconS, CHECK);
  else drawIcon(c, kindOf(r), cx, iconY, iconS, cleared ? "#7f97a3" : st.icon);
  c.globalAlpha = 1;
  if (cleared && (r.type !== "combat" || r.mode)) {
    // Small check badge at the top-right corner.
    const bx = cx + w / 2 - iconS * 0.45, by = cy - h / 2 + iconS * 0.45;
    drawIcon(c, "check", bx, by, iconS * 0.42, CHECK);
  }
}

/** Screen furniture the minimap must not sit under, in arena units (set by main.ts from the DOM):
 *  `leftOf` — on touch, stay left of the pause button; `below` — on desktop, start under "Mapa M". */
export const MINIMAP_AVOID = { leftOf: Infinity, below: 0 };
const TOUCH = { cell: 28, maxW: 250, maxH: 160, right: 34, top: 14, pad: 9, font: 17 };
const DESK = { cell: 17, maxW: 175, maxH: 125, right: 22, top: 52, pad: 7, font: 11 };

/** Always-on minimap, top-right. Call with the arena (or HUD) transform already set. */
export function drawMinimap(c: CanvasRenderingContext2D, g: Game, o: { touch: boolean; time: number }) {
  const rooms = g.visibleRooms;
  if (!rooms.length) return;
  const T = o.touch ? TOUCH : DESK;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const r of rooms) {
    if (r.x < minX) minX = r.x;
    if (r.x > maxX) maxX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.y > maxY) maxY = r.y;
  }
  const cols = maxX - minX + 1, rows = maxY - minY + 1;
  const cell = Math.max(T.cell * 0.6, Math.min(T.cell, T.maxW / cols, T.maxH / rows));
  const top = o.touch ? T.top : Math.max(T.top, Math.min(MINIMAP_AVOID.below + 4, 120));
  const right = o.touch ? Math.min(W - T.right, Math.max(W - 160, MINIMAP_AVOID.leftOf - 6)) : W - T.right;
  const labelH = T.font + 5;
  const label = floorLabel(g);
  const labelW = label.length * T.font * 0.62 + T.font * (o.touch ? 2.2 : 0.9);
  const innerW = Math.max(cols * cell, labelW);
  const left = right - innerW - T.pad * 2;
  const bottom = top + rows * cell + T.pad * 2 + labelH;
  const m = MINIMAP_LAYOUT;
  m.left = left; m.right = right; m.top = top; m.bottom = bottom; m.cell = cell;
  const accent = SECTOR_PALETTES[g.sector.palette].accent;
  computeStates(g, rooms);

  c.save();
  c.shadowBlur = 0;
  roundRect(c, left, top, right - left, bottom - top, 7);
  c.fillStyle = "rgba(5, 9, 14, 0.74)";
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = "#1e303a";
  c.stroke();

  const ox = left + T.pad + (innerW - cols * cell) / 2 + cell / 2 - minX * cell, oy = top + T.pad + cell / 2 - minY * cell;
  // Corridors under the cells.
  c.lineCap = "round";
  c.lineWidth = Math.max(1.5, cell * 0.13);
  for (let i = 0; i < rooms.length; i++)
    for (let j = i + 1; j < rooms.length; j++) {
      if (!adjacent(rooms[i], rooms[j])) continue;
      const a = states[i], b = states[j];
      c.strokeStyle = a !== "far" && a !== "known" && b !== "far" && b !== "known" ? "#557684"
        : a === "far" && b === "far" ? "#1b262e" : "#2f424d";
      c.beginPath();
      c.moveTo(ox + rooms[i].x * cell, oy + rooms[i].y * cell);
      c.lineTo(ox + rooms[j].x * cell, oy + rooms[j].y * cell);
      c.stroke();
    }
  const box = cell * 0.68, lw = o.touch ? 1.6 : 1.2, iconS = box * 0.3;
  let cur = -1;
  for (let i = 0; i < rooms.length; i++) {
    if (states[i] === "current") { cur = i; continue; }
    const x = ox + rooms[i].x * cell, y = oy + rooms[i].y * cell;
    drawNode(c, rooms[i], states[i], accent, x, y, box, box, y, iconS, lw);
  }
  if (cur >= 0) {
    const x = ox + rooms[cur].x * cell, y = oy + rooms[cur].y * cell;
    const pulse = (Math.sin(o.time * 4) + 1) / 2;
    const ring = box + 4 + pulse * (o.touch ? 5 : 4);
    roundRect(c, x - ring / 2, y - ring / 2, ring, ring, ring * 0.28);
    c.globalAlpha = 0.85 - pulse * 0.55;
    c.lineWidth = lw;
    c.strokeStyle = accent;
    c.stroke();
    c.globalAlpha = 1;
    drawNode(c, rooms[cur], "current", accent, x, y, box, box, y, iconS, lw);
  }

  // Floor label (and on touch a small "expand" mark: tapping the map opens the full map).
  const ly = bottom - T.pad * 0.6 - 1;
  c.font = `600 ${T.font}px ${FONT}`;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.fillStyle = accent;
  c.fillRect(left + T.pad, ly - T.font * 0.62, T.font * 0.42, T.font * 0.42);
  c.fillStyle = "#9bb6c2";
  c.fillText(label, left + T.pad + T.font * 0.75, ly);
  if (o.touch) {
    const s = T.font * 0.36, ex = right - T.pad - s, ey = ly - T.font * 0.4, k = s * 0.55;
    c.strokeStyle = "#9bb6c2";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(ex - s, ey - s + k); c.lineTo(ex - s, ey - s); c.lineTo(ex - s + k, ey - s);
    c.moveTo(ex + s - k, ey - s); c.lineTo(ex + s, ey - s); c.lineTo(ex + s, ey - s + k);
    c.moveTo(ex + s, ey + s - k); c.lineTo(ex + s, ey + s); c.lineTo(ex + s - k, ey + s);
    c.moveTo(ex - s + k, ey + s); c.lineTo(ex - s, ey + s); c.lineTo(ex - s, ey + s - k);
    c.stroke();
  }
  c.restore();
}

// ── Full map (pause dialog "mapa") ──────────────────────────────────────────────────────────

const LEGEND_STATES: [string, string][] = [
  ["current", "Estás aquí"], ["visited", "Visitada"], ["known", "Tras una puerta"], ["far", "Sin explorar"], ["cleared", "Despejada"],
];

/** Dialog HTML (with an <h2> title, as main.ts' generic card builder expects). */
export function fullMapHtml(g: Game): string {
  const rooms = g.visibleRooms;
  computeStates(g, rooms);
  const kinds: MapKind[] = [];
  let routes = false, total = 0, cleared = 0;
  rooms.forEach((r, i) => {
    if (fights(r)) { total++; if (r.clear) cleared++; }
    if (routeOf(r)) routes = true;
    const k = kindOf(r);
    if ((states[i] !== "far" || routeOf(r) || r.type === "rest" || r.type === "boss") && !kinds.includes(k)) kinds.push(k);
  });
  const order = Object.keys(KIND_COLOR) as MapKind[];
  kinds.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const item = (attr: string, text: string) => `<li><canvas class="map-ico" ${attr} aria-hidden="true"></canvas><span>${text}</span></li>`;
  return `<h2>MAPA · PISO ${pad2(g.level)}</h2>
    <p class="map-meta"><b>Sector ${sectorNumber(g)}</b> · Dificultad ${DIFFICULTY[g.difficulty].label} · Salas despejadas ${cleared}/${total}${g.floorEvent ? `<br><span class="run-event"><b>${describeEvent(g.floorEvent).title}</b> ${describeEvent(g.floorEvent).line}</span>` : ""}</p>
    <div class="map-stage"><canvas class="map-canvas" role="img" aria-label="Mapa del piso ${g.level}: estás en ${kindName(kindOf(g.room))}"></canvas></div>
    <div class="map-legend">
      <ul>${LEGEND_STATES.map(([id, text]) => item(`data-state="${id}"`, text)).join("")}</ul>
      <ul>${kinds.map((k) => item(`data-kind="${k}"`, kindName(k))).join("")}</ul>
      ${routes ? `<ul><li><i class="map-route" style="--route:${ROUTE_COLOR.short}"></i><span>Ruta corta</span></li><li><i class="map-route" style="--route:${ROUTE_COLOR.long}"></i><span>Ruta larga</span></li></ul>` : ""}
    </div>`;
}

function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== bw) canvas.width = bw;
  if (canvas.height !== bh) canvas.height = bh;
  const c = canvas.getContext("2d")!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}

/** Paints the map canvas and the legend icons inside the dialog `root`. Call after it is shown
 *  (it measures the canvas) and again on resize. */
let stageWatch: ResizeObserver | undefined;
export function paintFullMap(root: ParentNode, g: Game, watch = true) {
  const canvas = root.querySelector<HTMLCanvasElement>(".map-canvas");
  // Audit: repaint when the stage itself changes size (Modo grande, rotation, late fonts), not
  // only on window resize. The observer dies with the dialog's DOM.
  if (watch && canvas?.parentElement && typeof ResizeObserver !== "undefined") {
    stageWatch?.disconnect();
    const stage = canvas.parentElement;
    stageWatch = new ResizeObserver(() => { if (stage.isConnected && stage.clientWidth > 0) paintFullMap(root, g, false); else stageWatch?.disconnect(); });
    stageWatch.observe(stage);
  }
  if (canvas) drawFullMap(canvas, g);
  const accent = SECTOR_PALETTES[g.sector.palette].accent;
  root.querySelectorAll<HTMLCanvasElement>("canvas.map-ico").forEach((icon) => {
    const { c, w, h } = fitCanvas(icon);
    if (w < 8 || h < 8) return; // hidden or mid-teardown
    const kind = icon.dataset.kind as MapKind | undefined, state = icon.dataset.state;
    const sample = {
      x: 0, y: 0, type: "combat", clear: state === "cleared", rewarded: false,
      chests: [], vaultKeys: [], orbs: [], cover: [],
    } as Room;
    const bw = Math.min(w - 4, h * 1.25), bh = h - 4;
    if (kind) {
      sample.type = kind in MODE_NAMES ? "combat" : (kind as Room["type"]);
      if (kind in MODE_NAMES) sample.mode = kind as Room["mode"];
      sample.clear = !fights(sample);
      drawNode(c, sample, "visited", accent, w / 2, h / 2, bw, bh, h / 2, bh * 0.28, 1.2);
      return;
    }
    if (state === "far") {
      drawNode(c, sample, "far", accent, w / 2, h / 2, bw, bh, h / 2, bh * 0.28, 1.2);
      c.fillStyle = "#4d606c"; c.font = `700 ${bh * 0.6}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("?", w / 2, h / 2 + 1);
      return;
    }
    if (state === "cleared") sample.mode = "elite";
    drawNode(c, sample, state === "cleared" ? "visited" : (state as NodeState), accent, w / 2, h / 2, bw, bh, h / 2, bh * 0.28, 1.2);
  });
}

export function drawFullMap(canvas: HTMLCanvasElement, g: Game) {
  const { c, w, h } = fitCanvas(canvas);
  const rooms = g.visibleRooms;
  if (!rooms.length || w < 10 || h < 10) return;
  computeStates(g, rooms);
  const accent = SECTOR_PALETTES[g.sector.palette].accent;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const r of rooms) {
    minX = Math.min(minX, r.x); maxX = Math.max(maxX, r.x);
    minY = Math.min(minY, r.y); maxY = Math.max(maxY, r.y);
  }
  const cols = maxX - minX + 1, rows = maxY - minY + 1, pad = 10, topPad = 16;
  const cell = Math.min((w - pad * 2) / cols, (h - pad - topPad) / rows, 128);
  const ox = (w - cols * cell) / 2 + cell / 2 - minX * cell;
  const oy = topPad + (h - pad - topPad - rows * cell) / 2 + cell / 2 - minY * cell;
  const bw = cell * 0.84, bh = cell * 0.72, lw = cell > 60 ? 1.8 : 1.4;
  const at = (r: Room) => [ox + r.x * cell, oy + r.y * cell] as const;

  // Corridors.
  c.lineCap = "round";
  c.lineWidth = Math.max(3, cell * 0.08);
  for (let i = 0; i < rooms.length; i++)
    for (let j = i + 1; j < rooms.length; j++) {
      if (!adjacent(rooms[i], rooms[j])) continue;
      const a = states[i], b = states[j];
      const ra = routeOf(rooms[i]), rb = routeOf(rooms[j]);
      c.strokeStyle = ra && ra === rb ? ROUTE_COLOR[ra] + (a === "far" || b === "far" ? "55" : "aa")
        : a !== "far" && a !== "known" && b !== "far" && b !== "known" ? "#557684" : a === "far" && b === "far" ? "#1d2a33" : "#334753";
      const [x1, y1] = at(rooms[i]), [x2, y2] = at(rooms[j]);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }

  const labelFont = Math.max(8, Math.min(13, cell * 0.15));
  const withLabel = bh >= 30;
  const iconS = Math.min(bh * (withLabel ? 0.19 : 0.28), 13);
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i], [x, y] = at(r);
    // The full map is a route planner: rooms on either route, the rest room and the boss are
    // scanned from the start, so short vs long is an informed choice: the long route shows the
    // chests (and vault) it pays with. Rooms off both routes stay hidden.
    const state: NodeState = states[i] === "far" && (routeOf(r) || r.type === "rest" || r.type === "boss") ? "known" : states[i];
    if (state === "current") {
      c.save();
      c.shadowColor = accent; c.shadowBlur = 14;
      roundRect(c, x - bw / 2 - 3, y - bh / 2 - 3, bw + 6, bh + 6, Math.min(bw, bh) * 0.28);
      c.strokeStyle = accent; c.lineWidth = 1.5; c.stroke();
      c.restore();
    }
    const iconY = withLabel && state !== "far" ? y - bh * 0.13 : y;
    drawNode(c, r, state, accent, x, y, bw, bh, iconY, iconS, lw);
    const route = routeOf(r);
    if (route) {
      c.fillStyle = ROUTE_COLOR[route];
      c.globalAlpha = state === "far" ? 0.45 : 0.9;
      c.fillRect(x - bw * 0.3, y + bh / 2 - Math.max(2, bh * 0.06) - 2, bw * 0.6, Math.max(2, bh * 0.06));
      c.globalAlpha = 1;
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (state === "far") {
      c.fillStyle = "#4d606c";
      c.font = `700 ${Math.max(11, Math.min(24, bh * 0.38))}px ${FONT}`;
      c.fillText("?", x, y + 1);
    } else if (withLabel) {
      const name = kindName(kindOf(r));
      let size = labelFont;
      c.font = `600 ${size}px ${FONT}`;
      const fit = bw - 6, measured = c.measureText(name).width;
      if (measured > fit) { size = Math.max(7, (size * fit) / measured); c.font = `600 ${size}px ${FONT}`; }
      c.fillStyle = state === "current" ? "#ffffff" : state === "known" ? "#b5c6cf" : "#d6e3ea";
      c.fillText(name, x, y + bh * 0.24);
    }
  }

  // "TÚ" tag above the current room, and one tag per route above the route room nearest the start.
  const tag = (text: string, x: number, y: number, color: string) => {
    c.font = `700 ${Math.max(8, Math.min(11, cell * 0.13))}px ${FONT}`;
    const tw = c.measureText(text).width + 8, th = Math.max(12, Math.min(16, cell * 0.18));
    const tx = Math.max(2, Math.min(w - tw - 2, x - tw / 2)), ty = Math.max(1, y - th);
    roundRect(c, tx, ty, tw, th, 3);
    c.fillStyle = "#05090ee6"; c.fill();
    c.strokeStyle = color; c.lineWidth = 1; c.stroke();
    c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, tx + tw / 2, ty + th / 2 + 0.5);
  };
  const start = rooms.find((r) => r.type === "start") ?? g.room;
  for (const route of ["short", "long"] as const) {
    let best: Room | undefined, dist = Infinity;
    for (const r of rooms) {
      if (routeOf(r) !== route) continue;
      const d = Math.abs(r.x - start.x) + Math.abs(r.y - start.y);
      if (d < dist) { dist = d; best = r; }
    }
    if (best && best !== g.room) {
      const [x, y] = at(best);
      tag(route === "short" ? "RUTA CORTA" : "RUTA LARGA", x, y - bh / 2 - 2, ROUTE_COLOR[route]);
    }
  }
  const [cx, cy] = at(g.room);
  tag("TÚ", cx, cy - bh / 2 - 4, accent);
}
