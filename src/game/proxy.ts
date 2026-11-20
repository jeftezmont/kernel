import { H, IMPLANT, PROXY_TUNING as tuning, TAU, W, cyan, pink } from "../data/catalog";
import { aimAt, circle, distance, fan, hex, type Encounter, type Point } from "./battle";
import type { Foe, Game } from "./sim";

const nodes = tuning.nodeY.flatMap((y) => tuning.nodeX.map((x) => ({ x: x * W, y: y * H })));
const pick = <T>(items: T[]) => items.splice(Math.floor(Math.random() * items.length), 1)[0];

export function createProxy(): Encounter {
  let node = 0, destination = -1;
  let teleport: number = tuning.teleport[0], flicker = 0;
  let laserClock: number = tuning.laser.period, laserTime = 0;
  let lockedCross: Point | undefined;
  const spawnImage = (g: Game, p: Point) => {
    const copy = g.spawn("proxyDecoy", p.x, p.y);
    copy.hp = copy.max = tuning.decoyHp;
    copy.spawn = 0;
    copy.t = tuning.attacks.period;
  };
  const drawImage = (c: CanvasRenderingContext2D, f: Foe, g: Game, touch: boolean) => {
    const real = f.k === "boss";
    const color = f.flash > 0 ? "#ffffff" : pink;
    c.save();
    c.shadowColor = pink;
    c.shadowBlur = touch ? 0 : 12;
    c.lineWidth = 2;
    hex(c, f, tuning.radius, color, f.angle);
    circle(c, f, tuning.radius + 10, "#682849");
    c.lineWidth = real ? 1 + tuning.outline : 1;
    hex(c, f, tuning.radius * 0.46, real ? "#ff80aa" : "#ff628e", g.time, 4);
    if (real && g.mods.has(IMPLANT.cornea)) {
      c.fillStyle = cyan;
      c.font = '12px "IBM Plex Mono", monospace';
      c.textAlign = "center";
      c.fillText("SEÑAL REAL", f.x, f.y - tuning.radius - 17);
    }
    c.restore();
  };
  return {
    start(g) {
      const f = g.foes.find((enemy) => enemy.k === "boss");
      if (!f) return;
      node = Math.floor(Math.random() * nodes.length);
      Object.assign(f, nodes[node]);
      f.t = tuning.attacks.period;
    },
    radius: (f) => f.k === "boss" || f.k === "proxyDecoy" ? tuning.radius : undefined,
    ai(g, f, dt) {
      if (f.k !== "boss" && f.k !== "proxyDecoy") return false;
      f.angle = aimAt(f, g.p);
      const core = g.foes.find((enemy) => enemy.k === "boss")!;
      if (f.k === "boss") {
        if (f.hp < f.max * tuning.phaseAt && f.phase === 1) {
          f.phase = 2;
          teleport = Math.min(teleport, tuning.teleport[1]);
          g.burst(f, pink);
          g.sound.push("alarm");
        }
        if (flicker > 0) {
          flicker -= dt;
          if (flicker <= 0) {
            const old = { x: f.x, y: f.y };
            node = destination;
            Object.assign(f, nodes[node]);
            g.effect("ring", old, pink);
            g.effect("ring", f, pink);
            for (const clone of g.foes) if (clone.k === "proxyDecoy") clone.hp = 0;
            const others = nodes.map((_, i) => i).filter((i) => i !== node);
            for (let i = 0; i < tuning.decoys; i++) spawnImage(g, nodes[pick(others)]);
            teleport = tuning.teleport[f.phase - 1] - tuning.telegraph;
          }
        } else {
          teleport -= dt;
          if (teleport <= 0) {
            destination = pick(nodes.map((_, i) => i).filter((i) => i !== node));
            flicker = tuning.telegraph;
            g.sound.push("warn");
          }
        }
        if (f.phase === 2) {
          laserClock -= dt;
          if (laserClock <= 0) {
            laserClock += tuning.laser.period;
            laserTime = tuning.laser.warning + tuning.laser.active;
            lockedCross = { x: f.x, y: f.y };
            g.sound.push("warn");
          }
          if (lockedCross) {
            laserTime -= dt;
            if (laserTime <= 0) lockedCross = undefined;
            else if (laserTime <= tuning.laser.active &&
              Math.min(Math.abs(lockedCross.x - g.p.x), Math.abs(lockedCross.y - g.p.y)) < tuning.laser.width)
              g.hurt(tuning.laser.damage);
          }
        }
        if (distance(f, g.p) < tuning.radius) g.hurt();
      }
      if (f.t <= 0 && (f.k === "boss" || core.phase === 2)) {
        const { count, spread, speed, period } = tuning.attacks;
        fan(g, f, f.angle, count, spread, speed * (f.k === "boss" ? 1 : tuning.decoySpeedFactor));
        f.t = period;
      }
      return true;
    },
    onKill(g, f) {
      if (f.k !== "proxyDecoy") return;
      for (let i = 0; i < tuning.glitchPixels; i++) {
        const angle = i * TAU / tuning.glitchPixels;
        const fx = g.effect("pixel", f, i % 2 ? cyan : pink, tuning.glitchLife);
        fx.vx = Math.cos(angle) * 130;
        fx.vy = Math.sin(angle) * 130;
      }
      return "none";
    },
    drawBack(c, g) {
      c.save();
      c.setLineDash([4, 8]);
      c.lineWidth = 1;
      for (const point of nodes) circle(c, point, tuning.radius + 17, "#622645");
      if (flicker > 0 && Math.floor(g.time * 24) % 2) {
        c.lineWidth = 3;
        hex(c, nodes[destination], tuning.radius, "#ff75ac", g.time * 4);
      }
      c.restore();
    },
    drawFoe(c, g, f, touch) {
      if (f.k !== "boss" && f.k !== "proxyDecoy") return false;
      drawImage(c, f, g, touch);
      return true;
    },
    drawFront(c, g, touch) {
      if (!lockedCross) return;
      const { x, y } = lockedCross;
      const active = laserTime <= tuning.laser.active;
      c.save();
      c.strokeStyle = active ? "#fff1f7" : "#ff80a9";
      c.lineWidth = active ? tuning.laser.width * 1.5 : 2;
      c.shadowColor = pink;
      c.shadowBlur = touch ? 0 : 20;
      if (!active) c.setLineDash([12, 10]);
      c.beginPath();
      for (const edge of [{ x: g.bounds.left, y }, { x: g.bounds.right, y }, { x, y: g.bounds.top }, { x, y: g.bounds.bottom }]) {
        c.moveTo(x, y);
        c.lineTo(edge.x, edge.y);
      }
      c.stroke();
      c.restore();
    },
  };
}
