import { implants, weaponFiles, weapons } from "../data/catalog";
import type { Game } from "../game/sim";
import { keyCaps, matchesBinding, POINTER_BINDINGS, WEAPON_SLOT_ACTIONS, MENU_SLOT_ACTIONS } from "../game/input";
import { itemIcon } from "./itemIcon";

const slots = [0, 1, 2];
const selector = document.getElementById("selector-arma")!;
const wheel = selector.querySelector<HTMLElement>(".kbd-wheel")!;
wheel.title = POINTER_BINDINGS.cycle.label;
wheel.setAttribute("aria-label", wheel.title);
const ring = document.getElementById("wsel-ring")!;
const counter = document.getElementById("wsel-n")!;
let selectorTimer: number | undefined;

export function hideWeaponSelector() {
  window.clearTimeout(selectorTimer);
  selector.classList.remove("is-visible");
}

export function showWeaponSelector(game: Game) {
  const inventory = game.inventory.join(",");
  if (ring.dataset.inventory !== inventory) {
    ring.dataset.inventory = inventory;
    ring.innerHTML = slots.map((slot) => {
      const w = game.inventory[slot];
      const slotLabel = `<span class="weapon-slot-ordinal">${slot + 1}</span>`;
      if (w === undefined) {
        return `<article class="wcard is-empty" data-slot="${slot}">
          <div class="wcard-face">
            <header><span class="weapon-card-slot">${slotLabel}</span></header>
            <div class="wcard-icon"></div>
            <h3>Espacio vacío</h3>
            <p>Recoge un arma en un cofre o en la clínica.</p>
          </div>
        </article>`;
      }
      return `<article class="wcard" data-slot="${slot}" data-w="${w}">
        <div class="wcard-face">
          <header><span class="weapon-card-slot">${slotLabel}</span><span class="wcard-state"></span></header>
          <div class="wcard-icon">${itemIcon(weapons[w])}</div>
          <h3>${weapons[w]}</h3>
          <p>${weaponFiles[w].skill}</p>
          <footer><span>ARMA · ${String(w + 1).padStart(2, "0")}</span><span class="wcard-bar"></span></footer>
        </div>
      </article>`;
    }).join("");
  }
  ring.querySelectorAll<HTMLElement>(".wcard[data-w]").forEach((card) => {
    const active = Number(card.dataset.w) === game.weapon;
    card.classList.toggle("is-active", active);
    card.querySelector(".wcard-state")!.textContent = active ? "EN MANO" : "LISTA";
  });
  counter.textContent = String(game.inventory.indexOf(game.weapon) + 1);
  selector.classList.add("is-visible");
  window.clearTimeout(selectorTimer);
  selectorTimer = window.setTimeout(hideWeaponSelector, 900);
}

export function updateWeaponPips(pips: HTMLElement, game: Game) {
  if (!pips.childElementCount) {
    const markers = WEAPON_SLOT_ACTIONS.map((binding, slot) => {
      const marker = slot < slots.length ? `<i class="weapon-slot-status"></i>` : "";
      return `<span class="weapon-slot-key">${keyCaps(binding)}${marker}</span>`;
    }).join("");
    pips.innerHTML = `<span class="weapon-cycle key-hint-group">${keyCaps("weaponPrevious", "weaponNext")}</span>${markers}`;
  }
  const state = `${game.weapon}:${game.inventory.join(",")}`;
  if (pips.dataset.state === state) return;
  pips.dataset.state = state;
  pips.querySelectorAll(".weapon-slot-key").forEach((marker, slot) => {
    const w = game.inventory[slot];
    marker.classList.toggle("is-empty", w === undefined);
    marker.classList.toggle("is-current", w === game.weapon);
    const status = marker.querySelector("i");
    status?.classList.toggle("empty", w === undefined);
    status?.classList.toggle("on", w === game.weapon);
  });
}

const lockIcon = `<svg class="obj-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="7" y="14" width="18" height="13" rx="1"/><path d="M11 14v-4a5 5 0 0 1 10 0v4M16 19v3"/></svg>`;
const button = (action: string, label: string, style = "") =>
  `<button type="button" data-action="${action}" class="${style}">${label}</button>`;

function pendingBanner(w: number, full: boolean) {
  return `<section class="pending">
    <div class="pending-icon">${itemIcon(weapons[w])}</div>
    <div class="pending-body">
      <span class="pending-tag">ARMA NUEVA · EN EL SUELO</span>
      <h3>${weapons[w]}</h3>
      <p>${weaponFiles[w].skill}</p>
    </div>
    <div class="pending-flow">
      <span>${full ? "Tu inventario y el baúl están llenos" : "Tu inventario está lleno"}</span>
      <b>${full ? "Elige una para descartar" : "Elige una para el baúl"}</b>
      <svg viewBox="0 0 40 16" aria-hidden="true"><path d="M2 8h34m-6-6 6 6-6 6"/></svg>
    </div>
  </section>`;
}

