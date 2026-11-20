import { H, IMPLANT, TAU, W, cyan, pink, type BossId, ROOTKIT_TUNING as kit, SECTOR_4_BOSSES, SECTOR_4_ENEMIES } from "../data/catalog";
import { ARENA_BOUNDS, aimAt, circle, distance, drawOrbitDrone, enemyShot, fan, hex, ring, type Encounter, type Point } from "./battle";
import type { Foe, Game, Shot } from "./sim";

const { ghost, root } = SECTOR_4_BOSSES;
const kitProfile = SECTOR_4_ENEMIES.rootkit;
const origin = { x: W / 2, y: H / 2 };
const teleportNodes = root.nodeX.flatMap((x) => root.nodeY.map((y) => ({ x: W * x, y: H * y })));
const cold = "#74baff";
const ghostOrb = "ghostOrb";
const ghostStep = "ghostStep";
const rootkitReveal = new WeakMap<Foe, number>();

export function fireFirewallRing(g: Game, at: Point, angle: number, count: number, sequence: number, speed: number) {
  for (let i = 0; i < count; i++) {
    if ((i + sequence) % root.ringGapEvery >= root.ringGapSlots)
      enemyShot(g, at, angle + i * TAU / count, speed);
  }
}

function updateRootkit(g: Game, f: Foe, dt: number) {
  const angle = aimAt(f, g.p);
  f.angle = angle;
  const range = distance(f, g.p);
  if (range > kit.holdRange) g.move(f, Math.cos(angle) * kitProfile.speed * dt, Math.sin(angle) * kitProfile.speed * dt);
  if (f.t <= 0) {
    fan(g, f, angle, kit.shotCount, kit.shotSpread, kit.shotSpeed);
    f.t = kit.shotInterval;
    rootkitReveal.set(f, g.time + kit.revealAfterShot);
  }
  if (range < kit.contactRadius) g.hurt();
}

function drawRootkit(c: CanvasRenderingContext2D, g: Game, f: Foe, touch: boolean) {
  const visible = g.mods.has(IMPLANT.cornea) || distance(f, g.p) <= kit.revealRange || (rootkitReveal.get(f) ?? 0) > g.time;
  const color = f.flash > 0 && visible ? "#fff" : kitProfile.color;
  c.save();
  c.globalAlpha = visible ? 1 : kit.faintAlpha;
  c.lineWidth = 2;
  c.shadowBlur = touch || !visible ? 0 : 10;
  c.shadowColor = kitProfile.color;
  c.strokeStyle = color;
  c.translate(f.x, f.y);
  c.rotate(f.angle);
  c.beginPath();
  c.moveTo(18, 0);
  c.lineTo(2, -12);
  c.lineTo(-14, -8);
  c.lineTo(-8, 0);
  c.lineTo(-14, 8);
  c.lineTo(2, 12);
  c.closePath();
  if (visible) {
    c.fillStyle = "#1b1125";
    c.fill();
  }
  c.stroke();
  if (visible) circle(c, { x: 5, y: 0 }, 3, color);
  c.restore();
}

function drawCore(c: CanvasRenderingContext2D, g: Game, f: Foe, touch: boolean, opacity = 1) {
  const ink = f.flash > 0 ? "#fff" : pink;
  c.save();
  c.globalAlpha = opacity;
  c.lineWidth = 2.5;
  c.shadowColor = pink;
  c.shadowBlur = touch || opacity < 1 ? 0 : 13;
  if (opacity < 1) circle(c, f, 29, cyan);
  else {
    hex(c, f, 39, ink, g.time * 0.4);
    hex(c, f, 25, ink, -g.time * 0.65, 4);
    circle(c, f, 11 + Math.sin(g.time * 5) * 1.5, ink);
    circle(c, f, 5, "#fff");
  }
  c.restore();
}

function steerOrb(g: Game, shot: Shot, dt: number) {
  if (shot.type !== ghostOrb || !shot.foe) return;
  const heading = Math.atan2(shot.vy, shot.vx);
  const desired = aimAt(shot, g.p) - heading;
  const delta = Math.atan2(Math.sin(desired), Math.cos(desired));
  const maxTurn = ghost.orbTurnRate * dt;
  const next = heading + Math.max(-maxTurn, Math.min(maxTurn, delta));
  shot.vx = Math.cos(next) * ghost.orbSpeed;
  shot.vy = Math.sin(next) * ghost.orbSpeed;
}

