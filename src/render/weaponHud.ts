import "./weaponHud.css";
import "./keyHints.css";
import { WEAPON_MODS, type WeaponLevel, type WeaponModId } from "../data/catalog";

export function weaponUpgradePips({ level, mod }: { level: WeaponLevel; mod?: WeaponModId }) {
  const upgrade = mod ? WEAPON_MODS[mod] : undefined;
  const name = `Mk ${["I", "II", "III"][level - 1]}${upgrade ? " · " + upgrade.name : ""}`;
  const markers = '<i class="is-lit"></i>'.repeat(level) + "<i></i>".repeat(3 - level);
  return `<span class="weapon-mk" role="img" aria-label="${name}" title="${name}">
    ${markers}${upgrade ? `<b>${upgrade.icon}</b>` : ""}
  </span>`;
}
