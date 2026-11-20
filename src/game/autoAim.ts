// Prompt 21 · Touch auto-aim. The move thumb moves; the game aims at the nearest visible
// enemy and fires on its own. Dragging the right pad still overrides aim while held.
import { IMPLANT } from "../data/catalog";
import type { Foe, Game } from "./sim";

// How close an enemy must be before auto-fire starts, per weapon (disc, katana, shotgun, rail).
const FIRE_RANGE = [620, 260, 380, 720];
// Rootkits are invisible beyond this distance unless the Córnea táctica is installed.
const ROOTKIT_REVEAL = 180;
// Keep the current target unless another one is clearly closer, so the aim doesn't flicker.
const STICKY = 1.25;

let current: number | null = null;

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

function targetable(g: Game, f: Foe) {
  if (f.hp <= 0 || f.spawn > 0) return false;
  if (f.k === "rootkit" && !g.mods.has(IMPLANT.cornea) && distance(f, g.p) > ROOTKIT_REVEAL) return false;
  return true;
}

export function autoAimTarget(g: Game): Foe | undefined {
  let best: Foe | undefined, bestD = Infinity, kept: Foe | undefined, keptD = Infinity;
  for (const f of g.foes) {
    if (!targetable(g, f)) continue;
    const d = distance(f, g.p);
    if (d < bestD) { best = f; bestD = d; }
    if (f.id === current) { kept = f; keptD = d; }
  }
  const pick = kept && keptD <= bestD * STICKY ? kept : best;
  current = pick ? pick.id : null;
  return pick;
}

export function autoAimInRange(g: Game, f: Foe) {
  return distance(f, g.p) <= (FIRE_RANGE[g.weapon] ?? 600);
}

export function resetAutoAim() {
  current = null;
}

const KEY = "kernel-auto-aim";
export function readAutoAim(): boolean {
  // Prompt 23: off by default (it does the work for you); turn it on in the pause menu.
  try { return localStorage.getItem(KEY) === "on"; } catch { return false; }
}
export function writeAutoAim(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* memory only */ }
}

// Prompt 26 · Aim assist (separate from auto-fire). On by default on touch.
// The nearest enemy within `cone` radians of a direction, preferring small angle then distance.
export function coneTarget(g: Game, angle: number, cone = 0.6): Foe | undefined {
  let best: Foe | undefined, bestScore = Infinity;
  for (const f of g.foes) {
    if (!targetable(g, f)) continue;
    const a = Math.atan2(f.y - g.p.y, f.x - g.p.x);
    const diff = Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)));
    if (diff > cone) continue;
    const score = diff * 400 + distance(f, g.p);
    if (score < bestScore) { best = f; bestScore = score; }
  }
  return best;
}

const ASSIST_KEY = "kernel-aim-assist";
export function readAimAssist(): boolean {
  try { return localStorage.getItem(ASSIST_KEY) !== "off"; } catch { return true; }
}
export function writeAimAssist(on: boolean) {
  try { localStorage.setItem(ASSIST_KEY, on ? "on" : "off"); } catch { /* memory only */ }
}