function createGhostFight(): Encounter {
  let revealedUntil = 0;
  let stepIn = 0;
  const visible = (g: Game, f: Foe) => f.charge > 0 || g.time < revealedUntil;

  return {
    start(g) {
      const f = g.foes.find((foe) => foe.k === "boss");
      if (f) f.t = ghost.openingDelay;
    },
    ai(g, f, dt) {
      if (f.k !== "boss") return false;
      if (f.phase === 1 && f.hp < f.max * ghost.phaseTwoAt) {
        f.phase = 2;
        for (let i = 0; i < ghost.phaseTwoAdds; i++) {
          const a = aimAt(f, g.p) + (i + 0.5) * TAU / ghost.phaseTwoAdds;
          g.spawn("rootkit", f.x + Math.cos(a) * ghost.addDistance, f.y + Math.sin(a) * ghost.addDistance);
        }
        g.sound.push("alarm");
      }
      stepIn -= dt;
      if (stepIn <= 0) {
        g.effect(ghostStep, f, pink, ghost.footstepInterval);
        stepIn += ghost.footstepInterval;
      }
      const a = aimAt(f, g.p);
      if (f.charge > 0) {
        f.charge = Math.max(0, f.charge - dt);
        if (f.charge === 0) {
          if (f.seq % 2 === 0) ring(g, f, a, f.phase === 1 ? ghost.ringCount : ghost.phaseTwoRingCount, ghost.ringSpeed);
          else for (let i = 0; i < ghost.orbCount; i++) {
            const angle = a + (i - (ghost.orbCount - 1) / 2) * ghost.orbSpread;
            enemyShot(g, f, angle, ghost.orbSpeed, ghost.orbLife, ghostOrb);
          }
          f.seq++;
          f.t = f.phase === 1 ? ghost.attackGap : ghost.phaseTwoAttackGap;
        }
      } else if (f.t <= 0) {
        f.charge = ghost.telegraph;
        g.sound.push("warn");
      } else {
        const d = distance(f, g.p);
        const radial = Math.max(-1, Math.min(1, (d - ghost.orbitRange) / ghost.orbitRange));
        const tangent = f.seq % 2 === 0 ? 0.75 : -0.75;
        g.move(f, (Math.cos(a) * radial - Math.sin(a) * tangent) * ghost.speed * dt,
          (Math.sin(a) * radial + Math.cos(a) * tangent) * ghost.speed * dt);
      }
      if (visible(g, f) && distance(f, g.p) < ghost.contactRadius) g.hurt();
      return true;
    },
    onHit(g, f) {
      if (f.k === "boss") revealedUntil = g.time + ghost.revealOnHit;
    },
    shot: steerOrb,
    drawBack(c, g) {
      for (const effect of g.fx) {
        if (effect.type !== ghostStep) continue;
        const age = 1 - effect.t / effect.life;
        c.save();
        c.lineWidth = 1.5;
        c.globalAlpha = (1 - age) * 0.63;
        circle(c, effect, 7 + age * 28, pink);
        c.restore();
      }
    },
    drawFoe(c, g, f, touch) {
      if (f.k !== "boss") return false;
      if (visible(g, f)) {
        drawCore(c, g, f, touch);
        if (f.charge > 0) {
          const charge = f.charge / ghost.telegraph;
          c.save();
          c.lineWidth = 1 + 2 * (1 - charge);
          c.setLineDash([4, 5]);
          circle(c, f, 40 + charge * 15, f.seq % 2 === 0 ? pink : cold);
          c.restore();
        }
      } else if (g.mods.has(IMPLANT.cornea)) drawCore(c, g, f, touch, ghost.corneaAlpha);
      return true;
    },
    drawFront(c, g) {
      c.save();
      c.lineWidth = 1.6;
      for (const shot of g.shots) {
        if (shot.type !== ghostOrb || !shot.foe || shot.life <= 0) continue;
        const spin = g.time * 4;
        hex(c, shot, 7 + Math.sin(spin + shot.x) * 1.5, cold, spin, 4);
        circle(c, shot, 3, "#fff");
      }
      c.restore();
    },
  };
}

function zonesAt(time: number) {
  return Array.from({ length: root.zoneCount }, (_, i) => {
    const a = time * root.zoneDriftSpeed + i * TAU / root.zoneCount;
    return {
      x: W * ((i + 1) / (root.zoneCount + 1)) + Math.cos(a) * root.zoneDriftRadius,
      y: H * (i % 2 === 0 ? 0.36 : 0.64) + Math.sin(a) * root.zoneDriftRadius,
    };
  });
}

const rootDrones = (g: Game) => g.foes.filter((f) => f.k === "drone" && f.hp > 0);
const shielded = (g: Game) => rootDrones(g).length >= root.droneShieldMin;

