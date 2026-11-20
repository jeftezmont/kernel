import {
  W,
  H,
  TAU,
  enemies,
  firstFloorEncounters,
  Kind,
  weapons,
  implants,
  IMPLANT,
  IMPLANT_TUNING as tuning,
  KATANA_TUNING as katana,
  VFX_TUNING as vfx,
  WEAPON_TUNING as weaponTuning,
  WEAPON_UPGRADES as upgrades,
  WEAPON_MOD_OPTIONS,
  WEAPON_MODS,
  WeaponLevel,
  WeaponMod,
  WeaponModId,
  weaponDamageMultiplier,
  cyan,
  pink,
  lime,
  AEGIS_SHIELD, ENEMY_TUNING, PLAYER_TUNING, PROGRESSION, CHEST_TUNING, NULLWALL_ROOM, RIPPERDOC_PRICES, SHOP_TUNING,
  bossAt, sectorAt, cycleFloor, floorHp, BOSS_TUNING, LEECH_TUNING, SECTORS,
} from "../data/catalog";
import { floor, dirs, Room, Chest, type WallSide, createChest, nullwallWallPoint, rollCombatChest } from "../levels/floor";
import { LORE_LOGS, type LoreLog } from "../data/lore";
import { ASSIST_MOBS, DIFFICULTY, scaleGroup, type Difficulty } from "../data/difficulty";
import { POWERUPS, POWERUP_TUNING, randomPowerup, type PowerUpId } from "../data/powerups";
import { readSave, writeSave, Save } from "./save";
import { traceWall } from "./shotPath";
import { advanceRoomTrap, createRoomTrap, type RoomTrap } from "./roomTraps";
import { combatRewardPosition } from "../levels/rooms";
import { ARENA_BOUNDS, type Bounds, type Encounter } from "./battle";
import { createProxy } from "./proxy";
import { createRoomMode, roomObjective } from "./roomModes";
import { createSector2 } from "./sector2";
import { createSector3 } from "./sector3";
import { createSector4, fireFirewallRing } from "./sector4";
import { nearRipperdoc, RIPPERDOC_COUNTER, RIPPERDOC_INTERCOM, setShopPriceScale, shopBackupPrice, shopNames, shopRerollPrice, shopStashPrice, shopStockPrice, shopUpgradePrice } from "../data/shop";
import { combineMods, describeEvent, eventMods, rollFloorEvent, type FloorEvent } from "./floorEvents";
import type { RunMods } from "../data/floorEvents";
import { applyPick, endlessMods, endlessScoreMultiplier, modifierById, newEndlessState, offerModifiers, type EndlessState } from "./endless";
import { ENDLESS_TUNING, type EndlessModifier } from "../data/endless";
import { COSMETIC_TOAST, dropCosmetic, unlockBreachCosmetic, unlockVictoryCosmetics, type Cosmetic } from "../data/cosmetics";
type Point = { x: number; y: number };
type Orb = Room["orbs"][number];
type Credit = Point & { v: number };
type InteractionPrompt = Point & { offset: number; label: string; available?: boolean };
export type WorldInteraction = InteractionPrompt & (
  | { kind: "chest"; chest: Chest }
  | { kind: "shop" | "terminal" | "exit" | "fragments" }
  | { kind: "wall"; side: WallSide }
  | { kind: "orb"; orb: Orb }
  | { kind: "credit"; credit: Credit }
  | { kind: "vaultKey"; key: Point }
);
export type Input = { dx: number; dy: number; aim: Point; fire: boolean };
export type Shot = Point & {
  vx: number;
  vy: number;
  foe: boolean;
  type: string;
  life: number;
  bounce: number;
  bounced: number;
  dmg: number;
  overclocked?: boolean;
  weaponMod?: WeaponModId;
  returning?: boolean;
  prisma?: number;
  melee?: Set<number>;
  duration?: number;
  hit: Set<number>;
  trail: Point[];
};
export type Foe = Point & {
  id: number;
  k: Kind;
  hp: number;
  max: number;
  t: number;
  angle: number;
  spawn: number;
  stun: number;
  flash: number;
  seq: number;
  charge: number;
  phase: number;
  burst: number;
  prismaSlow?: number;
  shield: number;
  shieldMax: number;
  shieldFlash: number;
  shieldCracks: { angle: number; segment: number; variation: number }[];
};
export type Fx = Point & {
  type: string;
  color: string;
  t: number;
  life: number;
  vx: number;
  vy: number;
  label: string;
  path?: Point[];
  overclocked?: boolean;
};
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
const STABLE_BREACH = "NULLWALL · ALERTA: UMBRAL DE BRECHAS";
const DOOR_HALF_WIDTH = 68;
const ORB_PICKUP_RADIUS = 24;
const CREDIT_PICKUP_RADIUS = 20;
const KEY_PICKUP_RADIUS = 25;
const EXIT = { x: W / 2, y: H / 2 };
export class Game {
  rooms: Room[];
  room: Room;
  level: number;
  score = 0;
  credits = 0;
  armor = 0;
  // Prompt 24 · Power-up slot (key 3 / tap). One consumable at a time; every run starts with one.
  powerup: PowerUpId | null = randomPowerup();
  powerupsUsed = 0;
  overdrive = 0;
  drone = 0;
  private droneCD = 0;
  pendingWeapon: number | null = null;
  hp: number = PROGRESSION.playerHp;
  maxHp: number = PROGRESSION.playerHp;
  emp = 2;
  heat = 0;
  vent = 0;
  inventory = [0];
  stash: string[] = [];
  stashCapacity = 2;
  storeItem(name: string) {
    if (this.stash.length >= this.stashCapacity) return;
    const w = weapons.indexOf(name),
      m = implants.indexOf(name);
    if (this.inventory.includes(w) && this.inventory.length > 1) {
      this.inventory.splice(this.inventory.indexOf(w), 1);
      if (this.weapon === w) this.weapon = this.inventory[0];
    } else if (this.mods.delete(m)) {
      if (m === IMPLANT.shield) {
        this.maxHp = Math.max(tuning.nullwall.minMaxHp, this.maxHp - tuning.shield.extraHearts);
        this.hp = Math.min(this.maxHp, this.hp);
      }
    } else return;
    this.stash.push(name);
  }
  retrieveItem(index: number) {
    const name = this.stash[index];
    if (!name) return;
    const w = weapons.indexOf(name),
      m = implants.indexOf(name);
    if (w >= 0) {
      if (this.inventory.length === 3) {
        this.stash[index] = weapons[this.weapon];
        this.inventory[this.inventory.indexOf(this.weapon)] = w;
      } else {
        this.inventory.push(w);
        this.stash.splice(index, 1);
      }
      this.weapon = w;
    } else if (m >= 0) {
      this.mods.add(m);
      if (m === IMPLANT.shield) this.maxHp += tuning.shield.extraHearts;
      this.stash.splice(index, 1);
    }
  }
  weapon = 0;
  private weaponUpgrades = new Map<number, { level: WeaponLevel; mod?: WeaponModId }>();
  mods = new Set<number>();
  p = { x: W / 2, y: H / 2 };
  aim = 0;
  time = 0;
  runTime = 0;
  inv = 0;
  blinkCD = 0;
  fireCD = 0;
  slow = 0;
  ghost = 0;
  breach = 0;
  breaches = 0;
  stop = 0;
  shake = 0;
  shieldShake = 0;
  kick = { x: 0, y: 0 };
  tactile = false;
  discRecycle = false;
  // True while any aim assist / auto-fire is on: rooms spawn more mobs to keep the challenge.
  assisted = false;
  railAiming = false;
  railCharge = 0;
  private railCharging = false;
  private chargedRailElapsed: number | null = null;
  private weaponHitstop = 0;
  private fxSeed = 0x4b45524e;
  private waveContacts: { foe: Foe; distance: number }[] = [];
  damageFlash = 0;
  idle = 0;
  sinceKill = 0;
  id = 0;
  state: "play" | "dead" | "clear" | "victory" = "play";
  foes: Foe[] = [];
  shots: Shot[] = [];
  fx: Fx[] = [];
  loot: Credit[] = [];
  sound: string[] = [];
  stock: string[] = [];
  sold = new Set<number>();
  freeReroll = false;
  hasBackup = false;
  keys = 0;
  kills = 0;
  runFragments = 0;
  runDeaths = 0;
  endless = false;
  // Prompt 36 · One random event per floor + stacking endless modifiers, combined into runMods.
  floorEvent: FloorEvent | null = null;
  endlessState: EndlessState = newEndlessState();
  endlessOffer: EndlessModifier[] = [];
  runMods: Required<RunMods> = eventMods(null);
  private baseScoreMultiplier = 1;
  private roomCrowd = new WeakMap<Room, number>();
  private crowdHp = 1;
  private refreshRunMods() {
    this.runMods = combineMods(eventMods(this.floorEvent), endlessMods(this.endlessState));
    this.scoreMultiplier = this.baseScoreMultiplier * endlessScoreMultiplier(this.endlessState);
    setShopPriceScale(this.runMods.shopPrice);
  }
  private beginFloor() {
    const m = this.runMods;
    if (m.noClinic) for (const r of this.rooms) if (r.type === "clinic") { r.type = "chest"; r.cover = []; r.chests = [createChest("common")]; }
    this.emp = Math.max(0, ENDLESS_TUNING.baseEmp + m.empDelta);
    this.freeReroll = this.save.unlocks.reroll || m.freeReroll;
    if (m.startPowerup) this.grantPowerup();
    if (this.floorEvent) this.msg(describeEvent(this.floorEvent).title);
  }
  get needsEndlessPick() { return this.state === "victory" || (this.endless && this.state === "clear"); }
  prepareEndlessOffer() {
    if (!this.endlessOffer.length) this.endlessOffer = offerModifiers(this.endlessState, Math.random, { maxHp: this.maxHp });
    return this.endlessOffer;
  }
  chooseEndless(id: string) {
    const m = modifierById(id);
    if (!m || !this.endlessOffer.some((o) => o.id === id)) return false;
    this.endlessState = applyPick(this.endlessState, id);
    const d = m.mods.maxHpDelta ?? 0; // one-shot: never re-applied from runMods each floor
    if (d) { this.maxHp = Math.max(ENDLESS_TUNING.minMaxHp, this.maxHp + d); this.hp = Math.min(this.hp, this.maxHp); }
    this.endlessOffer = [];
    this.refreshRunMods();
    return true;
  }
  victoryTime = 0;
  encounters: Encounter[] = [];
  roomTrap?: RoomTrap;
  bounds: Bounds = { ...ARENA_BOUNDS };
  heatFloor = 0;
  cooling = false;
  cosmeticToast = "";
  cosmeticToastTime = 0;
  private usedFragmentRevive = false;
  private scoreMultiplier: number;
  private roomEntrance = { x: W / 2, y: H / 2 };
  private roomSpawns = new WeakMap<Room, (Point & { k: Kind })[]>();
  private terminalLogs = new WeakMap<Room, LoreLog>();
  private roomTraps = new WeakMap<Room, RoomTrap>();
  notice = "";
  noticeTime = 0;
  constructor(public save: Save = readSave(), floorNumber = 1, weapon = 0, public difficulty: Difficulty = "medio") {
    this.level = save.checkpoints.includes(floorNumber) ? floorNumber : 1;
    this.floorEvent = rollFloorEvent(this.level);
    this.runMods = combineMods(eventMods(this.floorEvent), endlessMods(this.endlessState));
    this.rooms = floor(Math.random, this.level, this.runMods.extraVault);
    this.room = this.rooms[0];
    this.weapon = save.unlocks.weapons.includes(weapon) ? weapon : 0;
    this.inventory = [this.weapon];
    this.scoreMultiplier = this.baseScoreMultiplier = (this.level === 1 ? 1 : PROGRESSION.checkpointScore) * DIFFICULTY[difficulty].score;
    this.refreshRunMods();
    this.credits = this.level === 1 ? (save.unlocks.credits ? PROGRESSION.startingCredits : 0)
      : (this.level - 1) * PROGRESSION.checkpointCredits;
    if (save.unlocks.heart) this.hp = this.maxHp += PROGRESSION.extraHeart;
    this.beginFloor();
    save.stats.runs++;
    save.stats.bestFloor = Math.max(save.stats.bestFloor, this.level);
    writeSave(save);
  }
  get sector() {
    return sectorAt(this.level);
  }
  get bossId() {
    return bossAt(this.level);
  }
  // Prompt 36: short label of the current room objective for the HUD/map ("" when none).
  get objective() {
    return roomObjective(this);
  }
  get canRevive() {
    return this.state === "dead" && !this.usedFragmentRevive && this.save.fragments >= PROGRESSION.reviveCost;
  }
  awardFragments(count: number) {
    count = Math.round(count * this.runMods.fragmentGain);
    this.save.fragments += count;
    this.runFragments += count;
    return count;
  }
  private toastCosmetics(...items: (Cosmetic | undefined)[]) {
    const names = items.flatMap((item) => item ? [item.name] : []);
    if (!names.length) return;
    this.cosmeticToast = COSMETIC_TOAST + " · " + names.join(" / ");
    this.cosmeticToastTime = PROGRESSION.cosmeticToastTime;
  }
  private revive() {
    this.hp = Math.min(this.maxHp, PROGRESSION.reviveHearts);
    this.armor = 0;
    this.heat = SHOP_TUNING.backupHeat;
    this.vent = this.breach = this.stop = this.damageFlash = 0;
    this.inv = PROGRESSION.reviveInvulnerability;
    this.clearHostileShots();
    this.state = "play";
    this.sound.push("pickup");
    this.msg("SEÑAL RESTAURADA");
  }
  reviveWithFragments() {
    if (!this.canRevive) return false;
    this.usedFragmentRevive = true;
    this.save.fragments -= PROGRESSION.reviveCost;
    writeSave(this.save);
    this.enter(this.room, this.roomEntrance.x, this.roomEntrance.y, true);
    this.revive();
    return true;
  }
  get nearRipperdoc() {
    return nearRipperdoc(this);
  }
  get nearbyChest() {
    if (this.room.clear)
      return this.room.chests.find((chest) => !chest.opened && dist(this.p, chest) < CHEST_TUNING.interactRadius);
  }
  get nearNullwallTerminal() {
    const terminal = NULLWALL_ROOM.terminal;
    return !!this.room.secret && dist(this.p, terminal) < terminal.interactRadius;
  }
  get nearbyInteraction(): WorldInteraction | undefined {
    if (this.state !== "play") return;
    let nearest: WorldInteraction | undefined;
    let closest = Infinity;
    const consider = (target: WorldInteraction, point: Point = target) => {
      const distance = dist(this.p, point);
      if (distance >= closest) return;
      nearest = target;
      closest = distance;
    };

    if (this.room.clear) {
      for (const chest of this.room.chests) {
        if (chest.opened || dist(this.p, chest) >= CHEST_TUNING.interactRadius) continue;
        const price = chest.tier === "vault" && !chest.free && !this.keys ? CHEST_TUNING.vaultPrice : 0;
        consider({
          kind: "chest", chest, x: chest.x, y: chest.y,
          offset: this.room.type === "combat" ? 34 : 48,
          label: price ? `ABRIR · ${price} CR` : "ABRIR",
          available: this.credits >= price,
        });
      }
      if (this.room.type === "boss" && dist(this.p, EXIT) < CHEST_TUNING.interactRadius) {
        consider({ kind: "exit", ...EXIT, offset: 50, label: "SALIR" });
      }
    }
    if (this.nearRipperdoc) {
      consider({ kind: "shop", x: W / 2, y: SHOP_TUNING.npcY, offset: 38, label: "HABLAR" }, RIPPERDOC_INTERCOM);
    }
    if (this.nearNullwallTerminal) {
      const { x, y } = NULLWALL_ROOM.terminal;
      consider({ kind: "terminal", x, y, offset: NULLWALL_ROOM.visual.terminalHeight / 2 + 7, label: "USAR" });
    }
    const wall = this.hiddenNullwallWall;
    if (wall) {
      const point = nullwallWallPoint(wall.side);
      const alongWall = wall.side % 2 ? Math.abs(this.p.y - point.y) : Math.abs(this.p.x - point.x);
      const depth = wall.side % 2 ? Math.abs(this.p.x - point.x) : Math.abs(this.p.y - point.y);
      if (alongWall <= NULLWALL_ROOM.markHalfWidth && depth < DOOR_HALF_WIDTH) {
        const available = this.canOpenNullwallWall;
        consider({
          kind: "wall", side: wall.side, ...point, offset: 10,
          label: available ? "USAR" : `USAR · ${NULLWALL_ROOM.minHeat} °C`, available,
        });
      }
    }
    // Orbs, credits, vault keys and fragments are picked up by walking over them (no F prompt).

    return nearest;
  }
  weaponUpgrade(weapon = this.weapon) {
    return this.weaponUpgrades.get(weapon) ?? { level: 1 as const, mod: undefined };
  }
  weaponModOptions(weapon = this.weapon): WeaponMod[] {
    const mods = WEAPON_MOD_OPTIONS[weapon];
    const options: readonly WeaponModId[] = weapon === 0 && this.save.unlocks.prisma
      ? [...mods, "prisma"] : mods;
    return options.map((id) => ({ id, ...WEAPON_MODS[id] }));
  }
  buyWeaponUpgrade(mod?: WeaponModId) {
    const { level } = this.weaponUpgrade();
    if (level === 3) return false;
    const next = level === 1 ? 2 : 3;
    const price = shopUpgradePrice(next, this.level);
    if (this.credits < price) return false;
    if (level === 1 && mod !== undefined) return false;
    if (level === 2 && !this.weaponModOptions().some((option) => option.id === mod)) return false;
    this.credits -= price;
    this.weaponUpgrades.set(this.weapon, { level: next, mod });
    return true;
  }
  get hot() {
    return (this.heat >= tuning.heat.overclockAt || this.overdrive > 0) && this.vent <= 0;
  }
  grantPowerup(id: PowerUpId = randomPowerup()) {
    if (this.powerup) {
      this.credits += POWERUP_TUNING.duplicateCredits;
      this.msg("RANURA 3 LLENA · +" + POWERUP_TUNING.duplicateCredits + " CR");
      return;
    }
    this.powerup = id;
    this.msg("POWER-UP · " + POWERUPS[id].name.toUpperCase());
  }
  usePowerup() {
    const id = this.powerup;
    if (!id || this.state !== "play") return false;
    const useless = (id === "escudo" && this.armor >= POWERUP_TUNING.shieldCap) ||
      (id === "sobrecarga" && this.vent > 0) || (id === "purga" && (this.breaching || this.heat < 15));
    if (useless) { this.msg(POWERUPS[id].short.toUpperCase() + " · AHORA NO HACE FALTA"); return true; }
    this.powerup = null;
    this.powerupsUsed++;
    if (id === "purga") {
      this.heat = Math.max(this.heatFloor, this.heat - POWERUP_TUNING.purge);
      if (this.vent > 0 && this.heat < tuning.heat.ventFloor) this.vent = 0;
    } else if (id === "sobrecarga") this.overdrive = POWERUP_TUNING.overdrive;
    else if (id === "escudo") this.armor = Math.min(POWERUP_TUNING.shieldCap, this.armor + 1);
    else {
      this.drone = POWERUP_TUNING.drone;
      this.droneCD = 0;
    }
    this.burst(this.p, POWERUPS[id].color);
    this.sound.push("pickup");
    this.msg(POWERUPS[id].name.toUpperCase());
    return true;
  }
  dronePoint() {
    const a = this.time * 3;
    return { x: this.p.x + Math.cos(a) * POWERUP_TUNING.droneOrbit, y: this.p.y + Math.sin(a) * POWERUP_TUNING.droneOrbit };
  }
  private droneStep(dt: number) {
    this.drone = Math.max(0, this.drone - dt);
    this.droneCD -= dt;
    if (this.droneCD > 0) return;
    let best: Foe | undefined, bestD: number = POWERUP_TUNING.droneRange;
    for (const f of this.foes) {
      if (f.hp <= 0 || f.spawn > 0) continue;
      const d = dist(f, this.p);
      if (d < bestD) { best = f; bestD = d; }
    }
    if (!best) return;
    this.droneCD = POWERUP_TUNING.droneRate;
    const o = this.dronePoint();
    this.projectile(o, Math.atan2(best.y - o.y, best.x - o.x), POWERUP_TUNING.droneSpeed, "drone", 8 + 2 * this.level, 1.2);
  }
  get blinkCooldown() {
    return this.mods.has(IMPLANT.hydraulics) ? tuning.hydraulics.blinkCooldown : PLAYER_TUNING.baseBlinkCooldown;
  }
  get breaching() {
    return this.breach > 0;
  }
  private get redlining() {
    return this.mods.has(IMPLANT.redline) &&
      this.heat >= tuning.redline.minHeat && this.vent <= 0;
  }
  private implantDamageMultiplier(overclocked: boolean) {
    if (!this.redlining && !this.breaching) return 1;
    // Existing shots retain their Overclock snapshot. The new buffs only
    // apply when the hit lands while the effect is active.
    return (overclocked ? 1 : tuning.heat.overclockDamage) *
      (this.redlining ? tuning.redline.damageMultiplier : 1) *
      (this.breaching ? tuning.nullwall.damageMultiplier : 1);
  }
  get visibleRooms() {
    return this.rooms.filter((room) => room.secret?.visible !== false);
  }
  get hiddenNullwallWall() {
    const wall = this.room.nullwallWall;
    return wall && !wall.room.secret.visible ? wall : undefined;
  }
  neighbors() {
    return dirs.map(([x, y]) =>
      this.rooms.find(
        (r) => r.x === this.room.x + x && r.y === this.room.y + y && r.secret?.visible !== false,
      ),
    );
  }
  msg(s: string) {
    if (this.notice === STABLE_BREACH && this.noticeTime > 0) return;
    this.notice = s;
    this.noticeTime = 2.2;
  }
  private availableImplant(index: number) {
    // Prompt 32: NULLWALL is a chest/vault legendary; it no longer needs a Terminal unlock.
    return (index === IMPLANT.nullwall || this.save.unlocks.implants.includes(index)) &&
      !this.mods.has(index) && !this.stash.includes(implants[index]);
  }
  effect(type: string, p: Point, color: string, life = 0.45, label = ""): Fx {
    const fx: Fx = { x: p.x, y: p.y, type, color, t: life, life, vx: 0, vy: 0, label };
    this.fx.push(fx);
    if (this.fx.length > vfx.particleCap) {
      // Drop the oldest particle first; keep live effects such as the vent cooldown marker.
      const oldest = this.fx.findIndex((f) => f.type === "spark" || f.type === "ember" || f.type === "pixel");
      if (oldest >= 0) this.fx.splice(oldest, 1);
      else this.fx.shift();
    }
    return fx;
  }
  burst(p: Point, color: string) {
    this.particles("spark", p, color, 11);
    this.effect("ring", p, color);
  }
  private fxRandom() {
    // Keep cosmetic variation out of the RNG that rolls loot and rooms.
    this.fxSeed = (Math.imul(this.fxSeed, 1664525) + 1013904223) >>> 0;
    return this.fxSeed / 0x100000000;
  }
  private particles(type: string, p: Point, color: string, baseCount: number, direction?: number) {
    const count = Math.round(baseCount * (this.hot ? vfx.particleOverclock : 1) *
      (this.tactile ? vfx.mobileCountScale : 1));
    for (let i = 0; i < count; i++) {
      const a = direction === undefined ? i * TAU / count :
        direction + (this.fxRandom() * 2 - 1) * vfx.sparkFan;
      const speed = vfx.particleSpeed + this.fxRandom() * vfx.particleSpeedSpread;
      const f = this.effect(type, p, color, vfx.particleLife + this.fxRandom() * vfx.particleLifeSpread);
      f.vx = Math.cos(a) * speed;
      f.vy = Math.sin(a) * speed;
    }
  }
  private weaponSound(key: string) {
    this.sound.push(this.hot ? `${key}:hot` : key);
  }
  private introductoryRoom = -1;
  enter(r: Room, x: number, y: number, retry = false) {
    this.room = r;
    r.seen = true;
    this.roomTrap = this.roomTraps.get(r);
    if (r.trap && (!this.roomTrap || retry)) {
      this.roomTrap = createRoomTrap(r.trap);
      this.roomTraps.set(r, this.roomTrap);
    }
    this.roomEntrance = { x, y };
    this.introductoryRoom =
      this.level === 1 && r.type === "combat"
        ? this.rooms.filter((room) => room.type === "combat").indexOf(r)
        : -1;
    this.p = { x, y };
    this.shots = [];
    this.foes = [];
    // Audit: credits left on the floor are banked when you leave the room instead of being lost.
    for (const credit of this.loot) if (credit.v) this.credits += credit.v;
    this.loot = [];
    this.fx = [];
    this.bounds = { ...ARENA_BOUNDS };
    this.cooling = false;
    this.heatFloor = 0;
    const boss = r.type === "boss" && !r.clear ? this.bossId : undefined;
    this.encounters = [createSector2(boss), createSector3(boss), createSector4(boss)];
    if (boss === "proxy") this.encounters.push(createProxy());
    this.crowdHp = this.roomCrowd.get(r) ?? 1;
    const roomMode = !r.clear ? createRoomMode(this, r) : undefined;
    if (roomMode) this.encounters.push(roomMode);
    if (r.type === "clinic") r.cover = [RIPPERDOC_COUNTER];
    this.railCharge = 0;
    this.railCharging = false;
    this.cancelChargedShot();
    // Rest room before the boss: one heart back, once per floor, and the core cools down.
    if (r.type === "rest" && !r.rewarded) {
      r.rewarded = true;
      const healed = this.hp < this.maxHp;
      if (healed) this.hp++;
      this.temp(-tuning.heat.overheatAt);
      this.msg(healed ? "RESPIRO · +1 VIDA · NÚCLEO FRÍO" : "RESPIRO · NÚCLEO FRÍO");
      this.sound.push("pickup");
    }
    this.inv = Math.max(this.inv, 0.65);
    // Audit: a NULLWALL breach un-clears the room for its Hunters; reviving there must not respawn
    // a boss or group that was already beaten.
    if (!r.clear && retry && (r.rewarded || (r.type !== "combat" && r.type !== "boss"))) r.clear = true;
    if (!r.clear) {
      if (retry) {
        // An unclaimed objective reward (still on the floor) is owed again; a claimed one is not.
        if ([...r.vaultKeys, ...r.orbs].some((drop) => (drop as { sure?: boolean }).sure)) r.modePaid = false;
        r.orbs = [];
        r.vaultKeys = [];
      }
      if (r.type === "boss") this.spawn("boss", W / 2, H / 2);
      else {
        let spawns = this.roomSpawns.get(r);
        if (!spawns) {
          const baseGroup = this.combatGroup(), assist = this.assisted ? ASSIST_MOBS : 1;
          const group = scaleGroup(baseGroup, this.difficulty, assist * this.runMods.mobCount);
          // Audit: when the room is already at the mob cap, extra mobs from events/modifiers
          // become extra enemy HP instead of silently doing nothing.
          const plain = scaleGroup(baseGroup, this.difficulty, assist).length;
          const wanted = Math.round(plain * this.runMods.mobCount);
          this.roomCrowd.set(r, wanted > group.length ? wanted / group.length : 1);
          this.crowdHp = this.roomCrowd.get(r)!;
          const away = Math.atan2(H / 2 - y, W / 2 - x);
          spawns = group.map((k, i) => {
            const a = away + i * TAU / group.length;
            // Big groups alternate between two rings so they don't stack on one ellipse.
            const ring = group.length > 8 && i % 2 ? 1.5 : 1;
            return { k, x: W / 2 + Math.cos(a) * 230 * ring, y: H / 2 + Math.sin(a) * 130 * ring };
          });
          this.roomSpawns.set(r, spawns);
        }
        // Prompt 36: an objective mode takes over the scaled group and spawns the rest itself.
        for (const f of roomMode ? roomMode.takeGroup(this, spawns) : spawns) this.spawn(f.k, f.x, f.y);
      }
    }
    for (const encounter of this.encounters) encounter.start?.(this);
    if (r.type === "clinic" && !this.stock.length) this.rollStock();
  }
  private combatGroup(): Kind[] {
    const early = firstFloorEncounters[this.introductoryRoom];
    if (early) return early;
    const kinds: Kind[] = ["sentry", "node", "hunter", "aegis"];
    const count = Math.min(9, 4 + this.level);
    const offset = Math.floor(Math.random() * kinds.length);
    const group = Array.from({ length: count }, (_, i) => kinds[(i + offset) % kinds.length]);
    const current = cycleFloor(this.level);
    const added: Kind[] = [];
    for (const sector of SECTORS) {
      const enemy = sector.newEnemy;
      if (!enemy || current < sector.floors[0]) continue;
      if (enemy === "leech") {
        const [one, two] = LEECH_TUNING.encounterCount;
        added.push(...Array<Kind>(Math.random() < 0.5 ? one : two).fill(enemy));
      } else added.push(enemy);
    }
    // Audit: sector enemies go first so trimming the group on Fácil keeps them.
    group.splice(group.length - added.length, added.length);
    group.unshift(...added);
    return group;
  }
  private rollStock() {
    const pool = [
        ...implants.filter(
          (_, i) => i !== IMPLANT.nullwall && this.availableImplant(i),
        ),
        ...weapons.filter(
          (_, i) =>
            this.save.unlocks.weapons.includes(i) &&
            !this.inventory.includes(i) && !this.stash.includes(weapons[i]),
        ),
        shopNames.repair,
        shopNames.emp,
      ];
    while (pool.length < SHOP_TUNING.stockSize) pool.push(shopNames.emp);
    this.stock = Array.from({ length: SHOP_TUNING.stockSize },
      () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.sold.clear();
  }
  rerollShop() {
    const price = shopRerollPrice(this);
    if (!this.nearRipperdoc || this.credits < price) return false;
    this.credits -= price;
    this.freeReroll = false;
    this.rollStock();
    return true;
  }
  spawn(k: Kind, x: number, y: number) {
    // Audit: repeat the nudge, since moving out of one cover box can land inside another.
    for (let pass = 0, moved = true; moved && pass < 6; pass++) {
      moved = false;
      for (const b of this.room.cover) {
        if (
          x > b.x - 20 &&
          x < b.x + b.w + 20 &&
          y > b.y - 20 &&
          y < b.y + b.h + 20
        ) {
          y = b.y - 24;
          moved = true;
        }
      }
    }
    y = Math.max(ARENA_BOUNDS.top + 30, y);
    const early = this.introductoryRoom >= 0 && this.introductoryRoom < 2;
    const base = k === "boss"
      ? this.level === 1 ? ENEMY_TUNING.firstBossHp : BOSS_TUNING[this.bossId].hp
      : enemies[k].hp;
    const max = Math.round((early && k === "sentry" ? ENEMY_TUNING.earlySentryHp : floorHp(base, this.level)) * DIFFICULTY[this.difficulty].hp * (k === "boss" ? this.runMods.bossHp : this.runMods.enemyHp * this.crowdHp));
    const shield = k === "aegis" ? floorHp(AEGIS_SHIELD.shieldHp, this.level) : 0;
    const foe: Foe = {
      x,
      y,
      k,
      id: this.id++,
      hp: max,
      max,
      t: early ? 2.4 + this.foes.length * 0.65 : 1.3,
      angle: 0,
      spawn: 0.8,
      stun: 0,
      flash: 0,
      seq: 0,
      charge: 0,
      phase: 1,
      burst: 0,
      shield, shieldMax: shield, shieldFlash: 0, shieldCracks: [],
    };
    this.foes.push(foe);
    return foe;
  }
  solid(x: number, y: number, r: number) {
    return this.room.cover.some(
      (b) =>
        x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r,
    );
  }
  move(p: Point, dx: number, dy: number, r = 11) {
    const { left, right, top, bottom } = this.bounds;
    if (!this.solid(p.x + dx, p.y, r)) p.x = clamp(p.x + dx, left + 18, right - 18);
    if (!this.solid(p.x, p.y + dy, r)) p.y = clamp(p.y + dy, top + 18, bottom - 18);
  }
  temp(n: number, kill = false) {
    // A breach replaces the thermal cycle until it closes.
    if (this.breaching) return;
    if (this.vent > 0) {
      if (n < 0) {
        this.heat = Math.max(this.heatFloor, this.heat + n);
        if (this.heat < tuning.heat.ventFloor) this.vent = 0;
      }
      return;
    }
    const siphon = kill && this.mods.has(IMPLANT.siphon) && this.heat >= tuning.siphon.minHeat;
    this.heat = clamp(this.heat + n - (siphon ? tuning.siphon.coolingPerKill : 0), this.heatFloor, tuning.heat.overheatAt);
    if (this.heat === tuning.heat.overheatAt) {
      if (this.heatFloor >= tuning.heat.overclockAt) return;
      if (this.redlining) this.hurt(tuning.redline.overheatDamage);
      if (this.mods.has(IMPLANT.nullwall)) {
        this.openBreach();
        return;
      }
      this.vent = this.mods.has(IMPLANT.coolant) ? tuning.coolant.ventDuration : tuning.heat.ventDuration;
      this.msg("SOBRECALENTAMIENTO");
      this.sound.push("alarm");
    }
  }
  private countNullwallBreach(message: string) {
    this.breaches++;
    this.toastCosmetics(unlockBreachCosmetic(this.save, this.breaches));
    writeSave(this.save);
    this.msg(this.breaches === tuning.nullwall.stableBreach ? STABLE_BREACH : message);
  }
  private get canOpenNullwallWall() {
    return this.heat >= NULLWALL_ROOM.minHeat || this.mods.has(IMPLANT.nullwall);
  }
  private hitNullwall(side: WallSide | undefined, impact: Point, spread = 0) {
    const wall = this.hiddenNullwallWall;
    if (side === undefined || wall?.side !== side) return;
    const mark = nullwallWallPoint(side);
    const offset = side % 2 ? Math.abs(impact.y - mark.y) : Math.abs(impact.x - mark.x);
    if (offset > NULLWALL_ROOM.markHalfWidth + spread) return;
    if (!this.canOpenNullwallWall) return;
    wall.room.secret.visible = true;
    this.countNullwallBreach("NULLWALL · ACCESO ABIERTO");
    this.burst(mark, pink);
    this.sound.push("unlock");
  }
  private openBreach() {
    const { duration, maxHeartCost, minMaxHp, hunters } = tuning.nullwall;
    this.breach = duration;
    this.countNullwallBreach("NULLWALL · BRECHA ABIERTA");
    this.maxHp = Math.max(minMaxHp, this.maxHp - maxHeartCost);
    this.hp = Math.min(this.hp, this.maxHp);
    this.clearHostileShots();
    if (this.room.type !== "clinic") {
      this.room.clear = false;
      for (let i = 0; i < hunters; i++) {
        const x = this.p.x < W / 2 ? W - 110 : 110;
        const y = H * (i + 1) / (hunters + 1);
        this.spawn("hunter", x, y);
      }
    }
    this.effect("emp", this.p, pink, 0.7);
    this.sound.push("alarm");
  }
  private clearHostileShots() {
    // Invalidate hostile shots already being traversed by the current tick too.
    for (const s of this.shots) if (s.foe) s.life = 0;
    this.shots = this.shots.filter((s) => !s.foe);
  }
  blink(input: Input) {
    if (this.state !== "play" || this.blinkCD > 0 || this.vent > 0) return;
    const from = { ...this.p };
    const disc = this.shots.find((s) => s.type === "disc");
    this.burst(this.p, cyan);
    if (disc) {
      const tx = clamp(disc.x, this.bounds.left + 18, this.bounds.right - 18),
        ty = clamp(disc.y, this.bounds.top + 18, this.bounds.bottom - 18);
      this.p = { x: tx, y: ty };
      for (const b of this.room.cover)
        if (
          this.solid(tx, ty, 11) &&
          tx > b.x - 11 &&
          tx < b.x + b.w + 11 &&
          ty > b.y - 11 &&
          ty < b.y + b.h + 11
        ) {
          const edges = [
            { x: b.x - 12, y: ty },
            { x: b.x + b.w + 12, y: ty },
            { x: tx, y: b.y - 12 },
            { x: tx, y: b.y + b.h + 12 },
          ];
          this.p = edges.sort((a, b) => dist(a, disc) - dist(b, disc))[0];
        }
      this.shots = this.shots.filter((s) => s !== disc);
    } else {
      const a =
        input.dx || input.dy ? Math.atan2(input.dy, input.dx) : this.tactile ? this.aim + Math.PI : this.aim;
      for (let i = 0; i < 14; i++)
        this.move(this.p, Math.cos(a) * 9, Math.sin(a) * 9);
    }
    this.burst(this.p, cyan);
    this.effect("blink", from, cyan, vfx.blinkLife, `${this.p.x},${this.p.y}`);
    this.inv = Math.max(this.inv, 0.35);
    this.blinkCD = this.blinkCooldown;
    this.slow = this.mods.has(IMPLANT.cornea) ? tuning.cornea.duration : 0;
    this.ghost = this.mods.has(IMPLANT.ghost) ? tuning.ghost.duration : 0;
    this.temp(9);
    this.idle = 0;
    this.sound.push("blink");
    for (const encounter of this.encounters) encounter.onBlink?.(this);
  }
  pulse() {
    if (this.emp <= 0 || this.state !== "play") return;
    this.emp--;
    this.clearHostileShots();
    this.foes.forEach((f) => {
      if (dist(f, this.p) < 360) f.stun = 1.7;
    });
    this.effect("emp", this.p, cyan, 0.7);
    this.shake = 5;
    this.sound.push("emp");
  }
  projectile(
    p: Point,
    a: number,
    speed: number,
    type: string,
    dmg: number,
    life: number,
    bounce = 0,
    foe = false,
    overclocked = false,
  ): Shot {
    const shot: Shot = {
      ...p,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      type,
      dmg,
      overclocked,
      life,
      bounce,
      bounced: 0,
      foe,
      hit: new Set(),
      trail: [],
    };
    this.shots.push(shot);
    return shot;
  }
  private railBounceCount(fullCharge = false) {
    return weaponTuning[3].bounces +
      (this.mods.has(IMPLANT.ricochet) ? tuning.ricochet.extraBounces : 0) +
      (fullCharge ? upgrades.chargedRail.extraBounces : 0);
  }
  railPath(barrel = false, path: Point[] = [], bounces = this.railBounceCount()) {
    let dx = Math.cos(this.aim), dy = Math.sin(this.aim);
    let { x, y } = this.p, remaining = vfx.railVisualRange;
    const write = (i: number, x: number, y: number) => {
      const point = path[i] ?? (path[i] = { x, y });
      point.x = x;
      point.y = y;
    };
    for (let segment = 0; segment <= bounces; segment++) {
      const trace = traceWall(x, y, dx, dy, remaining, this.room.cover, this.bounds);
      if (segment === 0) {
        const offset = barrel ? Math.min(vfx.muzzleOffset[3], trace.distance) : 0;
        write(0, x + dx * offset, y + dy * offset);
      }
      x += dx * trace.distance;
      y += dy * trace.distance;
      write(segment + 1, x, y);
      path.length = segment + 2;
      remaining -= trace.distance;
      if (remaining <= 0 || (!trace.flipX && !trace.flipY)) break;
      if (trace.flipX) dx *= -1;
      if (trace.flipY) dy *= -1;
    }
    return path;
  }
  cancelChargedShot() {
    if (this.chargedRailElapsed === null) return;
    this.chargedRailElapsed = null;
    this.railCharge = 0;
  }
  pressFire() {
    if (this.state !== "play" || this.fireCD > 0) return;
    if (this.weaponUpgrade().mod === "chargedRail") {
      if (this.chargedRailElapsed !== null) return;
      this.chargedRailElapsed = 0;
      this.weaponSound("charge");
    } else this.fire();
  }
  private fireFromInput(held: boolean, dt: number) {
    if (this.weaponUpgrade().mod !== "chargedRail") {
      this.cancelChargedShot();
      if (held && this.fireCD <= 0) this.fire();
      return;
    }
    if (held && this.chargedRailElapsed === null) this.pressFire();
    if (this.chargedRailElapsed === null) return;
    if (held) this.chargedRailElapsed += dt;
    const full = this.chargedRailElapsed >= upgrades.chargedRail.duration - Number.EPSILON;
    if (!held || full) this.fire(full);
    else this.railCharge = vfx.railChargeLife * (1 - this.chargedRailElapsed / upgrades.chargedRail.duration);
  }
  fire(fullCharge = false) {
    const w = this.weapon, a = this.aim, hot = this.hot;
    const { level, mod } = this.weaponUpgrade();
    const d = (hot ? tuning.heat.overclockDamage : 1) * weaponDamageMultiplier(level);
    const b = this.mods.has(IMPLANT.ricochet) ? tuning.ricochet.extraBounces : 0;
    if (w === 0) {
      const discs = this.shots.filter((s) => s.type === "disc");
      if (discs.length >= (mod === "doubleDisc" ? upgrades.doubleDisc.limit : 1)) {
        // Prompt 32: with touch aim assist, a new throw replaces the oldest disc still bouncing, so the
        // shot always leaves toward the bracketed enemy. On desktop the single disc stays (blink to disc).
        // Audit: only a disc that already bounced (or is returning) is replaced; a fresh one keeps flying,
        // otherwise holding fire would delete every disc ~124 px out.
        if (!this.discRecycle || !(discs[0].bounced || discs[0].returning)) return;
        this.shots.splice(this.shots.indexOf(discs[0]), 1);
      }
    }
    this.fireCD = weaponTuning[w].cooldown;
    this.weaponSound(["throw", "slash", "shot", "rail"][w]);
    const color = vfx.colors[w];
    this.kick.x = Math.cos(a) * vfx.cameraKick[w];
    this.kick.y = Math.sin(a) * vfx.cameraKick[w];
    const muzzle = () => this.effect("muzzle", {
      x: this.p.x + Math.cos(a) * vfx.muzzleOffset[w],
      y: this.p.y + Math.sin(a) * vfx.muzzleOffset[w],
    }, color, vfx.muzzleLife, `${a}|${vfx.muzzleWidth[w]}`);
    if (w !== 1) muzzle();
    if (w === 0) {
      const disc = weaponTuning[0];
      this.projectile(this.p, a, disc.speed, "disc", disc.damage * d, disc.life,
        disc.bounces + b, false, hot).weaponMod = mod;
    }
    if (w === 3) {
      this.cancelChargedShot();
      this.railCharge = 0;
      this.railCharging = false;
      const rail = weaponTuning[3];
      const charged = fullCharge && mod === "chargedRail";
      const damage = rail.damage * d * (charged ? upgrades.chargedRail.damageMultiplier : 1);
      const bounces = this.railBounceCount(charged);
      this.projectile(this.p, a, rail.speed, "rail", damage, rail.life, bounces, false, hot).weaponMod = mod;
      const beam = this.effect("beam", this.p, color, vfx.railBeamLife);
      beam.path = this.railPath(true, [], bounces);
      beam.overclocked = hot;
    }
    if (w === 2) {
      const shotgun = weaponTuning[2];
      const count = mod === "sevenPellets" ? upgrades.sevenPellets.count : shotgun.projectiles;
      const bounces = mod === "ricochetPellets" ? upgrades.ricochetPellets.bounces : shotgun.bounces;
      for (let i = -(count - 1) / 2; i <= (count - 1) / 2; i++)
        this.projectile(this.p, a + i * shotgun.spread, shotgun.speed, "pellet", shotgun.damage * d,
          shotgun.life, bounces, false, hot).weaponMod = mod;
      this.move(this.p, -Math.cos(a) * vfx.recoilShotgunPx, -Math.sin(a) * vfx.recoilShotgunPx);
    }
    if (w === 1) {
      for (let i = 0; i < 4; i++)
        this.move(this.p, Math.cos(a) * 7, Math.sin(a) * 7);
      muzzle();
      const slash = this.effect("slash", this.p, color, vfx.slashLife, String(a));
      slash.overclocked = hot;
      if (hot) this.particles("ember", this.p, color, vfx.emberCount, a);
      const arc = this.hot ? 1.8 : 1.15;
      const near = (p: Point) =>
        dist(p, this.p) < 103 &&
        Math.cos(Math.atan2(p.y - this.p.y, p.x - this.p.x) - a) >
          Math.cos(arc);
      const nullwall = this.hiddenNullwallWall;
      if (nullwall) {
        const mark = nullwallWallPoint(nullwall.side);
        if (near(mark)) {
          const length = dist(this.p, mark);
          const impact = traceWall(this.p.x, this.p.y, (mark.x - this.p.x) / length,
            (mark.y - this.p.y) / length, length, this.room.cover, this.bounds);
          this.hitNullwall(impact.side, mark);
        }
      }
      for (const s of this.shots)
        if (s.foe && s.life > 0 && near(s)) {
          s.foe = false;
          s.vx = Math.cos(a) * 600;
          s.vy = Math.sin(a) * 600;
          s.dmg = weaponTuning[1].reflectedDamage * (mod === "parry" ? upgrades.parry.damageMultiplier : 1);
          s.type = "reflected";
          if (mod === "parry") this.temp(upgrades.parry.heat);
          this.stop = 0.05;
        }
      const range = hot ? katana.waveRangeOverclock : katana.waveRange;
      const melee = new Set<number>();
      const angles = mod === "doubleWave" ? [a - upgrades.doubleWave.angle, a + upgrades.doubleWave.angle] : [a];
      for (const direction of angles) {
        const wave = this.projectile(this.p, direction, katana.waveSpeed, "haz",
          katana.waveDamage * d, range / katana.waveSpeed, 0, false, hot);
        wave.duration = wave.life;
        wave.melee = melee;
      }
      for (const f of this.foes) if (near(f)) {
        melee.add(f.id);
        if (this.hit(f, weaponTuning[1].damage * d, false, a, hot, color, true)) {
          slash.label = `${a}|hit`;
          this.weaponHitstop = vfx.hitstop;
        }
      }
    }
  }
  private advanceRail(shot: Shot, dt: number) {
    const { left, right, top, bottom } = this.bounds;
    if (shot.x < left || shot.x > right || shot.y < top || shot.y > bottom) {
      shot.life = 0;
      return false;
    }
    const speed = Math.hypot(shot.vx, shot.vy);
    let remaining = speed * dt;
    while (remaining > 0) {
      const dx = shot.vx / speed, dy = shot.vy / speed;
      const impact = traceWall(shot.x, shot.y, dx, dy, remaining, this.room.cover, this.bounds);
      shot.x += dx * impact.distance;
      shot.y += dy * impact.distance;
      remaining -= impact.distance;
      if (!impact.flipX && !impact.flipY) break;
      this.hitNullwall(impact.side, shot);
      if (!this.bounceProjectile(shot, impact.flipX, impact.flipY)) return false;
    }
    return true;
  }
  private bounceProjectile(shot: Shot, flipX: boolean, flipY: boolean) {
    if (shot.bounce-- <= 0) {
      if (shot.weaponMod === "magnetDisc") this.startDiscReturn(shot);
      else shot.life = 0;
      return false;
    }
    if (flipX) shot.vx *= -1;
    if (flipY) shot.vy *= -1;
    shot.bounced++;
    shot.hit.clear();
    const prisma = upgrades.prisma;
    if (shot.weaponMod === "prisma") shot.prisma = (shot.bounced - 1) % prisma.colors.length;
    const color = shot.prisma === undefined ? cyan : prisma.colors[shot.prisma];
    this.particles("spark", shot, color, vfx.bounceSparks, Math.atan2(shot.vy, shot.vx));
    if (shot.prisma === undefined) this.effect("ring", shot, color, vfx.bounceFlareLife, String(vfx.bounceRingScale));
    else this.effect("prismaBounce", shot, color, prisma.bounceLife, String(shot.prisma));
    this.weaponSound("ricochet");
    return true;
  }
  private startDiscReturn(shot: Shot) {
    shot.returning = true;
    shot.life = upgrades.magnetDisc.returnLife;
    shot.hit.clear();
  }
  private seekDiscReturn(shot: Shot, dt: number) {
    const settings = upgrades.magnetDisc;
    const speed = weaponTuning[0].speed;
    const playerDistance = dist(shot, this.p);
    if (playerDistance < settings.catchRadius || shot.life <= 0) {
      shot.life = 0;
      return;
    }
    let nearest: number = settings.range;
    let target: Point = this.p;
    for (const f of this.foes) {
      if (f.hp <= 0 || f.spawn > 0 || shot.hit.has(f.id)) continue;
      const distance = dist(shot, f);
      if (distance >= nearest) continue;
      if (distance > 0 && traceWall(shot.x, shot.y, (f.x - shot.x) / distance,
        (f.y - shot.y) / distance, distance, this.room.cover, this.bounds).distance < distance) continue;
      nearest = distance;
      target = f;
    }
    const angle = Math.atan2(target.y - shot.y, target.x - shot.x);
    const step = Math.min(speed * dt, target === this.p ? playerDistance : nearest);
    shot.vx = Math.cos(angle) * speed;
    shot.vy = Math.sin(angle) * speed;
    shot.x += Math.cos(angle) * step;
    shot.y += Math.sin(angle) * step;
  }
  private frontShield(f: Foe, travel: number) {
    return f.k === "aegis" && f.shield > 0 && Math.cos(travel - f.angle) < -0.45;
  }
  private damageShield(f: Foe, damage: number, travel: number) {
    const s = AEGIS_SHIELD;
    const relative = Math.atan2(Math.sin(travel + Math.PI - f.angle), Math.cos(travel + Math.PI - f.angle));
    const impact = f.angle + clamp(relative, -s.halfArc, s.halfArc);
    const at = { x: f.x + Math.cos(impact) * s.radius, y: f.y + Math.sin(impact) * s.radius };
    const countBefore = Math.ceil(f.shield * s.segments / f.shieldMax);
    f.shield = Math.max(0, f.shield - damage);
    f.shieldFlash = s.flashTime;
    const count = Math.ceil(f.shield * s.segments / f.shieldMax);
    const order = [1, 0, 2].slice(0, count);
    const span = 2 * s.halfArc / s.segments;
    const segmentAngle = (segment: number) => (segment - 1) * span;
    f.shieldCracks = f.shieldCracks.filter((crack) => order.includes(crack.segment));
    if (count > 0) {
      const segment = order.reduce((a, b) => Math.abs(segmentAngle(a) - relative) <= Math.abs(segmentAngle(b) - relative) ? a : b);
      const middle = segmentAngle(segment);
      f.shieldCracks.push({ segment, angle: clamp(relative, middle - span * 0.22, middle + span * 0.22), variation: this.fxRandom() });
    }
    for (let i = 0; i < s.hitSparks; i++) {
      const a = impact + (this.fxRandom() - 0.5) * Math.PI;
      const spark = this.effect("shield-line", at, i % 3 === 0 ? "#ffffff" : cyan, s.shakeTime);
      spark.vx = Math.cos(a) * (80 + this.fxRandom() * 100);
      spark.vy = Math.sin(a) * (80 + this.fxRandom() * 100);
      spark.label = String(a);
    }
    if (count > 0) return;
    f.stun = Math.max(f.stun, s.breakStagger);
    this.shake = Math.max(this.shake, s.shake);
    this.shieldShake = s.shakeTime;
    this.weaponSound("hit");
    this.effect("ring", f, pink, s.fragmentLife);
    const before = [1, 0, 2].slice(0, countBefore);
    for (let j = 0; j < s.fragments; j++) {
      const a = f.angle + segmentAngle(before[j % before.length]) + (this.fxRandom() - 0.5) * span;
      const piece = this.effect("shield-line", {
        x: f.x + Math.cos(a) * s.radius, y: f.y + Math.sin(a) * s.radius,
      }, j % 3 === 0 ? pink : cyan, s.fragmentLife, String(a + Math.PI / 2));
      piece.vx = Math.cos(a) * (100 + this.fxRandom() * 120);
      piece.vy = Math.sin(a) * (100 + this.fxRandom() * 120);
    }
  }
  private advanceWave(s: Shot, dt: number) {
    const elapsed = Math.min(s.life, dt);
    const dx = s.vx / katana.waveSpeed, dy = s.vy / katana.waveSpeed;
    const travel = Math.atan2(dy, dx);
    const width = katana.waveHalfWidth * (s.overclocked ? katana.waveWidthScaleOverclock : 1);
    const wall = traceWall(s.x, s.y, dx, dy, elapsed * katana.waveSpeed, this.room.cover, this.bounds);
    const contacts = this.waveContacts;
    contacts.length = 0;
    for (const f of this.foes) {
      if (f.hp <= 0 || f.spawn > 0 || s.hit.has(f.id)) continue;
      const x = f.x - s.x, y = f.y - s.y;
      const along = x * dx + y * dy, away = Math.abs(x * dy - y * dx);
      const radius = this.foeRadius(f);
      if (away > width + radius || along + radius < 0 || along - radius > wall.distance) continue;
      const at = clamp(along, 0, wall.distance);
      const lx = x - dx * at, ly = y - dy * at, length = Math.hypot(lx, ly);
      if (length && traceWall(s.x + dx * at, s.y + dy * at,
        lx / length, ly / length, length, this.room.cover, this.bounds).distance < length) continue;
      contacts.push({ foe: f, distance: at });
    }
    contacts.sort((a, b) => a.distance - b.distance);
    for (const { foe: f } of contacts) {
      if (f.hp <= 0) continue;
      if (this.frontShield(f, travel)) {
        if (!s.melee?.has(f.id)) this.hit(f, s.dmg, false, travel, s.overclocked, vfx.colors[1], true);
        s.life = 0;
        return;
      }
      s.hit.add(f.id);
      if (!s.melee?.has(f.id)) this.hit(f, s.dmg, false, travel, s.overclocked, vfx.colors[1], true);
    }
    s.x += dx * wall.distance;
    s.y += dy * wall.distance;
    this.hitNullwall(wall.side, s, width);
    s.life = wall.flipX || wall.flipY ? 0 : s.life - elapsed;
  }
  private foeRadius(f: Foe) {
    for (const encounter of this.encounters) {
      const radius = encounter.radius?.(f);
      if (radius !== undefined) return radius;
    }
    return f.k === "boss" ? 36 : 18;
  }
  hit(f: Foe, dmg: number, bounce: boolean, travel: number, overclocked = false, color = cyan, isKatana = false) {
    if (f.hp <= 0 || f.spawn > 0) return false;
    let target = f;
    for (const encounter of this.encounters) {
      target = encounter.damageTarget?.(this, f) ?? target;
      dmg *= encounter.damageFactor?.(this, f) ?? 1;
    }
    if (target.hp <= 0 || dmg <= 0) return false;
    dmg *= this.implantDamageMultiplier(overclocked);
    if (!bounce && this.frontShield(f, travel)) {
      this.damageShield(f, dmg * (isKatana ? AEGIS_SHIELD.katanaMult : 1), travel);
      return false;
    }
    target.hp -= dmg;
    f.flash = 0.13;
    for (const encounter of this.encounters) encounter.onHit?.(this, f, isKatana);
    this.effect("text", f, "#fff", 0.4, String(Math.round(dmg)));
    this.particles("spark", f, color, vfx.hitSparks, travel);
    this.weaponSound("hit");
    if (target.hp <= 0) this.kill(target, bounce, color);
    else this.move(f, Math.cos(travel) * vfx.hitKnockback, Math.sin(travel) * vfx.hitKnockback);
    return true;
  }
  hitWithTrap(f: Foe, damage: number, color: string) {
    f.hp -= damage;
    f.flash = 0.13;
    this.effect("text", f, "#fff", 0.4, String(damage));
    if (f.hp <= 0) this.kill(f, false, color);
    else this.sound.push("hit");
  }
  private kill(f: Foe, bounce: boolean, color: string) {
    let reward: "normal" | "heat" | "none" = "normal";
    for (const encounter of this.encounters) reward = encounter.onKill?.(this, f) ?? reward;
    if (reward === "none") return;
    this.kills++;
    this.save.stats.kills++;
    this.particles("spark", f, enemies[f.k].color, bounce ? vfx.bounceKillSparks : vfx.killSparks);
    this.effect("ring", f, color, vfx.killRingLife);
    if (bounce) this.effect("ring", f, enemies[f.k].color, vfx.killRingLife, String(vfx.bounceRingScale));
    this.weaponSound("kill");
    const killHeat = ((this.idle < 2.5 ? 10 : 5) + (bounce ? 9 : 0)) * this.runMods.heatGain;
    this.idle = 0;
    this.sinceKill = 0;
    if (reward === "heat") {
      this.temp(killHeat, true);
      writeSave(this.save);
      return;
    }
    const v = Math.ceil(
      (bounce ? 8 : 5) * (this.hot ? 2 : 1) *
        (this.mods.has(IMPLANT.magnet) ? tuning.magnet.creditMultiplier : 1) * this.runMods.creditGain,
    );
    this.loot.push({ x: f.x, y: f.y, v });
    if ((f.k === "hunter" || f.k === "aegis") && Math.random() < CHEST_TUNING.eliteKeyChance &&
      !this.room.vaultKeys.some((key) => key.x === f.x && key.y === f.y)) {
      this.room.vaultKeys.push({ x: f.x, y: f.y });
    }
    const roll = Math.random() / Math.max(0.01, this.runMods.orbChance);
    if (f.k === "boss" || (!this.runMods.noOrbs && roll < 0.25)) {
      const kind =
        f.k === "boss"
          ? "vital"
          : roll < 0.015
            ? "dorado"
            : roll < 0.045
              ? "vital"
              : "curacion";
      this.room.orbs.push({ x: f.x, y: f.y, kind });
    }
    this.score = Math.round(this.score + (bounce ? 160 : 100) * this.scoreMultiplier);
    if (bounce) this.stop = 0.05;
    this.shake = Math.max(this.shake, 3);
    if (f.k === "boss") this.clearBoss(f);
    if (this.state === "play") this.temp(killHeat, true);
    writeSave(this.save);
  }
  private clearBoss(f: Foe) {
    this.foes.forEach((enemy) => (enemy.hp = 0));
    this.clearHostileShots();
    if (this.room.rewarded) return;
    this.room.rewarded = true;
    this.score = Math.round(this.score + 1000 * this.scoreMultiplier);
    this.awardFragments(PROGRESSION.bossFragments);
    const next = this.level + 1;
    if (PROGRESSION.checkpointFloors.some((floor) => floor === next) && !this.save.checkpoints.includes(next))
      this.save.checkpoints.push(next);
    if (this.level !== PROGRESSION.finalFloor || this.endless) {
      this.bounds = { ...ARENA_BOUNDS };
      this.heatFloor = 0;
      this.msg("NÚCLEO DESTRUIDO · ASCENSOR ACTIVO");
      return;
    }
    this.particles("pixel", f, pink, PROGRESSION.victoryFragments);
    this.effect("emp", f, pink, PROGRESSION.victoryBurstTime);
    this.shake = Math.max(this.shake, PROGRESSION.victoryShake);
    this.sound.push("unlock");
    this.room.clear = true;
    this.toastCosmetics(...unlockVictoryCosmetics(this.save, this.weapon, this.runDeaths));
    this.state = "victory";
    this.victoryTime = PROGRESSION.victoryBurstTime;
  }
  hurt(damage = 1, ignoreArmor = false) {
    if (this.state !== "play" || this.inv > 0) return;
    const absorbed = ignoreArmor ? 0 : Math.min(damage, this.armor);
    this.armor -= absorbed;
    this.hp -= damage - absorbed;
    this.inv = PROGRESSION.hitInvulnerability;
    this.shake = 8;
    this.damageFlash = 0.32;
    this.sound.push("hurt");
    this.burst(this.p, pink);
    if (this.hp <= 0) {
      if (this.hasBackup) {
        // Prompt 32: a Backup revive is not a death (it keeps the "win without dying" cosmetic).
        this.hasBackup = false;
        this.revive();
      } else {
        this.runDeaths++;
        this.save.stats.deaths++;
        writeSave(this.save);
        this.state = "dead";
      }
    }
  }
  grant(item: string, replace?: number) {
    const wi = weapons.indexOf(item),
      mi = implants.indexOf(item);
    if (wi >= 0 && !this.inventory.includes(wi)) {
      if (this.inventory.length >= 3) {
        if (replace === undefined || !this.inventory.includes(replace)) {
          this.pendingWeapon = wi;
          return false;
        }
        if (this.stash.length < this.stashCapacity)
          this.stash.push(weapons[replace]);
        this.inventory[this.inventory.indexOf(replace)] = wi;
      } else this.inventory.push(wi);
      this.pendingWeapon = null;
      this.weapon = wi;
    } else if (mi >= 0 && !this.mods.has(mi)) {
      this.mods.add(mi);
      if (mi === IMPLANT.shield) {
        this.maxHp += tuning.shield.extraHearts;
        this.hp += tuning.shield.extraHearts;
      }
    } else if (item === shopNames.emp) this.emp += SHOP_TUNING.empCharges;
    else this.hp = Math.min(this.maxHp, this.hp + SHOP_TUNING.repairHearts);
    this.msg(item.toUpperCase());
    this.sound.push("pickup");
    return true;
  }
  private rollChestImplant() {
    const normal = implants.filter((_, i) => i !== IMPLANT.nullwall && this.availableImplant(i));
    return normal[Math.floor(Math.random() * normal.length)];
  }
  buyStock(index: number, replace?: number) {
    const item = this.stock[index];
    if (!this.nearRipperdoc || !item || this.sold.has(index)) return false;
    const price = shopStockPrice(item, this.level);
    if (this.credits < price) return false;
    // Audit: don't charge for an implant you already have installed.
    const implantIndex = implants.indexOf(item as (typeof implants)[number]);
    if (implantIndex >= 0 && this.mods.has(implantIndex)) {
      this.msg("YA TIENES " + item.toUpperCase());
      return false;
    }
    if (!this.grant(item, replace)) return false;
    this.credits -= price;
    this.sold.add(index);
    return true;
  }
  buyStash() {
    if (!this.nearRipperdoc || this.credits < shopStashPrice()) return false;
    this.credits -= shopStashPrice();
    this.stashCapacity += SHOP_TUNING.stashSlots;
    return true;
  }
  buyBackup() {
    const price = shopBackupPrice(this.level);
    if (!this.nearRipperdoc || this.hasBackup || this.credits < price) return false;
    this.credits -= price;
    this.hasBackup = true;
    return true;
  }
  private chestFragments() {
    const [min, max] = CHEST_TUNING.commonFragments;
    const amount = min + Math.floor(Math.random() * (max - min + 1));
    this.msg("+" + this.awardFragments(amount) + " FRAGMENTOS");
  }
  private openChest(chest: Chest) {
    const nullwallChance = this.availableImplant(IMPLANT.nullwall) && this.level >= 2 ? tuning.nullwall.implantRollChance : 0;
    if (chest.tier === "vault") {
      if (!chest.free) {
        if (this.keys > 0) this.keys--;
        else if (this.credits >= CHEST_TUNING.vaultPrice) this.credits -= CHEST_TUNING.vaultPrice;
        else return this.msg("BÓVEDA CERRADA · NECESITAS UNA LLAVE O " + CHEST_TUNING.vaultPrice + " CR");
      }
      // Wiki · Cofres: the vault always brings a legendary (NULLWALL or Mod Prisma, whichever is
      // still available) and, on top of that, a 25 % chance of a cosmetic.
      const legendaries: (() => void)[] = [];
      if (this.availableImplant(IMPLANT.nullwall)) legendaries.push(() => this.grant(implants[IMPLANT.nullwall]));
      if (!this.save.unlocks.prisma) legendaries.push(() => {
        this.save.unlocks.prisma = true;
        this.msg("MOD PRISMA · DESBLOQUEADO");
      });
      if (legendaries.length) legendaries[Math.floor(Math.random() * legendaries.length)]();
      else this.chestFragments();
      const cosmetic = Math.random() < CHEST_TUNING.vaultCosmeticChance ? dropCosmetic(this.save, "vault") : undefined;
      if (cosmetic) this.toastCosmetics(cosmetic);
    } else if (nullwallChance > 0 && Math.random() < nullwallChance) {
      this.grant(implants[IMPLANT.nullwall]);
    } else if (chest.tier === "rare") {
      if (Math.random() < POWERUP_TUNING.rareChestChance) this.grantPowerup();
      const implant = this.rollChestImplant();
      if (implant) this.grant(implant);
      else this.chestFragments();
    } else if (!this.powerup && Math.random() < POWERUP_TUNING.commonChestChance) {
      this.grantPowerup();
    } else {
      const roll = Math.floor(Math.random() * 3);
      if (roll === 0) {
        this.credits += CHEST_TUNING.commonCredits;
        this.msg("+" + CHEST_TUNING.commonCredits + " CR");
      } else if (roll === 1) {
        this.room.orbs.push({ x: chest.x, y: chest.y, kind: "curacion" });
        this.msg("ORBE DE CURACIÓN");
      } else this.chestFragments();
    }
    if (chest.tier === "rare" && Math.random() < CHEST_TUNING.rareCosmeticChance) {
      this.toastCosmetics(dropCosmetic(this.save, "rare"));
    }
    chest.opened = true;
    this.sound.push("pickup");
    writeSave(this.save);
  }
  private readTerminal() {
    if (!this.room.secret) return;
    let log = this.terminalLogs.get(this.room);
    if (!log) {
      log = LORE_LOGS[this.save.nextLoreIndex];
      this.terminalLogs.set(this.room, log);
      this.save.nextLoreIndex = Math.min(this.save.nextLoreIndex + 1, LORE_LOGS.length - 1);
      writeSave(this.save);
    }
    this.room.secret.terminalRead = true;
    this.sound.push("pickup");
    return log;
  }
  private crossDoor(destination: Room, side: WallSide) {
    this.enter(
      destination,
      side === 1 ? 38 : side === 3 ? W - 38 : W / 2,
      side === 0 ? H - 38 : side === 2 ? 38 : H / 2,
    );
  }
  private canCollectOrb(orb: Orb) {
    return orb.kind !== "curacion" || this.hp < this.maxHp;
  }
  private collectOrb(orb: Orb) {
    if (orb.kind === "vital") {
      this.maxHp++;
      this.hp++;
    } else if (orb.kind === "dorado") {
      this.hp = this.maxHp;
      this.armor = Math.max(this.armor, 2);
    } else this.hp++;
    this.burst(
      orb,
      orb.kind === "vital"
        ? "#ff5387"
        : orb.kind === "dorado"
          ? "#ffd454"
          : "#73ffab",
    );
    this.sound.push("pickup");
    this.msg(
      orb.kind === "vital"
        ? "ORBE VITAL · +1 CORAZÓN MÁXIMO"
        : orb.kind === "dorado"
          ? "ORBE DORADO · VIDA COMPLETA Y 2 DE BLINDAJE"
          : "+1 VIDA",
    );
  }
  private collectCredit(credit: Credit) {
    this.credits += credit.v;
    this.effect("text", credit, lime, 0.65, "+" + credit.v);
    credit.v = 0;
    this.sound.push("pickup");
  }
  private collectVaultKey() {
    this.keys++;
    this.msg("LLAVE DE BÓVEDA · +1");
    this.sound.push("pickup");
  }
  private get canCollectFragments() {
    const { secret } = this.room;
    const { fragments } = NULLWALL_ROOM;
    return !!secret && !secret.fragmentsTaken && dist(this.p, fragments) < fragments.pickupRadius;
  }
  private collectFragments() {
    if (!this.room.secret) return;
    const { fragments } = NULLWALL_ROOM;
    this.room.secret.fragmentsTaken = true;
    const got = this.awardFragments(fragments.amount);
    writeSave(this.save);
    this.msg("+" + got + " FRAGMENTOS");
    this.sound.push("pickup");
  }
  interact(desktop = false): "shop" | LoreLog | void {
    if (this.state !== "play") return;
    if (desktop) {
      const target = this.nearbyInteraction;
      if (!target) return;
      switch (target.kind) {
        case "chest": return this.openChest(target.chest);
        case "shop": return "shop";
        case "terminal": return this.readTerminal();
        case "exit":
          this.state = "clear";
          return;
        case "wall": return this.hitNullwall(target.side, target);
        case "orb":
          this.collectOrb(target.orb);
          this.room.orbs.splice(this.room.orbs.indexOf(target.orb), 1);
          return;
        case "credit":
          this.collectCredit(target.credit);
          this.loot.splice(this.loot.indexOf(target.credit), 1);
          return;
        case "vaultKey":
          this.collectVaultKey();
          this.room.vaultKeys.splice(this.room.vaultKeys.indexOf(target.key), 1);
          return;
        case "fragments": return this.collectFragments();
      }
    }
    const chest = this.nearbyChest;
    if (chest) return this.openChest(chest);
    if (this.nearNullwallTerminal) return this.readTerminal();
    if (
      this.room.type === "boss" && this.room.clear &&
      dist(this.p, EXIT) < CHEST_TUNING.interactRadius
    )
      this.state = "clear";
  }
  next() {
    if (this.state === "victory") this.endless = true;
    this.level++;
    this.floorEvent = rollFloorEvent(this.level, Math.random, this.floorEvent?.id);
    this.refreshRunMods();
    this.rooms = floor(Math.random, this.level, this.runMods.extraVault);
    this.stock = [];
    this.sold.clear();
    this.beginFloor();
    this.save.stats.bestFloor = Math.max(this.save.stats.bestFloor, this.level);
    writeSave(this.save);
    this.state = "play";
    this.enter(this.rooms[0], W / 2, H / 2);
  }
  animateVictory(dt: number) {
    this.victoryTime = Math.max(0, this.victoryTime - dt);
    this.shake = Math.max(0, this.shake - dt * 22);
    this.advanceFx(dt);
  }
  step(dt: number, i: Input) {
    if (this.state !== "play") return;
    this.runTime += dt;
    const wasBreaching = this.breaching;
    const slowed = Math.min(dt, this.slow);
    this.slow = Math.max(0, this.slow - dt);
    const frozen = Math.min(dt, this.weaponHitstop);
    this.weaponHitstop -= frozen;
    if (this.stop > 0) {
      this.stop -= dt;
    } else {
      const active = dt - frozen, slowWorld = Math.max(0, slowed - frozen);
      this.tick(dt - slowed + slowed * tuning.cornea.timeScale, i,
        active - slowWorld + slowWorld * tuning.cornea.timeScale);
    }
    this.ghost = Math.max(0, this.ghost - dt);
    this.overdrive = Math.max(0, this.overdrive - dt);
    if (this.drone > 0 && this.state === "play") this.droneStep(dt);
    // Audit: a Backup revive inside tick() already cleared the breach; don't overwrite its 0 °C.
    if (wasBreaching && this.breach > 0) {
      this.breach = Math.max(0, this.breach - dt);
      if (this.breach <= 1e-9) {
        this.breach = 0;
        this.heat = tuning.nullwall.recoveryHeat;
      }
    }
  }
  private tick(dt: number, i: Input, worldDt: number) {
    this.time += worldDt;
    this.idle += dt;
    this.sinceKill += dt;
    this.noticeTime -= dt;
    this.cosmeticToastTime -= dt;
    this.shieldShake = Math.max(0, this.shieldShake - dt);
    const shakeDecay = dt * 22;
    this.shake = Math.max(0, this.shake - shakeDecay);
    const kick = Math.hypot(this.kick.x, this.kick.y);
    if (kick) {
      const decay = Math.max(0, kick - shakeDecay) / kick;
      this.kick.x *= decay;
      this.kick.y *= decay;
    }
    this.damageFlash -= dt;
    this.inv -= dt;
    this.blinkCD -= dt;
    this.fireCD -= dt;
    const thermal = this.mods.has(IMPLANT.coolant) ? tuning.coolant : tuning.heat;
    if (this.vent > 0) {
      this.vent -= dt;
      this.heat = Math.max(tuning.heat.ventFloor, this.heat - dt * thermal.ventCooling);
    } else if (thermal === tuning.coolant) {
      const coolingTime = Math.min(dt, Math.max(0, this.sinceKill - thermal.passiveDelay));
      if (coolingTime > 0) this.temp(-coolingTime * thermal.passiveCooling * this.runMods.coolingRate);
    } else if (this.idle > thermal.passiveDelay) this.temp(-dt * thermal.passiveCooling * this.runMods.coolingRate);
    // The unmodified rail has a brief visual charge within its cooldown.
    if (this.weaponUpgrade().mod === "chargedRail") {
      this.railCharging = false;
    } else if (this.weapon !== 3 || !this.railAiming) {
      this.railCharging = false;
      this.railCharge = 0;
    } else if (!this.railCharging && this.fireCD <= vfx.railChargeLife) {
      this.railCharging = true;
      this.railCharge = vfx.railChargeLife;
      this.weaponSound("charge");
    } else this.railCharge = Math.max(0, this.railCharge - dt);
    // Hitstop freezes the action, not the thermal or weapon clocks.
    if (!worldDt) return;
    dt = worldDt;
    const speed = 228 * (this.hot ? 1.18 : 1) *
        (this.mods.has(IMPLANT.hydraulics) ? tuning.hydraulics.speedMultiplier : 1),
      len = Math.hypot(i.dx, i.dy) || 1;
    this.move(this.p, (i.dx / len) * speed * dt, (i.dy / len) * speed * dt);
    this.aim = Math.atan2(i.aim.y - this.p.y, i.aim.x - this.p.x);
    this.fireFromInput(i.fire, dt);
    if (this.state !== "play") return;
    if (this.room.clear) {
      const n = this.neighbors();
      const side =
        this.p.y <= 19 && i.dy < 0
          ? 0
          : this.p.x >= W - 19 && i.dx > 0
            ? 1
            : this.p.y >= H - 19 && i.dy > 0
              ? 2
              : this.p.x <= 19 && i.dx < 0
                ? 3
                : -1;
      if (
        side >= 0 &&
        n[side] &&
        (side % 2 ? Math.abs(this.p.y - H / 2) : Math.abs(this.p.x - W / 2)) <
          DOOR_HALF_WIDTH
      ) {
        this.crossDoor(n[side]!, side as WallSide);
        return;
      }
    }
    const hostileDt = () => this.breaching ? dt * tuning.nullwall.enemyTimeScale : dt;
    this.cooling = false;
    for (const encounter of this.encounters) encounter.tick?.(this, hostileDt());
    if (this.heatFloor) {
      this.vent = 0;
      this.heat = Math.max(this.heat, this.heatFloor);
      this.move(this.p, 0, 0);
    }
    for (const f of [...this.foes]) {
      const elapsed = hostileDt();
      const activeSlow = f.prismaSlow ?? 0;
      const slow = Math.min(elapsed, activeSlow);
      if (slow) f.prismaSlow = activeSlow - slow;
      this.ai(f, elapsed - slow * (1 - upgrades.prisma.blueSpeedMultiplier));
      if (this.state !== "play") return;
    }
    if (this.roomTrap) {
      advanceRoomTrap(this, this.roomTrap, dt);
      if (this.state !== "play") return;
    }
    for (const s of this.shots) {
      if (s.life <= 0) continue;
      if (s.type === "haz") {
        this.advanceWave(s, dt);
        if (this.state !== "play") return;
        continue;
      }
      const step = s.foe ? hostileDt() : dt;
      if (s.foe) for (const encounter of this.encounters) encounter.shot?.(this, s, step);
      s.life -= step;
      if (!s.foe) {
        const baseTrail = s.type === "disc" ? vfx.discTrail :
          s.type === "pellet" ? vfx.pelletTrail : vfx.defaultTrail;
        const limit = Math.round(baseTrail * (this.hot ? vfx.trailOverclock : 1));
        // Limit includes the current position used as the ribbon's final point.
        let previous: Point | undefined;
        while (s.trail.length >= limit - 1) previous = s.trail.shift();
        const point = previous ?? { x: s.x, y: s.y };
        point.x = s.x;
        point.y = s.y;
        s.trail.push(point);
      }
      if (s.life <= 0 && s.weaponMod === "magnetDisc" && !s.returning) this.startDiscReturn(s);
      if (s.returning) {
        this.seekDiscReturn(s, step);
        if (s.life <= 0) continue;
      } else if (s.type === "rail") {
        if (!this.advanceRail(s, step)) continue;
      } else {
        const x = s.x + s.vx * step,
          y = s.y + s.vy * step;
        const { left, right, top, bottom } = this.bounds;
        if (s.x < left || s.x > right || s.y < top || s.y > bottom) {
          s.life = 0;
          continue;
        }
        const bx = x < left + 13 || x > right - 13 || this.solid(x, s.y, 3),
          by = y < top + 13 || y > bottom - 13 || this.solid(s.x, y, 3);
        if (bx || by) {
          if (!s.foe && this.hiddenNullwallWall) {
            const speed = Math.hypot(s.vx, s.vy);
            const dx = s.vx / speed, dy = s.vy / speed;
            const hit = traceWall(s.x, s.y, dx, dy, speed * step, this.room.cover, this.bounds);
            this.hitNullwall(hit.side, { x: s.x + dx * hit.distance, y: s.y + dy * hit.distance });
          }
          if (!this.bounceProjectile(s, bx, by)) continue;
        } else {
          s.x = x;
          s.y = y;
        }
      }
      if (s.foe) {
        if (dist(s, this.p) < 14) {
          this.hurt();
          s.life = 0;
          if (this.state !== "play") return;
        }
      } else
        for (const f of this.foes) {
          if (
            f.hp <= 0 || f.spawn > 0 ||
            s.hit.has(f.id) ||
            dist(s, f) >
              this.foeRadius(f) + (s.type === "disc" ? 12 : 4)
          )
            continue;
          s.hit.add(f.id);
          const shotgun = weaponTuning[2], prisma = upgrades.prisma;
          const close = s.type === "pellet" && dist(this.p, f) < shotgun.closeRange;
          const bouncedDamage = s.bounced && this.mods.has(IMPLANT.ricochet) ? tuning.ricochet.damageMultiplier : 1;
          const hitColor = s.type === "pellet" ? vfx.colors[2] : s.prisma === undefined ? cyan : prisma.colors[s.prisma];
          const hit = this.hit(
            f,
            s.dmg * bouncedDamage * (s.prisma === 0 ? prisma.redDamageMultiplier : 1),
            s.bounced > 0,
            Math.atan2(s.vy, s.vx),
            s.overclocked,
            hitColor,
          );
          if (this.state !== "play") return;
          if (hit && s.prisma === 1) f.prismaSlow = prisma.blueDuration;
          if (hit && s.prisma === 2) this.temp(prisma.yellowHeat);
          if (s.type === "rail" && s.weaponMod !== "piercingRail" && s.hit.size >= weaponTuning[3].pierceTargets) {
            s.life = 0;
            break;
          }
          if (s.type === "pellet") {
            if (close && hit) this.particles("pixel", f, vfx.colors[2], vfx.shatterCount);
            if (hit) {
              f.stun = Math.max(f.stun, shotgun.hitStun);
              if (
                close &&
                !this.fx.some((e) => e.type === "vent")
              ) {
                this.temp(-shotgun.closeCooling);
                this.effect("vent", f, cyan, 0.18);
              }
            }
            s.life = 0;
            break;
          }
        }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
    this.foes = this.foes.filter((f) => f.hp > 0);
    if (!this.room.clear && !this.foes.length && !this.encounters.some((encounter) => encounter.pending?.())) {
      this.room.clear = true;
      this.sound.push("unlock");
      if (this.room.type === "combat" && !this.room.rewarded) {
        this.room.rewarded = true;
        this.awardFragments(PROGRESSION.roomFragments);
        writeSave(this.save);
        const reward = combatRewardPosition(this.room);
        if (rollCombatChest()) this.room.chests.push(createChest("common", reward.x, reward.y));
        this.msg(
          this.introductoryRoom === 0
            ? "SECTOR DESPEJADO · BUSCA LA PUERTA COFRE"
            : "SECTOR DESPEJADO",
        );
        if (
          this.introductoryRoom >= 0 &&
          this.introductoryRoom < 2 &&
          !this.room.orbs.length
        ) {
          this.room.orbs.push({ ...reward, kind: "curacion" });
        }
        if (Math.random() < 0.22)
          this.grant(
            Math.random() < 0.5 ? "Carga de PEM" : "Reparación de escudo",
          );
      }
    }
    if (this.state === "play")
      this.room.orbs = this.room.orbs.filter((orb) => {
        if (dist(orb, this.p) > ORB_PICKUP_RADIUS || !this.canCollectOrb(orb)) return true;
        this.collectOrb(orb);
        return false;
      });
    for (const c of this.loot) {
      const d = dist(c, this.p);
      if (d < (this.mods.has(IMPLANT.magnet) ? tuning.magnet.radius : PLAYER_TUNING.baseCreditRadius)) {
        const k = Math.min(1, (dt * 380) / (d || 1));
        c.x += (this.p.x - c.x) * k;
        c.y += (this.p.y - c.y) * k;
      }
      if (d < CREDIT_PICKUP_RADIUS) this.collectCredit(c);
    }
    {
      // Prompt 20: pickups are collected by walking over them, on every control scheme.
      this.loot = this.loot.filter((c) => c.v);
      this.room.vaultKeys = this.room.vaultKeys.filter((key) => {
        if (dist(key, this.p) > KEY_PICKUP_RADIUS) return true;
        this.collectVaultKey();
        return false;
      });
      if (this.canCollectFragments) this.collectFragments();
    }
    this.advanceFx(dt);
  }
  private advanceFx(dt: number) {
    for (const f of this.fx) {
      f.t -= dt;
      f.x += f.vx * dt;
      f.y += (f.vy - (f.type === "text" ? 35 : 0)) * dt;
    }
    this.fx = this.fx.filter((f) => f.t > 0);
  }
  ai(f: Foe, dt: number) {
    if (f.hp <= 0) return;
    f.flash -= dt;
    f.shieldFlash -= dt;
    f.spawn -= dt;
    if (f.spawn > 0) return;
    f.stun -= dt;
    if (f.stun > 0) return;
    f.t -= dt;
    if (this.encounters.some((encounter) => encounter.ai?.(this, f, dt))) return;
    const a = Math.atan2(this.p.y - f.y, this.p.x - f.x),
      d = dist(f, this.p),
      v = enemies[f.k].speed * this.runMods.enemySpeed;
    const shoot = (a: number, v = 175) =>
      this.projectile(f, a, v, "hostile", 1, 7, 0, true);
    if (f.k === "hunter" && f.charge > 0) {
      f.charge -= dt;
      if (f.charge < 0.35)
        this.move(
          f,
          Math.cos(f.angle) * 690 * dt,
          Math.sin(f.angle) * 690 * dt,
        );
      if (d < 26) this.hurt();
      return;
    }
    const ghosted = this.ghost > 0 && (f.k === "node" || f.k === "sentry");
    if (!ghosted) f.angle = a;
    if (f.k === "sentry") {
      const radial = clamp((d - 210) / 80, -1, 1);
      this.move(
        f,
        (Math.cos(a) * radial - Math.sin(a) * 0.7) * v * dt,
        (Math.sin(a) * radial + Math.cos(a) * 0.7) * v * dt,
      );
      if (!ghosted && f.t <= 0) {
        const early = this.introductoryRoom >= 0 && this.introductoryRoom < 2;
        shoot(a, early ? 135 : 200);
        f.burst++;
        f.t = early ? 2.2 : f.burst % 3 ? 0.16 : 1.8;
      }
    }
    if (f.k === "aegis") {
      if (d > 80) this.move(f, Math.cos(a) * v * dt, Math.sin(a) * v * dt);
      if (f.t <= 0) {
        shoot(a);
        f.t = 1.8;
      }
    }
    if (f.k === "node" && !ghosted && f.t <= 0) {
      for (let j = 0; j < 9; j++) shoot(f.seq * 0.28 + (j * TAU) / 9, 133);
      f.seq++;
      f.t = 1.75;
    }
    if (f.k === "hunter" && f.t <= 0) {
      f.charge = 1;
      f.t = 2.8;
      this.sound.push("warn");
    }
    if (f.k === "boss") {
      if (f.hp < f.max * 0.5 && f.phase === 1) {
        f.phase = 2;
        this.stop = 0.06;
        this.burst(f, pink);
        this.sound.push("alarm");
      }
      if (f.t <= 0) {
        f.seq++;
        const phase = f.seq % 4;
        if (phase === 1 || phase === 3) {
          // Wiki · Jefes: floor 1 alternates rings of 20 and 28 bullets.
          const count = this.level === 1 ? (phase === 1 ? 20 : 28) : 28;
          fireFirewallRing(this, f, a, count, f.seq, phase === 1 ? 140 : 175);
          f.t = 2;
        } else if (phase === 0 && f.phase === 2 && this.foes.length < 4) {
          this.spawn("sentry", f.x - 130, f.y);
          this.spawn("sentry", f.x + 130, f.y);
          f.t = 2.6;
        } else {
          f.charge = 2.45;
          f.angle = a - 1.05;
          f.burst = f.angle;
          f.t = 3.2;
          this.sound.push("warn");
        }
      }
      if (f.charge > 0) {
        f.charge -= dt;
        f.angle = f.burst + Math.max(0, 1.65 - f.charge) * 1.12;
        if (
          f.charge < 1.65 &&
          Math.cos(a - f.angle) > 0 &&
          Math.abs(Math.sin(a - f.angle) * d) < 12
        )
          this.hurt();
      }
    }
    if (d < (f.k === "boss" ? 42 : 20)) this.hurt();
  }
}
