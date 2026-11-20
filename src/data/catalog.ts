export const W = 1080,
  H = 600,
  STEP = 1 / 60,
  TAU = Math.PI * 2;
export const weapons = [
  "Disco de plasma",
  "Katana térmica",
  "Escopeta de distorsión",
  "Cañón de riel de rebote",
];
export const WEAPON_TUNING = [
  { damage: 32, cooldown: 0.2, bounces: 3, projectiles: 1, speed: 620, life: 1.65 },
  { damage: 39, cooldown: 0.31, bounces: 0, projectiles: 1, reflectedDamage: 34 },
  {
    damage: 11, cooldown: 0.58, bounces: 0, projectiles: 5, speed: 660, life: 0.38,
    spread: 0.073, closeRange: 125, closeCooling: 15, hitStun: 0.25,
  },
  { damage: 54, cooldown: 0.65, bounces: 1, projectiles: 1, speed: 1180, life: 1.35, pierceTargets: 2 },
] as const;

export const WEAPON_UPGRADES = {
  mk2: { damageMultiplier: 1.2 },
  mk3: { damageMultiplier: 1.2 },
  doubleDisc: { limit: 2 },
  magnetDisc: { range: 250, returnLife: 3, catchRadius: 18 },
  doubleWave: { angle: 0.35 },
  parry: { damageMultiplier: 2, heat: 5 },
  sevenPellets: { count: 7 },
  ricochetPellets: { bounces: 1 },
  chargedRail: { duration: 0.8, damageMultiplier: 1.60, extraBounces: 1 },
  prisma: {
    redDamageMultiplier: 1.25, blueSpeedMultiplier: 0.60, blueDuration: 1, yellowHeat: 3,
    colors: ["#ff3b3b", "#3b8bff", "#ffd23b"], bounceLife: 0.28,
  },
} as const;
export type WeaponLevel = 1 | 2 | 3;
export const weaponDamageMultiplier = (level: WeaponLevel) =>
  (level >= 2 ? WEAPON_UPGRADES.mk2.damageMultiplier : 1) *
  (level >= 3 ? WEAPON_UPGRADES.mk3.damageMultiplier : 1);

const modPercent = (multiplier: number) => Math.round(Math.abs(1 - multiplier) * 100);
const upgrades = WEAPON_UPGRADES;
const reflectedDamage = WEAPON_TUNING[1].reflectedDamage * upgrades.parry.damageMultiplier;
export const WEAPON_MODS = {
  doubleDisc: {
    name: "Doble disco", icon: "◉",
    stats: [`${upgrades.doubleDisc.limit} discos simultáneos`],
  },
  magnetDisc: {
    name: "Disco imán", icon: "⊂",
    stats: [`En el retorno busca enemigos a ${upgrades.magnetDisc.range} px`],
  },
  doubleWave: {
    name: "Haz doble", icon: "⋔",
    stats: [`2 ondas de daño completo a ±${upgrades.doubleWave.angle} rad`],
  },
  parry: {
    name: "Parry", icon: "⟲",
    stats: [`${reflectedDamage} de daño y +${upgrades.parry.heat} °C por proyectil reflejado`],
  },
  sevenPellets: {
    name: "7 perdigones", icon: "⠿",
    stats: [`${upgrades.sevenPellets.count} perdigones por disparo`],
  },
  ricochetPellets: {
    name: "Rebote", icon: "↪",
    stats: [`+${upgrades.ricochetPellets.bounces} rebote por perdigón`],
  },
  piercingRail: {
    name: "Perforante", icon: "⇥",
    stats: ["Atraviesa a todos los enemigos en su trayectoria"],
  },
  chargedRail: {
    name: "Carga", icon: "ϟ",
    stats: [
      `Mantén disparo ${upgrades.chargedRail.duration} s`,
      `+${modPercent(upgrades.chargedRail.damageMultiplier)}% daño y +${upgrades.chargedRail.extraBounces} rebote con carga completa`,
    ],
  },
  prisma: {
    name: "Prisma", icon: "◇",
    stats: [
      `Rojo: +${modPercent(upgrades.prisma.redDamageMultiplier)}% daño`,
      `Azul: −${modPercent(upgrades.prisma.blueSpeedMultiplier)}% velocidad durante ${upgrades.prisma.blueDuration} s`,
      `Amarillo: +${upgrades.prisma.yellowHeat} °C al acertar`,
    ],
  },
} as const;

