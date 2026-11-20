// Prompt 36 · Room objectives. Each mode is an Encounter plugged into the room when it is entered
// (sim.enter → createRoomMode). Sim hands the mode the room's already difficulty-scaled spawn list
// through takeGroup() and spawns only what it returns; the mode keeps the rest and drives its own
// spawns. A mode is recreated on every entry, so a retry after a revive starts it fresh.
import { BOSS_TUNING, ENEMY_TUNING, H, TAU, W, floorHp, type Kind } from "../data/catalog";
import { DIFFICULTY } from "../data/difficulty";
import { ROOM_MODES, ROOM_MODE_LABELS } from "../data/roomModes";
import { combatRewardPosition } from "../levels/rooms";
import type { Room, RoomMode } from "../levels/floor";
import { aimAt, circle, distance, fan, hex, ring, type Encounter, type Point } from "./battle";
import type { Foe, Game } from "./sim";

export type SpawnPoint = Point & { k: Kind };
export type RoomModeEncounter = Encounter & {
  mode: RoomMode;
  // Called by sim.enter with the room's scaled spawn list; returns what sim should spawn now.
  takeGroup: (g: Game, spawns: SpawnPoint[]) => SpawnPoint[];
  // Short HUD line ("OLEADA 2/3", "SOBREVIVE · 12 s"…); "" once the room is clear.
  objective: (g: Game) => string;
};

const cyan = "#53f8ed", pink = "#ff347b", lime = "#a8ff35", amber = "#ffc548", frost = "#96ecff";
const FONT = '"IBM Plex Mono", monospace';

/** Short objective label for the HUD/map ("" when there is none). */
export function roomObjective(g: Game): string {
  for (const encounter of g.encounters)
    if ("objective" in encounter) return (encounter as RoomModeEncounter).objective(g);
  return "";
}

export function createRoomMode(g: Game, room: Room): RoomModeEncounter | undefined {
  if (room.type !== "combat" || !room.mode || room.clear) return undefined;
  // The two tutorial rooms of floor 1 stay classic.
  if (g.level === 1 && g.rooms.filter((r) => r.type === "combat").indexOf(room) < 2) return undefined;
  switch (room.mode) {
    case "waves": return waves(room);
    case "survive": return survive(room);
    case "core": return core(room);
    case "elite": return elite(room);
    case "cold": return cold(room);
    case "miniboss": return miniboss(room);
  }
}

// ---------- shared helpers ----------

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, size = 12) {
  c.font = `${size}px ${FONT}`;
  c.textAlign = "center";
  c.fillStyle = color;
  c.fillText(s, x, y);
}

function objectiveLine(c: CanvasRenderingContext2D, s: string, color: string, touch: boolean) {
  if (!s) return;
  c.save();
  c.shadowColor = color;
  c.shadowBlur = touch ? 0 : 6;
  text(c, s, W / 2, 30, color, 13);
  c.restore();
}

function bar(c: CanvasRenderingContext2D, f: Foe, radius: number, color: string) {
  const w = radius * 2.2, y = f.y - radius - 14;
  c.fillStyle = "#2a1a24";
  c.fillRect(f.x - w / 2, y, w, 3);
  c.fillStyle = color;
  c.fillRect(f.x - w / 2, y, w * Math.max(0, f.hp) / f.max, 3);
}

/** A free spot on the room's spawn rings, preferably far from the player. */
function spawnPoint(g: Game, minDistance: number): Point {
  const points: Point[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    for (const scale of [1, 1.5]) {
      const p = { x: W / 2 + Math.cos(a) * 230 * scale, y: H / 2 + Math.sin(a) * 130 * scale };
      if (p.x < g.bounds.left + 40 || p.x > g.bounds.right - 40 || p.y < g.bounds.top + 40 || p.y > g.bounds.bottom - 40) continue;
      if (!g.solid(p.x, p.y, 24)) points.push(p);
    }
  }
  if (!points.length) return { x: W / 2, y: H / 2 };
  const far = points.filter((p) => distance(p, g.p) >= minDistance);
  if (far.length) return far[Math.floor(Math.random() * far.length)];
  return points.reduce((a, b) => (distance(b, g.p) > distance(a, g.p) ? b : a));
}

