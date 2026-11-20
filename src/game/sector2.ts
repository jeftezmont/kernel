import { H, IMPLANT_TUNING, TAU, W, LEECH_TUNING, SECTOR_2_BOSSES, SECTOR_2_ENEMIES } from "../data/catalog";
import type { BossId } from "../data/catalog";
import {
  aimAt, circle, distance, drawOrbitDrone, enemyShot, hex, ring,
  type Encounter, type Point,
} from "./battle";
import { traceWall } from "./shotPath";
import type { Foe, Game } from "./sim";

const leech = LEECH_TUNING;
const botnet = SECTOR_2_BOSSES.botnet;
const ice = SECTOR_2_BOSSES.ice;
const thermalThreshold = IMPLANT_TUNING.heat.overclockAt;

type LeechMotion = { attachDelay: number; lunge: number; rest: number };
type FrostLine = { start: Point; end: Point; angle: number; length: number; timer: number };
const phase = (core: Foe, threshold: number) => core.hp < core.max * threshold ? 1 : 0;

function frostZone(index: number, time: number): Point {
  const [x, y] = ice.zoneCenters[index];
  const driftAngle = time * ice.zoneDriftSpeed + index * Math.PI / 2;
  return {
    x: x * W + Math.cos(driftAngle) * ice.zoneDrift[0],
    y: y * H + Math.sin(driftAngle) * ice.zoneDrift[1],
  };
}

function frostRay(g: Game, core: Foe): FrostLine {
  const start = { x: core.x, y: core.y };
  const angle = aimAt(start, g.p);
  const x = Math.cos(angle), y = Math.sin(angle);
  const length = traceWall(start.x, start.y, x, y, Math.hypot(W, H), g.room.cover).distance;
  return {
    start, end: { x: start.x + x * length, y: start.y + y * length },
    angle, length, timer: ice.lineWarning,
  };
}

function rayHits(line: FrostLine, point: Point) {
  const x = point.x - line.start.x, y = point.y - line.start.y;
  const dx = Math.cos(line.angle), dy = Math.sin(line.angle);
  const forward = x * dx + y * dy;
  return forward >= 0 && forward <= line.length && Math.abs(x * dy - y * dx) < ice.lineHalfWidth;
}

function drawLeech(c: CanvasRenderingContext2D, g: Game, foe: Foe, attached: boolean, lunging: boolean, touch: boolean) {
  const color = SECTOR_2_ENEMIES.leech.color;
  c.save();
  c.lineWidth = 2;
  if (attached) {
    c.strokeStyle = "#a8ff3590";
    c.setLineDash([4, 3]);
    c.beginPath();
    c.moveTo(g.p.x, g.p.y);
    c.lineTo(foe.x, foe.y);
    c.stroke();
    c.setLineDash([]);
  } else if (lunging) {
    c.strokeStyle = "#a8ff3555";
    c.beginPath();
    c.moveTo(foe.x - Math.cos(foe.angle) * 28, foe.y - Math.sin(foe.angle) * 28);
    c.lineTo(foe.x, foe.y);
    c.stroke();
  }
  c.shadowBlur = touch ? 0 : 9;
  c.shadowColor = color;
  hex(c, foe, leech.radius, foe.flash > 0 ? "#fff" : color, foe.angle, 4);
  c.fillStyle = attached ? "#efffcf" : color;
  c.fillRect(foe.x - 2, foe.y - 2, 4, 4);
  c.restore();
}

function drawBotnet(c: CanvasRenderingContext2D, core: Foe, protectedCore: boolean, time: number, touch: boolean) {
  const color = protectedCore ? "#a8ff35" : "#ffc77a";
  const pulse = Math.sin(time * 9);
  c.save();
  c.lineWidth = 2;
  c.shadowColor = color;
  c.shadowBlur = touch ? 0 : 11;
  hex(c, core, 36, core.flash > 0 ? "#fff" : color, time * 0.3);
  hex(c, core, 18, color, -time * 0.8, 4);
  if (protectedCore) {
    c.fillStyle = "#a8ff3512";
    c.beginPath();
    c.arc(core.x, core.y, 47, 0, TAU);
    c.fill();
    c.setLineDash([11, 4]);
    c.lineDashOffset = time * 19;
    circle(c, core, 45, "#d1ff9b");
    c.setLineDash([]);
    circle(c, core, 50, "#a8ff3588");
    c.shadowBlur = 0;
    c.lineWidth = 1;
    circle(c, core, botnet.orbitRadius, "#a8ff352a");
  } else {
    c.globalAlpha = 0.55 + 0.2 * pulse;
    circle(c, core, 45 + 4 * pulse, color);
    c.globalAlpha = 1;
  }
  c.font = '11px "IBM Plex Mono", monospace';
  c.textAlign = "center";
  c.fillStyle = color;
  c.fillText(protectedCore ? "PROTEGIDO" : "EXPUESTO", core.x, core.y - 64);
  c.restore();
}