function createRootFight(): Encounter {
  let core: Foe | undefined;
  let teleportIn = root.teleportInterval;
  let teleportTo: Point | undefined;
  let phaseTime = 0;
  let spiralAngle = 0;
  let orbitAngle = 0;

  function switchPhase(g: Game, f: Foe) {
    if (f.hp <= 0) return;
    const fraction = f.hp / f.max;
    if (f.phase === 1 && fraction <= root.phaseTwoAt) {
      f.phase = 2;
      f.x = origin.x;
      f.y = origin.y;
      teleportTo = undefined;
      for (let i = 0; i < root.droneCount; i++) {
        const angle = i * TAU / root.droneCount;
        const drone = g.spawn("drone", f.x + Math.cos(angle) * root.droneRadius, f.y + Math.sin(angle) * root.droneRadius);
        drone.seq = i;
        drone.t = root.droneFireInterval * (i + 1) / root.droneCount;
      }
      g.msg("ROOT · ESCUDO DE ENJAMBRE");
    } else if (f.phase === 2 && fraction < root.phaseThreeAt) {
      f.phase = 3;
      phaseTime = 0;
      f.t = root.spiralOpening;
      f.seq = 0;
      spiralAngle = aimAt(f, g.p) - TAU / (2 * root.spiralArms);
      for (const drone of rootDrones(g)) drone.hp = 0;
      g.heatFloor = root.heatFloor;
      g.heat = Math.max(g.heat, root.heatFloor);
      g.vent = 0;
      g.msg("ROOT · COMPRESIÓN DE ARENA · OVERCLOCK");
    } else return;
    for (const shot of g.shots) if (shot.foe) shot.life = 0;
    g.burst(f, pink);
    g.sound.push("alarm");
  }

  function updateFirewall(g: Game, f: Foe, dt: number) {
    teleportIn -= dt;
    if (!teleportTo && teleportIn <= root.teleportWarning) {
      const others = teleportNodes.filter((node) => distance(node, f) > root.teleportClearance);
      const safe = others.filter((node) => distance(node, g.p) > root.teleportClearance);
      const options = safe.length ? safe : others;
      teleportTo = options[Math.floor(Math.random() * options.length)];
      g.sound.push("warn");
    }
    if (teleportIn <= 0 && teleportTo) {
      g.burst(f, pink);
      f.x = teleportTo.x;
      f.y = teleportTo.y;
      g.burst(f, pink);
      teleportTo = undefined;
      teleportIn = root.teleportInterval;
    }
    if (f.t <= 0) {
      fireFirewallRing(g, f, aimAt(f, g.p), root.ringCount, f.seq, root.ringSpeed[f.seq % root.ringSpeed.length]);
      f.seq++;
      f.t = root.ringInterval;
    }
  }

  function updateSpiral(g: Game, f: Foe) {
    if (f.t > 0) return;
    const arms = root.spiralArms / 2;
    const base = spiralAngle + f.seq * root.spiralCadence * root.spiralRotation;
    const step = TAU / root.spiralArms;
    const wobble = root.spiralWobble * Math.sin(f.seq / root.spiralSafeSteps);
    for (let i = 0; i < arms; i++) {
      enemyShot(g, f, base + i * 2 * step - wobble, root.spiralSpeed);
      enemyShot(g, f, base + (i * 2 + 1) * step + wobble, root.spiralSpeed);
    }
    f.seq++;
    f.t += root.spiralCadence;
  }

  return {
    start(g) {
      core = g.foes.find((f) => f.k === "boss");
      if (core) core.t = root.openingDelay;
    },
    tick(g, dt) {
      if (!core || core.hp <= 0) return;
      if (core.phase === 2) {
        orbitAngle += root.droneOrbitSpeed * dt;
        if (zonesAt(g.time).some((zone) => distance(zone, g.p) <= root.zoneRadius)) {
          g.temp(-root.zoneCooling * dt);
          g.cooling = true;
        }
      } else if (core.phase === 3) {
        phaseTime = Math.min(root.shrinkDuration, phaseTime + dt);
        const size = 1 - (1 - root.arenaScale) * phaseTime / root.shrinkDuration;
        const x = W * (1 - size) / 2;
        const y = H * (1 - size) / 2;
        g.bounds = { left: x, right: ARENA_BOUNDS.right - x, top: y, bottom: ARENA_BOUNDS.bottom - y };
      }
    },
    ai(g, f, dt) {
      if (f.k === "drone" && core && core.phase === 2) {
        const angle = orbitAngle + f.seq * TAU / root.droneCount;
        f.x = core.x + Math.cos(angle) * root.droneRadius;
        f.y = core.y + Math.sin(angle) * root.droneRadius;
        if (f.t <= 0) {
          enemyShot(g, f, aimAt(f, g.p), root.droneBulletSpeed);
          f.t = root.droneFireInterval;
        }
        return true;
      }
      if (f.k !== "boss") return false;
      switchPhase(g, f);
      if (f.phase === 1) updateFirewall(g, f, dt);
      if (f.phase === 3) updateSpiral(g, f);
      if (distance(f, g.p) < root.contactRadius) g.hurt();
      return true;
    },
    damageFactor(g, f) {
      return f.k === "boss" && f.phase === 2 && shielded(g) ? 0 : 1;
    },
    onHit(g, f) {
      if (f.k === "boss") switchPhase(g, f);
    },
    onKill(g, f) {
      if (f.k === "drone") return "heat";
      if (f.k !== "boss") return;
      for (let i = 0; i < root.deathRings; i++) {
        g.effect("ring", f, i % 2 ? cyan : pink, root.deathRingLife, String(i + 1));
        g.burst(f, i % 2 ? cyan : pink);
      }
      g.shake = root.deathShake;
    },
    drawBack(c, g, touch) {
      if (!core || core.hp <= 0) return;
      if (core.phase === 1) {
        c.save();
        c.lineWidth = 1.5;
        for (const node of teleportNodes) {
          c.globalAlpha = node === teleportTo ? 0.5 + 0.5 * Math.abs(Math.sin(g.time * 36)) : 0.24;
          hex(c, node, node === teleportTo ? 38 : 15, pink, g.time * 0.65);
          if (node === teleportTo) circle(c, node, 44, pink);
        }
        c.restore();
      } else if (core.phase === 2) {
        c.save();
        c.lineWidth = 2;
        c.shadowColor = cold;
        c.shadowBlur = touch ? 0 : 11;
        for (const zone of zonesAt(g.time)) {
          c.beginPath();
          c.arc(zone.x, zone.y, root.zoneRadius, 0, TAU);
          c.fillStyle = "#5f9ee02a";
          c.fill();
          c.setLineDash([5, 8]);
          circle(c, zone, root.zoneRadius, "#85c0ffbb");
          circle(c, zone, root.zoneRadius * 0.75, "#85c0ff44");
        }
        c.restore();
      } else if (phaseTime < root.shrinkDuration) {
        c.save();
        const x = W * (1 - root.arenaScale) / 2;
        const y = H * (1 - root.arenaScale) / 2;
        c.strokeStyle = "#ff347b99";
        c.setLineDash([9, 8]);
        c.lineWidth = 2;
        c.strokeRect(x, y, W - 2 * x, H - 2 * y);
        c.restore();
      }
    },
    drawFoe(c, g, f, touch) {
      if (f.k === "drone") {
        drawOrbitDrone(c, g, f, touch);
        return true;
      }
      if (f.k !== "boss") return false;
      drawCore(c, g, f, touch);
      if (f.phase === 2) {
        c.save();
        c.strokeStyle = "#66d5ff";
        c.lineWidth = 2.5;
        c.globalAlpha = shielded(g) ? 0.92 : 0.22;
        if (!shielded(g)) c.setLineDash([5, 7]);
        circle(c, f, 48 + Math.sin(g.time * 3) * 2, "#66d5ff");
        c.restore();
      }
      if (f.phase === 3) {
        c.save();
        c.lineWidth = 1.2;
        circle(c, f, 46 + Math.sin(g.time * 7) * 4, pink);
        c.restore();
      }
      return true;
    },
  };
}

export function createSector4(boss: BossId | undefined): Encounter {
  const fight = boss === "ghost" ? createGhostFight() : boss === "root" ? createRootFight() : {};
  return {
    ...fight,
    radius(f) {
      if (f.k === "rootkit") return kit.radius;
      if (f.k === "drone" && boss === "root") return root.droneHitRadius;
      if (f.k === "boss" && boss === "ghost") return ghost.radius;
      if (f.k === "boss" && boss === "root") return root.radius;
    },
    ai(g, f, dt) {
      if (f.k !== "rootkit") return fight.ai?.(g, f, dt) ?? false;
      updateRootkit(g, f, dt);
      return true;
    },
    drawFoe(c, g, f, touch) {
      if (f.k !== "rootkit") return fight.drawFoe?.(c, g, f, touch) ?? false;
      drawRootkit(c, g, f, touch);
      return true;
    },
  };
}
