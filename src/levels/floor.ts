import { CHEST_TUNING, NULLWALL_ROOM, W, H, cycleFloor } from "../data/catalog";
import { FLOOR_GEN } from "../data/sectorRooms";
import { furnishCombatRooms, type RoomTemplate, type RoomTrapLayout } from "./rooms";
export type Box = { x: number; y: number; w: number; h: number };
export type Chest = { x: number; y: number; tier: "common" | "rare" | "vault"; opened: boolean; free?: boolean };
export type WallSide = 0 | 1 | 2 | 3;
type SecretRoom = Room & { type: "secret"; secret: NullwallSecret };
type NullwallSecret = { visible: boolean; fragmentsTaken: boolean; terminalRead: boolean };
// Prompt 36 · Combat rooms can carry an objective instead of plain "kill everything".
export type Route = "short" | "long";
export type RoomMode = "waves" | "survive" | "core" | "elite" | "cold" | "miniboss";
export type Room = {
  x: number;
  y: number;
  // "rest" = quiet room right before the boss (no enemies).
  type: "start" | "combat" | "chest" | "vault" | "clinic" | "boss" | "secret" | "rest";
  // Objective of a combat room (undefined = classic).
  mode?: RoomMode;
  // Prompt 37 · Which branch the room belongs to on floors 2+ (side rooms of the long route included).
  route?: Route;
  // Set the first time the player enters; the map shows unseen rooms differently.
  seen?: boolean;
  clear: boolean;
  rewarded: boolean;
  chests: Chest[];
  vaultKeys: { x: number; y: number }[];
  /** The room's objective already paid its one-time reward (elite key, mini-boss orb). */
  modePaid?: boolean;
  /** Mini-boss fragments already granted (never repeated, even if the orb is owed again). */
  modeBonus?: boolean;
  orbs: { x: number; y: number; kind: "curacion" | "dorado" | "vital" }[];
  cover: Box[];
  template?: RoomTemplate;
  trap?: RoomTrapLayout;
  nullwallWall?: { side: WallSide; room: SecretRoom };
  secret?: NullwallSecret;
};
export const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

// ─── Prompt 37 · Floor generation: every floor (2+) is a choice between two routes ───
//
//   clinic                         boss
//     │                             │
//   START/fork ─ short ─ short ─── REST
//     │                             │
//   long ─ long ─ long(+chests) ─ long
//
// Rooms sit on an integer grid and ANY two orthogonally adjacent rooms share a door, so every
// placement checks that the new cell touches only its intended parent (no accidental doors).
// The two routes form a chordless loop (3×3 or 3×4 ring) whose ends are the fork and the rest room.
type Cell = { x: number; y: number };
type Layout = { rooms: Room[]; short: Room[]; long: Room[]; linear: boolean };

export function routeOf(room: Room): "short" | "long" | "trunk" | undefined {
  if (room.route) return room.route;
  return room.type === "start" || room.type === "combat" || room.type === "rest" || room.type === "boss"
    ? "trunk"
    : undefined;
}

function makeRoom(x: number, y: number, type: Room["type"], tier?: Chest["tier"], route?: Route): Room {
  const room: Room = {
    x,
    y,
    type,
    clear: type !== "combat" && type !== "boss",
    rewarded: false,
    chests: tier ? [createChest(tier)] : [],
    vaultKeys: [],
    orbs: [],
    cover: [],
  };
  if (route) room.route = route;
  return room;
}
const touching = (rooms: readonly Room[], x: number, y: number) =>
  rooms.filter((r) => Math.abs(r.x - x) + Math.abs(r.y - y) === 1);