function drawIce(c: CanvasRenderingContext2D, g: Game, f: Foe, touch: boolean) {
  const cracked = g.heat >= thermalThreshold;
  const color = cracked ? "#ffdca3" : "#96ecff";
  c.save();
  c.lineWidth = 2;
  c.shadowColor = color;
  c.shadowBlur = touch ? 0 : 12;
  hex(c, f, 43, f.flash > 0 ? "#fff" : color, Math.PI / 6);
  hex(c, f, 24, "#c4faff", g.time * 0.48, 4);
  if (cracked) {
    c.translate(f.x, f.y);
    c.beginPath();
    c.moveTo(-24, -33);
    c.lineTo(-14, -16);
    c.lineTo(-20, -5);
    c.lineTo(-6, 5);
    c.moveTo(-15, -15);
    c.lineTo(0, -22);
    c.lineTo(6, -36);
    c.moveTo(32, 18);
    c.lineTo(20, 9);
    c.lineTo(24, -3);
    c.lineTo(10, -11);
    c.strokeStyle = color;
    c.stroke();
  }
  c.restore();
}

function drawFrostZone(c: CanvasRenderingContext2D, position: Point, time: number, index: number) {
  const r = ice.zoneRadius;
  const fill = c.createRadialGradient(position.x, position.y, 0, position.x, position.y, r);
  fill.addColorStop(0, "#53cfff07");
  fill.addColorStop(0.85, "#53cfff25");
  fill.addColorStop(1, "#53cfff04");
  c.fillStyle = fill;
  c.beginPath();
  c.arc(position.x, position.y, r, 0, TAU);
  c.fill();
  c.setLineDash([6, 8]);
  c.lineDashOffset = time * 12 + index * 8;
  circle(c, position, r, "#6de5ff8c");
  c.setLineDash([]);
  circle(c, position, r * 0.83, "#6de5ff35");
}

