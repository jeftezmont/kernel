// Prompt 37 · Floor events and the shared run-modifier vocabulary.
// One random event per floor (from floor 2 on), each a small twist with a clear upside and downside.
// Everything here is plain data: the sim only reads numbers and booleans from `RunMods`.

// The full set of knobs the sim understands. Floor events use a subset (FloorEventMods); endless
// modifiers use all of them. Every key is optional; missing = neutral (see NEUTRAL_MODS).
export type RunMods = {
  /** Ripperdoc prices (stock, Mk upgrades, reroll, stash, backup). Multiplier. */
  shopPrice?: number;
  /** Credits dropped per kill. Multiplier. */
  creditGain?: number;
  /** Mobs per normal combat room (still capped by MAX_ROOM_MOBS). Multiplier on scaleGroup's `extra`. */
  mobCount?: number;
  /** HP of non-boss enemies. Multiplier. */
  enemyHp?: number;
  /** Base movement speed of non-boss enemies. Multiplier. */
  enemySpeed?: number;
  /** Heat gained per kill. Multiplier. */
  heatGain?: number;
  /** Passive cooling (°C/s when idle). Multiplier. */
  coolingRate?: number;
  /** Fragments from rooms, chests and bosses. Multiplier (rounded, never below the base when ≥ 1). */
  fragmentGain?: number;
  /** Chance that a normal kill drops an orb. Multiplier. */
  orbChance?: number;
  /** Force a vault room on the floor. */
  extraVault?: boolean;
  /** Every combat room uses the dark-room rule (player light radius, enemy shots always visible). */
  darkRooms?: boolean;
  /** First Ripperdoc reroll of the floor is free. */
  freeReroll?: boolean;
  /** A random power-up at floor start (credits if the slot is full). */
  startPowerup?: boolean;
  /** HP of the floor boss. Multiplier. */
  bossHp?: number;
  // ── endless-only ──
  /** Max hearts, applied once when the modifier is picked (never below 1). Additive. */
  maxHpDelta?: number;
  /** The floor has no Ripperdoc clinic (it becomes a common-chest room). */
  noClinic?: boolean;
  /** Normal kills never drop orbs (bosses still drop their vital orb). */
  noOrbs?: boolean;
  /** PEM charges at floor start (base 2, never below 0). Additive. */
  empDelta?: number;
};

export type EndlessOnlyKey = "maxHpDelta" | "noClinic" | "noOrbs" | "empDelta";
export type FloorEventMods = Omit<RunMods, EndlessOnlyKey>;

export const NEUTRAL_MODS: Readonly<Required<RunMods>> = {
  shopPrice: 1, creditGain: 1, mobCount: 1, enemyHp: 1, enemySpeed: 1,
  heatGain: 1, coolingRate: 1, fragmentGain: 1, orbChance: 1,
  extraVault: false, darkRooms: false, freeReroll: false, startPowerup: false,
  bossHp: 1,
  maxHpDelta: 0, noClinic: false, noOrbs: false, empDelta: 0,
};

/** How each key combines: multiplicative, additive, or boolean OR. */
export const MOD_KIND: Record<keyof RunMods, "mul" | "add" | "or"> = {
  shopPrice: "mul", creditGain: "mul", mobCount: "mul", enemyHp: "mul", enemySpeed: "mul",
  heatGain: "mul", coolingRate: "mul", fragmentGain: "mul", orbChance: "mul",
  extraVault: "or", darkRooms: "or", freeReroll: "or", startPowerup: "or",
  bossHp: "mul",
  maxHpDelta: "add", noClinic: "or", noOrbs: "or", empDelta: "add",
};

export type SectorPalette = "cyan" | "lime" | "amber" | "pink";

export type FloorEvent = {
  id: string;
  name: string;
  /** One sentence for the player (announcement + map/HUD tooltip). */
  line: string;
  /** Short "+ / −" summary chips for the HUD/map, already in Spanish. */
  chips: readonly string[];
  mods: FloorEventMods;
  /** Base weight (default 1). */
  weight?: number;
  /** Per-sector weight multiplier (default 1). 0 = never in that sector. */
  sectorWeight?: Partial<Record<SectorPalette, number>>;
};

