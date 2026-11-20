import { TRAP_TUNING, SECTOR_PALETTES } from "../data/catalog";
import type { Box } from "../levels/floor";
import type { RoomTrapLayout, StreamLane } from "../levels/rooms";
import { distance, type Point } from "./battle";
import type { Foe, Game } from "./sim";

type Gate = { area: Box; playerHit: boolean; foesHit: Set<number> };
type Mine = { center: Point; detonateAt?: number; spentAt?: number };
type Tile = { area: Box; hitAt?: number; spentAt?: number };
export type RoomTrap = { age: number } & (
  | { kind: "laser"; gates: Gate[]; cycle: number }
  | { kind: "stream"; lanes: StreamLane[] }
  | { kind: "vent"; points: Point[]; nextPulse: number; lastPulse?: number }
  | { kind: "mines"; mines: Mine[] }
  | { kind: "glitch"; tiles: Tile[] }
);

const traps = TRAP_TUNING;
const inBox = (point: Point, box: Box) => point.x >= box.x && point.x <= box.x + box.w &&
  point.y >= box.y && point.y <= box.y + box.h;
const inRadius = (point: Point, center: Point, radius: number) => distance(point, center) <= radius;
const activeFoe = (foe: Foe) => foe.hp > 0 && foe.spawn <= 0;

export function createRoomTrap(layout: RoomTrapLayout): RoomTrap {
  const age = 0;
  switch (layout.kind) {
    case "laser": return { kind: layout.kind, age, cycle: 0,
      gates: layout.gates.map((area) => ({ area, playerHit: false, foesHit: new Set<number>() })) };
    case "stream": return { ...layout, age };
    case "vent": return { kind: layout.kind, age, points: layout.points, nextPulse: traps.vent.interval };
    case "mines": return { kind: layout.kind, age, mines: layout.points.map((center) => ({ center })) };
    case "glitch": return { kind: layout.kind, age, tiles: layout.tiles.map((area) => ({ area })) };
  }
}

export function laserPhase(age: number) {
  const { on, off } = traps.laser;
  const phase = age % (on + off);
  if (phase >= off) return "active";
  return phase >= off - traps.warning ? "warning" : "idle";
}

function occupied(g: Game, contains: (point: Point) => boolean) {
  return contains(g.p) || g.foes.some((foe) => activeFoe(foe) && contains(foe));
}

function damageArea(g: Game, contains: (point: Point) => boolean, gate?: Gate) {
  const color = SECTOR_PALETTES[g.sector.palette].accent;
  if (!gate?.playerHit && g.inv <= 0 && contains(g.p)) {
    if (gate) gate.playerHit = true;
    g.hurt(traps.playerDamage, true);
  }
  if (g.state !== "play") return;
  for (const foe of [...g.foes]) {
    if (!activeFoe(foe) || gate?.foesHit.has(foe.id) || !contains(foe)) continue;
    gate?.foesHit.add(foe.id);
    g.hitWithTrap(foe, traps.enemyDamage, color);
    if (g.state !== "play") return;
  }
}

export function advanceRoomTrap(g: Game, trap: RoomTrap, dt: number) {
  trap.age += dt;
  const { age } = trap;
  switch (trap.kind) {
    case "laser": {
      if (laserPhase(age) !== "active") return;
      const cycle = Math.floor(age / (traps.laser.on + traps.laser.off));
      if (cycle !== trap.cycle) {
        trap.cycle = cycle;
        for (const gate of trap.gates) {
          gate.playerHit = false;
          gate.foesHit.clear();
        }
      }
      for (const gate of trap.gates) {
        damageArea(g, (point) => inBox(point, gate.area), gate);
        if (g.state !== "play") return;
      }
      return;
    }
    case "stream": {
      const activeTime = Math.min(dt, age - traps.warning);
      if (activeTime <= 0) return;
      for (const { area, axis, direction } of trap.lanes) {
        const push = direction * traps.stream.speed * activeTime;
        const dx = axis === "x" ? push : 0;
        const dy = axis === "y" ? push : 0;
        if (inBox(g.p, area)) g.move(g.p, dx, dy);
        for (const foe of g.foes) {
          if (activeFoe(foe) && inBox(foe, area)) g.move(foe, dx, dy);
        }
      }
      return;
    }
    case "vent": {
      const { interval, cooling, radius } = traps.vent;
      while (age >= trap.nextPulse) {
        trap.lastPulse = trap.nextPulse;
        trap.nextPulse += interval;
        if (trap.points.some((point) => inRadius(g.p, point, radius))) g.temp(-cooling);
      }
      return;
    }
    case "mines": {
      const { armDelay, radius, warning } = traps.mines;
      if (age < armDelay) return;
      for (const mine of trap.mines) {
        if (mine.spentAt !== undefined) continue;
        const contains = (point: Point) => inRadius(point, mine.center, radius);
        if (mine.detonateAt === undefined) {
          if (occupied(g, contains)) mine.detonateAt = age + warning;
        } else if (age >= mine.detonateAt) {
          mine.spentAt = age;
          damageArea(g, contains);
          if (g.state !== "play") return;
        }
      }
      return;
    }
    case "glitch": {
      for (const tile of trap.tiles) {
        if (tile.spentAt !== undefined && age < tile.spentAt + traps.glitch.resetTime) continue;
        const contains = (point: Point) => inBox(point, tile.area);
        if (tile.hitAt === undefined) {
          if (occupied(g, contains)) tile.hitAt = age + traps.glitch.warning;
        } else if (age >= tile.hitAt) {
          tile.hitAt = undefined;
          tile.spentAt = age;
          damageArea(g, contains);
          if (g.state !== "play") return;
        }
      }
    }
  }
}
