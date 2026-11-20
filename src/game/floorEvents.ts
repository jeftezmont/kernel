// Prompt 37 · Floor events: rolling, neutral-filling and describing them, plus combineMods().
import { sectorAt } from "../data/catalog";
import {
  FLOOR_EVENTS, FLOOR_EVENT_TUNING, MOD_KIND, NEUTRAL_MODS, NO_EVENT,
  type FloorEvent, type RunMods,
} from "../data/floorEvents";

export type { FloorEvent, FloorEventMods, RunMods } from "../data/floorEvents";

/** Fill every key with its neutral value so callers can just multiply / add / test. */
export function fillMods(mods: RunMods | undefined): Required<RunMods> {
  return { ...NEUTRAL_MODS, ...(mods ?? {}) };
}

/**
 * Roll the event for a floor. Floor 1 never has one; otherwise ~35 % "sin evento".
 * Never repeats the previous floor's event; weights by sector palette.
 */
export function rollFloorEvent(level: number, random = Math.random, previousId?: string): FloorEvent | null {
  if (level < FLOOR_EVENT_TUNING.firstFloor) return null;
  if (random() < FLOOR_EVENT_TUNING.noneChance) return null;
  const palette = sectorAt(level).palette;
  const pool = FLOOR_EVENTS
    .filter((event) => event.id !== previousId)
    .map((event) => ({ event, w: (event.weight ?? 1) * (event.sectorWeight?.[palette] ?? 1) }))
    .filter((entry) => entry.w > 0);
  const total = pool.reduce((sum, entry) => sum + entry.w, 0);
  if (!pool.length || total <= 0) return null;
  let roll = random() * total;
  for (const entry of pool) {
    roll -= entry.w;
    if (roll < 0) return entry.event;
  }
  return pool[pool.length - 1].event;
}

/** Neutral-filled mods of an event (null = all neutral). */
export function eventMods(event: FloorEvent | null | undefined): Required<RunMods> {
  return fillMods(event?.mods);
}

/** Look an event up by id (e.g. after loading a save). */
export function floorEventById(id: string | null | undefined): FloorEvent | null {
  return FLOOR_EVENTS.find((event) => event.id === id) ?? null;
}

/** Strings for the floor-start announcement and the HUD/map. */
export function describeEvent(event: FloorEvent | null | undefined): { title: string; line: string; chips: readonly string[] } {
  if (!event) return { title: NO_EVENT.title, line: NO_EVENT.line, chips: [] };
  return { title: "EVENTO · " + event.name.toUpperCase(), line: event.line, chips: event.chips };
}

/** Combine two filled mod sets: multipliers multiply, deltas add, booleans OR. */
export function combineMods(a: Required<RunMods>, b: Required<RunMods>): Required<RunMods> {
  const out = { ...NEUTRAL_MODS } as Record<keyof RunMods, number | boolean>;
  for (const key of Object.keys(MOD_KIND) as (keyof RunMods)[]) {
    const kind = MOD_KIND[key];
    const x = a[key], y = b[key];
    out[key] = kind === "mul" ? (x as number) * (y as number)
      : kind === "add" ? (x as number) + (y as number)
      : Boolean(x) || Boolean(y);
  }
  return out as Required<RunMods>;
}
