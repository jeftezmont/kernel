import { Game } from "../game/sim";
import { bindingLabels, MOVEMENT_ACTIONS, POINTER_BINDINGS } from "../game/input";
import { drawAegisShield } from "./aegis";
import { drawFxV2, drawPlayerAndWeapon, drawRailCharge, drawRailGuide, drawShotsV2, setVfxQuality } from "./armas-v2";
import { drawRipperdocRoom } from "./ripperdoc";
import { drawRoomDarkness, drawRoomTrap } from "./roomTraps";
import { nullwallWallPoint } from "../levels/floor";
import {
  W,
  H,
  TAU,
  pink,
  lime,
  enemies,
  roomNames,
  SECTOR_PALETTES, BOSS_NAMES, CHEST_TUNING, NULLWALL_ROOM, AEGIS_SHIELD, PROGRESSION,
} from "../data/catalog";
export const MINIMAP_LAYOUT = { left: W - 145, bottom: 120, cell: 15, marker: 4 };
const movementKeys = MOVEMENT_ACTIONS.flatMap((action) => bindingLabels(action).slice(0, 1)).join(" ");
const jumpKey = bindingLabels("blink")[0];
const interactKey = bindingLabels("interact")[0];
export function arena(
  c: CanvasRenderingContext2D,
  g: Game,
  control = "teclado",
  showMap = true,
  showKeyboardHints = false,
  fullBleed = false,
  // Prompt 21: when the touch camera is zoomed, HUD-like layers (boss bar, minimap, notices)
  // are drawn with the whole-room transform so they stay on screen.
  hud?: { scale: number; x: number; y: number },
) {
  const rect = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const line = (
    x: number,
    y: number,
    X: number,
    Y: number,
    col: string,
    w = 1,
  ) => {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  const circle = (
    x: number,
    y: number,
    r: number,
    col: string,
    w = 1,
    a = 0,
    b = TAU,
  ) => {
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  const label = (
    s: string,
    x: number,
    y: number,
    col: string,
    size = 14,
    align: CanvasTextAlign = "center",
  ) => {
    c.fillStyle = col;
    c.font = size + 'px "IBM Plex Mono", monospace';
    c.textAlign = align;
    c.fillText(s, x, y);
  };
  const poly = (
    x: number,
    y: number,
    r: number,
    n: number,
    ang: number,
    col: string,
  ) => {
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = ang + (i * TAU) / n;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = "#10151e";
    c.fill();
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.stroke();
  };
  c.save();
  const palette = SECTOR_PALETTES[g.sector.palette];
  const dark = g.roomTrap?.kind === "glitch";
  const touch = control === "tactil";
  setVfxQuality(touch);
  // Touch and desktop Modo grande draw the floor past the arena so the screen edges are never empty.
  const bleed = touch || fullBleed;
  const transform = bleed ? c.getTransform() : null;
  const left = transform ? Math.floor(-transform.e / transform.a) : 0;
  const top = transform ? Math.floor(-transform.f / transform.d) : 0;
  const right = transform ? Math.ceil((c.canvas.width - transform.e) / transform.a) : W;
  const bottom = transform ? Math.ceil((c.canvas.height - transform.f) / transform.d) : H;
  rect(left, top, right - left, bottom - top, "#080e16");
  const shake = Math.max(g.shieldShake > 0 ? AEGIS_SHIELD.shake : 0, g.shake);
  const visualTime = g.time + (g.state === "victory" ? PROGRESSION.victoryBurstTime - g.victoryTime : 0);
  c.translate(Math.sin(visualTime * 110) * shake + g.kick.x, Math.cos(visualTime * 98) * shake + g.kick.y);
  const pad = bleed ? 32 : 0; // Cover the edges even while the camera shakes.
  c.beginPath();
  c.strokeStyle = palette.grid;
  c.lineWidth = 1;
  // Prompt 21: a quieter floor on touch so bullets and enemies stand out on a small screen.
  c.globalAlpha = touch ? 0.4 : 1;
  for (let i = Math.floor((left - pad) / 32) * 32; i < right + pad; i += 32) {
    c.moveTo(i, top - pad);
    c.lineTo(i, bottom + pad);
  }
  for (let j = Math.floor((top - pad) / 32) * 32; j < bottom + pad; j += 32) {
    c.moveTo(left - pad, j);
    c.lineTo(right + pad, j);
  }
  c.stroke();
  c.globalAlpha = 1;
  const firstDot = (edge: number) => bleed ? 32 + Math.floor((edge - pad - 32) / 96) * 96 : 32;
  if (!touch)
    for (let x = firstDot(left); x < right + pad; x += 96)
      for (let y = firstDot(top); y < bottom + pad; y += 96)
        rect(x - 1, y - 1, 3, 3, palette.dot);
  if (fullBleed && !touch) {
    // Outside the room the floor fades a little, so the arena reads as the lit space.
    const shade = "#04060acc";
    rect(left - pad, top - pad, -left + pad, bottom - top + pad * 2, shade);
    rect(W, top - pad, right - W + pad, bottom - top + pad * 2, shade);
    rect(0, top - pad, W, -top + pad, shade);
    rect(0, H, W, bottom - H + pad, shade);
  }
  if (bleed) {
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
  }
  for (const f of g.fx) {
    if (f.type !== "ring" && f.type !== "emp") continue;
    const age = 1 - f.t / f.life,
      radius = age * (f.type === "emp" ? 750 : 80) * (Number(f.label) || 1),
      edge = radius + 24,
      outer = edge * edge,
      inner = Math.max(0, radius - 24) ** 2;
    c.globalAlpha = (1 - age) * 0.45;
    for (let x = Math.max(32, Math.ceil((f.x - edge) / 32) * 32); x < W && x <= f.x + edge; x += 32)
      for (let y = Math.max(32, Math.ceil((f.y - edge) / 32) * 32); y < H && y <= f.y + edge; y += 32) {
        const squared = (x - f.x) ** 2 + (y - f.y) ** 2;
        if (squared <= outer && squared >= inner) {
          const delta = Math.abs(Math.sqrt(squared) - radius);
          const shift = (1 - delta / 24) * 7;
          line(x - 8, y, x, y - shift, f.color);
          line(x, y - shift, x + 8, y, f.color);
        }
      }
    c.globalAlpha = 1;
  }
  const bounds = g.bounds;
  if (bounds.left > 0) {
    rect(0, 0, bounds.left, H, "#080a12de");
    rect(bounds.right, 0, W - bounds.right, H, "#080a12de");
    rect(bounds.left, 0, bounds.right - bounds.left, bounds.top, "#080a12de");
    rect(bounds.left, bounds.bottom, bounds.right - bounds.left, H - bounds.bottom, "#080a12de");
  }
  c.strokeStyle = bounds.left > 0 ? palette.accent : palette.wall;
  c.lineWidth = 3;
  c.strokeRect(bounds.left + 12, bounds.top + 12, bounds.right - bounds.left - 24, bounds.bottom - bounds.top - 24);
  g.neighbors().forEach((r, i) => {
    if (!r || bounds.left > 0) return;
    const x = [W / 2, W - 12, W / 2, 12][i],
      y = [12, H / 2, H - 12, H / 2][i],
      col = !g.room.clear ? pink : r.type === "boss" ? "#ff9842" : palette.accent;
    c.save();
    c.translate(x, y);
    c.rotate((i * Math.PI) / 2);
    rect(-70, -5, 140, 14, "#081019");
    line(-68, 0, 68, 0, col, g.room.clear ? 1 : 5);
    line(-70, 0, -70, 14, col, 4);
    line(70, 0, 70, 14, col, 4);
    label(
      g.room.clear ? roomNames[r.type].toUpperCase() : "BLOQUEADA",
      0,
      27,
      col,
      12,
    );
    c.restore();
  });
  const wall = g.hiddenNullwallWall;
  if (wall) {
    const { x, y } = nullwallWallPoint(wall.side);
    const { visual, markHalfWidth } = NULLWALL_ROOM;
    c.save();
    c.translate(x, y);
    c.rotate(wall.side * TAU / 4);
    c.globalAlpha = visual.crackAlpha;
    c.lineWidth = 2;
    const crack = (color: string, offset = 0) => {
      c.beginPath();
      for (const [dx, dy] of visual.crack) c.lineTo(dx * markHalfWidth + offset, dy * visual.crackDepth + offset);
      c.strokeStyle = color;
      c.stroke();
    };
    crack(pink);
    if (Math.sin(g.time * visual.flickerHz * TAU) > 0) crack(palette.accent, visual.glitchOffset);
    c.restore();
  }
  if (g.room.type === "start" && !touch) {
    label("SECTOR DE ENTRADA", W / 2, H / 2 - 65, "#427681", 24);
    if (showKeyboardHints) {
      const movement = control === "raton" ? POINTER_BINDINGS.follow.label : movementKeys;
      const jump = control === "raton" ? POINTER_BINDINGS.blink.label : jumpKey;
      const instructions = [
        movement && `${movement} · MOVERSE`,
        `${POINTER_BINDINGS.fire.label} · DISPARAR`,
        jump && `${jump} · SALTO`,
      ].filter(Boolean).join("     /     ");
      label(
        instructions.toUpperCase(),
        W / 2,
        H / 2 + 76,
        "#69939a",
        16,
      );
    }
    label(
      "Camina hacia la puerta iluminada para cruzar.",
      W / 2,
      H / 2 + 107,
      "#729199",
    );
  }
  if (g.roomTrap) drawRoomTrap(c, g.roomTrap, palette.accent, touch);
  for (const b of g.room.cover) {
    if (g.room.type === "clinic") break;
    rect(b.x, b.y, b.w, b.h, "#15232d");
    c.strokeStyle = "#50818c";
    c.lineWidth = 2;
    c.strokeRect(b.x, b.y, b.w, b.h);
    c.strokeRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
    for (let k = 8; k < b.w - 6; k += 12)
      line(b.x + k, b.y + 7, b.x + k - 5, b.y + 14, "#407886");
  }
  for (const chest of g.room.chests) {
    const { x, y, opened, tier } = chest;
    const color = opened ? palette.dot : tier === "vault" ? "#ffbb55" : tier === "rare" ? "#c385ff" : lime;
    const scale = g.room.type === "combat" ? 0.65 : 1;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.shadowColor = color;
    c.shadowBlur = touch ? 0 : 9;
    poly(0, 0, 30, tier === "vault" ? 6 : 4, tier === "vault" ? 0 : Math.PI / 4, color);
    circle(0, 0, 41, color);
    rect(-6, -4, 12, 9, color);
    if (tier === "vault" && !opened && !chest.free) circle(0, -5, 4, color, 2, Math.PI, 0);
    c.restore();
    const name = tier === "vault" ? "BÓVEDA" : tier === "rare" ? "COFRE RARO" : "COFRE COMÚN";
    const action = opened ? " · ABIERTO" : chest.free ? " · GRATIS" : tier === "vault" ? " · LLAVE O " + CHEST_TUNING.vaultPrice + " CR" : "";
    label(name + action, x, y + 56 * scale, color, 14);
    if (touch && g.nearbyChest === chest) label("USAR · ABRIR", x, y + 56 * scale + 20, color, 14);
  }
  if (g.room.secret) {
    const { fragments, terminal, visual } = NULLWALL_ROOM;
    if (!g.room.secret.fragmentsTaken) {
      const y = fragments.y + Math.sin(g.time * visual.flickerHz) * visual.fragmentFloat;
      poly(fragments.x, y, visual.fragmentRadius, 4, 0, lime);
      label(`+${fragments.amount} FRAGMENTOS`, fragments.x, fragments.y + visual.terminalHeight, lime);
    }
    const left = terminal.x - visual.terminalWidth / 2, top = terminal.y - visual.terminalHeight / 2;
    rect(left, top, visual.terminalWidth, visual.terminalHeight, "#10151e");
    c.strokeStyle = pink;
    c.lineWidth = 2;
    c.strokeRect(left, top, visual.terminalWidth, visual.terminalHeight);
    label("//", terminal.x, terminal.y + visual.fragmentRadius, pink);
    label(g.room.secret.terminalRead ? "VOLVER A LEER" : touch && g.nearNullwallTerminal ? "USAR · LEER TERMINAL" : "TERMINAL",
      terminal.x, terminal.y + visual.terminalHeight, pink);
  }
  if (g.room.type === "boss" && g.room.clear && g.state !== "victory") {
    poly(W / 2, H / 2, 32, 6, 0, lime);
    circle(W / 2, H / 2, 43, lime);
    label(touch ? "USAR · ASCENSOR KERNEL" : "ASCENSOR KERNEL", W / 2, H / 2 + 69, lime);
  }
  if (g.room.type === "clinic") drawRipperdocRoom(c, g, control);
  for (const encounter of g.encounters) encounter.drawBack?.(c, g, touch);
  for (const f of g.foes) {
    if (f.hp <= 0) continue;
    if (g.encounters.some((encounter) => encounter.drawFoe?.(c, g, f, touch))) continue;
    const col = f.flash > 0 ? "white" : f.k === "aegis" && f.shield <= 0 ? "#a5325d" : enemies[f.k].color,
      r = f.k === "boss" ? 38 : 17;
    const sides = f.k === "hunter" ? 3 : f.k === "sentry" ? 4 : 6;
    const angle = f.k === "node" ? (g.ghost > 0 ? f.angle : g.time) : f.angle;
    if (g.breaching) {
      const offset = Math.sin(g.time * 30 + f.id) * 6;
      poly(f.x + offset, f.y - 2, r, sides, angle, "#00f0ff88");
      poly(f.x - offset, f.y + 2, r, sides, angle, "#ff347b88");
    }
    if (f.spawn > 0) {
      circle(f.x, f.y, r + f.spawn * 42, col, 1);
      circle(f.x, f.y, r, col, 1, 0, (g.time * 5) % TAU);
      continue;
    }
    if (
      (f.k === "hunter" && f.charge > 0.35) ||
      (f.k === "boss" && f.charge > 0)
    ) {
      const firing = f.k === "boss" && f.charge < 1.65;
      line(
        f.x,
        f.y,
        f.x + Math.cos(f.angle) * 1400,
        f.y + Math.sin(f.angle) * 1400,
        firing ? "#ff2a6d" : "#ff418a83",
        firing ? 9 : 1.5,
      );
    }
    c.shadowColor = col;
    c.shadowBlur = touch ? 0 : 10;
    poly(
      f.x,
      f.y,
      r,
      sides,
      angle,
      col,
    );
    poly(f.x, f.y, r * 0.53, 4, g.time, col);
    c.shadowBlur = 0;
    if (f.k === "aegis") drawAegisShield(c, f, g.time, touch);
    if (f.k === "boss") circle(f.x, f.y, 50, col, 1);
  }
  if (g.weapon === 3 && g.railAiming) drawRailGuide(c, g);
  drawShotsV2(c, g, dark ? "player" : undefined);
  for (const o of g.room.orbs) {
    const col =
        o.kind === "vital"
          ? "#ff5387"
          : o.kind === "dorado"
            ? "#ffd454"
            : "#73ffab",
      y = o.y + Math.sin(g.time * 3 + o.x) * 2;
    c.save();
    c.shadowBlur = touch ? 0 : 12;
    c.shadowColor = col;
    circle(o.x, y, o.kind === "curacion" ? 9 : 13, col, 2);
    if (o.kind === "vital") {
      const rows = [
        "0110110",
        "1111111",
        "1111111",
        "0111110",
        "0011100",
        "0001000",
      ];
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++)
          if (row[i] === "1") rect(o.x - 7 + 2 * i, y - 6 + j * 2, 2, 2, col);
      });
    } else if (o.kind === "dorado") poly(o.x, y, 7, 4, -Math.PI / 2, col);
    else {
      line(o.x - 4, y, o.x + 4, y, col, 2);
      line(o.x, y - 4, o.x, y + 4, col, 2);
    }
    c.restore();
  }
  for (const l of g.loot) poly(l.x, l.y, 5, 4, g.time, lime);
  for (const key of g.room.vaultKeys) {
    const y = key.y + Math.sin(g.time * 4) * 3;
    circle(key.x - 5, y, 5, "#ffc548", 2);
    line(key.x, y, key.x + 12, y, "#ffc548", 2);
    line(key.x + 9, y, key.x + 9, y + 5, "#ffc548", 2);
  }
  drawPlayerAndWeapon(c, g);
  if (g.drone > 0) {
    // Prompt 24 · Dron centinela orbiting the player.
    const d = g.dronePoint();
    c.save();
    c.translate(d.x, d.y);
    c.rotate(g.time * 4);
    c.strokeStyle = lime;
    c.lineWidth = 2;
    c.shadowColor = lime;
    c.shadowBlur = touch ? 0 : 8;
    c.globalAlpha = g.drone < 1.5 ? 0.4 + 0.6 * Math.abs(Math.sin(g.time * 12)) : 1;
    c.beginPath();
    c.moveTo(0, -7); c.lineTo(7, 0); c.lineTo(0, 7); c.lineTo(-7, 0); c.closePath();
    c.stroke();
    c.restore();
  }
  if (g.weapon === 3 && g.railCharge > 0) drawRailCharge(c, g.p, g.aim, g.railCharge);
  drawFxV2(c, g);
  for (const encounter of g.encounters) encounter.drawFront?.(c, g, touch);
  for (const f of g.fx) {
    if (f.type !== "shield-line") continue;
    c.globalAlpha = Math.max(0, f.t / f.life);
    const a = Number(f.label) + (f.life - f.t) * 5;
    line(f.x, f.y, f.x + Math.cos(a) * 6, f.y + Math.sin(a) * 6, f.color, 2);
  }
  c.globalAlpha = 1;
  if (dark) {
    drawRoomDarkness(c, g.p);
    drawShotsV2(c, g, "foe");
  }
  c.restore();
  if (hud) c.setTransform(hud.scale, 0, 0, hud.scale, hud.x, hud.y);
  const boss = g.foes.find((f) => f.k === "boss" && f.hp > 0);
  if (boss) {
    rect(W * 0.27, 44, W * 0.46, 5, "#54243b");
    rect(W * 0.27, 44, (W * 0.46 * boss.hp) / boss.max, 5, pink);
    label(BOSS_NAMES[g.bossId], W / 2, 35, pink);
  }
  if (showMap) {
    // Las conexiones se dibujan debajo de los marcadores de sala.
    const rooms = g.visibleRooms,
      map = MINIMAP_LAYOUT,
      minX = Math.min(...rooms.map((r) => r.x)),
      maxY = Math.max(...rooms.map((r) => r.y));
    const pos = (r: { x: number; y: number }) => [
      map.left + (r.x - minX) * map.cell,
      map.bottom + (r.y - maxY) * map.cell,
    ];
    for (const r of rooms) {
      const [x, y] = pos(r);
      for (const next of rooms)
        if (Math.abs(r.x - next.x) + Math.abs(r.y - next.y) === 1) {
          const [u, v] = pos(next);
          line(x, y, u, v, "#45616e", 2);
        }
    }
    for (const r of rooms) {
      const [x, y] = pos(r);
      rect(
        x - map.marker,
        y - map.marker,
        map.marker * 2,
        map.marker * 2,
        r === g.room
          ? palette.accent
          : r.type === "boss"
            ? pink
            : r.type === "vault" ? "#ffbb55" : r.type === "chest"
              ? lime
              : r.type === "clinic"
                ? "#c385ff"
                : r.clear
                  ? "#7595a0"
                  : "#404957",
      );
    }
  }
  if (g.cosmeticToastTime > 0) label(g.cosmeticToast, W / 2, 108, "#ffc548", 15);
  if (g.noticeTime > 0) label(g.notice, W / 2, 82, "#e7ffff", 18);
}