function spawnAt(g: Game, s: SpawnPoint, minDistance = 140) {
  const p = distance(s, g.p) < minDistance ? spawnPoint(g, minDistance) : s;
  return g.spawn(s.k, p.x, p.y);
}

function alive(g: Game, except?: Foe) {
  return g.foes.filter((f) => f.hp > 0 && f !== except).length;
}

function base(mode: RoomMode, room: Room) {
  let taken = false;
  return {
    mode,
    get active() { return taken; },
    take() { taken = true; },
    live(g: Game) { return taken && g.room === room && !room.clear; },
    start(g: Game) { if (taken && !room.clear) g.msg(ROOM_MODE_LABELS[mode].notice); },
  };
}

// ---------- OLEADAS ----------

function waves(room: Room): RoomModeEncounter {
  const cfg = ROOM_MODES.waves, state = base("waves", room);
  let queue: SpawnPoint[][] = [];
  let total = 1, wave = 1, wait = 0, empty = 0;
  return {
    mode: "waves",
    start: state.start,
    takeGroup(_g, spawns) {
      state.take();
      total = Math.max(1, Math.min(cfg.count, spawns.length));
      const chunks: SpawnPoint[][] = Array.from({ length: total }, () => []);
      // Spread evenly; the earlier waves get the remainder so wave 1 is never the smallest.
      const size = Math.floor(spawns.length / total), extra = spawns.length % total;
      let i = 0;
      for (let w = 0; w < total; w++) {
        const n = size + (w < extra ? 1 : 0);
        chunks[w] = spawns.slice(i, i + n);
        i += n;
      }
      queue = chunks.slice(1);
      return chunks[0];
    },
    pending: () => queue.length > 0,
    tick(g, dt) {
      if (!state.live(g) || !queue.length) return;
      wait += dt;
      empty = alive(g) ? 0 : empty + dt;
      if (empty < cfg.gap && wait < cfg.maxDelay) return;
      for (const s of queue.shift()!) spawnAt(g, s);
      wave++;
      wait = empty = 0;
      g.msg(`OLEADA ${wave}/${total}`);
      g.sound.push("warn");
    },
    objective: (g) => (g.room.clear ? "" : `OLEADA ${wave}/${total}`),
    drawFront(c, g, touch) {
      if (!state.live(g)) return;
      const next = queue.length ? ` · SIGUIENTE EN ${Math.ceil(Math.max(0, cfg.maxDelay - wait))} s` : "";
      objectiveLine(c, `OLEADA ${wave}/${total}${next}`, cyan, touch);
    },
  };
}

// ---------- SOBREVIVE ----------

function survive(room: Room): RoomModeEncounter {
  const cfg = ROOM_MODES.survive, state = base("survive", room);
  let kinds: Kind[] = [];
  let cap = 1, left: number = cfg.duration, timer = 0, next = 0, done = false;
  return {
    mode: "survive",
    start: state.start,
    takeGroup(_g, spawns) {
      state.take();
      kinds = spawns.map((s) => s.k);
      if (!kinds.length) kinds = ["sentry"];
      cap = Math.max(1, Math.min(cfg.cap, spawns.length));
      const first = spawns.slice(0, Math.min(cfg.firstBatch, cap));
      next = first.length;
      return first;
    },
    pending: () => state.active && !done,
    tick(g, dt) {
      if (done || !state.live(g)) return;
      left -= dt;
      if (left <= 0) {
        done = true;
        for (const f of g.foes) {
          if (f.hp <= 0) continue;
          g.effect("ring", f, lime, 0.5);
          f.hp = 0;
        }
        g.shots = g.shots.filter((s) => !s.foe);
        g.effect("emp", g.p, lime, 0.7);
        g.msg("SEÑAL ESTABILIZADA · SALA DESPEJADA");
        return;
      }
      timer += dt;
      if (timer < cfg.interval) return;
      timer = 0;
      const free = Math.min(cfg.batch, cap - alive(g));
      for (let i = 0; i < free; i++) {
        const p = spawnPoint(g, cfg.minDistance);
        g.spawn(kinds[next++ % kinds.length], p.x, p.y);
      }
    },
    objective: (g) => (g.room.clear || done ? "" : `SOBREVIVE · ${Math.ceil(Math.max(0, left))} s`),
    drawFront(c, g, touch) {
      if (done || !state.live(g)) return;
      const s = Math.ceil(Math.max(0, left));
      const urgent = left < 5;
      c.save();
      c.shadowColor = lime;
      c.shadowBlur = touch ? 0 : 10;
      text(c, "SOBREVIVE", W / 2, 28, lime, 12);
      text(c, `${s}`.padStart(2, "0") + " s", W / 2, 58, urgent && Math.sin(g.time * 14) > 0 ? "#ffffff" : lime, 26);
      c.restore();
      const w = 220;
      c.fillStyle = "#1b2a14";
      c.fillRect(W / 2 - w / 2, 66, w, 3);
      c.fillStyle = lime;
      c.fillRect(W / 2 - w / 2, 66, w * Math.max(0, left) / cfg.duration, 3);
    },
  };
}