const vacant = (rooms: readonly Room[], x: number, y: number) => !rooms.some((r) => r.x === x && r.y === y);
// Cells next to `parent` that would touch nothing but `parent`.
function freeSpots(rooms: readonly Room[], parent: Cell): Cell[] {
  return dirs
    .map(([dx, dy]) => ({ x: parent.x + dx, y: parent.y + dy }))
    .filter((p) => vacant(rooms, p.x, p.y) && touching(rooms, p.x, p.y).length === 1);
}
export function footprint(rooms: readonly Cell[]) {
  const xs = rooms.map((r) => r.x), ys = rooms.map((r) => r.y);
  return { w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
}
function fits(rooms: readonly Cell[]) {
  const { w, h } = footprint(rooms);
  return w <= FLOOR_GEN.maxWidth && h <= FLOOR_GEN.maxHeight;
}
function shuffle<T>(values: readonly T[], random: () => number) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Hang a room off one of `parents` (tried in order); undefined when none has a free side.
function attach(
  rooms: Room[], parents: readonly Room[], random: () => number,
  type: Room["type"], tier?: Chest["tier"], route?: Route,
) {
  for (const parent of parents) {
    const spots = freeSpots(rooms, parent);
    if (!spots.length) continue;
    const p = spots[Math.floor(random() * spots.length)];
    const room = makeRoom(p.x, p.y, type, tier, route);
    rooms.push(room);
    return room;
  }
  return undefined;
}

// Spread leaves over different parents first.
function leafParents(parents: readonly Room[], rooms: readonly Room[], random: () => number) {
  const free = (p: Room) => !rooms.some((r) => (r.type === "chest" || r.type === "vault") &&
    touching([p], r.x, r.y).length === 1);
  const shuffled = shuffle(parents, random);
  return [...shuffled.filter(free), ...shuffled.filter((p) => !free(p))];
}

// Floor 1 (tutorial): one path start → combat… → rest → boss, side rooms hang off it.
function linearFloor(random: () => number, vault: boolean): Layout | undefined {
  const count = CHEST_TUNING.combatRooms[Math.floor(random() * CHEST_TUNING.combatRooms.length)];
  const rooms = [makeRoom(0, 0, "start")];
  for (let i = 0; i < count + 2; i++) {
    const spots = freeSpots(rooms, rooms.at(-1)!);
    if (!spots.length) return undefined;
    const p = spots[Math.floor(random() * spots.length)];
    rooms.push(makeRoom(p.x, p.y, i < count ? "combat" : i === count ? "rest" : "boss"));
  }
  const combat = rooms.filter((room) => room.type === "combat");
  const middle = combat[Math.floor(combat.length / 2)];
  if (!attach(rooms, [combat[0]], random, "chest", "common")) return undefined;
  if (!attach(rooms, [middle, ...shuffle(combat, random)], random, "clinic")) return undefined;
  if (!attach(rooms, leafParents(combat, rooms, random), random, "chest", "rare")) return undefined;
  if (vault && !attach(rooms, leafParents(combat, rooms, random), random, "vault", "vault")) return undefined;
  return fits(rooms) ? { rooms, short: [], long: [], linear: true } : undefined;
}

// Cells of a w×h rectangle's border, in loop order.
function ringCells(w: number, h: number): Cell[] {
  const cells: Cell[] = [];
  for (let x = 0; x < w; x++) cells.push({ x, y: 0 });
  for (let y = 1; y < h; y++) cells.push({ x: w - 1, y });
  for (let x = w - 2; x >= 0; x--) cells.push({ x, y: h - 1 });
  for (let y = h - 2; y >= 1; y--) cells.push({ x: 0, y });
  return cells;
}

type Variant = keyof typeof FLOOR_GEN.variants;
function pickVariant(random: () => number): Variant {
  const entries = Object.entries(FLOOR_GEN.variants) as [Variant, number][];
  let roll = random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [variant, weight] of entries) if ((roll -= weight) < 0) return variant;
  return entries[0][0];
}

