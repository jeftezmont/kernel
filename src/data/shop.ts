import {
  H, W, IMPLANT, IMPLANT_TUNING as tuning, KATANA_TUNING, PLAYER_TUNING, PROGRESSION,
  RIPPERDOC_PRICES, SHOP_TUNING, WEAPON_TUNING, WEAPON_UPGRADES, implants, weaponDamageMultiplier, weapons,
} from "./catalog";

export type ShopId = `stock:${number}` | "stash" | "backup" | "upgrade";
export type ShopState = {
  level: number;
  credits: number;
  hp: number;
  maxHp: number;
  heat: number;
  weapon: number;
  mk: 1 | 2 | 3;
  mods: ReadonlySet<number>;
  inventory: readonly number[];
  stock: readonly string[];
  sold: ReadonlySet<number>;
  hasBackup: boolean;
  freeReroll: boolean;
  stashCapacity: number;
  emp: number;
};
type Rarity = "común" | "raro" | "legendario";
type Comparison = {
  label: string;
  before: number;
  after: number;
  unit: string;
  better: boolean;
};
export type ItemStats = {
  stats: readonly string[];
  comparisons?: Comparison[];
};
export type ShopOffer = ItemStats & {
  id: ShopId;
  name: string;
  icon: string;
  rarity: Rarity;
  price: number;
  flavor: string;
  status?: "INSTALADO" | "AGOTADO";
};
export const RIPPERDOC_COUNTER = {
  x: (W - SHOP_TUNING.counterWidth) / 2,
  y: SHOP_TUNING.counterY,
  w: SHOP_TUNING.counterWidth,
  h: SHOP_TUNING.counterHeight,
};
export const RIPPERDOC_INTERCOM = { x: W / 2, y: (SHOP_TUNING.npcY + H / 2) / 2 };
export function nearRipperdoc(game: { room: { type: string }; p: { x: number; y: number } }) {
  return game.room.type === "clinic"
    && game.p.y >= RIPPERDOC_COUNTER.y + RIPPERDOC_COUNTER.h
    && Math.hypot(game.p.x - RIPPERDOC_INTERCOM.x, game.p.y - RIPPERDOC_INTERCOM.y) < SHOP_TUNING.interactionRadius;
}
export const shopNames = {
  repair: "Reparación de escudo",
  emp: "Carga de PEM",
  stash: "Ampliar baúl",
  backup: "Backup de conciencia",
} as const;
// Prompt 36: floor events and endless modifiers scale every clinic price (set by the Game).
let priceScale = 1;
export function setShopPriceScale(scale: number) { priceScale = scale > 0 ? scale : 1; }
const scaled = (price: number) => price <= 0 ? 0 : Math.max(1, Math.round(price * priceScale));
export const shopBackupPrice = (floor: number) => scaled(RIPPERDOC_PRICES.price("backup", floor));
export const shopStashPrice = () => scaled(SHOP_TUNING.stashPrice);
export function shopStockPrice(item: string, floor: number) {
  if (item === shopNames.repair) return scaled(RIPPERDOC_PRICES.price("heal", floor));
  if (implants.includes(item)) return scaled(RIPPERDOC_PRICES.price("implant", floor));
  return scaled(SHOP_TUNING.stockPrice);
}
export function shopUpgradePrice(next: 2 | 3, floor: number) {
  return scaled(RIPPERDOC_PRICES.price(next === 2 ? "mk2" : "mk3", floor));
}
export function shopRerollPrice(state: Pick<ShopState, "freeReroll" | "level">) {
  return state.freeReroll ? 0 : scaled(RIPPERDOC_PRICES.price("reroll", state.level));
}
export const markName = (mk: ShopState["mk"]) => ["Mk I", "Mk II", "Mk III"][mk - 1];
export const statNumber = (value: number) =>
  String(Math.round(value * 100) / 100).replace("-", "−");

const percent = (value: number) => statNumber((value - 1) * 100);
const comparison = (
  label: string, before: number, after: number, unit = "", lowerIsBetter = false,
): Comparison => ({ label, before, after, unit, better: lowerIsBetter ? after < before : after > before });