function equippedSlots(game: Game, swap: boolean, full: boolean) {
  return slots.map((slot) => {
    const w = game.inventory[slot];
    const index = `<div class="slot-index" aria-label="Ranura ${slot + 1}">
      ${keyCaps(MENU_SLOT_ACTIONS[slot])}<span class="slot-order">${slot + 1}</span>
    </div>`;
    if (w === undefined) {
      return `<article class="slot is-empty" data-slot="${slot}" tabindex="-1">
        ${index}
        <div class="slot-icon"></div>
        <div class="slot-body"><h4>Espacio vacío</h4><p>Recoge un arma o sácala del baúl.</p></div>
      </article>`;
    }
    const active = w === game.weapon;
    const file = weaponFiles[w];
    const actions = swap
      ? button(`slot-${w}`, full ? "Descartar" : 'Al baúl <span class="arr">→</span>', full ? "danger" : "swap")
      : (active ? '<span class="tag tag--on">EN MANO</span>' : button(`slot-${w}`, "Equipar", "primary-sm")) +
        (!full && game.inventory.length > 1 ? button(`guardar-${w}`, "Al baúl") : "");

    return `<article class="slot${active ? " is-active" : ""}" data-slot="${slot}" data-w="${w}" tabindex="-1">
      ${index}
      <div class="slot-icon">${itemIcon(weapons[w])}</div>
      <div class="slot-body">
        <h4><span class="slot-name">${weapons[w]}</span>${swap ? `<span class="tag tag--out" hidden>${full ? "SE DESCARTA" : "VA AL BAÚL"}</span>` : ""}</h4>
        <p>${file.skill}</p>
        ${active && !swap ? `<blockquote>${file.lore}</blockquote>` : ""}
      </div>
      <div class="slot-actions">${actions}</div>
    </article>`;
  }).join("");
}

function modItems(mods: Game["mods"], full: boolean) {
  return [...mods].map((m) =>
    `<div class="mod">
      ${itemIcon(implants[m])}<span>${implants[m]}</span>
      ${full ? "" : button(`guardar-${weapons.length + m}`, "Al baúl", "mini")}
    </div>`
  ).join("");
}

function installedMods(mods: Game["mods"], full: boolean) {
  return `<div class="mods">
    <h4 class="mods-title">Implantes instalados · ${mods.size}</h4>
    <div class="mods-row">${modItems(mods, full)}</div>
  </div>`;
}

// Touch layout (prompt 33): full-screen card with the shared menu shell (.card-bar / .card-body).
// Sections are numbered tabs; the open tab survives the re-render after storing or retrieving an item.
const TABS = [["armas", "Armas"], ["implantes", "Implantes"], ["baul", "Baúl"]] as const;
type Tab = typeof TABS[number][0];
let tab: Tab = "armas";

function showTab(card: HTMLElement, next: Tab) {
  tab = next;
  card.querySelectorAll<HTMLElement>("[data-ars-tab]").forEach((button) => {
    const on = button.dataset.arsTab === next;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-selected", String(on));
  });
  card.querySelectorAll<HTMLElement>("[data-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.pane !== next;
  });
  card.querySelector(".card-body")?.scrollTo(0, 0);
}
document.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>(".card--arsenal [data-ars-tab]") : null;
  const card = button?.closest<HTMLElement>(".card--arsenal");
  if (button && card) showTab(card, button.dataset.arsTab as Tab);
});

function stashTiles(game: Game, swap: boolean, free: number, touch: boolean) {
  const items = game.stash.map((name, i) => {
    const weapon = weapons.includes(name);
    const label = weapon && game.inventory.length === slots.length
      ? `Cambiar por ${weapons[game.weapon]}`
      : "Equipar";
    if (touch && !swap)
      return `<button type="button" class="tile ${weapon ? "is-weapon" : "is-implant"}" data-action="retirar-${i}">
        <span class="tile-type">${weapon ? "ARMA" : "IMPLANTE"}</span>
        ${itemIcon(name)}<span class="tile-name">${name}</span><span class="tile-cta">${label}</span>
      </button>`;
    return `<article class="tile ${weapon ? "is-weapon" : "is-implant"}">
      <span class="tile-type">${weapon ? "ARMA" : "IMPLANTE"}</span>
      ${itemIcon(name)}<h4>${name}</h4>
      ${swap ? "" : button(`retirar-${i}`, label, "mini")}
    </article>`;
  }).join("");
  return items +
    '<article class="tile is-empty"><span>Vacío</span></article>'.repeat(free) +
    `<article class="tile is-locked">${lockIcon}
      <div><h4>Comprar espacio · 15 CR</h4><small>Disponible en la clínica</small></div>
    </article>`;
}

