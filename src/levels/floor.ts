import { CHEST_TUNING, NULLWALL_ROOM, W, H } from "../data/catalog";
import { furnishCombatRooms, type RoomTemplate, type RoomTrapLayout } from "./rooms";
export type Box = { x: number; y: number; w: number; h: number };
export type Chest = { x: number; y: number; tier: "common" | "rare" | "vault"; opened: boolean; free?: boolean };
export type WallSide = 0 | 1 | 2 | 3;
type SecretRoom = Room & { type: "secret"; secret: NullwallSecret };
type NullwallSecret = { visible: boolean; fragmentsTaken: boolean; terminalRead: boolean };
// Prompt 36 · Combat rooms can carry an objective instead of plain "kill everything".
export type RoomMode = "waves" | "survive" | "core" | "elite" | "cold" | "miniboss";
export type Room = {
  x: number;
  y: number;
  // "rest" = quiet room right before the boss (no enemies).
  type: "start" | "combat" | "chest" | "vault" | "clinic" | "boss" | "secret" | "rest";
  // Objective of a combat room (undefined = classic).
  mode?: RoomMode;
  // Set the first time the player enters; the map shows unseen rooms differently.
  seen?: boolean;
  clear: boolean;
  rewarded: boolean;
  chests: Chest[];
  vaultKeys: { x: number; y: number }[];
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
export function floor(random = Math.random, level = 1): Room[] {
  const rooms: Room[] = [];
  function add(x: number, y: number, type: Room["type"], tier?: Chest["tier"]) {
    rooms.push({
      x,
      y,
      type,
      clear: type !== "combat" && type !== "boss",
      rewarded: false,
      chests: tier ? [createChest(tier)] : [],
      vaultKeys: [],
      orbs: [],
      cover: [],
    });
  }
  const choose = <T>(options: readonly T[]) => options[Math.floor(random() * options.length)];
  const vault = random() < CHEST_TUNING.vaultChance;
  const count = choose(CHEST_TUNING.combatRooms);
  const vacant = (x: number, y: number) =>
    !rooms.some((r) => r.x === x && r.y === y);
  const options = (r: Room) =>
    dirs
      .map(([dx, dy]) => ({ x: r.x + dx, y: r.y + dy }))
      .filter(
        (p) =>
          vacant(p.x, p.y) &&
          rooms.filter((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1)
            .length === 1,
      );
  for (;;) {
    rooms.length = 0;
    add(0, 0, "start");
    for (let i = 0; i <= count; i++) {
      const choices = options(rooms.at(-1)!);
      if (!choices.length) break;
      const p = choose(choices);
      add(p.x, p.y, i === count ? "boss" : "combat");
    }
    if (rooms.at(-1)?.type !== "boss") continue;
    const combat = rooms.filter((room) => room.type === "combat");
    const middle = combat[Math.floor(combat.length / 2)];
    const firstChest = options(combat[0]);
    if (!firstChest.length) continue;
    const initial = choose(firstChest);
    add(initial.x, initial.y, "chest", "common");
    const sideRooms = vault ? ["clinic", "chest", "vault"] as const : ["clinic", "chest"] as const;
    for (const kind of sideRooms) {
      const middleOptions = kind === "clinic" ? options(middle) : [];
      const choices = middleOptions.length ? middleOptions : combat.flatMap(options);
      if (!choices.length) break;
      const p = choose(choices);
      add(p.x, p.y, kind, kind === "chest" ? "rare" : kind === "vault" ? "vault" : undefined);
    }
    if (rooms.length === count + 3 + sideRooms.length) {
      furnishCombatRooms(combat, level, random);
      return addNullwallRoom(rooms, level, random);
    }
  }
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
  const combatWalls = positions(rooms.filter((room) => room.type === "combat"));
  const walls = combatWalls.length ? combatWalls : positions(rooms.filter((room) => room.type !== "boss"));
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