// Floors 2+: fork → short route (2 combat) | long route (4–5 combat + loot) → rest → boss.
function branchFloor(random: () => number, vault: boolean): Layout | undefined {
  const variant = pickVariant(random);
  const [w, h] = variant === "ring10" ? (random() < 0.5 ? [4, 3] : [3, 4]) : [3, 3];
  const ring = ringCells(w, h);
  const n = ring.length;
  const origin = Math.floor(random() * n), step = random() < 0.5 ? 1 : -1;
  const at = (k: number) => ring[(((origin + step * k) % n) + n) % n];
  const rooms: Room[] = [];
  const trunk = variant === "ring8Trunk";
  const fork = makeRoom(at(0).x, at(0).y, trunk ? "combat" : "start");
  rooms.push(fork);
  const short = [1, 2].map((k) => makeRoom(at(k).x, at(k).y, "combat", undefined, "short"));
  const rest = makeRoom(at(3).x, at(3).y, "rest");
  // Long route, walked from the fork: ring cells n-1 … 4.
  const longCells = Array.from({ length: n - 4 }, (_, i) => at(n - 1 - i));
  const inlineChest = variant === "ring10" ? 1 + Math.floor(random() * (longCells.length - 2)) : -1;
  const longPath = longCells.map((c, i) => i === inlineChest
    ? makeRoom(c.x, c.y, "chest", "rare", "long")
    : makeRoom(c.x, c.y, "combat", undefined, "long"));
  rooms.push(...short, ...longPath, rest);
  let start = fork;
  if (trunk) {
    const lead = attach(rooms, [fork], random, "start");
    if (!lead) return undefined;
    start = lead;
  }
  if (!attach(rooms, [rest], random, "boss")) return undefined;
  // The Ripperdoc never needs the long route: beside the fork (or the start), else beside the rest room.
  if (!attach(rooms, [...shuffle(trunk ? [fork, start] : [fork], random), rest], random, "clinic")) return undefined;
  const long = longPath.filter((room) => room.type === "combat");
  const leaves: [Room["type"], Chest["tier"]][] = [["chest", "common"]];
  if (inlineChest < 0) leaves.push(["chest", "rare"]);
  if (vault) leaves.push(["vault", "vault"]);
  for (const [type, tier] of leaves) {
    if (!attach(rooms, leafParents(long, rooms, random), random, type, tier, "long")) return undefined;
  }
  if (!fits(rooms)) return undefined;
  // rooms[0] is the start room.
  const ordered = [start, ...rooms.filter((room) => room !== start)];
  return { rooms: ordered, short, long, linear: false };
}

// Known-good layouts used if random generation ever runs out of attempts.
function fallbackFloor(level: number, vault: boolean): Layout {
  const r = makeRoom;
  if (level <= 1) {
    const rooms = [r(0, 0, "start"), r(1, 0, "combat"), r(2, 0, "combat"), r(3, 0, "combat"), r(4, 0, "combat"),
      r(5, 0, "rest"), r(6, 0, "boss"), r(1, 1, "chest", "common"), r(2, -1, "clinic"), r(3, 1, "chest", "rare")];
    if (vault) rooms.push(r(4, -1, "vault", "vault"));
    return { rooms, short: [], long: [], linear: true };
  }
  const short = [r(0, 2, "combat", undefined, "short"), r(0, 1, "combat", undefined, "short")];
  const long = [r(2, 2, "combat", undefined, "long"), r(2, 1, "combat", undefined, "long"),
    r(2, 0, "combat", undefined, "long"), r(1, 0, "combat", undefined, "long")];
  const rooms = [r(1, 2, "start"), ...short, ...long, r(0, 0, "rest"), r(-1, 0, "boss"), r(1, 3, "clinic"),
    r(3, 2, "chest", "common", "long"), r(1, -1, "chest", "rare", "long")];
  if (vault) rooms.push(r(3, 0, "vault", "vault", "long"));
  return { rooms, short, long, linear: false };
}

function weightedPick<T>(entries: readonly [T, number][], random: () => number): T | undefined {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) return undefined;
  let roll = random() * total;
  for (const [value, weight] of entries) if ((roll -= weight) < 0) return value;
  return entries.at(-1)?.[0];
}

// About one combat room in three gets an objective.
function assignModes(layout: Layout, level: number, random: () => number) {
  const floorNumber = cycleFloor(level);
  const sector = Math.floor((floorNumber - 1) / 2);
  const combat = layout.rooms.filter((room) => room.type === "combat");
  const used = new Map<RoomMode, number>();
  const set = (room: Room, mode: RoomMode) => {
    room.mode = mode;
    used.set(mode, (used.get(mode) ?? 0) + 1);
  };
  if (!layout.linear && layout.long.length) {
    const long = layout.long;
    if (floorNumber % 2 === 0) {
      const middle = [Math.floor((long.length - 1) / 2), Math.ceil((long.length - 1) / 2)];
      set(long[middle[Math.floor(random() * middle.length)]], "miniboss");
    }
    const elite = long.filter((room) => !room.mode);
    set(elite[Math.floor(random() * elite.length)], "elite");
  }
  const candidates = layout.linear ? combat.slice(FLOOR_GEN.firstFloorSafeRooms) : combat;
  const target = Math.round(combat.length / 3) + (!layout.linear && random() < FLOOR_GEN.extraModeChance ? 1 : 0);
  let count = combat.filter((room) => room.mode).length;
  for (const room of shuffle(candidates, random)) {
    if (count >= target) break;
    if (room.mode) continue;
    if (room.route === "short" && layout.short.some((other) => other.mode)) continue;
    const nearby = new Set(touching(combat, room.x, room.y).map((other) => other.mode));
    const base: [RoomMode, number][] = [
      ...(Object.entries(FLOOR_GEN.modeWeights) as [RoomMode, number][]),
      ["cold", sector >= 1 ? FLOOR_GEN.coldWeight[sector] ?? 0 : 0],
    ];
    const mode = weightedPick(
      base.filter(([m]) => !nearby.has(m)).map(([m, weight]) => [m, weight * FLOOR_GEN.repeatPenalty ** (used.get(m) ?? 0)]),
      random,
    );
    if (!mode) continue;
    set(room, mode);
    count++;
  }
}

