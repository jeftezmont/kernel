import { H, TAU, W, type BossId, BOMBER_TUNING, SECTOR_3_BOSSES, SECTOR_3_ENEMIES } from "../data/catalog";
import {
  aimAt, circle, distance, enemyShot, hex, ring,
  type Encounter, type Point,
} from "./battle";
import { traceWall } from "./shotPath";
import type { Foe, Game } from "./sim";

const { fork, watchdog } = SECTOR_3_BOSSES;
const bomber = SECTOR_3_ENEMIES.bomber;
const copy = SECTOR_3_ENEMIES.forkCopy;
const center = { x: W / 2, y: H / 2 };
const vulnerable = "#ff7eb5";

type Detonation = Point & { left: number };
type Burst = { left: number; shot: number; angle: number };
type Dash = {
  from: Point;
  end: Point;
  angle: number;
  travel: number;
  length: number;
  warning: number;
  pillar: boolean;
};

const isFork = (f: Foe) => f.k === "boss" || f.k === "forkCopy";

export function createSector3(boss: BossId | undefined): Encounter {
  const bombs: Detonation[] = [];
  let splitLeft = 0;
  let formation: Foe[] = [];
  const spirals = new Map<number, Burst>();
  let orbitOffset = 0;
  let dash: Dash | undefined;
  let burstLeft: number = watchdog.burstDelay;
  let watchdogShots = 0;

  const mainFork = (g: Game) => g.foes.find((f) => f.k === "boss");
  const forkRadius = (phase: number) => fork.radius * fork.sizeByPhase[phase - 1];
  const orbitAngle = (g: Game, slot: number, count: number) =>
    g.time * fork.orbitSpeed + orbitOffset + slot * TAU / count;

  function splitFork(g: Game, leader: Foe) {
    const members = formation.length ? formation : [leader];
    const count = members.length * 2;
    leader.phase++;
    const phase = leader.phase;
    splitLeft = fork.splitDuration;
    spirals.clear();
    orbitOffset -= TAU / (2 * count);
    formation = members.flatMap((f, slot) => {
      const separationAngle = orbitAngle(g, slot, members.length) + Math.PI / 2;
      const dx = Math.cos(separationAngle) * fork.splitOffset;
      const dy = Math.sin(separationAngle) * fork.splitOffset;
      const second = g.spawn("forkCopy", f.x + dx, f.y + dy);
      g.move(f, -dx, -dy, forkRadius(phase));
      second.spawn = 0;
      f.phase = second.phase = phase;
      f.t = fork.cycle * Math.sqrt(count) + (slot * 2) * fork.staggerCopies;
      second.t = f.t + fork.staggerCopies;
      g.effect("ring", f, copy.color, fork.splitDuration, "2");
      g.effect("ring", second, copy.color, fork.splitDuration, "2");
      return [f, second];
    });
    const nearest = formation.reduce((a, b) => distance(a, g.p) <= distance(b, g.p) ? a : b);
    const pushAngle = aimAt(nearest, g.p);
    const strength = Math.max(0, 1 - distance(nearest, g.p) / fork.shockRadius);
    let distanceLeft = fork.shockDistance * strength;
    while (distanceLeft > 0) {
      const step = Math.min(distanceLeft, fork.shockStep);
      g.move(g.p, Math.cos(pushAngle) * step, Math.sin(pushAngle) * step);
      distanceLeft -= step;
    }
    g.shake = Math.max(g.shake, fork.splitShake);
    g.sound.push("alarm");
  }

  function maybeSplitFork(g: Game) {
    const leader = mainFork(g);
    const threshold = leader && fork.splitAt[leader.phase - 1];
    if (leader && threshold && leader.hp > 0 && leader.hp <= leader.max * threshold) splitFork(g, leader);
  }

  function updateFork(g: Game, f: Foe, dt: number) {
    if (splitLeft > 0) return;
    const members = formation.length ? formation : [f];
    const slot = members.indexOf(f);
    const angle = orbitAngle(g, slot, members.length);
    const orbit = fork.orbitRadiusByPhase[f.phase - 1];
    const destination = { x: center.x + Math.cos(angle) * orbit, y: center.y + Math.sin(angle) * orbit };
    const direction = aimAt(f, destination);
    const step = Math.min(distance(f, destination), copy.speed * dt);
    let dx = Math.cos(direction) * step;
    let dy = Math.sin(direction) * step;
    for (const other of members) {
      const gap = distance(f, other);
      if (other === f || gap >= fork.spawnSeparation) continue;
      const away = gap > 0 ? aimAt(other, f) : angle;
      const separation = step * (1 - gap / fork.spawnSeparation);
      dx += Math.cos(away) * separation;
      dy += Math.sin(away) * separation;
    }
    g.move(f, dx, dy, forkRadius(f.phase));
    if (f.t <= 0) {
      f.t += fork.cycle * Math.sqrt(members.length);
      spirals.set(f.id, { left: 0, shot: 0, angle: aimAt(f, g.p) + f.seq++ * fork.spiralTwist });
    }
    const spiral = spirals.get(f.id);
    if (!spiral) return;
    spiral.left -= dt;
    while (spiral.left <= 0 && spiral.shot < fork.shotCount) {
      enemyShot(g, f, spiral.angle + spiral.shot++ * TAU / fork.shotCount, fork.dartSpeed);
      spiral.left += fork.shotGap;
    }
    if (spiral.shot >= fork.shotCount) spirals.delete(f.id);
  }

  function beginDash(g: Game, f: Foe) {
    const angle = aimAt(f, g.p), dx = Math.cos(angle), dy = Math.sin(angle);
    const { left, right, top, bottom } = g.bounds;
    const radius = watchdog.radius;
    const wallX = dx === 0 ? Infinity : ((dx > 0 ? right - radius : left + radius) - f.x) / dx;
    const wallY = dy === 0 ? Infinity : ((dy > 0 ? bottom - radius : top + radius) - f.y) / dy;
    const wallDistance = Math.max(0, Math.min(wallX, wallY));
    // traceWall already adds the projectile padding. Expand the pillars to the dash body radius.
    const padding = radius - 3;
    const pillars = g.room.cover.map(({ x, y, w, h }) =>
      ({ x: x - padding, y: y - padding, w: w + 2 * padding, h: h + 2 * padding }));
    const contact = traceWall(f.x, f.y, dx, dy, wallDistance, pillars, g.bounds);
    dash = {
      from: { x: f.x, y: f.y },
      end: { x: f.x + dx * contact.distance, y: f.y + dy * contact.distance },
      angle,
      travel: 0,
      length: contact.distance,
      warning: watchdog.warningTime[f.phase - 1],
      pillar: contact.distance < wallDistance,
    };
    f.angle = angle;
    g.sound.push("warn");
  }

  function updateWatchdog(g: Game, f: Foe, dt: number) {
    if (!dash) {
      if (f.t <= 0) {
        watchdogShots = 0;
        return beginDash(g, f);
      }
      burstLeft -= dt;
      if (burstLeft <= 0) {
        if (!watchdogShots) watchdogShots = watchdog.burstCount;
        enemyShot(g, f, aimAt(f, g.p), watchdog.burstSpeed);
        watchdogShots--;
        burstLeft = watchdogShots ? watchdog.burstGap : watchdog.burstInterval;
      }
      return;
    }
    if (dash.warning > 0) {
      dash.warning -= dt;
      if (dash.warning <= 0) g.sound.push("alarm");
      return;
    }
    const dx = Math.cos(dash.angle), dy = Math.sin(dash.angle);
    const before = dash.travel;
    dash.travel = Math.min(dash.length, dash.travel + watchdog.dashSpeed * dt);
    f.x = dash.from.x + dx * dash.travel;
    f.y = dash.from.y + dy * dash.travel;
    const projected = (g.p.x - dash.from.x) * dx + (g.p.y - dash.from.y) * dy;
    const onDash = Math.max(before, Math.min(dash.travel, projected));
    const contact = { x: dash.from.x + dx * onDash, y: dash.from.y + dy * onDash };
    if (distance(contact, g.p) < watchdog.radius + watchdog.playerContactRadius) g.hurt();
    if (dash.travel < dash.length) return;
    if (dash.pillar) {
      f.stun = Math.max(f.stun, watchdog.pillarStun);
      g.effect("ring", f, vulnerable, watchdog.pillarStun);
      g.burst(f, vulnerable);
      g.sound.push("hit");
      g.shake = Math.max(g.shake, watchdog.pillarShake);
    }
    f.t = watchdog.dashCooldown;
    burstLeft = watchdog.burstDelay;
    dash = undefined;
  }

  return {
    start(g) {
      if (boss !== "watchdog") return;
      const size = watchdog.pillarSize;
      g.room.cover = watchdog.pillarColumns.flatMap((x) => watchdog.pillarRows.map((y) => ({
        x: x * W - size / 2, y: y * H - size / 2, w: size, h: size,
      })));
    },
    pending: () => bombs.length > 0,
    tick(g, dt) {
      if (splitLeft > 0) {
        splitLeft = Math.max(0, splitLeft - dt);
        if (!splitLeft) maybeSplitFork(g);
      }
      for (let i = bombs.length - 1; i >= 0; i--) {
        const bomb = bombs[i];
        bomb.left -= dt;
        if (bomb.left > 0) continue;
        ring(g, bomb, aimAt(bomb, g.p), BOMBER_TUNING.shotCount, BOMBER_TUNING.shotSpeed);
        g.burst(bomb, bomber.color);
        g.effect("ring", bomb, bomber.color);
        g.sound.push("kill");
        bombs.splice(i, 1);
      }
    },
    ai(g, f, dt) {
      if (f.k === "bomber") {
        const direction = aimAt(f, g.p);
        const step = Math.min(bomber.speed * dt, distance(f, g.p) - BOMBER_TUNING.contactDistance);
        if (step > 0) g.move(f, Math.cos(direction) * step, Math.sin(direction) * step, BOMBER_TUNING.radius);
        return true;
      }
      if (boss === "fork" && isFork(f)) {
        updateFork(g, f, dt);
        return true;
      }
      if (boss === "watchdog" && f.k === "boss") {
        updateWatchdog(g, f, dt);
        return true;
      }
      return false;
    },
    radius(f) {
      if (f.k === "bomber") return BOMBER_TUNING.radius;
      if (boss === "fork" && isFork(f)) return forkRadius(f.phase);
      if (boss === "watchdog" && f.k === "boss") return watchdog.radius;
    },
    damageTarget(g, f) {
      if (boss === "fork" && isFork(f)) return mainFork(g);
    },
    damageFactor(_g, f) {
      if (boss === "fork" && isFork(f) && splitLeft > 0) return 0;
      if (boss === "watchdog" && f.k === "boss" && f.stun > 0) return watchdog.stunDamageMultiplier;
      return 1;
    },
    onHit(g, f) {
      if (boss === "fork" && isFork(f)) maybeSplitFork(g);
      if (boss === "watchdog" && f.k === "boss" && f.hp > 0 && f.phase === 1 && f.hp < f.max * watchdog.phaseAt) {
        f.phase = 2;
        for (const x of watchdog.hunterSpawns) g.spawn("hunter", x * W, H / 2);
        g.burst(f, vulnerable);
        g.sound.push("alarm");
      }
    },
    onKill(g, f) {
      if (f.k !== "bomber") return;
      bombs.push({ x: f.x, y: f.y, left: BOMBER_TUNING.armTime });
      g.sound.push("warn");
    },
    drawBack(c, g) {
      c.save();
      for (const bomb of bombs) {
        c.globalAlpha = Math.sin(bomb.left * TAU * BOMBER_TUNING.warningFrequency) < 0 ? 0.38 : 1;
        c.lineWidth = 2;
        hex(c, bomb, BOMBER_TUNING.radius, "#fff2ba", g.time * 2);
        c.setLineDash([4, 4]);
        circle(c, bomb, BOMBER_TUNING.warningRadius, bomber.color);
        c.setLineDash([]);
      }
      c.globalAlpha = 0.25;
      if (boss === "fork" && formation.length > 1 && formation[0].hp > 0) {
        c.strokeStyle = copy.color;
        c.lineWidth = 1;
        c.beginPath();
        formation.forEach((f, i) => {
          if (i === 0) c.moveTo(f.x, f.y);
          else c.lineTo(f.x, f.y);
        });
        c.closePath();
        c.stroke();
      }
      if (dash) {
        c.globalAlpha = dash.warning > 0 ? 0.8 : 0.32;
        c.strokeStyle = "#ffb34a";
        c.lineWidth = dash.warning > 0 ? 2 : 4;
        if (dash.warning > 0) c.setLineDash([12, 8]);
        c.beginPath();
        c.moveTo(dash.from.x, dash.from.y);
        c.lineTo(dash.end.x, dash.end.y);
        c.stroke();
        c.setLineDash([]);
        circle(c, dash.end, 10 + Math.sin(g.time * 27) * 3, "#ffb34a");
      }
      c.restore();
    },
    drawFoe(c, g, f, touch) {
      const forkFoe = boss === "fork" && isFork(f);
      const watchdogFoe = boss === "watchdog" && f.k === "boss";
      if (f.k !== "bomber" && !forkFoe && !watchdogFoe) return false;
      c.save();
      c.lineWidth = 2;
      c.globalAlpha = f.spawn > 0 ? 0.5 : 1;
      const color = f.flash > 0 ? "#fff" :
        watchdogFoe && f.stun > 0 ? vulnerable : forkFoe ? copy.color : bomber.color;
      c.shadowColor = color;
      c.shadowBlur = touch ? 0 : 10;
      if (forkFoe) {
        const radius = forkRadius(f.phase);
        hex(c, f, radius, color, g.time * 0.7);
        hex(c, f, radius * 0.48, "#fff1c0", -g.time + f.id, 3);
        c.globalAlpha = splitLeft > 0 ? 0.75 + Math.sin(g.time * 55) * 0.22 : 0.4;
        circle(c, f, radius + 7, splitLeft > 0 ? "#fff" : copy.color);
      } else if (watchdogFoe) {
        hex(c, f, watchdog.radius, color, f.angle + Math.PI / 4, 4);
        hex(c, f, watchdog.radius * 0.49, "#fff1c0", f.angle, 3);
        if (f.stun > 0) {
          circle(c, f, watchdog.radius + 8, vulnerable);
          circle(c, f, watchdog.radius + 14, vulnerable);
        }
      } else {
        hex(c, f, BOMBER_TUNING.radius, color, Math.PI / 6);
        circle(c, f, 4, "#fff1c0");
      }
      c.restore();
      return true;
    },
  };
}
