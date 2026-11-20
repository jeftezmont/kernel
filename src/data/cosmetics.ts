import { COSMETIC_TUNING, cyan, lime, pink, weapons } from "./catalog";

export type BodyLayer = "casco" | "chamarra" | "modulo";
export type CosmeticLayer = BodyLayer | "color" | "skin";
export type CosmeticRarity = "gratis" | "común" | "rara" | "legendaria";
export type Cosmetic = {
  id: string;
  layer: CosmeticLayer;
  name: string;
  rarity: CosmeticRarity;
  source: string;
  price?: number;
  hex?: string;
  weapon?: number;
};
export type CosmeticSave = {
  fragments: number;
  cosmetics: string[];
  equipped: Partial<Record<string, string>>;
};
type CosmeticProgress = CosmeticSave & {
  stats: { weaponWins: number[]; wins: number; breaches: number };
};

const piece = (id: string, name: string, layer: BodyLayer, rarity: CosmeticRarity, achievement?: string): Cosmetic => ({
  id, name, layer, rarity,
  price: rarity === "gratis" ? 0 : rarity === "común" ? COSMETIC_TUNING.commonPrice : rarity === "rara" ? COSMETIC_TUNING.rarePrice : undefined,
  source: achievement ?? (rarity === "gratis" ? "Disponible desde el inicio" : "Vestidor, cofres raros o bóvedas"),
});

export const WEAPON_SKINS = ["disco-prisma", "filo-espectro", "carga-iris", "riel-aurora"] as const;
export const NEON_COLORS: Cosmetic[] = [
  ["cian", "Cian", cyan], ["rosa", "Rosa", pink], ["lima", "Lima", lime],
  ["violeta", "Violeta", "#bc72ff"], ["ambar", "Ámbar", "#ffc456"],
  ["hielo", "Hielo", "#9aefff"], ["naranja", "Naranja", "#ff714d"],
  ["magenta", "Magenta", "#ff2bd6"],
].map(([id, name, hex], index) => ({
  id, name, hex, layer: "color", rarity: index === 0 ? "gratis" : "común",
  source: index === 0 ? "Disponible desde el inicio" : "Disponible en el Vestidor",
  price: index === 0 ? 0 : COSMETIC_TUNING.colorPrice,
}));

export const COSMETICS: Cosmetic[] = [
  piece("visor-estandar", "Visor Estándar", "casco", "gratis"),
  piece("halo-tactico", "Halo Táctico", "casco", "común"),
  piece("craneo-glitch", "Cráneo Glitch", "casco", "rara"),
  piece("corona-root", "Corona ROOT", "casco", "legendaria", "Vence a ROOT"),
  piece("basica", "Básica", "chamarra", "gratis"),
  piece("gabardina-datos", "Gabardina de datos", "chamarra", "común"),
  piece("capa-termica", "Capa Térmica", "chamarra", "rara"),
  piece("firewall", "Firewall", "chamarra", "legendaria", "Vence a ROOT sin morir"),
  piece("ninguno", "Sin módulo", "modulo", "gratis"),
  piece("antena", "Antena", "modulo", "común"),
  piece("aletas", "Aletas de disipación", "modulo", "común"),
  piece("tanque-coolant", "Tanque de coolant", "modulo", "rara"),
  piece("ala-nullwall", "Ala NULLWALL", "modulo", "legendaria", `Abre ${COSMETIC_TUNING.nullwallBreaches} brechas NULLWALL en una partida`),
  ...NEON_COLORS,
  ...["Disco Prisma", "Filo Espectro", "Carga Iris", "Riel Aurora"].map((name, weapon): Cosmetic => ({
    id: WEAPON_SKINS[weapon], name, weapon, layer: "skin", rarity: "legendaria",
    source: `Gana con ${weapons[weapon]}${weapon === 0 ? " o encuéntralo en una bóveda" : ""}`,
  })),
];

export const COSMETIC_BY_ID = new Map(COSMETICS.map((item) => [item.id, item]));
export const DEFAULT_COSMETICS = { casco: "visor-estandar", chamarra: "basica", modulo: "ninguno", color: "cian" };
export const COSMETIC_TOAST = "COSMÉTICO DESBLOQUEADO";

export function ownedCosmetic(save: CosmeticSave | undefined, item: Cosmetic) {
  return item.price === 0 || !!save?.cosmetics.includes(item.id);
}

export function awardCosmetic(save: CosmeticSave, id: string) {
  const item = COSMETIC_BY_ID.get(id);
  if (!item || ownedCosmetic(save, item)) return;
  save.cosmetics.push(id);
  return item;
}

export function buyCosmetic(save: CosmeticSave, item: Cosmetic) {
  if (!item.price || save.fragments < item.price || !awardCosmetic(save, item.id)) return false;
  save.fragments -= item.price;
  return true;
}

export function equipCosmetic(save: CosmeticSave, item: Cosmetic) {
  if (!ownedCosmetic(save, item)) return false;
  if (item.layer === "skin" && save.equipped.skin === item.id) delete save.equipped.skin;
  else save.equipped[item.layer] = item.id;
  return true;
}

export function equippedCosmetic(save: CosmeticSave | undefined, layer: CosmeticLayer) {
  const item = COSMETIC_BY_ID.get(save?.equipped[layer] ?? "");
  return item?.layer === layer && ownedCosmetic(save, item) ? item.id : undefined;
}

export function cosmeticLoadout(save?: CosmeticSave) {
  return {
    casco: equippedCosmetic(save, "casco") ?? DEFAULT_COSMETICS.casco,
    chamarra: equippedCosmetic(save, "chamarra") ?? DEFAULT_COSMETICS.chamarra,
    modulo: equippedCosmetic(save, "modulo") ?? DEFAULT_COSMETICS.modulo,
    color: equippedCosmetic(save, "color") ?? DEFAULT_COSMETICS.color,
    skin: equippedCosmetic(save, "skin"),
  };
}
export type CosmeticLoadout = ReturnType<typeof cosmeticLoadout>;

export function dropCosmetic(save: CosmeticSave, tier: "rare" | "vault", legendaryOnly = false) {
  const candidates = COSMETICS.filter((item) => !ownedCosmetic(save, item) && (
    (tier === "vault" && item.id === "disco-prisma") ||
    (!legendaryOnly && item.layer !== "color" && (item.rarity === "común" || item.rarity === "rara"))
  ));
  const item = candidates[Math.floor(Math.random() * candidates.length)];
  return item && awardCosmetic(save, item.id);
}

export function unlockVictoryCosmetics(save: CosmeticProgress, weapon: number, runDeaths: number) {
  save.stats.wins++;
  if (WEAPON_SKINS[weapon]) save.stats.weaponWins[weapon] = (save.stats.weaponWins[weapon] ?? 0) + 1;
  const rewards = [awardCosmetic(save, "corona-root"), awardCosmetic(save, WEAPON_SKINS[weapon])];
  if (runDeaths === 0) rewards.push(awardCosmetic(save, "firewall"));
  return rewards.filter((item) => item !== undefined);
}

export function unlockBreachCosmetic(save: CosmeticProgress, breaches: number) {
  save.stats.breaches++;
  if (breaches >= COSMETIC_TUNING.nullwallBreaches) return awardCosmetic(save, "ala-nullwall");
}
