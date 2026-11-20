import { TAU, weapons } from "../data/catalog";
import {
  COSMETIC_BY_ID, COSMETIC_TOAST, COSMETICS, DEFAULT_COSMETICS, NEON_COLORS,
  buyCosmetic, cosmeticLoadout, equipCosmetic, ownedCosmetic,
  type BodyLayer, type Cosmetic, type CosmeticSave,
} from "../data/cosmetics";
import { drawPilot, weaponSkinInk } from "./cosmetic-visuals";
import { drawDiscoPrisma } from "./prisma-vfx";
import "./vestidor.css";

const layers: Record<BodyLayer, string> = { casco: "Casco", chamarra: "Chamarra", modulo: "Módulo" };
// Touch layout: every section is a numbered tab in the top bar (shared menu shell look).
type View = BodyLayer | "color" | "skins";
const views: [View, string][] = [["casco", "Casco"], ["chamarra", "Chamarra"], ["modulo", "Módulo"], ["color", "Color"], ["skins", "Skins"]];
const lockIcon = '<svg class="vest-lock" viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="7" rx="1"/><path d="M5.5 7V4a2.5 2.5 0 0 1 5 0v3"/></svg>';

function chip(item: Cosmetic, save: CosmeticSave, selected: string) {
  const owned = ownedCosmetic(save, item);
  const condition = owned ? (item.price === 0 ? "Gratis" : "Disponible") : item.price ? `${item.price} FRAG` : item.source;
  return `<button type="button" class="vest-chip ${owned ? "" : "is-locked"} ${item.rarity === "legendaria" ? "is-legendary" : item.rarity === "rara" ? "is-rare" : ""}"
    data-piece="${item.id}" aria-pressed="${item.id === selected}" ${owned ? "" : `title="${item.source}"`}>
    <canvas class="vest-icon" width="48" height="38" aria-hidden="true"></canvas>
    <span><strong>${item.name}</strong><small>${item.rarity}</small><span class="vest-condition">${condition}</span></span>
    ${owned ? "" : lockIcon}
  </button>`;
}

function neonChip(item: Cosmetic, save: CosmeticSave, selected: string, equipped: string) {
  const owned = ownedCosmetic(save, item);
  return `<button type="button" class="vest-swatch ${owned ? "" : "is-locked"}" data-piece="${item.id}"
    style="--swatch:${item.hex}" aria-pressed="${item.id === selected || (equipped === item.id && COSMETIC_BY_ID.get(selected)?.layer !== "color")}">
    ${owned ? "" : lockIcon}<span>${item.name}<small>${owned ? item.price === 0 ? "Gratis" : "Disponible" : `${item.price} FRAG`}</small></span>
  </button>`;
}

function drawSkin(c: CanvasRenderingContext2D, item: Cosmetic, time: number, width: number, height: number) {
  c.save();
  c.translate(width / 2, height / 2);
  c.scale(width / 170, width / 170);
  c.lineCap = c.lineJoin = "round";
  if (item.id === "disco-prisma") {
    const x = 36 * Math.sin(time * 1.9), y = 9 * Math.cos(time * 3.8);
    const trail = Array.from({ length: 14 }, (_, i) => ({ x: x - (14 - i) * 5, y: y + Math.sin(i * 0.5 + time * 3) * 3 }));
    drawDiscoPrisma(c, { x, y, trail }, time);
  } else if (item.id === "carga-iris") {
    for (let i = -2; i <= 2; i++) {
      c.strokeStyle = weaponSkinInk(item.id, time, i * 60)!;
      c.shadowColor = c.strokeStyle;
      c.shadowBlur = 10;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(6, i * 3);
      c.lineTo(36 + Math.cos(time * 4 + i) * 6, i * 10);
      c.stroke();
    }
  } else {
    const arc = item.id === "filo-espectro";
    const beam = c.createLinearGradient(-56, 0, 46, 0);
    for (let i = 0; i < 3; i++) beam.addColorStop(i / 2, weaponSkinInk(item.id, time, i * 75)!);
    c.strokeStyle = beam;
    c.shadowColor = weaponSkinInk(item.id, time)!;
    c.shadowBlur = 15;
    c.lineWidth = 5;
    c.beginPath();
    if (arc) c.arc(-16, 2, 44, -1.3, 1.3);
    else {
      c.moveTo(-59, 1);
      c.lineTo(52, -2);
      c.lineTo(35, -11);
    }
    c.stroke();
  }
  c.restore();
}

