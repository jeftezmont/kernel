import { cyan, pink, TAU } from "../data/catalog";
import { COSMETIC_BY_ID, cosmeticLoadout, type CosmeticLoadout, type CosmeticSave } from "../data/cosmetics";

const hull = "M20 0L-12 -12L-6 0L-12 12Z";
const paths = new Map<string, Path2D>();

function trace(c: CanvasRenderingContext2D, d: string, fill = false) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  if (fill) c.fill(path);
  c.stroke(path);
}

function circle(c: CanvasRenderingContext2D, x: number, y: number, radius: number, fill = false) {
  c.beginPath();
  c.arc(x, y, radius, 0, TAU);
  if (fill) c.fill();
  else c.stroke();
}

function hexagon(c: CanvasRenderingContext2D, x: number, radius: number) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i - 0.5) * TAU / 6;
    c.lineTo(x + Math.cos(a) * radius, Math.sin(a) * radius);
  }
  c.closePath();
  c.stroke();
}

function drawTrail(c: CanvasRenderingContext2D, jacket: string, color: string, heat: number, time: number, moving: boolean, angle: number) {
  const alpha = c.globalAlpha;
  c.save();
  c.rotate(angle);
  c.fillStyle = c.strokeStyle = color;
  c.lineWidth = 1.3;
  if (jacket === "gabardina-datos") {
    const bits = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1];
    const progress = time * 13 % bits.length;
    for (let i = 0; i < bits.length; i++) {
      const x = -18 - (i + progress % 1) * 6.2;
      const height = bits[(i + Math.floor(progress)) % bits.length] ? 5.5 : 2.4;
      c.globalAlpha = alpha * (0.7 - i * 0.05);
      c.fillRect(x, -height / 2, 2.2, height);
    }
  } else if (jacket === "capa-termica") {
    const hue = 184 - Math.max(0, Math.min(heat, 100)) * 1.5;
    const glow = c.createLinearGradient(-65, 0, -17, 0);
    glow.addColorStop(0, `hsl(${hue} 100% 55% / 0)`);
    glow.addColorStop(1, `hsl(${hue} 100% 55% / 0.65)`);
    c.fillStyle = c.strokeStyle = glow;
    trace(c, "M-16 0C-28 -7 -40 -4 -54 0C-40 4 -28 7 -16 0Z", true);
    c.globalAlpha = alpha * 0.55;
    trace(c, "M-22 0C-34 -4 -46 -2 -62 0C-46 2 -34 4 -22 0Z", true);
  } else if (jacket === "firewall") {
    for (let i = 0; i < 4; i++) {
      c.globalAlpha = alpha * (0.7 - i * 0.19);
      hexagon(c, -22 - i * 11, 5 - i * 0.8);
    }
  } else {
    c.globalAlpha = alpha * (moving ? 0.55 : 0.16);
    trace(c, "M-16 0L-22 -5L-19.5 0L-22 5Z", true);
    if (moving) {
      c.globalAlpha = alpha * 0.28;
      trace(c, "M-24 0L-32 -4L-29 0L-32 4Z", true);
      c.globalAlpha = alpha * 0.12;
      trace(c, "M-34 0L-44 -3L-40.5 0L-44 3Z", true);
    }
  }
  c.restore();
}

function drawModule(c: CanvasRenderingContext2D, id: string, color: string) {
  c.save();
  if (id === "antena") {
    c.lineWidth = 1.8;
    trace(c, "M-10 0L-24 -9L-28 -14");
    c.fillStyle = color;
    circle(c, -28, -14, 2.1, true);
  } else if (id === "aletas") {
    trace(c, "M-5 -5L-18 -15L-24 -9L-11 -1.5ZM-5 5L-18 15L-24 9L-11 1.5Z", true);
    c.lineWidth = 1.3;
    trace(c, "M-14 -9L-20 -7M-14 9L-20 7");
  } else if (id === "tanque-coolant") {
    trace(c, "M-19 -6H-13Q-10 -6 -10 -3V3Q-10 6 -13 6H-19Q-22 6 -22 3V-3Q-22 -6 -19 -6Z", true);
    trace(c, "M-16 -6V-10");
    c.fillStyle = color;
    circle(c, -16, -11.5, 1.8, true);
  } else if (id === "ala-nullwall") {
    c.strokeStyle = pink;
    trace(c, "M-7 -7L-26 -16L-14 -1L-26 14L-7 7");
    c.strokeStyle = cyan;
    trace(c, "M-9 -5L-24 -14L-13 0L-24 14L-9 5");
    c.strokeStyle = color;
    trace(c, "M-8 -6L-25 -15L-13.5 0L-25 15L-8 6Z", true);
  }
  c.restore();
}

