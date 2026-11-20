// Prompt 37 · Endless-mode modifier state: offers, picks, combined mods and score multiplier.
// EndlessState is a plain object (safe to JSON-serialise into a save).
import { ENDLESS_MODIFIERS, ENDLESS_TUNING, type EndlessModifier } from "../data/endless";
import { MOD_KIND, NEUTRAL_MODS, type RunMods } from "../data/floorEvents";

export type { EndlessModifier } from "../data/endless";
export { combineMods } from "./floorEvents";

export type EndlessState = { picks: Record<string, number> };

/** Optional context so offers skip modifiers that would be pointless right now. */
export type OfferContext = { maxHp?: number };

export function newEndlessState(): EndlessState {
  return { picks: {} };
}

export function modifierById(id: string): EndlessModifier | undefined {
  return ENDLESS_MODIFIERS.find((m) => m.id === id);
}

export function stacksOf(state: EndlessState, id: string) {
  return state.picks[id] ?? 0;
}

function available(m: EndlessModifier, state: EndlessState, ctx: OfferContext) {
  if (stacksOf(state, m.id) >= m.maxStacks) return false;
  if (m.excludes?.some((id) => stacksOf(state, id) > 0)) return false;
  // A heart curse at 1–2 max hearts would be cruel or a near-instant loss.
  if ((m.mods.maxHpDelta ?? 0) < 0 && ctx.maxHp !== undefined
    && ctx.maxHp + (m.mods.maxHpDelta ?? 0) < ENDLESS_TUNING.heartCurseMinMaxHp) return false;
  // Fewer PEM charges when the base is already gone is pointless.
  if ((m.mods.empDelta ?? 0) < 0
    && ENDLESS_TUNING.baseEmp + endlessMods(state).empDelta + (m.mods.empDelta ?? 0) < 0) return false;
  return true;
}

/** Up to 3 distinct modifiers (weighted, without replacement). Always ≥ 2 thanks to the 99-stack ones. */
export function offerModifiers(state: EndlessState, random = Math.random, ctx: OfferContext = {}): EndlessModifier[] {
  const pool = ENDLESS_MODIFIERS.filter((m) => available(m, state, ctx));
  const out: EndlessModifier[] = [];
  while (out.length < ENDLESS_TUNING.offerCount && pool.length) {
    const total = pool.reduce((sum, m) => sum + (m.weight ?? 1), 0);
    let roll = random() * total;
    let index = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].weight ?? 1;
      if (roll < 0) { index = i; break; }
    }
    out.push(pool.splice(index, 1)[0]);
  }
  return out;
}

/** Returns a new state with one more stack of `id` (unknown or maxed ids are ignored). */
export function applyPick(state: EndlessState, id: string): EndlessState {
  const m = modifierById(id);
  if (!m || stacksOf(state, id) >= m.maxStacks) return state;
  return { picks: { ...state.picks, [id]: stacksOf(state, id) + 1 } };
}

/** Combined mods of every pick: multipliers compound per stack, deltas add, booleans OR. */
export function endlessMods(state: EndlessState): Required<RunMods> {
  const out = { ...NEUTRAL_MODS } as Record<keyof RunMods, number | boolean>;
  for (const [id, stacks] of Object.entries(state.picks)) {
    const m = modifierById(id);
    if (!m || stacks <= 0) continue;
    for (const key of Object.keys(m.mods) as (keyof RunMods)[]) {
      const value = m.mods[key];
      if (value === undefined) continue;
      const kind = MOD_KIND[key];
      if (kind === "mul") out[key] = (out[key] as number) * (value as number) ** stacks;
      else if (kind === "add") out[key] = (out[key] as number) + (value as number) * stacks;
      else out[key] = Boolean(out[key]) || Boolean(value);
    }
  }
  return out as Required<RunMods>;
}

/** 1 + Σ scoreBonus × stacks. Multiply the run's score multiplier by this. */
export function endlessScoreMultiplier(state: EndlessState): number {
  let total = 1;
  for (const [id, stacks] of Object.entries(state.picks)) total += (modifierById(id)?.scoreBonus ?? 0) * Math.max(0, stacks);
  return Math.round(total * 100) / 100;
}

/** Active picks in a stable order, for the HUD/map/pause list. */
export function activeModifiers(state: EndlessState): { modifier: EndlessModifier; stacks: number }[] {
  return ENDLESS_MODIFIERS
    .filter((m) => stacksOf(state, m.id) > 0)
    .map((modifier) => ({ modifier, stacks: stacksOf(state, modifier.id) }));
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** Strings for a pick card: title, line (+score), and a stack label ("NUEVO" or "2/3"). */
export function describeModifier(m: EndlessModifier, state: EndlessState): { title: string; line: string; stackLabel: string; scoreLabel: string } {
  const stacks = stacksOf(state, m.id);
  const stackLabel = m.maxStacks === 1 ? "ÚNICO"
    : stacks === 0 ? "NUEVO"
    : m.maxStacks >= 99 ? `×${stacks + 1}`
    : `${stacks + 1}/${m.maxStacks}`;
  const now = endlessScoreMultiplier(state);
  return {
    title: m.name.toUpperCase(),
    line: m.line,
    stackLabel,
    scoreLabel: `puntos ×${fmt(now)} → ×${fmt(now + m.scoreBonus)}`,
  };
}