export function arsenalDialog(game: Game, touch = false) {
  const pending = game.pendingWeapon;
  const swap = pending !== null;
  const free = Math.max(0, game.stashCapacity - game.stash.length);
  const full = free === 0;
  const count = `${game.inventory.length} de 3`;
  const subtitle = swap
    ? `Para recoger ${weapons[pending]}, elige qué arma ${full ? "descartar. El baúl está lleno." : "enviar al baúl."}`
    : `Elige tu arma · ${count} espacios`;
  const note = swap
    ? full
      ? "El arma que elijas se pierde. Amplía el baúl en la clínica por 15 créditos."
      : touch ? "Podrás recuperarla después desde el baúl." : "El arma que elijas se guarda en el baúl y podrás recuperarla después."
    : touch ? "La clínica vende espacios por 15 créditos." : "Guarda aquí armas e implantes. La clínica vende espacios por 15 créditos.";
  const capacity = full
    ? '<span class="tag tag--full">LLENO</span>'
    : `${free}${touch ? "" : free === 1 ? " espacio" : " espacios"} ${free === 1 ? "libre" : "libres"}`;
  const credits = `<span class="credits"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 15 8 8 15 1 8z" /></svg><b>${game.credits}</b> CR</span>`;
  const equipTitle = (meta: string) =>
    `<h3 class="col-title"><span>Equipadas · ${count}</span><span class="col-meta">${meta}</span></h3>`;
  const stashTitle = `<h3 class="col-title"><span>Baúl · ${game.stash.length} de ${game.stashCapacity}</span><span class="col-meta">${capacity}</span></h3>`;

  if (touch) {
    // A fresh open starts on the weapons; a re-render (store / retrieve) keeps the open tab.
    if (swap || !document.querySelector("#modal:not([hidden]) .card--arsenal")) tab = "armas";
    const counts: Record<Tab, number> = { armas: game.inventory.length, implantes: game.mods.size, baul: game.stash.length };
    const pane = (id: Tab, style: string, content: string) => swap
      ? `<section class="col ${style}">${content}</section>`
      : `<section class="col ${style}" id="ars-pane-${id}" data-pane="${id}" role="tabpanel" aria-labelledby="ars-tab-${id}"${id === tab ? "" : " hidden"}>${content}</section>`;
    const bar = swap
      ? '<h2 id="titulo-dialogo">INVENTARIO</h2>'
      : `<h2 id="titulo-dialogo">INVENTARIO</h2><nav class="card-tabs" role="tablist" aria-label="Secciones del inventario">${TABS.map(([id, label], i) =>
          `<button type="button" role="tab" class="card-tab${id === tab ? " is-on" : ""}" id="ars-tab-${id}" data-ars-tab="${id}" aria-controls="ars-pane-${id}" aria-selected="${id === tab}"><b>${i + 1}</b>${label}<i class="ars-count">${counts[id]}</i></button>`).join("")}</nav>`;
    const storeHint = full ? "Baúl lleno" : "Toca «Al baúl» para guardar";
    return `<div class="card card--arsenal has-bar ars-m${swap ? " is-swap" : ""}${full ? " stash-full" : ""}" role="dialog" aria-modal="true" aria-labelledby="titulo-dialogo" aria-describedby="ars-sub" tabindex="-1">
      <header class="card-bar">${bar}${credits}<button type="button" class="card-x" data-action="back" aria-label="Cerrar">✕</button></header>
      <p id="ars-sub" class="ars-sr">${subtitle}</p>
      ${swap ? pendingBanner(pending, full).replace("</section>", `${button("back", "Dejarla en el suelo", "ghost")}</section>`) : ""}
      <div class="card-body">
        <div class="ars-cols">
          ${pane("armas", "col--equip", `${equipTitle(swap ? "Toca un arma para previsualizar" : "Toca para equipar")}
            <div class="slots">${equippedSlots(game, swap, full)}</div>`)}
          ${swap ? "" : pane("implantes", "col--mods", `<h3 class="col-title"><span>Implantes instalados · ${game.mods.size}</span><span class="col-meta">${game.mods.size ? storeHint : ""}</span></h3>
            ${game.mods.size ? `<div class="mods-row">${modItems(game.mods, full)}</div>` : '<p class="ars-empty">Ningún implante instalado.</p>'}`)}
          ${pane("baul", "col--stash", `${stashTitle}
            <div class="stash">${stashTiles(game, swap, free, touch)}</div>
            <p class="stash-note">${note}</p>`)}
        </div>
      </div>
    </div>`;
  }

  const footer = `<div class="foot-hint key-hint-group">
      <span>${keyCaps(...MENU_SLOT_ACTIONS.slice(0, slots.length), "menuFocus", "menuFocusBack")} Elegir</span>
      <span>${keyCaps("confirm", "menuActivate")} Confirmar</span>
      <span>${keyCaps("pause")} ${swap ? "Dejar en el suelo" : "Cerrar"}</span>
    </div>${swap ? button("back", "Dejar la nueva arma", "ghost") : button("back", "Volver", "primary")}`;

  return `<div class="card card--arsenal${swap ? " is-swap" : ""}${full ? " stash-full" : ""}" role="dialog" aria-modal="true" aria-labelledby="titulo-dialogo" aria-describedby="ars-sub" tabindex="-1">
    <header class="ars-head">
      <div><h2 id="titulo-dialogo">INVENTARIO</h2><p id="ars-sub">${subtitle}</p></div>
      ${credits}
    </header>
    ${swap ? pendingBanner(pending, full) : ""}
    <div class="ars-cols">
      <section class="col col--equip">
        ${equipTitle(swap ? (full ? "Elige cuál se pierde" : "Elige cuál se guarda") : "Clic para equipar")}
        <div class="slots">${equippedSlots(game, swap, full)}</div>
        ${swap ? "" : installedMods(game.mods, full)}
      </section>
      <section class="col col--stash">
        ${stashTitle}
        <div class="stash">${stashTiles(game, swap, free, touch)}</div>
        <p class="stash-note">${note}</p>
      </section>
    </div>
    <footer class="ars-foot">${footer}</footer>
  </div>`;
}