// ---------- NÚCLEO ----------

function core(room: Room): RoomModeEncounter {
  const cfg = ROOM_MODES.core, state = base("core", room);
  let node: Foe | undefined;
  let kinds: Kind[] = [];
  let timer = 0, next = 0, dead = false;
  const shielded = (g: Game) => !!node && alive(g, node) > 0;
  return {
    mode: "core",
    start: state.start,
    takeGroup(g, spawns) {
      state.take();
      const spot = combatRewardPosition(room);
      node = g.spawn("node", spot.x, spot.y);
      node.max = node.hp = Math.round(node.max * cfg.hpMultiplier);
      kinds = spawns.map((s) => s.k);
      if (!kinds.length) kinds = ["sentry"];
      const first = spawns.slice(0, cfg.firstBatch);
      next = first.length;
      return first;
    },
    // Never softlock: only a living core keeps the room open.
    pending: () => state.active && !dead && !!node && node.hp > 0,
    ai: (_g, f) => f === node,
    radius: (f) => (f === node ? cfg.radius : undefined),
    damageFactor: (g, f) => (f === node && shielded(g) ? cfg.shieldedDamage : 1),
    onKill(g, f) {
      if (f !== node) return;
      dead = true;
      g.burst(f, pink);
      g.effect("emp", f, pink, 0.6);
      g.shake = Math.max(g.shake, 6);
      g.msg(alive(g, f) ? "NÚCLEO DESTRUIDO · LIMPIA LA SALA" : "NÚCLEO DESTRUIDO");
    },
    tick(g, dt) {
      if (dead || !node || !state.live(g) || node.spawn > 0) return;
      timer += dt;
      if (timer < cfg.reinforceInterval) return;
      timer = 0;
      const n = Math.min(cfg.reinforceBatch, cfg.cap - alive(g, node));
      for (let i = 0; i < n; i++) {
        const a = g.time * 1.7 + i * Math.PI;
        let x = node.x + Math.cos(a) * 90, y = node.y + Math.sin(a) * 70;
        if (g.solid(x, y, 20)) ({ x, y } = spawnPoint(g, 160));
        g.spawn(kinds[next++ % kinds.length], x, y);
      }
      if (n > 0) {
        g.effect("ring", node, pink, 0.5, "2");
        g.sound.push("warn");
      }
    },
    objective: (g) => {
      if (g.room.clear) return "";
      return node && !dead ? `NÚCLEO · ${Math.ceil(100 * node.hp / node.max)} %` : "LIMPIA LA SALA";
    },
    drawFoe(c, g, f, touch) {
      if (f !== node) return false;
      const color = f.flash > 0 ? "#ffffff" : pink;
      c.save();
      c.lineWidth = 2;
      if (f.spawn > 0) {
        circle(c, f, cfg.radius + f.spawn * 42, pink);
        c.restore();
        return true;
      }
      c.shadowColor = pink;
      c.shadowBlur = touch ? 0 : 12;
      hex(c, f, cfg.radius, color, g.time * 0.4);
      hex(c, f, cfg.radius * 0.5, color, -g.time * 1.2, 4);
      if (shielded(g)) {
        c.setLineDash([10, 5]);
        c.lineDashOffset = g.time * 20;
        circle(c, f, cfg.radius + 12, "#ff7fae");
        c.setLineDash([]);
      } else {
        c.globalAlpha = 0.55 + 0.25 * Math.sin(g.time * 9);
        circle(c, f, cfg.radius + 10, pink);
        c.globalAlpha = 1;
      }
      c.shadowBlur = 0;
      bar(c, f, cfg.radius, pink);
      text(c, shielded(g) ? "NÚCLEO · PROTEGIDO" : "NÚCLEO · EXPUESTO", f.x, f.y - cfg.radius - 22, pink, 11);
      c.restore();
      return true;
    },
    drawFront(c, g, touch) {
      if (!state.live(g)) return;
      objectiveLine(c, dead ? "NÚCLEO DESTRUIDO · LIMPIA LA SALA" : "DESTRUYE EL NÚCLEO", pink, touch);
    },
  };
}