export type WeaponModId = keyof typeof WEAPON_MODS;
export type WeaponMod = { id: WeaponModId } & typeof WEAPON_MODS[WeaponModId];
export const WEAPON_MOD_OPTIONS: readonly (readonly WeaponModId[])[] = [
  ["doubleDisc", "magnetDisc"], ["doubleWave", "parry"],
  ["sevenPellets", "ricochetPellets"], ["piercingRail", "chargedRail"],
];
export const KATANA_TUNING = {
  waveDamage: 18, waveSpeed: 700, waveRange: 240, waveRangeOverclock: 320,
  waveWidthScaleOverclock: 1.5, waveHalfWidth: 27,
} as const;
export const VFX_TUNING = {
  muzzleLife: 0.06, muzzleOffset: [22, 50, 30, 44], cameraKick: [1.5, 2, 4.5, 3.5],
  muzzleWidth: [1, 0.7, 1.55, 1], hitKnockback: 3,
  discTrail: 10, pelletTrail: 6, defaultTrail: 7, trailOverclock: 1.5,
  particleCap: 600, mobileCountScale: 0.5, mobileShadowScale: 0, particleOverclock: 1.5,
  hitSparks: 8, killSparks: 16, bounceKillSparks: 20, bounceSparks: 10,
  emberCount: 6, shatterCount: 8, particleSpeed: 140, particleSpeedSpread: 220,
  particleLife: 0.18, particleLifeSpread: 0.2, sparkFan: 0.68,
  blinkLife: 0.18, killRingLife: 0.25, bounceRingScale: 0.72, bounceFlareLife: 0.12,
  slashLife: 0.12, hitstop: 0.04, recoilShotgunPx: 6,
  railBeamLife: 0.12, railChargeLife: 0.15, railVisualRange: 1180 * 1.35,
  rgbSplit: 1.6, pelletGlitchFrames: 8, pitchOverclock: 1.10,
  colors: ["#00f0ff", "#ffb800", "#ffba45", "#00f0ff"],
  tones: {
    throw: [820, 235, 0.15, "triangle"],
    ricochet: [1320, 2090, 0.055, "sine"],
    slash: [890, 105, 0.12, "sawtooth"],
    shot: [160, 37, 0.15, "square"],
    rail: [1350, 145, 0.22, "sawtooth"],
    charge: [220, 980, 0.15, "triangle"],
    hit: [540, 155, 0.045, "triangle"],
    kill: [112, 37, 0.17, "sine"],
  },
} as const;
export const implants = [
  "Refrigeración líquida",
  "Piernas hidráulicas",
  "Amplificador de rebotes",
  "Escudo de emergencia",
  "Imán de créditos",
  "Córnea táctica",
  "Sifón térmico",
  "Núcleo Redline",
  "Protocolo fantasma",
  "NULLWALL",
];
export const IMPLANT = {
  coolant: 0, hydraulics: 1, ricochet: 2, shield: 3, magnet: 4,
  cornea: 5, siphon: 6, redline: 7, ghost: 8, nullwall: 9,
} as const;
export const IMPLANT_TUNING = {
  heat: {
    overclockAt: 50, overclockDamage: 1.35, overheatAt: 100, ventFloor: 54,
    ventDuration: 3, ventCooling: 16, passiveDelay: 2, passiveCooling: 4,
  },
  coolant: { passiveDelay: 1, passiveCooling: 8, ventDuration: 1.8, ventCooling: 26 },
  hydraulics: { blinkCooldown: 0.58, speedMultiplier: 1.2 },
  ricochet: { extraBounces: 2, damageMultiplier: 1.25 },
  shield: { extraHearts: 1 },
  magnet: { creditMultiplier: 1.25, radius: 205 },
  cornea: { duration: 0.6, timeScale: 0.30 },
  siphon: { minHeat: 70, coolingPerKill: 8 },
  redline: { minHeat: 80, damageMultiplier: 1.30, overheatDamage: 1 },
  ghost: { duration: 1.2 },
  nullwall: {
    duration: 5, damageMultiplier: 2, enemyTimeScale: 0.50,
    recoveryHeat: 54, maxHeartCost: 1, minMaxHp: 1, hunters: 1,
    implantRollChance: 0.10, stableBreach: 3,
  },
} as const;
export const FLOOR_HP_SCALE = 0.20;
export const PROXY_TUNING = {
  hp: 900, nodeX: [0.25, 0.75], nodeY: [0.30, 0.70],
  teleport: [3, 2], telegraph: 0.4, decoys: 2, decoyHp: 1, decoySpeedFactor: 0.7,
  attacks: { count: 3, spread: 0.25, speed: 160, period: 1.2 },
  laser: { period: 6, warning: 0.8, active: 0.3, width: 11, damage: 1 },
  radius: 36, outline: 1, phaseAt: 0.5, glitchPixels: 16, glitchLife: 0.35,
} as const;
export const ENEMY_TUNING = {
  sentry: { hp: 40, speed: 65, color: "#ff488d" },
  aegis: { hp: 90, speed: 47, color: "#ffc548" },
  node: { hp: 80, speed: 0, color: "#bc72ff" },
  hunter: { hp: 70, speed: 48, color: "#ff714d" },
  boss: { hp: 900, speed: 0, color: "#ff347b" },
  earlySentryHp: 32,
  firstBossHp: 700,
};
export const SECTOR_2_ENEMIES = {
  leech: { hp: 30, speed: 120, color: "#a8ff35" },
  drone: { hp: 60, speed: 0, color: "#a8ff35" },
} as const;