// `forceVault` (floor event "Bóveda abierta") guarantees the vault room.
export function floor(random = Math.random, level = 1, forceVault = false): Room[] {
  const vault = random() < CHEST_TUNING.vaultChance || forceVault;
  let layout: Layout | undefined;
  for (let attempt = 0; attempt < FLOOR_GEN.attempts && !layout; attempt++) {
    layout = level <= 1 ? linearFloor(random, vault) : branchFloor(random, vault);
  }
  layout ??= fallbackFloor(level, vault);
  assignModes(layout, level, random);
  furnishCombatRooms(layout.rooms.filter((room) => room.type === "combat"), level, random);
  return addNullwallRoom(layout.rooms, level, random);
}

export function createChest(tier: Chest["tier"], x = W / 2, y = H / 2): Chest {
  return { x, y, tier, opened: false };
}
function addNullwallRoom(rooms: Room[], level: number, random: () => number) {
  if (level < NULLWALL_ROOM.firstFloor || random() >= NULLWALL_ROOM.chance) return rooms;
  const positions = (parents: Room[]) => parents.flatMap((parent) =>
    dirs.flatMap(([dx, dy], side) => {
      const x = parent.x + dx, y = parent.y + dy;
      const adjacent = rooms.filter((r) => Math.abs(r.x - x) + Math.abs(r.y - y) <= 1);
      return adjacent.length === 1 && adjacent[0] === parent ? [{ parent, x, y, side: side as WallSide }] : [];
    }),
  );
  // Prefer walls that keep the revealed room inside the minimap footprint.
  const inside = (list: ReturnType<typeof positions>) => {
    const fitting = list.filter((p) => fits([...rooms, p]));
    return fitting.length ? fitting : list;
  };
  const combatWalls = inside(positions(rooms.filter((room) => room.type === "combat")));
  const walls = combatWalls.length ? combatWalls : inside(positions(rooms.filter((room) => room.type !== "boss")));
  if (!walls.length) return rooms;
  const { parent, x, y, side } = walls[Math.floor(random() * walls.length)];
  const chest = createChest("vault", NULLWALL_ROOM.chest.x, NULLWALL_ROOM.chest.y);
  chest.free = true;
  const secret: SecretRoom = {
    x, y, type: "secret", clear: true, rewarded: false, chests: [chest],
    vaultKeys: [], orbs: [], cover: [],
    secret: { visible: false, fragmentsTaken: false, terminalRead: false },
  };
  parent.nullwallWall = { side, room: secret };
  rooms.push(secret);
  return rooms;
}
export function nullwallWallPoint(side: WallSide) {
  const inset = NULLWALL_ROOM.wallInset;
  return { x: [W / 2, W - inset, W / 2, inset][side], y: [inset, H / 2, H - inset, H / 2][side] };
}
export function rollCombatChest(random = Math.random) {
  return random() < CHEST_TUNING.combatDropChance;
}
export function floorDebug() {
  const summary = { floors: 100, common: 0, rare: 0, vaults: 0, combatRooms: 0, combatDrops: 0 };
  for (let i = 0; i < summary.floors; i++) {
    for (const room of floor()) {
      for (const chest of room.chests) {
        if (chest.tier === "vault") summary.vaults++;
        else summary[chest.tier]++;
      }
      if (room.type === "combat") {
        summary.combatRooms++;
        if (rollCombatChest()) summary.combatDrops++;
      }
    }
  }
  console.debug("[KERNEL] Generación de cofres", summary);
  return summary;
}
