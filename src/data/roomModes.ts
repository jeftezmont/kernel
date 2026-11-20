// Prompt 36 · Room objectives tuning. Every number the room modes use lives here.
import type { RoomMode } from "../levels/floor";

export const ROOM_MODE_LABELS: Record<RoomMode, { title: string; notice: string; color: string }> = {
  waves: { title: "OLEADAS", notice: "OLEADAS · AGUANTA 3", color: "#53f8ed" },
  survive: { title: "SOBREVIVE", notice: "SOBREVIVE · AGUANTA 30 s", color: "#a8ff35" },
  core: { title: "NÚCLEO", notice: "NÚCLEO · DESTRUYE EL NODO", color: "#ff347b" },
  elite: { title: "ÉLITE", notice: "ÉLITE · ABÁTELO PARA LA LLAVE", color: "#ffc548" },
  cold: { title: "SALA FRÍA", notice: "SALA FRÍA · EL CALOR SE ESCAPA", color: "#96ecff" },
  miniboss: { title: "MINI-JEFE", notice: "MINI-JEFE · CAMPEÓN DEL SECTOR", color: "#ff347b" },
};

export const ROOM_MODES = {
  waves: {
    count: 3,
    // Next wave arrives this long after the previous one is wiped…
    gap: 1.1,
    // …or after this long anyway.
    maxDelay: 14,
  },
  survive: {
    duration: 30,
    // Mobs at once: room group size, capped.
    cap: 8,
    firstBatch: 4,
    batch: 2,
    interval: 3.2,
    // Respawns appear at least this far from the player.
    minDistance: 220,
  },
  core: {
    // Core HP = node HP (floor + difficulty scaled) × this.
    hpMultiplier: 7,
    radius: 30,
    // Damage taken while other hostiles are alive ("shielded"); never 0 so it cannot softlock.
    shieldedDamage: 0.35,
    firstBatch: 3,
    reinforceInterval: 5,
    reinforceBatch: 2,
    cap: 7,
  },
  elite: {
    hpMultiplier: 5,
    radius: 28,
    escorts: [2, 3] as const,
    contactPadding: 6,
  },
  cold: {
    // °C per second drained while the room is not clear.
    drain: 6,
  },
  miniboss: {
    // Fraction of that floor's boss HP.
    bossHpFraction: 0.4,
    radius: 30,
    escorts: 2,
    speed: 55,
    keepDistance: 230,
    move: 1.5,
    warning: 0.8,
    ringCount: [16, 22] as const,
    ringSpeed: 150,
    fanCount: [5, 7] as const,
    fanSpread: 0.2,
    fanSpeed: 215,
    fanVolleys: 3,
    fanVolleyGap: 0.2,
    // Below this HP fraction the patterns get denser.
    enrageAt: 0.5,
    fragments: 3,
  },
} as const;
