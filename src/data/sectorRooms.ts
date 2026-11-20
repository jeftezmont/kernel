// Prompt 37 · Sector room geometry + floor-generation tuning.
// Covers are axis-aligned boxes in the 1080×600 arena. Rules every template follows:
// - 70 px free along every wall;
// - the four door approaches (140 px corridors from each wall centre to the middle) stay walkable,
//   so all cover lives in the four quadrants x∈[70,470]∪[610,1010] × y∈[70,230]∪[370,530];
// - the centre is therefore always open (combatRewardPosition keeps the centre);
// - layouts are mirrored, so disc/rail bounces read as deliberate angles.
import { H, W } from "./catalog";

type Cover = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

// Mirror a top-left-quadrant box into all four quadrants.
function mirror4(...boxes: Cover[]): Cover[] {
  return boxes.flatMap((b) => [
    b,
    { ...b, x: W - b.x - b.w },
    { ...b, y: H - b.y - b.h },
    { ...b, x: W - b.x - b.w, y: H - b.y - b.h },
  ]);
}
// Point-symmetric copy (180° rotation): asymmetric quadrants, still fair.
function rotate2(...boxes: Cover[]): Cover[] {
  return boxes.flatMap((b) => [b, { ...b, x: W - b.x - b.w, y: H - b.y - b.h }]);
}

export const SECTOR_ROOM_TEMPLATES = {
  // S1 · Firewall (floors 1–2): enclosed lanes that teach movement and dashing.
  fwLanes: mirror4({ x: 120, y: 140, w: 330, h: 26 }),
  fwGates: mirror4({ x: 180, y: 96, w: 24, h: 112 }, { x: 340, y: 118, w: 24, h: 112 }),
  fwBrackets: mirror4({ x: 130, y: 104, w: 210, h: 24 }, { x: 130, y: 104, w: 24, h: 100 }),
  fwStairs: rotate2(
    { x: 110, y: 186, w: 100, h: 28 }, { x: 230, y: 140, w: 100, h: 28 }, { x: 350, y: 94, w: 100, h: 28 },
    { x: 630, y: 186, w: 100, h: 28 }, { x: 750, y: 140, w: 100, h: 28 }, { x: 870, y: 94, w: 100, h: 28 },
  ),
  // S2 · Coolant (floors 3–4): islands and pools, chunky shapes to circle around.
  clIslands: mirror4({ x: 220, y: 124, w: 100, h: 56 }, { x: 246, y: 98, w: 48, h: 108 }),
  clPools: mirror4({ x: 150, y: 110, w: 230, h: 84 }),
  clArchipelago: mirror4(
    { x: 120, y: 96, w: 54, h: 54 }, { x: 262, y: 160, w: 54, h: 54 }, { x: 392, y: 96, w: 54, h: 54 },
  ),
  clBasins: mirror4(
    { x: 160, y: 96, w: 24, h: 120 }, { x: 160, y: 192, w: 190, h: 24 }, { x: 326, y: 96, w: 24, h: 120 },
  ),
  // S3 · Fork (floors 5–6): split arenas, dividers hugging the central crossing.
  fkSplit: mirror4({ x: 436, y: 90, w: 30, h: 140 }),
  fkHalves: mirror4({ x: 110, y: 198, w: 300, h: 30 }),
  fkProngs: mirror4({ x: 420, y: 96, w: 30, h: 134 }, { x: 196, y: 204, w: 224, h: 24 }),
  fkOffset: rotate2(
    { x: 380, y: 86, w: 30, h: 144 }, { x: 110, y: 200, w: 210, h: 30 },
    { x: 640, y: 86, w: 30, h: 144 }, { x: 800, y: 110, w: 160, h: 30 },
  ),
  // S4 · Root (floors 7–8): tight pillars for line-of-sight play.
  rtGrid: mirror4({ x: 130, y: 96, w: 40, h: 40 }, { x: 260, y: 170, w: 40, h: 40 }, { x: 390, y: 96, w: 40, h: 40 }),
  rtColumns: mirror4({ x: 150, y: 110, w: 26, h: 76 }, { x: 290, y: 140, w: 26, h: 76 }, { x: 420, y: 110, w: 26, h: 76 }),
  rtCorners: mirror4({ x: 424, y: 186, w: 40, h: 40 }, { x: 200, y: 116, w: 40, h: 40 }),
  rtDiagonal: rotate2(
    { x: 120, y: 90, w: 36, h: 36 }, { x: 220, y: 136, w: 36, h: 36 }, { x: 320, y: 182, w: 36, h: 36 },
    { x: 650, y: 182, w: 36, h: 36 }, { x: 760, y: 136, w: 36, h: 36 }, { x: 880, y: 90, w: 36, h: 36 },
  ),
} as const satisfies Record<string, readonly Cover[]>;

export type SectorRoomTemplate = keyof typeof SECTOR_ROOM_TEMPLATES;

// Template names per sector, indexed by sector position (0 = Firewall … 3 = Root).
export const SECTOR_TEMPLATE_SETS: readonly (readonly SectorRoomTemplate[])[] = [
  ["fwLanes", "fwGates", "fwBrackets", "fwStairs"],
  ["clIslands", "clPools", "clArchipelago", "clBasins"],
  ["fkSplit", "fkHalves", "fkProngs", "fkOffset"],
  ["rtGrid", "rtColumns", "rtCorners", "rtDiagonal"],
];

export const FLOOR_GEN = {
  // At least this share of a floor's combat rooms uses its sector's templates (rounded up).
  sectorTemplateShare: 0.6,
  // Grid footprint the minimap can show (cells).
  maxWidth: 7,
  maxHeight: 6,
  attempts: 200,
  // Branching floors (2+): ring = loop holding both routes, fork at its start, rest room at the join.
  // ring8 = 3×3 loop (short 2 / long 4 → 6 combat); ring8Trunk adds a combat fork room (7 combat);
  // ring10 = 3×4 loop (short 2 / long 5 combat + the rare chest inline → 7 combat).
  variants: { ring8: 0.3, ring8Trunk: 0.3, ring10: 0.4 },
  // Mode rooms ≈ one in three combat rooms (+ this chance of one extra).
  extraModeChance: 0.3,
  firstFloorSafeRooms: 3,
  modeWeights: { waves: 1, survive: 1, core: 1 },
  coldWeight: { 1: 1.6, 2: 0.6, 3: 0.6 } as Partial<Record<number, number>>,
  // Weight multiplier for a mode already used on this floor (spreads them out).
  repeatPenalty: 0.3,
} as const;
