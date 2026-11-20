// Prompt 23 · Difficulty. The main lever is how many hostile mobs each combat room spawns;
// HP and score shift a little so each mode feels distinct.
export type Difficulty = "facil" | "medio" | "dificil";

export const DIFFICULTY: Record<Difficulty, { label: string; mobs: number; hp: number; score: number; note: string }> = {
  facil: { label: "Fácil", mobs: 0.65, hp: 0.85, score: 0.75, note: "menos enemigos por sala, −15 % vida, puntos ×0.75" },
  medio: { label: "Medio", mobs: 1, hp: 1, score: 1, note: "el diseño base" },
  dificil: { label: "Difícil", mobs: 1.6, hp: 1.15, score: 1.5, note: "+60 % enemigos por sala, +15 % vida, puntos ×1.5" },
};

// Never more than this many mobs at once in a normal combat room.
export const MAX_ROOM_MOBS = 12;

const KEY = "kernel-difficulty";
export function readDifficulty(): Difficulty {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "facil" || v === "medio" || v === "dificil") return v;
  } catch { /* default */ }
  return "medio";
}
export function writeDifficulty(d: Difficulty) {
  try { localStorage.setItem(KEY, d); } catch { /* memory only */ }
}

// Scale a spawn list: fewer by trimming, more by repeating the room's own mix.
export function scaleGroup<T>(group: T[], d: Difficulty): T[] {
  if (!group.length) return group;
  const target = Math.max(1, Math.min(MAX_ROOM_MOBS, Math.round(group.length * DIFFICULTY[d].mobs)));
  if (target <= group.length) return group.slice(0, target);
  const out = group.slice();
  for (let i = 0; out.length < target; i++) out.push(group[i % group.length]);
  return out;
}
