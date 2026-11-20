import { H, TAU, W } from "../data/catalog";
import type { Foe, Game, Shot } from "./sim";

export type Point = { x: number; y: number };
export type Bounds = { left: number; right: number; top: number; bottom: number };
export const ARENA_BOUNDS: Bounds = { left: 0, right: W, top: 0, bottom: H };

export type Encounter = {
  start?: (g: Game) => void;
  tick?: (g: Game, dt: number) => void;
  pending?: () => boolean;
  shot?: (g: Game, shot: Shot, dt: number) => void;
  ai?: (g: Game, f: Foe, dt: number) => boolean;
  radius?: (f: Foe) => number | undefined;
  damageTarget?: (g: Game, f: Foe) => Foe | undefined;
  damageFactor?: (g: Game, f: Foe) => number;
  onHit?: (g: Game, f: Foe, melee: boolean) => void;
  onKill?: (g: Game, f: Foe) => "normal" | "heat" | "none" | void;
  onBlink?: (g: Game) => void;
  drawBack?: (c: CanvasRenderingContext2D, g: Game, touch: boolean) => void;
  drawFoe?: (c: CanvasRenderingContext2D, g: Game, f: Foe, touch: boolean) => boolean;
  drawFront?: (c: CanvasRenderingContext2D, g: Game, touch: boolean) => void;
};

export function aimAt(from: Point, to: Point) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
export function enemyShot(g: Game, from: Point, angle: number, speed: number, life = 7, type = "hostile") {
  return g.projectile(from, angle, speed, type, 1, life, 0, true);
}
export function fan(g: Game, at: Point, angle: number, count: number, spread: number, speed: number) {
  for (let i = 0; i < count; i++)
    enemyShot(g, at, angle + (i - (count - 1) / 2) * spread, speed);
}
export function ring(g: Game, at: Point, angle: number, count: number, speed: number) {
  for (let i = 0; i < count; i++) enemyShot(g, at, angle + i * TAU / count, speed);
}
export function hex(c: CanvasRenderingContext2D, p: Point, radius: number, color: string, rotation = 0, sides = 6) {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + i * TAU / sides;
    c.lineTo(p.x + radius * Math.cos(angle), p.y + radius * Math.sin(angle));
  }
  c.closePath();
  c.fillStyle = "#10151e";
  c.fill();
  c.strokeStyle = color;
  c.stroke();
}
export function circle(c: CanvasRenderingContext2D, p: Point, radius: number, color: string) {
  c.beginPath();
  c.arc(p.x, p.y, radius, 0, TAU);
  c.strokeStyle = color;
  c.stroke();
}
export function drawOrbitDrone(c: CanvasRenderingContext2D, g: Game, f: Foe, touch: boolean) {
  c.save();
  c.lineWidth = 2;
  c.shadowColor = "#a8ff35";
  c.shadowBlur = touch ? 0 : 8;
  hex(c, f, 14, f.flash > 0 ? "white" : "#a8ff35", g.time + f.id, 4);
  circle(c, f, 5, "#a8ff35");
  c.restore();
}
