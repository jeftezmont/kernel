// Prompt 37 · Endless-mode modifiers. After ROOT // KERNEL (floor 8) the player picks 1 of 3 before
// each endless floor; picks stack for the rest of the run and each one raises the score multiplier.
// Plain data: the sim reads the combined RunMods (see src/game/endless.ts).
import type { RunMods } from "./floorEvents";

export type EndlessModifier = {
  id: string;
  name: string;
  /** One sentence for the player. */
  line: string;
  /** Added to the endless score multiplier per stack (1 + Σ bonus × stacks). */
  scoreBonus: number;
  maxStacks: number;
  /** Applied once per stack. Multipliers compound, deltas add, booleans OR. */
  mods: RunMods;
  /** Offer weight (default 1). */
  weight?: number;
  /** Not offered while any of these is picked (they would make it pointless or contradictory). */
  excludes?: readonly string[];
};

export const ENDLESS_TUNING = {
  offerCount: 3,
  /** Base PEM charges per floor (sim.ts next(): `this.emp = 2`). */
  baseEmp: 2,
  /** maxHpDelta never takes max hearts below this. */
  minMaxHp: 1,
  /** A −heart modifier is not offered when max hearts are at or below this. */
  heartCurseMinMaxHp: 2,
} as const;

export const ENDLESS_MODIFIERS: readonly EndlessModifier[] = [
  {
    id: "blindaje-ice",
    name: "Blindaje ICE",
    line: "los hostiles reciben una capa extra de hielo: +20 % de vida.",
    scoreBonus: 0.25, maxStacks: 99,
    mods: { enemyHp: 1.2 },
  },
  {
    id: "jefes-reforzados",
    name: "Jefes reforzados",
    line: "cada núcleo del piso viene con +25 % de vida.",
    scoreBonus: 0.25, maxStacks: 99,
    mods: { bossHp: 1.25 },
  },
  {
    id: "horda",
    name: "Horda",
    line: "las salas de combate llaman refuerzos: +25 % de enemigos.",
    scoreBonus: 0.3, maxStacks: 3,
    mods: { mobCount: 1.25 },
  },
  {
    id: "overclock-hostil",
    name: "Overclock hostil",
    line: "los enemigos corren con el reloj forzado: +10 % de velocidad.",
    scoreBonus: 0.3, maxStacks: 3,
    mods: { enemySpeed: 1.1 },
  },
  {
    id: "corazon-de-cristal",
    name: "Corazón de cristal",
    line: "pierdes un corazón máximo para siempre.",
    scoreBonus: 0.5, maxStacks: 2,
    mods: { maxHpDelta: -1 },
    weight: 0.8,
  },
  {
    id: "sin-ripperdoc",
    name: "Ripperdoc desaparecida",
    line: "la clínica cerró: los pisos ya no tienen ripperdoc.",
    scoreBonus: 0.5, maxStacks: 1,
    mods: { noClinic: true },
    weight: 0.7,
  },
  {
    id: "sin-orbes",
    name: "Sangre seca",
    line: "las bajas normales ya no sueltan orbes; solo los jefes.",
    scoreBonus: 0.4, maxStacks: 1,
    mods: { noOrbs: true },
    weight: 0.8,
  },
  {
    id: "inflacion",
    name: "Inflación",
    line: "la ripperdoc sube todas sus tarifas un 30 %.",
    scoreBonus: 0.2, maxStacks: 3,
    mods: { shopPrice: 1.3 },
    excludes: ["sin-ripperdoc"],
  },
  {
    id: "austeridad",
    name: "Austeridad",
    line: "cada baja suelta 25 % menos créditos.",
    scoreBonus: 0.2, maxStacks: 2,
    mods: { creditGain: 0.75 },
    excludes: ["sin-ripperdoc"],
  },
  {
    id: "bateria-vacia",
    name: "Batería vacía",
    line: "empiezas cada piso con una carga de PEM menos.",
    scoreBonus: 0.25, maxStacks: 2,
    mods: { empDelta: -1 },
  },
  {
    id: "fiebre",
    name: "Fiebre",
    line: "cada baja calienta un 25 % más y te enfrías un 20 % más lento.",
    scoreBonus: 0.25, maxStacks: 2,
    mods: { heatGain: 1.25, coolingRate: 0.8 },
  },
  {
    id: "apagon-total",
    name: "Apagón total",
    line: "todas las salas de combate quedan a oscuras para el resto de la partida.",
    scoreBonus: 0.35, maxStacks: 1,
    mods: { darkRooms: true },
  },
];