export const LEECH_TUNING = {
  encounterCount: [1, 2],
  heatDrain: 5,
  attachDistance: 23,
  attachedLimit: 2,
  orbitRadius: 25,
  orbitSpeed: 5,
  detachGrace: 0.6,
  lungeRange: 150,
  lungeDuration: 0.26,
  lungeDelay: 0.38,
  radius: 11,
} as const;

export const SECTOR_2_BOSSES = {
  botnet: {
    hp: 900,
    phaseThreshold: 0.5,
    droneCount: [6, 8],
    orbitRadius: 140,
    orbitSpeed: [0.9, 1.3],
    droneShotSpeed: 180,
    droneShotInterval: 2,
    droneRadius: 14,
    exposedDuration: [6, 5],
    ringCount: 16,
    ringSpeed: 155,
  },
  ice: {
    hp: 900,
    phaseThreshold: 0.5,
    zoneCount: [3, 4],
    zoneRadius: 90,
    zoneCooling: 10,
    passiveCooling: 3,
    vulnerableDamage: 1.5,
    zoneCenters: [[0.24, 0.31], [0.72, 0.3], [0.45, 0.7], [0.79, 0.71]],
    zoneDrift: [34, 24],
    zoneDriftSpeed: 0.46,
    ringCount: 18,
    ringSpeed: 120,
    ringInterval: 2.5,
    lineInterval: 5,
    lineWarning: 0.6,
    lineActive: 0.18,
    lineHalfWidth: 12,
  },
} as const;

export const SECTOR_3_ENEMIES = {
  bomber: { hp: 50, speed: 40, color: "#ffc548" },
  forkCopy: { hp: 900, speed: 58, color: "#ff9d42" },
} as const;

export const BOMBER_TUNING = {
  radius: 16,
  contactDistance: 25,
  armTime: 0.6,
  shotCount: 12,
  shotSpeed: 150,
  warningRadius: 29,
  warningFrequency: 9,
} as const;

export const SECTOR_3_BOSSES = {
  fork: {
    hp: 900,
    splitAt: [0.66, 0.33],
    splitDuration: 0.5,
    sizeByPhase: [1, 0.7, 0.5],
    radius: 36,
    orbitRadiusByPhase: [62, 150, 180],
    orbitSpeed: 0.22,
    splitOffset: 42,
    spawnSeparation: 68,
    dartSpeed: 170,
    shotCount: 6,
    cycle: 2,
    spiralTwist: 0.42,
    shotGap: 0.075,
    staggerCopies: 0.24,
    shockRadius: 150,
    shockDistance: 86,
    shockStep: 8,
    splitShake: 3,
  },
  watchdog: {
    hp: 900,
    phaseAt: 0.5,
    radius: 33,
    pillarSize: 60,
    pillarColumns: [0.33, 0.67],
    pillarRows: [0.28, 0.72],
    warningTime: [0.8, 0.6],
    dashSpeed: 900,
    dashCooldown: 2.2,
    pillarStun: 1.2,
    stunDamageMultiplier: 1.25,
    burstDelay: 0.55,
    burstInterval: 1.15,
    burstCount: 3,
    burstGap: 0.12,
    burstSpeed: 190,
    hunterSpawns: [0.18, 0.82],
    playerContactRadius: 12,
    pillarShake: 5,
  },
} as const;