export function inventoryKeydown(card: HTMLElement, event: KeyboardEvent) {
  const focused = card.contains(document.activeElement) ? document.activeElement : null;
  const focusBack = matchesBinding("menuFocusBack", event);
  if (focusBack || matchesBinding("menuFocus", event)) {
    event.preventDefault();
    const buttons = Array.from(card.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"))
      .filter((button) => button.offsetWidth > 0);
    if (focusBack) buttons.reverse();
    const direction = focusBack ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    const next = focused && buttons.find((button) => focused.compareDocumentPosition(button) & direction);
    (next || buttons[0])?.focus();
    return true;
  }
  const slot = slots.find((index) => matchesBinding(MENU_SLOT_ACTIONS[index], event));
  if (slot !== undefined) {
    event.preventDefault();
    const row = card.querySelector<HTMLElement>(`.slot[data-slot="${slot}"]`);
    const action = row?.querySelector<HTMLButtonElement>('button[data-action^="slot-"]');
    (action ?? row)?.focus();
    return true;
  }
  if (matchesBinding("confirm", event) || matchesBinding("menuActivate", event)) {
    event.preventDefault();
    if (!event.repeat && focused instanceof HTMLButtonElement) focused.click();
    return true;
  }
  return false;
}

export function bindSwapPreview(card: HTMLElement, touch = false) {
  const rows = card.querySelector<HTMLElement>(".slots")!;
  const tile = card.querySelector(".stash .tile.is-empty");
  let target: HTMLElement | null = null;
  let hovered: HTMLElement | null = null;
  const row = (element: EventTarget | null) =>
    element instanceof Element ? element.closest<HTMLElement>(".slot[data-w]") : null;

  function preview(next: HTMLElement | null) {
    if (next === target) return;
    target?.classList.remove("is-target");
    target?.querySelector(".tag--out")?.toggleAttribute("hidden", true);
    target = next;
    target?.classList.add("is-target");
    target?.querySelector(".tag--out")?.toggleAttribute("hidden", false);
    if (!tile) return;
    tile.classList.toggle("is-incoming", !!target);
    tile.classList.toggle("is-empty", !target);
    if (target) {
      const name = weapons[Number(target.dataset.w)];
      tile.innerHTML = `<span class="tile-type">LLEGA</span>${itemIcon(name)}<h4>${name}</h4><small>Al confirmar</small>`;
    } else {
      tile.innerHTML = "<span>Vacío</span>";
    }
  }

  if (touch) {
    const hint = card.querySelector(".col--equip .col-meta")!;
    rows.addEventListener("click", (event) => {
      const next = row(event.target);
      if (!next || next === target) return;
      event.stopPropagation(); // First tap previews; a tap on the highlighted action commits.
      preview(next);
      hint.textContent = "Confirma el cambio";
    });
    return;
  }
  rows.addEventListener("pointerover", (event) => {
    hovered = row(event.target);
    preview(hovered ?? row(document.activeElement));
  });
  rows.addEventListener("pointerleave", () => {
    hovered = null;
    preview(row(document.activeElement));
  });
  rows.addEventListener("focusin", (event) => preview(row(event.target) ?? hovered));
  rows.addEventListener("focusout", (event) => preview(row(event.relatedTarget) ?? hovered));
}
