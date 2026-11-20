import { IMPLANT, implants, weapons, PROGRESSION } from "../data/catalog";

import { LORE_LOGS } from "../data/lore";

export type Save = {
  version: 1;
  nextLoreIndex: number;
  fragments: number;
  unlocks: {
    weapons: number[];
    implants: number[];
    credits: boolean;
    reroll: boolean;
    heart: boolean;
    prisma: boolean;
  };
  cosmetics: string[];
  equipped: Partial<Record<string, string>>;
  checkpoints: number[];
  settings: { showKeys: boolean };
  stats: {
    runs: number;
    wins: number;
    kills: number;
    bestFloor: number;
    deaths: number;
    breaches: number;
    weaponWins: number[];
  };
};

const KEY = "kernel.save.v1";
const baseImplants = implants.slice(0, IMPLANT.siphon).map((_, i) => i);
const count = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const ids = (value: unknown, allowed: readonly number[]) =>
  allowed.filter((id) => list(value).includes(id));

export function readSave(): Save {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch {}
  return parseSave(raw);
}

// Prompt 27: validates any save-shaped object (local or from the cloud).
export function parseSave(raw: unknown): Save {
  const data = record(raw), unlocks = record(data.unlocks), stats = record(data.stats);
  const equipped = Object.fromEntries(Object.entries(record(data.equipped)).filter(
    ([, value]) => typeof value === "string",
  )) as Save["equipped"];
  return {
    version: 1,
    nextLoreIndex: Math.min(count(data.nextLoreIndex), LORE_LOGS.length - 1),
    fragments: count(data.fragments),
    unlocks: {
      weapons: [0, ...ids(unlocks.weapons, weapons.map((_, i) => i).slice(1))],
      implants: [...baseImplants, ...ids(unlocks.implants, implants.map((_, i) => i).slice(IMPLANT.siphon))],
      credits: unlocks.credits === true,
      reroll: unlocks.reroll === true,
      heart: unlocks.heart === true,
      prisma: unlocks.prisma === true,
    },
    cosmetics: [...new Set(list(data.cosmetics).filter((id): id is string => typeof id === "string"))],
    equipped,
    checkpoints: [1, ...ids(data.checkpoints, PROGRESSION.checkpointFloors)],
    settings: { showKeys: record(data.settings).showKeys !== false },
    stats: {
      runs: count(stats.runs), wins: count(stats.wins), kills: count(stats.kills),
      bestFloor: count(stats.bestFloor), deaths: count(stats.deaths), breaches: count(stats.breaches),
      weaponWins: weapons.map((_, i) => count(list(stats.weaponWins)[i])),
    },
  };
}

// Prompt 27: listeners (cloud sync) are told every time progress is written.
const listeners = new Set<(save: Save) => void>();
export function onSaveWritten(fn: (save: Save) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function writeSave(save: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
  listeners.forEach((fn) => fn(save));
}

// Prompt 27: merges two saves so nothing is ever lost between devices:
// unlocks and cosmetics are joined, counters take the higher value, settings follow `mine`.
export function mergeSaves(mine: Save, theirs: Save): Save {
  const union = <T,>(a: T[], b: T[]) => [...new Set([...a, ...b])];
  const max = (a: number, b: number) => Math.max(a, b);
  return parseSave({
    version: 1,
    nextLoreIndex: max(mine.nextLoreIndex, theirs.nextLoreIndex),
    fragments: max(mine.fragments, theirs.fragments),
    unlocks: {
      weapons: union(mine.unlocks.weapons, theirs.unlocks.weapons),
      implants: union(mine.unlocks.implants, theirs.unlocks.implants),
      credits: mine.unlocks.credits || theirs.unlocks.credits,
      reroll: mine.unlocks.reroll || theirs.unlocks.reroll,
      heart: mine.unlocks.heart || theirs.unlocks.heart,
      prisma: mine.unlocks.prisma || theirs.unlocks.prisma,
    },
    cosmetics: union(mine.cosmetics, theirs.cosmetics),
    equipped: { ...theirs.equipped, ...mine.equipped },
    checkpoints: union(mine.checkpoints, theirs.checkpoints),
    settings: mine.settings,
    stats: {
      runs: max(mine.stats.runs, theirs.stats.runs),
      wins: max(mine.stats.wins, theirs.stats.wins),
      kills: max(mine.stats.kills, theirs.stats.kills),
      bestFloor: max(mine.stats.bestFloor, theirs.stats.bestFloor),
      deaths: max(mine.stats.deaths, theirs.stats.deaths),
      breaches: max(mine.stats.breaches, theirs.stats.breaches),
      weaponWins: mine.stats.weaponWins.map((n, i) => max(n, theirs.stats.weaponWins[i] ?? 0)),
    },
  });
}