export const SECTOR_4_ENEMIES = {
  rootkit: { hp: 60, speed: 55, color: "#ff5494" },
} as const;

export const ROOTKIT_TUNING = {
  revealRange: 180, revealAfterShot: 0.8, faintAlpha: 0.06,
  shotCount: 3, shotSpeed: 200, shotSpread: 0.2, shotInterval: 2.2,
  holdRange: 115, radius: 18, contactRadius: 20,
} as const;

export const SECTOR_4_BOSSES = {
  ghost: {
    hp: 900, radius: 36, speed: 97, orbitRange: 205, contactRadius: 42,
    revealOnHit: 2, corneaAlpha: 0.22, telegraph: 0.7, footstepInterval: 0.5,
    phaseTwoAt: 0.5, phaseTwoAdds: 2, addDistance: 135,
    ringCount: 8, phaseTwoRingCount: 12, ringSpeed: 145,
    orbCount: 3, orbSpeed: 90, orbLife: 4, orbSpread: 0.46, orbTurnRate: 1.8,
    attackGap: 1.5, phaseTwoAttackGap: 1.2, openingDelay: 0.65,
  },
  root: {
    hp: 900, radius: 36, contactRadius: 42,
    phaseTwoAt: 0.6, phaseThreeAt: 0.25,
    openingDelay: 0.9, ringInterval: 2, ringCount: 28,
    ringSpeed: [140, 175], ringGapEvery: 9, ringGapSlots: 2,
    nodeX: [0.25, 0.75], nodeY: [0.3, 0.7], teleportInterval: 3,
    teleportWarning: 0.45, teleportClearance: 65,
    droneCount: 4, droneShieldMin: 2, droneRadius: 140, droneHitRadius: 14,
    droneOrbitSpeed: 0.9, droneFireInterval: 2, droneBulletSpeed: 180,
    zoneCount: 2, zoneRadius: 90, zoneCooling: 10, zoneDriftRadius: 27, zoneDriftSpeed: 0.44,
    heatFloor: 50, arenaScale: 0.7, shrinkDuration: 3,
    spiralArms: 6, spiralCadence: 0.27, spiralSpeed: 150, spiralRotation: 0.55,
    spiralWobble: 0.13, spiralOpening: 0.85, spiralSafeSteps: 4,
    deathRings: 3, deathRingLife: 0.7, deathShake: 12,
  },
} as const;