// ---------- ÉLITE ----------

function elite(room: Room): RoomModeEncounter {
  const cfg = ROOM_MODES.elite, state = base("elite", room);
  let boss: Foe | undefined;
  let dead = false;
  return {
    mode: "elite",
    start: state.start,
    takeGroup(g, spawns) {
      state.take();
      const at = spawns[0] ?? { x: W / 2, y: H / 2 };
      boss = g.spawn("hunter", at.x, at.y);
      boss.max = boss.hp = Math.round(boss.max * cfg.hpMultiplier);
      const escorts = spawns.length >= 8 ? cfg.escorts[1] : cfg.escorts[0];
      return spawns.slice(1, 1 + escorts);
    },
    radius: (f) => (f === boss ? cfg.radius : undefined),
    ai(g, f) {
      if (f !== boss) return false;
      // Default hunter AI still runs; this only widens its contact to match the bigger body.
      if (distance(f, g.p) < cfg.radius + cfg.contactPadding) g.hurt();
      return false;
    },
    onKill(g, f) {
      if (f !== boss) return;
      dead = true;
      // Audit: paid once per room, so dying and reviving here cannot farm keys.
      if (!room.modePaid) room.vaultKeys.push({ x: f.x, y: f.y, sure: true } as Room["vaultKeys"][number]);
      room.modePaid = true;
      g.burst(f, amber);
      g.effect("emp", f, amber, 0.6);
      g.sound.push("unlock");
      g.msg("ÉLITE ABATIDO · LLAVE DE BÓVEDA");
    },
    objective: (g) => (g.room.clear ? "" : boss && !dead ? `ÉLITE · ${Math.ceil(100 * boss.hp / boss.max)} %` : "LIMPIA LA SALA"),
    drawFoe(c, g, f, touch) {
      if (f !== boss) return false;
      const color = f.flash > 0 ? "#ffffff" : amber;
      c.save();
      c.lineWidth = 2;
      if (f.spawn > 0) {
        circle(c, f, cfg.radius + f.spawn * 42, amber);
        c.restore();
        return true;
      }
      if (f.charge > 0.35) {
        c.strokeStyle = "#ff418a83";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(f.x, f.y);
        c.lineTo(f.x + Math.cos(f.angle) * 1400, f.y + Math.sin(f.angle) * 1400);
        c.stroke();
        c.lineWidth = 2;
      }
      c.shadowColor = amber;
      c.shadowBlur = touch ? 0 : 12;
      hex(c, f, cfg.radius, color, f.angle, 3);
      hex(c, f, cfg.radius * 0.45, color, g.time, 4);
      circle(c, f, cfg.radius + 8, "#ffc54866");
      // Crown marker.
      const y = f.y - cfg.radius - 12;
      c.beginPath();
      c.moveTo(f.x - 11, y + 6);
      c.lineTo(f.x - 11, y - 3);
      c.lineTo(f.x - 5, y + 2);
      c.lineTo(f.x, y - 7);
      c.lineTo(f.x + 5, y + 2);
      c.lineTo(f.x + 11, y - 3);
      c.lineTo(f.x + 11, y + 6);
      c.closePath();
      c.strokeStyle = amber;
      c.stroke();
      c.shadowBlur = 0;
      bar(c, f, cfg.radius + 6, amber);
      c.restore();
      return true;
    },
    drawFront(c, g, touch) {
      if (!state.live(g)) return;
      objectiveLine(c, dead ? "ÉLITE ABATIDO · LIMPIA LA SALA" : "ÉLITE · SUELTA UNA LLAVE DE BÓVEDA", amber, touch);
    },
  };
}

// ---------- SALA FRÍA ----------