export function openVestidor(modal: HTMLElement, save: CosmeticSave, onSave: () => void, onClose: () => void) {
  let tab: "body" | "skins" = "body";
  let layer: BodyLayer = "casco";
  let colorView = false;
  let selected = cosmeticLoadout(save).casco;
  let notice = "";
  const sheet = document.createElement("section");
  sheet.className = "vestidor";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "vest-title");
  modal.replaceChildren(sheet);
  modal.hidden = false;

  function render() {
    const item = COSMETIC_BY_ID.get(selected)!;
    const owned = ownedCosmetic(save, item);
    const loadout = cosmeticLoadout(save);
    const equipped = loadout[item.layer] === item.id;
    const afford = item.price !== undefined && save.fragments >= item.price;
    const view: View = tab === "skins" ? "skins" : colorView ? "color" : layer;
    const status = notice || (equipped ? "Equipado" : owned ? "Disponible"
      : item.price && !afford ? `Te faltan ${item.price - save.fragments} FRAG` : item.source);
    const action = owned ? equipped && item.layer === "skin" ? "Quitar skin" : "Equipar" : item.price ? `Comprar · ${item.price} FRAG` : "Equipar";
    const scroll = Array.from(sheet.querySelectorAll<HTMLElement>(".vest-col"), (col) => col.scrollTop);
    const chips = (group: Cosmetic["layer"]) => COSMETICS.filter((piece) => piece.layer === group)
      .map((piece) => chip(piece, save, selected)).join("");
    const group = (key: BodyLayer) => `<section class="vest-group" data-layer="${key}"><h3>${layers[key]}</h3>${chips(key)}</section>`;
    sheet.dataset.layer = layer;
    sheet.dataset.tab = tab;
    sheet.dataset.view = view;
    sheet.innerHTML = `
      <header class="vest-head">
        <button type="button" class="vest-back" data-vest="back" aria-label="Volver a la Terminal">← <span>Terminal</span></button>
        <h2 id="vest-title">Vestidor</h2>
        <nav class="vest-nav card-tabs" aria-label="Secciones del Vestidor">${views.map(([id, name], i) =>
          `<button type="button" class="card-tab${id === view ? " is-on" : ""}" data-vest-view="${id}" aria-current="${id === view ? "page" : "false"}"><b>${i + 1}</b>${name}</button>`).join("")}</nav>
        <div class="vest-balance"><span aria-hidden="true">◆</span> <b>${save.fragments}</b> FRAG</div>
        <div class="vest-tabs" aria-label="Tipo de cosmético">
          <button type="button" data-vest="body" aria-pressed="${tab === "body"}">Cuerpo</button>
          <button type="button" data-vest="skins" aria-pressed="${tab === "skins"}">Skins<span class="vest-desktop"> de arma</span></button>
        </div>
        <button type="button" class="card-x vest-x" data-vest="back" aria-label="Cerrar">✕</button>
      </header>
      <div class="vest-body">
        ${tab === "body" ? `
        <div class="vest-col vest-left">${group("casco")}${group("chamarra")}</div>`
        : `<div class="vest-col vest-left"><section class="vest-group"><h3>Skins de arma</h3>${chips("skin")}</section></div>`}
        <div class="vest-stage">
          <div class="wsel-floor" aria-hidden="true"></div>
          <canvas class="vest-preview" width="560" height="400" aria-label="Vista previa de ${item.name}"></canvas>
          <p>${tab === "skins" ? weapons[item.weapon!] : item.name}</p>
        </div>
        ${tab === "body" ? `<div class="vest-col vest-right">${group("modulo")}
          <section class="vest-group vest-mini"><h3>En juego</h3><canvas width="160" height="58" aria-label="Vista previa a escala de juego"></canvas></section>
        </div>` : ""}
      </div>
      <footer class="vest-foot">
        ${tab === "body" ? `<section class="vest-colors"><h3>Color de neón</h3><div>${NEON_COLORS.map((color) => neonChip(color, save, selected, loadout.color)).join("")}</div></section>` : ""}
        <div class="vest-actions">
          <output role="status" class="vest-status${equipped ? " is-equipped" : ""}">${status}</output>
          <div class="vest-balance vest-balance--foot"><span aria-hidden="true">◆</span> <b>${save.fragments}</b> FRAG</div>
          <button type="button" class="vest-confirm" data-vest="confirm" ${!owned && !afford || equipped && item.layer !== "skin" ? "disabled" : ""}>${action}</button>
        </div>
      </footer>`;
    sheet.querySelectorAll<HTMLElement>(".vest-col").forEach((col, i) => { col.scrollTop = scroll[i] ?? 0; });
    sheet.querySelectorAll<HTMLButtonElement>(".vest-chip").forEach((button) => {
      const piece = COSMETIC_BY_ID.get(button.dataset.piece!)!;
      const canvas = button.querySelector("canvas")!;
      const c = canvas.getContext("2d");
      if (!c) return;
      if (piece.layer === "skin") drawSkin(c, piece, 0.6, canvas.width, canvas.height);
      else {
        c.translate(24, 19);
        c.scale(0.7, 0.7);
        drawPilot(c, { ...DEFAULT_COSMETICS, [piece.layer]: piece.id, skin: undefined }, { heat: 45, time: 1, trail: false, tactile: true });
      }
    });
  }

  sheet.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    const action = button.dataset.vest;
    const targetView = button.dataset.vestView as View | undefined;
    if (action === "back") return onClose();
    notice = "";
    if (action === "body" || action === "skins") {
      tab = action;
      colorView = false;
      selected = tab === "skins" ? cosmeticLoadout(save).skin ?? "disco-prisma" : cosmeticLoadout(save)[layer];
    } else if (targetView) {
      tab = targetView === "skins" ? "skins" : "body";
      colorView = targetView === "color";
      if (targetView !== "skins" && targetView !== "color") layer = targetView;
      const loadout = cosmeticLoadout(save);
      selected = targetView === "skins" ? loadout.skin ?? "disco-prisma" : loadout[targetView];
    } else if (button.dataset.piece) {
      selected = button.dataset.piece;
      const itemLayer = COSMETIC_BY_ID.get(selected)?.layer;
      colorView = itemLayer === "color";
      if (itemLayer && itemLayer in layers) layer = itemLayer as BodyLayer;
    } else if (action === "confirm") {
      const item = COSMETIC_BY_ID.get(selected)!;
      if (!ownedCosmetic(save, item)) {
        if (buyCosmetic(save, item)) notice = COSMETIC_TOAST;
      } else if (equipCosmetic(save, item)) notice = save.equipped[item.layer] ? "Equipado" : "Skin retirada";
      if (notice) onSave();
    }
    const selector = button.dataset.piece ? `[data-piece="${button.dataset.piece}"]`
      : targetView ? `[data-vest-view="${targetView}"]` : `[data-vest="${action}"]`;
    render();
    const target = sheet.querySelector<HTMLButtonElement>(selector);
    (target?.disabled ? sheet.querySelector<HTMLButtonElement>(`[data-piece="${selected}"]`) : target)?.focus({ preventScroll: true });
  });

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const started = performance.now();
  function frame(now: number) {
    if (!sheet.isConnected || modal.hidden) return;
    const time = reducedMotion.matches ? 0.65 : (now - started) / 1000;
    const item = COSMETIC_BY_ID.get(selected)!;
    const loadout = { ...cosmeticLoadout(save), [item.layer]: item.id };
    const canvas = sheet.querySelector<HTMLCanvasElement>(".vest-preview")!;
    const c = canvas.getContext("2d");
    if (c) {
      c.clearRect(0, 0, canvas.width, canvas.height);
      if (tab === "skins") drawSkin(c, item, time, canvas.width, canvas.height);
      else {
        c.save();
        c.translate(canvas.width / 2, canvas.height * 0.45);
        c.scale(4.4, 3.8);
        c.rotate(time * TAU / 10 - 0.55);
        drawPilot(c, loadout, { heat: 50 + 50 * Math.sin(time), time, moving: true });
        c.restore();
        const mini = sheet.querySelector<HTMLCanvasElement>(".vest-mini canvas")!;
        if (mini.clientWidth > 0) {
          const miniC = mini.getContext("2d");
          if (miniC) {
            miniC.clearRect(0, 0, mini.width, mini.height);
            miniC.save();
            miniC.translate(mini.width * 0.58, mini.height / 2);
            miniC.strokeStyle = "#ebf0f466";
            miniC.setLineDash([2.5, 2.5]);
            miniC.beginPath();
            miniC.arc(2, 0, 14, 0, TAU);
            miniC.stroke();
            miniC.setLineDash([]);
            drawPilot(miniC, loadout, { heat: 50, time, moving: true });
            miniC.restore();
          }
        }
      }
    }
    requestAnimationFrame(frame);
  }

  render();
  // The back button is hidden in the touch layout; the X takes its place.
  const back = sheet.querySelector<HTMLButtonElement>(".vest-back");
  (back?.offsetParent ? back : sheet.querySelector<HTMLButtonElement>(".vest-x"))?.focus({ preventScroll: true });
  requestAnimationFrame(frame);
}