const implantNames = [
  ["común", "Un circuito de grado industrial mantiene limpio el núcleo."],
  ["común", "Servos de arrastre adaptados para pisar el acelerador."],
  ["raro", "La trayectoria se dobla y el impacto vuelve multiplicado."],
  ["común", "Un latido de reserva cuando todo lo demás falla."],
  ["común", "El metal suelto acaba en tus bolsillos."],
  ["raro", "Tu ojo lee el siguiente fotograma antes que el enemigo."],
  ["raro", "Un intercambiador que se alimenta del último impacto."],
  ["raro", "Los límites térmicos son una sugerencia del fabricante."],
  ["raro", "Tu firma desaparece entre un salto y el siguiente."],
  ["legendario", "Un protocolo sin firma abre una brecha en el sistema."],
] as const satisfies readonly (readonly [Rarity, string])[];

export function implantStats(index: number, state: ShopState, installed = false): ItemStats {
  const t = tuning;
  const values = WEAPON_TUNING[state.weapon];
  const weaponDamage = values.damage * weaponDamageMultiplier(state.mk);
  const row = (label: string, before: number, after: number, unit = "", inverse = false) =>
    comparison(label, installed ? after : before, after, unit, inverse);
  switch (index) {
    case IMPLANT.coolant:
      return {
        stats: [
          `${t.coolant.passiveCooling} °C/s de enfriamiento pasivo después de ${t.coolant.passiveDelay} s sin bajas`,
          `Ventilación de ${t.coolant.ventDuration} s a ${t.coolant.ventCooling} °C/s`,
        ],
        comparisons: [
          row("Enfriamiento pasivo", t.heat.passiveCooling, t.coolant.passiveCooling, " °C/s"),
          row("Inicio del enfriamiento", t.heat.passiveDelay, t.coolant.passiveDelay, " s", true),
          row("Tiempo de ventilación", t.heat.ventDuration, t.coolant.ventDuration, " s", true),
          row("Enfriamiento al ventilar", t.heat.ventCooling, t.coolant.ventCooling, " °C/s"),
        ],
      };
    case IMPLANT.hydraulics:
      return {
        stats: [`+${percent(t.hydraulics.speedMultiplier)}% de velocidad`, `Salto cada ${t.hydraulics.blinkCooldown} s`],
        comparisons: [
          row("Velocidad de movimiento", 100, t.hydraulics.speedMultiplier * 100, "%"),
          row("Recarga de salto", PLAYER_TUNING.baseBlinkCooldown, t.hydraulics.blinkCooldown, " s", true),
        ],
      };
    case IMPLANT.ricochet: {
      const disc = WEAPON_TUNING[0].bounces;
      const rail = WEAPON_TUNING[3].bounces;
      return {
        stats: [
          `+${t.ricochet.extraBounces} rebotes con disco y riel`,
          `+${percent(t.ricochet.damageMultiplier)}% de daño tras un rebote`,
        ],
        comparisons: [
          row("Rebotes del disco", disc, disc + t.ricochet.extraBounces),
          row("Rebotes base del riel", rail, rail + t.ricochet.extraBounces),
          ...(values.bounces ? [row("Daño base tras un rebote", weaponDamage, weaponDamage * t.ricochet.damageMultiplier)] : []),
        ],
      };
    }
    case IMPLANT.shield:
      return {
        stats: [`+${t.shield.extraHearts} corazón máximo y actual`],
        comparisons: [
          comparison("Corazones máximos", state.maxHp, state.maxHp + (installed ? 0 : t.shield.extraHearts)),
          comparison("Corazones actuales", state.hp, state.hp + (installed ? 0 : t.shield.extraHearts)),
        ],
      };
    case IMPLANT.magnet:
      return {
        stats: [`+${percent(t.magnet.creditMultiplier)}% de créditos por baja`, `Atracción a ${t.magnet.radius} px`],
        comparisons: [
          row("Multiplicador de créditos", 100, t.magnet.creditMultiplier * 100, "%"),
          row("Radio de atracción", PLAYER_TUNING.baseCreditRadius, t.magnet.radius, " px"),
        ],
      };
    case IMPLANT.cornea:
      return {
        stats: [`−${statNumber((1 - t.cornea.timeScale) * 100)}% de velocidad del entorno durante ${t.cornea.duration} s al saltar`, "Revela ilusiones y enemigos ocultos"],
        comparisons: [row("Velocidad del entorno al saltar", 100, t.cornea.timeScale * 100, "%", true)],
      };
    case IMPLANT.siphon:
      return {
        stats: [`−${t.siphon.coolingPerKill} °C por baja desde ${t.siphon.minHeat} °C`],
        comparisons: [row("Calor disipado por baja", 0, t.siphon.coolingPerKill, " °C")],
      };
    case IMPLANT.redline:
      return {
        stats: [
          `+${percent(t.redline.damageMultiplier)}% de daño desde ${t.redline.minHeat} °C`,
          `Pierdes ${t.redline.overheatDamage} corazón al sobrecalentarte`,
        ],
        comparisons: [
          row("Daño en Redline", weaponDamage * t.heat.overclockDamage, weaponDamage * t.heat.overclockDamage * t.redline.damageMultiplier),
          row("Daño recibido al sobrecalentarte", 0, t.redline.overheatDamage, " ♥", true),
        ],
      };
    case IMPLANT.ghost:
      return {
        stats: [`Los enemigos pierden tu rastro durante ${t.ghost.duration} s después de saltar`],
        comparisons: [row("Duración del sigilo", 0, t.ghost.duration, " s")],
      };
    case IMPLANT.nullwall:
      return {
        stats: [
          `Brecha de ${t.nullwall.duration} s al sobrecalentarte: daño ×${t.nullwall.damageMultiplier}, tiempo enemigo al ${t.nullwall.enemyTimeScale * 100}%`,
          `−${t.nullwall.maxHeartCost} corazón máximo y +${t.nullwall.hunters} Hunter por brecha`,
          `Vuelves a ${t.nullwall.recoveryHeat} °C al cerrar la brecha`,
        ],
        comparisons: [
          row("Daño en brecha", weaponDamage, weaponDamage * t.heat.overclockDamage * t.nullwall.damageMultiplier),
          comparison("Corazones máximos al abrir brecha", state.maxHp, Math.max(t.nullwall.minMaxHp, state.maxHp - t.nullwall.maxHeartCost)),
        ],
      };
    default:
      return { stats: [] };
  }
}