function cold(room: Room): RoomModeEncounter {
  const cfg = ROOM_MODES.cold, state = base("cold", room);
  return {
    mode: "cold",
    start: state.start,
    takeGroup(_g, spawns) {
      state.take();
      return spawns;
    },
    tick(g, dt) {
      if (!state.live(g)) return;
      g.cooling = true;
      g.temp(-cfg.drain * dt);
    },
    objective: (g) => (g.room.clear ? "" : `SALA FRÍA · −${cfg.drain} °C/s`),
    drawBack(c, g) {
      if (!state.live(g)) return;
      const { left, right, top, bottom } = g.bounds;
      c.save();
      c.fillStyle = "#53cfff0b";
      c.fillRect(left, top, right - left, bottom - top);
      const edge = 46;
      const sides: [number, number, number, number, number, number, number, number][] = [
        [left, top, right - left, edge, 0, top, 0, top + edge],
        [left, bottom - edge, right - left, edge, 0, bottom, 0, bottom - edge],
        [left, top, edge, bottom - top, left, 0, left + edge, 0],
        [right - edge, top, edge, bottom - top, right, 0, right - edge, 0],
      ];
      for (const [x, y, w, h, x0, y0, x1, y1] of sides) {
        const grad = c.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, "#96ecff30");
        grad.addColorStop(1, "#96ecff00");
        c.fillStyle = grad;
        c.fillRect(x, y, w, h);
      }
      c.setLineDash([3, 9]);
      c.lineDashOffset = g.time * 6;
      c.strokeStyle = "#96ecff55";
      c.lineWidth = 1.5;
      c.strokeRect(left + 10, top + 10, right - left - 20, bottom - top - 20);
      c.restore();
    },
    drawFront(c, g, touch) {
      if (!state.live(g)) return;
      objectiveLine(c, `SALA FRÍA · −${cfg.drain} °C/s`, frost, touch);
    },
  };
}

// ---------- MINI-JEFE ----------

type Attack = "move" | "warnRing" | "warnFan" | "fan";