export function createSector2(boss: BossId | undefined): Encounter {
  const motion = new Map<number, LeechMotion>();
  const attached = new Map<Foe, number>();
  let core: Foe | undefined;
  let exposed = 0;
  let ringTimer = ice.ringInterval;
  let frostTimer = ice.lineInterval - ice.lineWarning;
  let frost: FrostLine | undefined;

  function dronesAlive(g: Game) {
    return g.foes.some((f) => f.k === "drone" && f.hp > 0);
  }

  function launchDrones(g: Game, f: Foe) {
    const count = botnet.droneCount[phase(f, botnet.phaseThreshold)];
    for (let i = 0; i < count; i++) {
      const angle = i * TAU / count;
      const drone = g.spawn("drone", f.x + botnet.orbitRadius * Math.cos(angle), f.y + botnet.orbitRadius * Math.sin(angle));
      drone.angle = angle;
      drone.t = (i + 1) / count * botnet.droneShotInterval;
    }
  }

  function detach(f: Foe) {
    attached.delete(f);
    motion.set(f.id, { attachDelay: leech.detachGrace, lunge: 0, rest: leech.detachGrace });
  }

  function moveLeech(g: Game, f: Foe, dt: number) {
    if (attached.has(f)) return;
    let movement = motion.get(f.id);
    if (!movement) {
      movement = { attachDelay: 0, lunge: 0, rest: 0 };
      motion.set(f.id, movement);
    }
    movement.attachDelay = Math.max(0, movement.attachDelay - dt);
    movement.rest = Math.max(0, movement.rest - dt);
    if (movement.lunge > 0) movement.lunge -= dt;
    else {
      f.angle = aimAt(f, g.p);
      if (movement.rest <= 0 && distance(f, g.p) < leech.lungeRange) {
        movement.lunge = leech.lungeDuration;
        movement.rest = leech.lungeDuration + leech.lungeDelay;
      }
    }
    const speed = SECTOR_2_ENEMIES.leech.speed * dt;
    g.move(f, Math.cos(f.angle) * speed, Math.sin(f.angle) * speed, leech.radius);
    if (movement.attachDelay > 0 || attached.size >= leech.attachedLimit || distance(f, g.p) > leech.attachDistance)
      return;
    const used = [...attached.values()];
    for (let slot = 0; slot < leech.attachedLimit; slot++) {
      if (used.includes(slot)) continue;
      attached.set(f, slot);
      g.burst(f, SECTOR_2_ENEMIES.leech.color);
      return;
    }
  }

  function coolPlayer(g: Game, drain: number, dt: number) {
    g.cooling = true;
    g.temp(-drain * dt);
  }

  function tickIce(g: Game, dt: number, f: Foe) {
    const advanced = phase(f, ice.phaseThreshold);
    const inside = ice.zoneCenters.some((_, index) =>
      index < ice.zoneCount[advanced] && distance(g.p, frostZone(index, g.time)) <= ice.zoneRadius);
    const drain = (inside ? ice.zoneCooling : 0) + (advanced ? ice.passiveCooling : 0);
    if (drain) coolPlayer(g, drain, dt);
    if (f.spawn > 0 || f.stun > 0) return;
    ringTimer -= dt;
    if (ringTimer <= 0) {
      ringTimer += ice.ringInterval;
      f.seq++;
      for (let i = 0; i < ice.ringCount; i++) {
        const angle = (i + (f.seq % 2) / 2) * TAU / ice.ringCount;
        enemyShot(g, f, angle, ice.ringSpeed, 7, "ice-shard");
      }
    }
    frostTimer -= dt;
    if (frost) {
      frost.timer -= dt;
      if (frost.timer <= 0 && rayHits(frost, g.p)) g.hurt();
      if (frost.timer <= -ice.lineActive) frost = undefined;
    } else if (frostTimer <= 0) {
      frostTimer += ice.lineInterval;
      frost = frostRay(g, f);
    }
  }

  return {
    start(g) {
      if (boss !== "botnet" && boss !== "ice") return;
      core = g.foes.find((f) => f.k === "boss");
      if (boss === "botnet" && core) launchDrones(g, core);
    },
    tick(g, dt) {
      if (attached.size) {
        for (const [f, slot] of attached) {
          if (f.hp <= 0) {
            attached.delete(f);
            continue;
          }
          const angle = g.time * leech.orbitSpeed + slot * TAU / leech.attachedLimit;
          f.angle = angle;
          f.x = g.p.x + Math.cos(angle) * leech.orbitRadius;
          f.y = g.p.y + Math.sin(angle) * leech.orbitRadius;
        }
        if (attached.size) coolPlayer(g, attached.size * leech.heatDrain, dt);
      }
      if (!core || core.hp <= 0) return;
      if (boss === "ice") tickIce(g, dt, core);
      if (boss === "botnet" && !dronesAlive(g)) {
        exposed += dt;
        if (exposed >= botnet.exposedDuration[phase(core, botnet.phaseThreshold)]) {
          exposed = 0;
          launchDrones(g, core);
        }
      }
    },
    ai(g, f, dt) {
      if (f.k === "leech") {
        moveLeech(g, f, dt);
        return true;
      }
      if (f === core) return true;
      if (boss !== "botnet" || f.k !== "drone" || !core) return false;
      const advanced = phase(core, botnet.phaseThreshold);
      f.angle += botnet.orbitSpeed[advanced] * dt;
      f.x = core.x + Math.cos(f.angle) * botnet.orbitRadius;
      f.y = core.y + Math.sin(f.angle) * botnet.orbitRadius;
      if (f.t <= 0) {
        f.t += botnet.droneShotInterval;
        enemyShot(g, f, aimAt(f, g.p), botnet.droneShotSpeed);
      }
      return true;
    },
    radius(f) {
      if (f.k === "leech") return leech.radius;
      if (boss === "botnet" && f.k === "drone") return botnet.droneRadius;
    },
    damageFactor(g, f) {
      if (f === core) {
        if (boss === "botnet" && dronesAlive(g)) return 0;
        if (boss === "ice" && g.heat >= thermalThreshold) return ice.vulnerableDamage;
      }
      return 1;
    },
    onHit(_g, f, melee) {
      if (melee && attached.has(f)) detach(f);
    },
    onKill(g, f) {
      if (f.k === "leech") {
        attached.delete(f);
        motion.delete(f.id);
      }
      if (boss === "botnet" && f.k === "drone") {
        if (core && core.hp > 0 && !dronesAlive(g)) {
          exposed = 0;
          ring(g, core, aimAt(g.p, core), botnet.ringCount, botnet.ringSpeed);
        }
        return "heat";
      }
    },
    onBlink() {
      for (const f of attached.keys()) detach(f);
    },
    drawBack(c, g) {
      if (boss !== "ice" || !core || core.hp <= 0) return;
      c.save();
      c.lineWidth = 1.5;
      const count = ice.zoneCount[phase(core, ice.phaseThreshold)];
      for (let i = 0; i < count; i++) drawFrostZone(c, frostZone(i, g.time), g.time, i);
      c.restore();
    },
    drawFoe(c, g, f, touch) {
      if (f.k === "leech") {
        drawLeech(c, g, f, attached.has(f), (motion.get(f.id)?.lunge ?? 0) > 0, touch);
        return true;
      }
      if (boss === "botnet" && f.k === "drone") {
        drawOrbitDrone(c, g, f, touch);
        return true;
      }
      if (f !== core) return false;
      if (boss === "botnet") drawBotnet(c, f, dronesAlive(g), g.time, touch);
      if (boss === "ice") drawIce(c, g, f, touch);
      return true;
    },
    drawFront(c, g, touch) {
      if (!frost || !core || core.hp <= 0 || core.stun > 0) return;
      const active = frost.timer <= 0;
      c.save();
      c.strokeStyle = active ? "#adf7ff" : "#7eebffc2";
      c.lineWidth = active ? ice.lineHalfWidth * 2 : 2;
      c.shadowColor = "#5eefff";
      c.shadowBlur = touch ? 0 : active ? 14 : 6;
      if (!active) {
        c.setLineDash([9, 6]);
        c.lineDashOffset = -g.time * 25;
        c.globalAlpha = 0.55 + 0.4 * (1 - frost.timer / ice.lineWarning);
      }
      c.beginPath();
      c.moveTo(frost.start.x, frost.start.y);
      c.lineTo(frost.end.x, frost.end.y);
      c.stroke();
      c.restore();
    },
  };
}