export const FLOOR_EVENT_TUNING = {
  /** First floor that can have an event. */
  firstFloor: 2,
  /** Chance that a floor has no event ("sin evento"). */
  noneChance: 0.35,
} as const;

export const FLOOR_EVENTS: readonly FloorEvent[] = [
  {
    id: "rebajas",
    name: "Rebajas en la clínica",
    line: "la ripperdoc liquida inventario a mitad de precio, pero el ruido atrajo más hostiles.",
    chips: ["clínica −50 %", "enemigos +20 %"],
    mods: { shopPrice: 0.5, mobCount: 1.2 },
  },
  {
    id: "mercado-negro",
    name: "Mercado negro",
    line: "cada baja paga el doble; los hostiles vienen blindados para proteger la mercancía.",
    chips: ["créditos ×2", "vida enemiga +25 %"],
    mods: { creditGain: 2, enemyHp: 1.25 },
  },
  {
    id: "apagon",
    name: "Apagón",
    line: "se cayó la red eléctrica: todas las salas de combate están a oscuras, y los fragmentos brillan más.",
    chips: ["salas oscuras", "fragmentos ×1.5"],
    mods: { darkRooms: true, fragmentGain: 1.5 },
    // Sector 4 already has dark rooms; the twist is weaker there.
    sectorWeight: { pink: 0.4 },
  },
  {
    id: "ola-de-calor",
    name: "Ola de calor",
    line: "el aire quema: cada baja calienta más y te enfrías lento, pero el calor paga.",
    chips: ["calor por baja +50 %", "enfriamiento −40 %", "créditos +25 %"],
    mods: { heatGain: 1.5, coolingRate: 0.6, creditGain: 1.25 },
    sectorWeight: { amber: 1.6 },
  },
  {
    id: "frente-frio",
    name: "Frente frío",
    line: "el sistema de refrigeración va al máximo: te enfrías rápido, pero los hostiles se mueven más ágiles.",
    chips: ["enfriamiento +60 %", "calor por baja −25 %", "enemigos +15 % velocidad"],
    mods: { coolingRate: 1.6, heatGain: 0.75, enemySpeed: 1.15 },
    sectorWeight: { lime: 1.5 },
  },
  {
    id: "enjambre",
    name: "Enjambre",
    line: "una réplica masiva inunda el piso: muchos más enemigos, todos más frágiles.",
    chips: ["enemigos +40 %", "vida enemiga −25 %"],
    mods: { mobCount: 1.4, enemyHp: 0.75 },
  },
  {
    id: "boveda-abierta",
    name: "Bóveda abierta",
    line: "alguien dejó una bóveda sin sellar en este piso; el jefe la custodia con más blindaje.",
    chips: ["bóveda garantizada", "vida del jefe +15 %"],
    mods: { extraVault: true, bossHp: 1.15 },
    weight: 0.8,
  },
  {
    id: "latencia",
    name: "Latencia",
    line: "la red va con lag: los hostiles se arrastran, pero los orbes casi no cargan.",
    chips: ["enemigos −15 % velocidad", "orbes −50 %"],
    mods: { enemySpeed: 0.85, orbChance: 0.5 },
  },
  {
    id: "banco-de-sangre",
    name: "Banco de sangre",
    line: "un depósito de bio-gel reventó: el doble de orbes, y los hostiles también se regeneraron.",
    chips: ["orbes ×2", "vida enemiga +15 %"],
    mods: { orbChance: 2, enemyHp: 1.15 },
  },
  {
    id: "paquete-sin-firma",
    name: "Paquete sin firma",
    line: "te llega un power-up y un reroll gratis; la ripperdoc sube la tarifa por no hacer preguntas.",
    chips: ["power-up al entrar", "reroll gratis", "clínica +25 %"],
    mods: { startPowerup: true, freeReroll: true, shopPrice: 1.25 },
  },
];

export const NO_EVENT = {
  title: "SIN EVENTO",
  line: "piso estable. nada fuera de lo normal.",
} as const;