function miniboss(room: Room): RoomModeEncounter {
  const cfg = ROOM_MODES.miniboss, state = base("miniboss", room);
  let boss: Foe | undefined;
  let dead = false;
  let phase: Attack = "move", next: "ring" | "fan" = "ring";
  let timer: number = cfg.move, lock = 0, volleys = 0;
  const enraged = (f: Foe) => (f.hp < f.max * cfg.enrageAt ? 1 : 0);
  return {
    mode: "miniboss",
    start: state.start,
    takeGroup(g, spawns) {
      state.take();
      const spot = combatRewardPosition(room);
      boss = g.spawn("node", spot.x, spot.y);
      const bossBase = g.level === 1 ? ENEMY_TUNING.firstBossHp : BOSS_TUNING[g.bossId].hp;
      boss.max = boss.hp = Math.max(1, Math.round(floorHp(bossBase, g.level) * DIFFICULTY[g.difficulty].hp * cfg.bossHpFraction * g.runMods.bossHp));
      return spawns.slice(0, cfg.escorts);
    },
    radius: (f) => (f === boss ? cfg.radius : undefined),
    ai(g, f, dt) {
      if (f !== boss) return false;
      const a = aimAt(f, g.p), d = distance(f, g.p);
      if (phase === "move") {
        const radial = Math.max(-1, Math.min(1, (d - cfg.keepDistance) / 80));
        const v = cfg.speed * dt;
        g.move(f, (Math.cos(a) * radial - Math.sin(a) * 0.6) * v, (Math.sin(a) * radial + Math.cos(a) * 0.6) * v, 18);
        f.angle = a;
        timer -= dt;
        if (timer <= 0) {
          phase = next === "ring" ? "warnRing" : "warnFan";
          timer = cfg.warning;
          lock = a;
          g.sound.push("warn");
        }
      } else if (phase === "warnRing") {
        timer -= dt;
        if (timer <= 0) {
          ring(g, f, lock, cfg.ringCount[enraged(f)], cfg.ringSpeed);
          g.effect("ring", f, pink, 0.4);
          phase = "move";
          next = "fan";
          timer = cfg.move;
        }
      } else if (phase === "warnFan") {
        timer -= dt;
        if (timer <= 0) {
          phase = "fan";
          volleys = cfg.fanVolleys;
          timer = 0;
        }
      } else {
        timer -= dt;
        if (timer <= 0) {
          fan(g, f, lock, cfg.fanCount[enraged(f)], cfg.fanSpread, cfg.fanSpeed);
          volleys--;
          timer = cfg.fanVolleyGap;
          if (volleys <= 0) {
            phase = "move";
            next = "ring";
            timer = cfg.move;
          }
        }
      }
      if (d < cfg.radius + 6) g.hurt();
      return true;
    },
    onKill(g, f) {
      if (f !== boss) return;
      dead = true;
      if (!room.modePaid) room.orbs.push({ x: f.x, y: f.y, kind: "vital", sure: true } as Room["orbs"][number]);
      if (!room.modeBonus) g.awardFragments(cfg.fragments);
      room.modeBonus = true;
      room.modePaid = true;
      g.shots = g.shots.filter((s) => !s.foe);
      g.burst(f, pink);
      g.effect("emp", f, pink, 0.7);
      g.shake = Math.max(g.shake, 8);
      g.sound.push("unlock");
      g.msg(`MINI-JEFE ABATIDO · +${cfg.fragments} FRAGMENTOS`);
    },
    objective: (g) => (g.room.clear ? "" : boss && !dead ? `MINI-JEFE · ${Math.ceil(100 * boss.hp / boss.max)} %` : "LIMPIA LA SALA"),
    drawFoe(c, g, f, touch) {
      if (f !== boss) return false;
      const color = f.flash > 0 ? "#ffffff" : pink;
      c.save();
      c.lineWidth = 2;
      if (f.spawn > 0) {
        circle(c, f, cfg.radius + f.spawn * 42, pink);
        c.restore();
        return true;
      }
      // Telegraphs: ≥ cfg.warning seconds before every attack.
      const k = phase === "warnRing" || phase === "warnFan" ? 1 - Math.max(0, timer) / cfg.warning : 0;
      if (phase === "warnRing") {
        const n = cfg.ringCount[enraged(f)];
        c.globalAlpha = 0.25 + 0.5 * k;
        c.strokeStyle = "#ff347b";
        c.lineWidth = 1;
        c.beginPath();
        for (let i = 0; i < n; i++) {
          const a = lock + i * TAU / n;
          c.moveTo(f.x + Math.cos(a) * (cfg.radius + 6), f.y + Math.sin(a) * (cfg.radius + 6));
          c.lineTo(f.x + Math.cos(a) * (cfg.radius + 18 + 30 * k), f.y + Math.sin(a) * (cfg.radius + 18 + 30 * k));
        }
        c.stroke();
        c.lineWidth = 2;
        circle(c, f, cfg.radius + 60 * (1 - k) + 8, "#ff347b");
        c.globalAlpha = 1;
      } else if (phase === "warnFan") {
        const n = cfg.fanCount[enraged(f)];
        c.globalAlpha = 0.2 + 0.5 * k;
        c.strokeStyle = "#ff418a";
        c.lineWidth = 1.5;
        c.beginPath();
        for (let i = 0; i < n; i++) {
          const a = lock + (i - (n - 1) / 2) * cfg.fanSpread;
          c.moveTo(f.x, f.y);
          c.lineTo(f.x + Math.cos(a) * (120 + 220 * k), f.y + Math.sin(a) * (120 + 220 * k));
        }
        c.stroke();
        c.globalAlpha = 1;
        c.lineWidth = 2;
      }
      c.shadowColor = pink;
      c.shadowBlur = touch ? 0 : 14;
      hex(c, f, cfg.radius, color, g.time * 0.5, 8);
      hex(c, f, cfg.radius * 0.55, enraged(f) ? amber : color, -g.time * 1.5, 4);
      circle(c, f, cfg.radius + 8, enraged(f) ? "#ffc54888" : "#ff347b66");
      c.shadowBlur = 0;
      bar(c, f, cfg.radius + 8, pink);
      text(c, "MINI-JEFE", f.x, f.y - cfg.radius - 24, pink, 11);
      c.restore();
      return true;
    },
    drawFront(c, g, touch) {
      if (!state.live(g)) return;
      objectiveLine(c, dead ? "MINI-JEFE ABATIDO · LIMPIA LA SALA" : "ABATE AL MINI-JEFE", pink, touch);
    },
  };
}