export const enemies = {
  sentry: ENEMY_TUNING.sentry, aegis: ENEMY_TUNING.aegis, node: ENEMY_TUNING.node,
  hunter: ENEMY_TUNING.hunter, boss: ENEMY_TUNING.boss,
  proxyDecoy: { hp: PROXY_TUNING.decoyHp, speed: 0, color: "#ff347b" },
  ...SECTOR_2_ENEMIES, ...SECTOR_3_ENEMIES, ...SECTOR_4_ENEMIES,
};
export const BOSS_TUNING = {
  firewall: { hp: ENEMY_TUNING.boss.hp }, proxy: PROXY_TUNING,
  ...SECTOR_2_BOSSES, ...SECTOR_3_BOSSES, ...SECTOR_4_BOSSES,
};
export type Kind = keyof typeof enemies;
export const AEGIS_SHIELD = {
  shieldHp: 45, katanaMult: 1.5, breakStagger: 1, radius: 27, halfArc: 1,
  segments: 3, gap: 4, ghostAlpha: 0.15, flashTime: 0.06, blinkHz: 4,
  hitSparks: 8, fragments: 10, fragmentLife: 0.4, shake: 2, shakeTime: 0.12,
} as const;
export const SECTOR_PALETTES = {
  cyan: { grid: "#172835", wall: "#356573", dot: "#31515b", accent: "#00f0ff" },
  lime: { grid: "#222d19", wall: "#56723a", dot: "#4b5d2b", accent: "#a8ff35" },
  amber: { grid: "#332719", wall: "#765330", dot: "#655037", accent: "#ffb840" },
  pink: { grid: "#361e32", wall: "#784157", dot: "#67384a", accent: "#ff347b" },
} as const;
export const SECTORS = [
  { floors: [1, 2], palette: "cyan", bossByFloor: { 1: "firewall", 2: "proxy" }, newEnemy: null },
  { floors: [3, 4], palette: "lime", bossByFloor: { 3: "botnet", 4: "ice" }, newEnemy: "leech" },
  { floors: [5, 6], palette: "amber", bossByFloor: { 5: "fork", 6: "watchdog" }, newEnemy: "bomber" },
  { floors: [7, 8], palette: "pink", bossByFloor: { 7: "ghost", 8: "root" }, newEnemy: "rootkit" },
] as const;
type Values<T> = T extends object ? T[keyof T] : never;
export type BossId = Values<(typeof SECTORS)[number]["bossByFloor"]>;
export const BOSS_NAMES: Record<BossId, string> = {
  firewall: "DAEMON-01 // FIREWALL", proxy: "PROXY // MIRROR", botnet: "BOTNET // SWARM",
  ice: "ICE // COOLANT", fork: "FORK // FORKBOMB", watchdog: "WATCHDOG // SENTINEL",
  ghost: "GHOST // ROOTKIT", root: "ROOT // KERNEL",
};
export const PLAYER_TUNING = { baseBlinkCooldown: 0.85, baseCreditRadius: 92 } as const;
export const PROGRESSION = {
  finalFloor: 8, checkpointFloors: [3, 5, 7],
  checkpointCredits: 25, checkpointScore: 0.5,
  roomFragments: 1, bossFragments: 10,
  weaponUnlock: 50, implantUnlock: 30,
  startingCredits: 10, startingCreditsCost: 40,
  rerollCost: 60, heartCost: 150, extraHeart: 1,
  playerHp: 4, hitInvulnerability: 1.1,
  reviveCost: 20, reviveHearts: 2, reviveInvulnerability: 2,
  cosmeticToastTime: 3.5, victoryFragments: 48, victoryBurstTime: 0.75, victoryShake: 9,
} as const;
export const CHEST_TUNING = {
  combatRooms: [4, 5], vaultChance: 0.30, combatDropChance: 0.20,
  eliteKeyChance: 0.08, vaultPrice: 30, interactRadius: 100,
  commonCredits: 15, commonFragments: [3, 5], rareCosmeticChance: 0.10,
  vaultCosmeticChance: 0.25,
} as const;
export const NULLWALL_ROOM = {
  firstFloor: 2,
  chance: 0.15,
  minHeat: 80,
  wallInset: 12,
  markHalfWidth: 52,
  chest: { x: W / 2, y: H / 2 },
  fragments: { x: W / 2 - 190, y: H / 2, amount: 5, pickupRadius: 25 },
  terminal: { x: W / 2 + 190, y: H / 2, interactRadius: 78 },
  visual: {
    crack: [[-1, 0], [-0.64, 0.24], [-0.27, 0.10], [0.04, 0.48], [0.34, 0.16], [0.61, 0.30], [1, 0]],
    crackDepth: 32, crackAlpha: 0.54, glitchOffset: 2, flickerHz: 5,
    terminalWidth: 80, terminalHeight: 50, fragmentRadius: 8, fragmentFloat: 4,
  },
} as const;
export const ROOM_TEMPLATES = {
  cover: {
    open: [],
    pillars: [
      { x: 252, y: 145, w: 66, h: 66 }, { x: 762, y: 145, w: 66, h: 66 },
      { x: 252, y: 389, w: 66, h: 66 }, { x: 762, y: 389, w: 66, h: 66 },
    ],
    corridor: [{ x: 253, y: 146, w: 574, h: 40 }, { x: 253, y: 414, w: 574, h: 40 }],
    lShape: [{ x: 342, y: 386, w: 397, h: 47 }, { x: 342, y: 166, w: 47, h: 267 }],
    ring: [{ x: 398, y: 220, w: 284, h: 160 }],
    cross: [
      { x: 161, y: 100, w: 252, h: 105 }, { x: 667, y: 100, w: 252, h: 105 },
      { x: 161, y: 395, w: 252, h: 105 }, { x: 667, y: 395, w: 252, h: 105 },
    ],
  },
  templatesPerHalf: 3,
  rewardClearance: 36,
  rewardOffset: 128,
} as const;
export const TRAP_TUNING = {
  spawnChance: 0.5,
  regularFloor: 2,
  earlySafeRooms: 2,
  enemyDamage: 30,
  playerDamage: 1,
  warning: 0.6,
  horizontalChance: 0.5,
  kindsBySector: {
    cyan: ["laser"], lime: ["stream", "vent"], amber: ["mines"], pink: ["glitch"],
  },
  anchors: { x: [0.12, 0.30, 0.50, 0.70, 0.88], y: [0.19, 0.33, 0.50, 0.67, 0.81], clearance: 14 },
  laser: { on: 2, off: 1.5, halfWidth: 13, positions: [0.32, 0.68] },
  stream: { speed: 80, halfWidth: 56, positions: [0.32, 0.68] },
  vent: { interval: 4, cooling: 15, radius: 60, count: 1 },
  mines: { count: 2, armDelay: 1, warning: 0.8, radius: 70 },
  glitch: { count: 3, size: 72, warning: 0.8, resetTime: 1.5, lightRadius: 220 },
  display: {
    aftermath: 0.24,
    warningFrequency: 20,
    dimAlpha: 0.28,
    flashAlpha: 0.7,
    warningAlpha: 0.9,
    fillAlpha: 0.12,
    glow: 12,
    stroke: 2,
    coreStroke: 3,
    outlineDash: [6, 5],
    arrowSpacing: 80,
    arrowSize: 12,
    markerRadius: 13,
    glowStart: 0.64,
  },
} as const;
export const SHOP_TUNING = {
  stockSize: 3, stockPrice: 15, stashPrice: 15,
  backupHeat: 0,
  repairHearts: 1, empCharges: 1, stashSlots: 1, interactionRadius: 70,
  npcY: H / 2 - 136, counterY: H / 2 - 103, counterWidth: 312, counterHeight: 48,
} as const;
type RipperdocPrice = "implant" | "heal" | "mk2" | "mk3" | "reroll" | "backup";
export const RIPPERDOC_PRICES = {
  base: { implant: 15, heal: 10, mk2: 40, mk3: 80, reroll: 10, backup: 60 },
  percentBase: 100,
  percentPerFloor: 15,
  price(item: RipperdocPrice, floor: number): number {
    const base = this.base[item];
    if (item === "backup") return base;
    const percent = this.percentBase + this.percentPerFloor * (floor - 1);
    return Math.ceil((base * percent) / this.percentBase);
  },
} as const;
export const COSMETIC_TUNING = { colorPrice: 10, commonPrice: 15, rarePrice: 40, nullwallBreaches: 3 } as const;