function drawJacket(c: CanvasRenderingContext2D, id: string) {
  const shape = id === "gabardina-datos"
    ? ["M18 0L-7 -13.5L-20 -17.5L-13 -4.2L-7 0L-13 4.2L-20 17.5L-7 13.5Z", "M5 -5.5L12 -3.2M5 5.5L12 3.2"]
    : id === "capa-termica"
      ? ["M18.5 0L-5 -13.5C-16 -20 -26 -11 -16 -2.2L-8 0L-16 2.2C-26 11 -16 20 -5 13.5Z", "M-2 -6C-10 -8 -14 -3 -10 0C-14 3 -10 8 -2 6"]
      : id === "firewall"
        ? ["M19 0L-6 -13L-15 -7.5L-9 0L-15 7.5L-6 13Z", "M-1 -6L5 -6L8 0L5 6L-1 6L-4 0Z"]
        : [hull];
  trace(c, shape[0], true);
  if (shape[1]) {
    c.lineWidth = 1.3;
    trace(c, shape[1]);
  }
}

function drawHelmet(c: CanvasRenderingContext2D, id: string, color: string) {
  c.lineWidth = 1.7;
  if (id === "halo-tactico") {
    circle(c, 11, 0, 8.5);
    trace(c, "M11 -12.2V-9.4M11 12.2V9.4M21.2 0H18.4M2.2 0H5M7 -3.2H16M7 3.2H16");
    c.fillStyle = "#fff";
    circle(c, 12, 0, 1.7, true);
  } else if (id === "craneo-glitch") {
    c.strokeStyle = pink;
    trace(c, "M6 -8L17 -9L23 0L17 9L6 8L4 0Z");
    c.strokeStyle = cyan;
    trace(c, "M4 -7L15 -7.6L21 0L15 7.6L4 7L3 0Z");
    c.strokeStyle = color;
    trace(c, "M5 -7.4L16 -8L22 0L16 8L5 7.4L3.2 0Z", true);
    c.strokeStyle = "#fff";
    c.lineWidth = 1.3;
    trace(c, "M7 -2L19 3");
    c.fillStyle = color;
    circle(c, 11, -3.4, 1.5, true);
    circle(c, 11, 3.4, 1.5, true);
  } else if (id === "corona-root") {
    trace(c, "M7.5 0L9.5 -5.5L13.5 -3.2L15.2 -10.5L18 0L15.2 10.5L13.5 3.2L9.5 5.5Z", true);
    trace(c, "M18 0L24 0M15.2 -10.5L17.2 -14.2M15.2 10.5L17.2 14.2");
    c.fillStyle = color;
    c.strokeStyle = "#fff";
    c.lineWidth = 0.9;
    trace(c, "M13.2 -2.3L17.2 0L13.2 2.3L9.4 0Z", true);
  } else {
    trace(c, "M7 -4.2L18.5 -2.6L18.5 2.6L7 4.2Z", true);
    c.strokeStyle = "#fff";
    c.lineWidth = 1.5;
    trace(c, "M9 0H16.5");
  }
}

type PilotOptions = {
  heat: number; time: number; moving?: boolean; blink?: boolean; trailAngle?: number;
  overclock?: boolean; tactile?: boolean; trail?: boolean;
};

export function drawPilot(c: CanvasRenderingContext2D, loadout: CosmeticLoadout, options: PilotOptions) {
  const color = COSMETIC_BY_ID.get(loadout.color)?.hex ?? cyan;
  c.save();
  c.lineCap = c.lineJoin = "round";
  if (options.trail !== false && (options.moving || options.blink || loadout.chamarra === "basica")) {
    drawTrail(c, loadout.chamarra, color, options.heat, options.time, !!options.moving, options.trailAngle ?? 0);
  }
  c.shadowColor = color;
  c.shadowBlur = options.tactile ? 0 : options.overclock ? 18 : 13;
  c.fillStyle = options.overclock ? "#1a1020" : "#0a1520";
  c.strokeStyle = color;
  c.lineWidth = 2.2;
  if (options.blink && loadout.chamarra === "firewall") hexagon(c, 33, 8);
  drawModule(c, loadout.modulo, color);
  drawJacket(c, loadout.chamarra);
  drawHelmet(c, loadout.casco, color);
  c.restore();
}

type PilotGame = {
  p: { x: number; y: number }; aim: number; time: number; heat: number;
  tactile?: boolean; save?: CosmeticSave; fx: { type: string }[];
};
const previousPosition = new WeakMap<PilotGame, { x: number; y: number }>();

export function drawGamePilot(c: CanvasRenderingContext2D, game: PilotGame, overclock: boolean) {
  const prior = previousPosition.get(game) ?? game.p;
  const dx = game.p.x - prior.x, dy = game.p.y - prior.y;
  previousPosition.set(game, { ...game.p });
  const blink = game.fx.some((f) => f.type === "blink");
  const moving = Math.hypot(dx, dy) > 0.1;
  drawPilot(c, cosmeticLoadout(game.save), {
    heat: game.heat, time: game.time, moving, blink, overclock, tactile: game.tactile,
    trailAngle: moving && !blink ? Math.atan2(dy, dx) - game.aim : 0,
  });
}

export function weaponSkinInk(skin: string | undefined, time: number, shift = 0) {
  if (skin === "filo-espectro") return `hsl(${(180 + time * 150 + shift) % 360} 100% 68%)`;
  if (skin === "carga-iris") return `hsl(${(time * 85 + shift) % 360} 100% 65%)`;
  if (skin === "riel-aurora") return `hsl(${(160 + Math.sin(time * 2 + shift) * 45) % 360} 100% 68%)`;
}
