import { TAU } from "../data/catalog";

// Visuales de Disco Prisma y Mod Prisma, adaptados de la referencia de Bez.
type Point = { x: number; y: number };
type PrismaOptions = { intense?: boolean; tactile?: boolean; disc?: boolean; time?: number; colorIndex?: number };

export const PRISMA = {
  red: "#ff3b3b",
  blue: "#3b8bff",
  yellow: "#ffd23b",
  colors: ["#ff3b3b", "#3b8bff", "#ffd23b"],
};

function hsl(hue: number, saturation: number, lightness: number) {
  return `hsl(${hue % 360} ${saturation}% ${lightness}%)`;
}

function ribbonRainbow(c: CanvasRenderingContext2D, pts: Point[], time: number, width: number, intense: boolean, tactile: boolean) {
  if (!pts || pts.length < 2) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  c.lineJoin = "round";
  const layers = intense ? 2 : 1;
  for (let layer = 0; layer < layers; layer++) {
    const wobble = intense && layer === 0 ? 1.8 : 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = (i + 1) / pts.length;
      const hue = (time * 140 + i * 22) % 360;
      c.strokeStyle = hsl(hue, 100, intense ? 62 : 56);
      c.globalAlpha = a * (intense ? 0.95 : 0.8);
      c.shadowColor = hsl(hue, 100, 55);
      c.shadowBlur = tactile ? 0 : (intense ? 16 : 8) * a;
      c.lineWidth = width * a * (layer === 0 && intense ? 1.35 : 1);
      c.beginPath();
      c.moveTo(pts[i].x, pts[i].y + wobble);
      c.lineTo(pts[i + 1].x, pts[i + 1].y + wobble);
      c.stroke();
    }
  }
  c.restore();
}

/**
 * Skin Disco Prisma: el disco y su estela recorren el arcoíris.
 * shot: { x, y, trail?: {x,y}[] }
 * opts.intense — skin + Mod Prisma a la vez (estela más ancha y brillante).
 */
export function drawDiscoPrisma(c: CanvasRenderingContext2D, shot: Point & { trail?: Point[] }, time: number, opts: PrismaOptions = {}) {
  const intense = !!opts.intense;
  const pts = shot.trail && shot.trail.length
    ? shot.trail.concat({ x: shot.x, y: shot.y })
    : [{ x: shot.x, y: shot.y }];
  ribbonRainbow(c, pts, time, intense ? 13 : 6.5, intense, !!opts.tactile);

  const hue = (time * 140) % 360;
  const col = opts.colorIndex === undefined ? hsl(hue, 100, 58) : PRISMA.colors[opts.colorIndex];
  c.save();
  c.globalCompositeOperation = "lighter";
  c.translate(shot.x, shot.y);
  c.shadowColor = col;
  c.shadowBlur = opts.tactile ? 0 : intense ? 28 : 18;
  c.strokeStyle = col;
  c.lineWidth = intense ? 4.2 : 3.2;
  c.beginPath();
  c.arc(0, 0, intense ? 13 : 12, 0, TAU);
  c.stroke();

  // Aro interior con un matiz desplazado, para que se lea el prisma al girar.
  c.rotate(time * 13);
  c.lineWidth = intense ? 2.4 : 2;
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    c.strokeStyle = hsl(hue + i * 40, 100, 64);
    c.shadowColor = c.strokeStyle;
    c.beginPath();
    c.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
    c.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
    c.stroke();
  }
  c.shadowBlur = 0;
  c.strokeStyle = "#fff";
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, intense ? 6 : 5, 0, TAU);
  c.stroke();
  if (intense) {
    c.strokeStyle = hsl(hue + 180, 100, 70);
    c.globalAlpha = 0.45;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(1.6, -1.2, 13, 0, TAU);
    c.stroke();
  }
  c.restore();
}

/**
 * Rebote del Mod Prisma: el disco toma rojo / azul / amarillo
 * y suelta un estallido del color nuevo.
 * colorIndex: 0 rojo (+daño), 1 azul (frena), 2 amarillo (calor) — el efecto lo aplica el sim.
 * burstAge: 0..1 (0 = acaba de rebotar).
 * opts.disc — también pinta el disco en ese color (para hojas de estados).
 * opts.intense — estallido más grande si la skin va puesta.
 */
export function drawModPrismaBounce(c: CanvasRenderingContext2D, x: number, y: number, colorIndex: number, burstAge: number, opts: PrismaOptions = {}) {
  const col = PRISMA.colors[((colorIndex % 3) + 3) % 3];
  const intense = !!opts.intense;
  const age = Math.max(0, Math.min(1, burstAge));
  const fade = 1 - age;

  if (opts.disc) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.translate(x, y);
    c.shadowColor = col;
    c.shadowBlur = opts.tactile ? 0 : intense ? 24 : 16;
    c.strokeStyle = col;
    c.lineWidth = 3.2;
    c.beginPath();
    c.arc(0, 0, 12, 0, TAU);
    c.stroke();
    c.rotate((opts.time || 0) * 13);
    c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      c.beginPath();
      c.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      c.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      c.stroke();
    }
    c.shadowBlur = 0;
    c.strokeStyle = "#fff";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0, 0, 5, 0, TAU);
    c.stroke();
    c.restore();
  }

  c.save();
  c.globalCompositeOperation = "lighter";
  c.translate(x, y);
  const radius = (intense ? 28 : 20) + age * (intense ? 36 : 24);
  c.strokeStyle = col;
  c.globalAlpha = fade * 0.9;
  c.shadowColor = col;
  c.shadowBlur = opts.tactile ? 0 : 18;
  c.lineWidth = Math.max(1.2, (intense ? 5 : 3.2) * fade);
  c.beginPath();
  c.arc(0, 0, radius, 0, TAU);
  c.stroke();

  // Destello interior
  c.globalAlpha = fade * 0.55;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, radius * 0.45, 0, TAU);
  c.stroke();

  const sparks = intense ? 14 : 10;
  for (let i = 0; i < sparks; i++) {
    const a = (i * TAU) / sparks + age * 0.6;
    const reach = radius + 6 + (i % 3) * 5;
    const inner = radius * 0.35;
    c.globalAlpha = fade;
    c.strokeStyle = i % 2 ? "#fff" : col;
    c.lineWidth = i % 2 ? 1 : 1.8;
    c.beginPath();
    c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    c.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
    c.stroke();
  }
  c.restore();
}