const weaponFlavor = [
  "Siempre encuentra el camino de regreso.",
  "Una hoja de fundición convertida en filo de pulso.",
  "Cinco bocas de compresor en un solo cañón.",
  "Rieles de un tren orbital reducidos a un arma.",
];
function weaponStats(index: number): string[] {
  const weapon = WEAPON_TUNING[index];
  if (index === 1) {
    const blade = WEAPON_TUNING[1];
    return [
      `${blade.damage} de daño de corte · ${KATANA_TUNING.waveDamage} de daño de haz`,
      `Haz de ${KATANA_TUNING.waveRange} px · ${KATANA_TUNING.waveRangeOverclock} px en sobrecarga`,
      `${blade.reflectedDamage} de daño por proyectil reflejado · ${blade.cooldown} s de recarga`,
    ];
  }
  if (index === 2) {
    const shotgun = WEAPON_TUNING[2];
    return [
      `${shotgun.projectiles} perdigones de ${shotgun.damage} de daño`,
      `−${shotgun.closeCooling} °C al acertar a menos de ${shotgun.closeRange} px`,
      `${shotgun.hitStun} s de aturdimiento · ${shotgun.cooldown} s de recarga`,
    ];
  }
  return [
    `${weapon.damage} de daño por impacto`,
    `${weapon.bounces} ${weapon.bounces === 1 ? "rebote" : "rebotes"}`,
    `${weapon.cooldown} s de recarga`,
  ];
}