export function cycleFloor(level: number) {
  return (level - 1) % PROGRESSION.finalFloor + 1;
}
export function sectorAt(level: number) {
  return SECTORS.find((sector) => sector.floors.some((floor) => floor === cycleFloor(level)))!;
}
export function bossAt(level: number): BossId {
  const floors: Partial<Record<number, BossId>> = sectorAt(level).bossByFloor;
  return floors[cycleFloor(level)] ?? "firewall";
}
export function floorHp(base: number, level: number) {
  return Math.round(base * (1 + FLOOR_HP_SCALE * (level - 1)));
}
export const firstFloorEncounters: Kind[][] = [
  ["sentry"],
  ["sentry", "sentry"],
  ["sentry", "node"],
  ["sentry", "hunter", "node"],
  ["sentry", "aegis", "node"],
];
export const cyan = "#00f0ff",
  pink = "#ff347b",
  lime = "#a8ff35";

export const roomNames = {
  start: "Entrada",
  combat: "Combate",
  chest: "Cofre",
  vault: "Bóveda",
  secret: "NULLWALL",
  clinic: "Clínica", rest: "Respiro",
  boss: "Jefe",
} as const;

export const weaponFiles = [
  {
    skill:
      "Atraviesa enemigos y rebota hasta tres veces. Salta mientras el disco está en vuelo para teletransportarte hasta él.",
    lore: "Los mensajeros del subsuelo usaban discos de retorno para cruzar puertas selladas. Alguien cambió el destino de retorno por las coordenadas del portador.",
  },
  {
    skill:
      "Avanza con un corte que devuelve los proyectiles enemigos. La sobrecarga amplía el arco de la hoja.",
    lore: "Esta hoja cortaba cables en las fundiciones del piso cero. Su dueña grabó en la empuñadura los nombres de quienes salieron por aquella brecha.",
  },
  {
    skill:
      "Lanza cinco perdigones que aturden. Un impacto cercano disipa 15 °C de calor.",
    lore: "Un técnico de refrigeración desvió la purga de sus compresores hacia cinco bocas. Cada disparo conserva el silbido de la vieja fábrica.",
  },
  {
    skill:
      "Dispara un proyectil perforante de alta velocidad que rebota una vez. Usa una pared para alcanzar al enemigo por detrás.",
    lore: "Dos raíles del último tren orbital siguen acelerando metal en este fusil. Bajo la culata aún se lee el nombre de su estación final.",
  },
];
