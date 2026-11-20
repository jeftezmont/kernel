import { H, ROOM_TEMPLATES, SECTORS, TRAP_TUNING, W, sectorAt } from "../data/catalog";
import { FLOOR_GEN, SECTOR_ROOM_TEMPLATES, SECTOR_TEMPLATE_SETS, type SectorRoomTemplate } from "../data/sectorRooms";
import type { Point } from "../game/battle";
import type { Box, Room } from "./floor";

export type GenericRoomTemplate = keyof typeof ROOM_TEMPLATES.cover;
export type RoomTemplate = GenericRoomTemplate | SectorRoomTemplate;
const coverOf = (template: RoomTemplate): readonly Box[] =>
  template in SECTOR_ROOM_TEMPLATES
    ? SECTOR_ROOM_TEMPLATES[template as SectorRoomTemplate]
    : ROOM_TEMPLATES.cover[template as GenericRoomTemplate];
type Axis = "x" | "y";
export type StreamLane = { area: Box; axis: Axis; direction: number };
export type RoomTrapLayout =
  | { kind: "laser"; gates: Box[] }
  | { kind: "stream"; lanes: StreamLane[] }
  | { kind: "vent" | "mines"; points: Point[] }
  | { kind: "glitch"; tiles: Box[] };

function shuffled<T>(values: T[], random: () => number) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function clearOfCover(cover: readonly Box[], point: Point, margin: number) {
  const { x, y } = point;
  return cover.every((box) => x + margin <= box.x || x - margin >= box.x + box.w ||
    y + margin <= box.y || y - margin >= box.y + box.h);
}

export function combatRewardPosition(room: Room): Point {
  const center = { x: W / 2, y: H / 2 };
  const { rewardClearance, rewardOffset } = ROOM_TEMPLATES;
  return clearOfCover(room.cover, center, rewardClearance) ? center : { x: center.x, y: center.y - rewardOffset };
}

function stripe(axis: Axis, position: number, halfWidth: number): Box {
  return axis === "x"
    ? { x: 0, y: H * position - halfWidth, w: W, h: halfWidth * 2 }
    : { x: W * position - halfWidth, y: 0, w: halfWidth * 2, h: H };
}

const traps = TRAP_TUNING;

function emptyAnchors(cover: Box[], clearance: number, random: () => number) {
  const positions = traps.anchors.x.flatMap((x) => traps.anchors.y.map((y) => ({ x: W * x, y: H * y })));
  return shuffled(positions.filter((point) => clearOfCover(cover, point, clearance)), random);
}

function rollTrap(room: Room, sector: ReturnType<typeof sectorAt>, random: () => number): RoomTrapLayout {
  const kinds = traps.kindsBySector[sector.palette];
  const kind = kinds[Math.floor(random() * kinds.length)];
  if (kind === "laser" || kind === "stream") {
    const axis = random() < traps.horizontalChance ? "x" : "y";
    if (kind === "laser") {
      return { kind, gates: traps.laser.positions.map((position) => stripe(axis, position, traps.laser.halfWidth)) };
    }
    return { kind, lanes: traps.stream.positions.map((position, i) => ({
      area: stripe(axis, position, traps.stream.halfWidth), axis, direction: i === 0 ? 1 : -1,
    })) };
  }
  if (kind === "glitch") {
    const { size, count } = traps.glitch;
    const tiles = emptyAnchors(room.cover, size / 2 + traps.anchors.clearance, random).slice(0, count)
      .map(({ x, y }) => ({ x: x - size / 2, y: y - size / 2, w: size, h: size }));
    return { kind, tiles };
  }
  const anchors = emptyAnchors(room.cover, traps.anchors.clearance, random);
  if (kind === "vent") return { kind, points: anchors.slice(0, traps.vent.count) };
  const [first, ...others] = anchors;
  const separated = others.filter((point) => Math.hypot(point.x - first.x, point.y - first.y) >= traps.mines.radius * 2);
  return { kind, points: [first, ...separated.slice(0, traps.mines.count - 1)] };
}

// Combat rooms must come in path order (floor-1 trap grace uses the index).
export function furnishCombatRooms(rooms: Room[], level: number, random: () => number) {
  const templates = Object.keys(ROOM_TEMPLATES.cover) as GenericRoomTemplate[];
  const firstHalf = level % 2 === 1;
  const group = ROOM_TEMPLATES.templatesPerHalf;
  // Generic templates: three complementary ones per floor so every sector still shows all six.
  const core = firstHalf ? templates.slice(0, group) : templates.slice(group);
  const extra = firstHalf ? templates.slice(group) : templates.slice(0, group);
  const combat = rooms.filter((room) => room.type === "combat");
  const sector = sectorAt(level);
  // Prompt 37 · At least ~60 % of the rooms use the sector's own geometry.
  const own = SECTOR_TEMPLATE_SETS[SECTORS.indexOf(sector)] ?? [];
  const ownCount = Math.min(combat.length, Math.ceil(combat.length * FLOOR_GEN.sectorTemplateShare));
  const ownPicks: RoomTemplate[] = [];
  while (ownPicks.length < ownCount && own.length) ownPicks.push(...shuffled([...own], random));
  const generic = shuffled([...shuffled(core, random), ...shuffled(extra, random)].slice(0, combat.length - ownCount), random);
  const choices = shuffled([...ownPicks.slice(0, ownCount), ...generic], random);
  combat.forEach((room, index) => {
    const template = choices[index] ?? "open";
    room.template = template;
    room.cover = coverOf(template).map((box) => ({ ...box }));
    if ((level >= traps.regularFloor || index >= traps.earlySafeRooms) && random() < traps.spawnChance) {
      room.trap = rollTrap(room, sector, random);
    }
  });
}