export function shopOffers(state: ShopState): ShopOffer[] {
  const stock = state.stock.map((name, index): ShopOffer => {
    const id: ShopId = `stock:${index}`;
    const weapon = weapons.indexOf(name);
    const implant = implants.indexOf(name);
    const owned = implant >= 0 ? state.mods.has(implant) : state.inventory.includes(weapon);
    const status: ShopOffer["status"] = owned ? "INSTALADO" : state.sold.has(index) ? "AGOTADO" : undefined;
    const base = { id, name, icon: name, price: shopStockPrice(name, state.level), status };
    if (implant >= 0) {
      const [rarity, flavor] = implantNames[implant];
      return { ...base, rarity, flavor, ...implantStats(implant, state, owned) };
    }
    if (weapon >= 0)
      return { ...base, rarity: "común", flavor: weaponFlavor[weapon], stats: weaponStats(weapon) };
    if (name === shopNames.emp)
      return {
        ...base, rarity: "común", flavor: "Una descarga para ganar espacio.",
        stats: [`+${SHOP_TUNING.empCharges} carga de PEM`],
        comparisons: [comparison("Cargas de PEM", state.emp, state.emp + SHOP_TUNING.empCharges)],
      };
    return {
      ...base, rarity: "común", flavor: "Sella la fuga y devuelve un latido al circuito.",
      stats: [`Recupera ${SHOP_TUNING.repairHearts} corazón hasta el máximo`],
      comparisons: [comparison("Corazones actuales", state.hp, Math.min(state.maxHp, state.hp + SHOP_TUNING.repairHearts))],
    };
  });
  const offers: ShopOffer[] = [
    ...stock,
    {
      id: "stash", name: shopNames.stash, icon: shopNames.stash, price: shopStashPrice(), rarity: "común",
      stats: [`+${SHOP_TUNING.stashSlots} espacio de almacenamiento`], flavor: "Un bolsillo más para piezas de repuesto.",
      comparisons: [comparison("Espacios de baúl", state.stashCapacity, state.stashCapacity + SHOP_TUNING.stashSlots)],
    },
    {
      id: "backup", name: shopNames.backup, icon: shopNames.backup, price: shopBackupPrice(state.level), rarity: "raro",
      status: state.hasBackup ? "INSTALADO" : undefined,
      stats: [
        `Revive en el sitio con ${PROGRESSION.reviveHearts} corazones y ${SHOP_TUNING.backupHeat} °C`,
        `${PROGRESSION.reviveInvulnerability} s de invulnerabilidad · limpia proyectiles enemigos`,
        "Una copia de reserva a la vez",
      ],
      flavor: "Por si tu próximo latido se pierde en la red.",
    },
  ];
  if (state.mk === 3) return offers;
  const next = state.mk === 1 ? 2 : 3;
  const upgrade = next === 2 ? WEAPON_UPGRADES.mk2 : WEAPON_UPGRADES.mk3;
  const base = WEAPON_TUNING[state.weapon].damage;
  const current = weaponDamageMultiplier(state.mk);
  const upgraded = weaponDamageMultiplier(next);
  offers.push({
    id: "upgrade", name: `${weapons[state.weapon]} · ${markName(next)}`, icon: weapons[state.weapon],
    price: shopUpgradePrice(next, state.level), rarity: next === 2 ? "raro" : "legendario",
    stats: [`+${percent(upgrade.damageMultiplier)}% de daño · ×${statNumber(upgraded)} vs. Mk I`, ...(next === 3 ? ["Elige un mod para el arma"] : [])],
    comparisons: [
      comparison(["Daño por impacto", "Daño de corte", "Daño por perdigón", "Daño por impacto"][state.weapon], base * current, base * upgraded),
      ...(state.weapon === 1 ? [comparison("Daño del haz", KATANA_TUNING.waveDamage * current, KATANA_TUNING.waveDamage * upgraded)] : []),
    ],
    flavor: "Un ajuste al emisor exprime más potencia de cada impacto.",
  });
  return offers;
}
