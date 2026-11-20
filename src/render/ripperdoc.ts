import "./ripperdoc.css";
import { W, H, SHOP_TUNING, implants, weapons } from "../data/catalog";
import {
  RIPPERDOC_COUNTER, implantStats, markName, nearRipperdoc, shopNames, shopOffers, shopRerollPrice, statNumber,
  type ShopId, type ShopOffer, type ShopState,
} from "../data/shop";
import { keyCaps, matchesBinding } from "../game/input";
import { itemIcon } from "./itemIcon";

export { RIPPERDOC_COUNTER, nearRipperdoc };

type Choice = { id: number | string; name: string; detail?: string | readonly string[] };
type Purchase = { status: "ok" | "insufficient" | "unavailable" }
  | { status: "choice"; title: string; options: readonly Choice[] };

type ShopActions = {
  state: () => ShopState;
  buy: (id: ShopId, choice?: Choice["id"]) => Purchase;
  reroll?: () => boolean;
  close: () => void;
  sound: () => void;
};

const utilityIcons: Record<string, string> = {
  [shopNames.repair]: '<path d="M16 26 6 17c-6-7 3-13 10-6 7-7 16-1 10 6zM7 17h5l2-4 3 8 2-4h6"/>',
  [shopNames.emp]: '<path d="m17 3-9 15h7l-1 11 10-16h-7zM3 9l3 3M26 21l3 3M26 7l3-3M3 25l3-3"/>',
  [shopNames.stash]: '<path d="M4 11 8 6h16l4 5v15H4zM4 13h24M13 12v5h6v-5M10 22h12"/>',
  [shopNames.backup]: '<path d="M7 4h15l3 3v21H7zM11 4v8h10V4M11 28v-9h10v9M3 10v14M29 10v14"/><circle cx="16" cy="15.5" r="1"/>',
};
function shopIcon(name: string) {
  const utility = utilityIcons[name];
  return utility
    ? `<svg class="obj-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${utility}</svg>`
    : itemIcon(name);
}

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function footerKeys(confirm: string, close: string) {
  return `<div class="rd-keys key-hint-group">
    <span>${keyCaps("moveLeft", "moveUp", "moveDown", "moveRight")} Elegir</span>
    <span>${keyCaps("confirm", "menuActivate")} ${confirm}</span>
    <span>${keyCaps("pause")} ${close}</span>
  </div>`;
}

export function openRipperdoc(modal: HTMLElement, actions: ShopActions, greeting: string) {
  let shop = actions.state(), offers = shopOffers(shop);
  let selected = offers[0].id, armed: ShopId | undefined;
  let outcome: { id: ShopId; status: "ok" | "insufficient" | "unavailable" } | undefined;
  let choice: { purchase: ShopId; options: readonly Choice[] } | undefined;
  let inspectedImplant: number | undefined;
  let pointer = "";
  let creditFrame = 0, displayedCredits = shop.credits;

  modal.innerHTML = `
    <section class="ripperdoc" role="dialog" aria-modal="true" aria-labelledby="ripperdoc-title">
      <header class="rd-head">
        <h2 id="ripperdoc-title">Ripperdoc</h2>
        <nav class="rd-tabs card-tabs" aria-label="Secciones">
          <button type="button" class="card-tab" data-tab="stock"><b>1</b>Stock</button>
          <button type="button" class="card-tab" data-tab="taller"><b>2</b>Taller</button>
          <button type="button" class="card-tab" data-tab="equipo"><b>3</b>Equipo</button>
        </nav>
        <div class="rd-vitals">
          <b class="rd-credits" aria-label="Créditos"></b>
          <span class="rd-hearts"></span>
          <span class="rd-heat"></span>
        </div>
        <button type="button" class="rd-close" data-rd="close" aria-label="Cerrar">×</button>
      </header>
      <div class="rd-loadout">
        <span class="rd-weapon"></span>
        <div class="rd-implants" aria-label="Implantes instalados"></div>
      </div>
      <div class="rd-tooltip" hidden></div>
      <div class="rd-counter">
        <div class="rd-stock"></div>
        <div class="rd-dossier"></div>
      </div>
      <footer class="rd-footer">
        ${footerKeys("Instalar", "Salir")}
        <button type="button" data-rd="reroll" hidden>Renovar stock gratis</button>
      </footer>
      <div class="rd-live" role="status"></div>
      <div class="rd-greeting" aria-hidden="true">${escape(greeting)}</div>
      <div class="rd-choice" hidden></div>
    </section>`;
  const root = modal.querySelector<HTMLElement>(".ripperdoc")!;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const stock = find(".rd-stock"), dossier = find(".rd-dossier");
  const creditLabel = find(".rd-credits"), tooltip = find(".rd-tooltip"), choiceBox = find(".rd-choice");
  const reroll = root.querySelector<HTMLButtonElement>("[data-rd=reroll]")!;
  const details = document.createElement("div");
  details.className = "rd-detail";
  const narrow = matchMedia("(max-width: 700px), (pointer: coarse)");
  // Touch: full-screen shell with numbered tabs. In landscape the list and the detail sit side by side.
  const coarse = matchMedia("(pointer: coarse)");
  const split = matchMedia("(pointer: coarse) and (orientation: landscape) and (min-width: 520px)");
  const inline = () => narrow.matches && !split.matches;
  type Tab = "stock" | "taller" | "equipo";
  const groupOf = (id: ShopId): Tab => id.startsWith("stock:") ? "stock" : "taller";
  let expanded = !inline();
  const selectedOffer = () => offers.find((item) => item.id === selected)!;
  const offerButton = (id: ShopId) => stock.querySelector<HTMLButtonElement>(`[data-offer="${id}"]`);
  const say = (line: string) => { find(".rd-live").textContent = line; };

  function markOffers() {
    for (const button of Array.from(stock.querySelectorAll<HTMLButtonElement>("[data-offer]"))) {
      const active = button.dataset.offer === selected;
      button.setAttribute("aria-pressed", String(active && (!inline() || expanded)));
      button.tabIndex = active ? 0 : -1;
    }
    for (const card of Array.from(stock.querySelectorAll<HTMLElement>(".rd-item"))) {
      card.classList.toggle("is-selected", card.dataset.id === selected && (!inline() || expanded));
      card.classList.toggle("is-bought", outcome?.status === "ok" && outcome.id === card.dataset.id);
      card.classList.toggle("is-shaking", outcome?.status === "insufficient" && outcome.id === card.dataset.id);
    }
  }

  function placeDetails() {
    details.hidden = inline() && !expanded;
    const card = offerButton(selected)?.parentElement;
    if (inline() && card) card.append(details);
    else dossier.append(details);
  }

  function comparisonRows(item: ShopOffer) {
    return (item.comparisons ?? []).map((row) => {
      const amount = statNumber(row.after - row.before);
      const delta = row.after > row.before ? "+" + amount : amount;
      const direction = amount === "0" ? "" : row.better ? " is-better" : " is-worse";
      return `<div class="rd-stat-row">
        <dt>${escape(row.label)}</dt>
        <dd>${statNumber(row.before)}${row.unit} → ${statNumber(row.after)}${row.unit}
        <span class="rd-delta${direction}">(${delta}${row.unit})</span></dd>
      </div>`;
    }).join("");
  }

  function renderDetails() {
    const item = selectedOffer();
    const feedback = outcome?.id === selected ? outcome.status : undefined;
    const blocked = shop.credits < item.price;
    details.dataset.rarity = item.rarity;
    details.innerHTML = `
      <div class="rd-detail-head"><span class="rd-detail-icon">${shopIcon(item.icon)}</span>
        <div><h3>${escape(item.name)}</h3><span class="rd-rarity">${item.rarity}</span></div>
      </div>
      <p class="rd-flavor">${escape(item.flavor)}</p>
      <h4>Estadísticas</h4>
      <ul>${item.stats.map((line) => `<li>${escape(line)}</li>`).join("")}</ul>
      <dl>${comparisonRows(item)}</dl>
      ${!item.status ? `<button class="rd-install${blocked ? " is-poor" : ""}" type="button" data-rd="buy">
        <span>Instalar</span><b>${item.price} CR</b>
      </button>` : `<div class="rd-owned">${item.status}</div>`}
      ${feedback ? `<div class="rd-feedback${feedback === "ok" ? " is-ok" : ""}">
        ${feedback === "ok" ? "INSTALADO" : feedback === "insufficient" ? "CR insuficientes" : "No disponible"}
      </div>` : ""}`;
    placeDetails();
  }

  function renderTooltip() {
    const index = inspectedImplant;
    tooltip.hidden = index === undefined;
    if (index === undefined) return;
    const item = implantStats(index, shop, true);
    tooltip.innerHTML = `<strong>${escape(implants[index])}</strong><span>INSTALADO</span>
      <ul>${item.stats.map((line) => `<li>${escape(line)}</li>`).join("")}</ul>`;
  }

  function updateHeader() {
    find(".rd-hearts").textContent = `♥ ${shop.hp}/${shop.maxHp}`;
    find(".rd-hearts").setAttribute("aria-label", `${shop.hp} de ${shop.maxHp} corazones`);
    find(".rd-heat").textContent = `${Math.ceil(shop.heat)} °C`;
    find(".rd-weapon").innerHTML = `${itemIcon(weapons[shop.weapon])}
      <span>${escape(weapons[shop.weapon])} <strong>${markName(shop.mk)}</strong></span>`;
    find(".rd-implants").innerHTML = [...shop.mods].map((index) =>
      `<button type="button" data-implant="${index}" aria-expanded="${inspectedImplant === index}" aria-label="${escape(implants[index])}">${itemIcon(implants[index])}</button>`,
    ).join("");
    const rerollPrice = shopRerollPrice(shop);
    reroll.hidden = !actions.reroll;
    reroll.disabled = shop.credits < rerollPrice;
    reroll.textContent = shop.freeReroll ? "Renovar stock gratis" : `Renovar stock · ${rerollPrice} CR`;
    renderTooltip();
  }

  function paintCredits(value: number) {
    displayedCredits = value;
    creditLabel.textContent = `${value} CR`;
  }

  function animateCredits() {
    cancelAnimationFrame(creditFrame);
    const start = displayedCredits, end = shop.credits;
    if (start === end || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paintCredits(end);
      return;
    }
    const began = performance.now();
    const frame = (now: number) => {
      const progress = Math.min(1, (now - began) / 360);
      paintCredits(Math.round(start + (end - start) * progress));
      if (progress < 1) creditFrame = requestAnimationFrame(frame);
    };
    creditFrame = requestAnimationFrame(frame);
  }

  function renderStock() {
    stock.innerHTML = offers.map((offer) => `
      <article class="rd-item${offer.status ? " is-owned" : shop.credits < offer.price ? " is-poor" : ""}"
        data-rarity="${offer.rarity}" data-id="${offer.id}" data-group="${groupOf(offer.id)}">
        <button class="rd-card" type="button" data-offer="${offer.id}">
          ${shopIcon(offer.icon)}
          <strong>${escape(offer.name)}</strong>
          <span class="rd-card-flavor">${escape(offer.flavor)}</span>
          <span class="rd-card-stats"><b>Estadísticas</b> ${escape(offer.stats[0])}</span>
          <span class="rd-card-foot"><span class="rd-rarity">${offer.rarity}</span>
            <span class="rd-price">${offer.price} CR</span>${offer.status ? `<span class="rd-status">${offer.status}</span>` : ""}</span>
        </button>
      </article>`).join("");
    markOffers();
    renderDetails();
  }

  function refresh(previous: ShopId) {
    shop = actions.state();
    offers = shopOffers(shop);
    selected = offers.some((item) => item.id === previous) ? previous
      // Touch tabs: stay in the open section when the bought offer disappears (Mk III).
      : ((coarse.matches && offers.find((item) => groupOf(item.id) === root.dataset.tab)) || offers[0]).id;
    showTab(groupOf(selected));
    updateHeader();
    renderStock();
    animateCredits();
    offerButton(selected)?.focus({ preventScroll: true });
  }

  function showTab(tab: Tab) {
    root.dataset.tab = tab;
    for (const button of Array.from(root.querySelectorAll<HTMLButtonElement>(".rd-tabs [data-tab]"))) {
      const on = button.dataset.tab === tab;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", String(on));
    }
  }

  function openTab(tab: Tab) {
    showTab(tab);
    if (tab === "equipo") {
      if (inspectedImplant === undefined || !shop.mods.has(inspectedImplant)) {
        inspectedImplant = [...shop.mods][0];
        updateHeader();
      }
      return;
    }
    if (groupOf(selected) === tab) return;
    const first = offers.find((item) => groupOf(item.id) === tab);
    if (!first) return;
    selected = first.id;
    expanded = !inline();
    outcome = undefined;
    markOffers();
    renderDetails();
    stock.scrollTop = 0;
  }

  function select(id: ShopId, focus = false) {
    showTab(groupOf(id));
    if (selected !== id || !expanded) {
      selected = id;
      expanded = true;
      outcome = undefined;
      markOffers();
      renderDetails();
    }
    if (focus) {
      const button = offerButton(id);
      button?.focus({ preventScroll: true });
      if (narrow.matches) button?.scrollIntoView({ block: "nearest" });
    }
  }

  function closeChoice() {
    choice = undefined;
    choiceBox.hidden = true;
    for (const element of Array.from(root.children)) {
      if (element !== choiceBox) (element as HTMLElement).inert = false;
    }
  }

  function showChoice(purchase: ShopId, response: Extract<Purchase, { status: "choice" }>) {
    choice = { purchase, options: response.options };
    choiceBox.innerHTML = `<div class="rd-choice-box" role="dialog" aria-labelledby="rd-choice-title" aria-modal="true">
      <h3 id="rd-choice-title">${escape(response.title)}</h3>
      ${response.options.map((option, index) => {
        const details = typeof option.detail === "string" ? [option.detail] : option.detail ?? [];
        return `<button type="button" data-choice="${index}"><strong>${escape(option.name)}</strong>
          ${details.map((line) => `<span>${escape(line)}</span>`).join("")}</button>`;
      }).join("")}
      <button type="button" data-rd="cancel">Cancelar</button>
      ${footerKeys("Confirmar", "Cancelar")}
    </div>`;
    choiceBox.hidden = false;
    for (const element of Array.from(root.children)) {
      if (element !== choiceBox) (element as HTMLElement).inert = true;
    }
    choiceBox.querySelector("button")?.focus({ preventScroll: true });
  }

  function buy(id = selected, option?: Choice["id"]) {
    const item = offers.find((offer) => offer.id === id);
    if (!item || item.status) return;
    const response = shop.credits < item.price ? { status: "insufficient" } as const : actions.buy(id, option);
    if (response.status === "choice") return showChoice(id, response);
    closeChoice();
    outcome = { id, status: response.status };
    if (response.status === "ok") {
      actions.sound();
      armed = undefined;
      refresh(id);
      // Mk III removes the upgrade offer. Its completion still has visible feedback.
      if (id !== selected) {
        details.insertAdjacentHTML("beforeend", '<div class="rd-feedback is-ok">INSTALADO</div>');
      }
      say(`${item.name} instalado.`);
      return;
    }
    const article = offerButton(id)?.parentElement;
    if (article) {
      article.classList.remove("is-shaking");
      void article.offsetWidth;
    }
    markOffers();
    renderDetails();
    say(response.status === "insufficient" ? "CR insuficientes" : "No disponible");
  }

  const shell = () => {
    // Shared menu-shell classes (style.css) only on touch, so the desktop look is untouched.
    find(".rd-head").classList.toggle("card-bar", coarse.matches);
    find(".rd-close").classList.toggle("card-x", coarse.matches);
    find(".rd-close").textContent = coarse.matches ? "✕" : "×";
  };
  const layoutChanged = () => {
    if (!inline()) expanded = true;
    shell();
    markOffers();
    placeDetails();
  };
  narrow.addEventListener("change", layoutChanged);
  split.addEventListener("change", layoutChanged);
  coarse.addEventListener("change", layoutChanged);
  root.addEventListener("pointerdown", (event) => { pointer = event.pointerType; });
  stock.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse" || choice) return;
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-offer]");
    if (!button) return;
    const id = button.dataset.offer as ShopId;
    armed = id;
    select(id);
  });
  root.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!button) return;
    event.stopPropagation();
    const { rd, offer, implant, choice: option, tab } = button.dataset;
    if (rd === "close") return actions.close();
    if (tab) return openTab(tab as Tab);
    if (rd === "buy") return buy();
    if (rd === "cancel") {
      closeChoice();
      return find("[data-rd=buy]").focus({ preventScroll: true });
    }
    if (rd === "reroll" && actions.reroll?.()) {
      armed = undefined;
      outcome = undefined;
      say("Stock renovado");
      return refresh(selected);
    }
    if (option !== undefined && choice) {
      return buy(choice.purchase, choice.options[Number(option)].id);
    }
    if (implant !== undefined) {
      inspectedImplant = inspectedImplant === Number(implant) ? undefined : Number(implant);
      for (const installed of Array.from(root.querySelectorAll<HTMLButtonElement>("[data-implant]")))
        installed.setAttribute("aria-expanded", String(Number(installed.dataset.implant) === inspectedImplant));
      return renderTooltip();
    }
    if (!offer) return;
    const id = offer as ShopId;
    if (selected !== id || (pointer !== "mouse" && event.detail > 0 && armed !== id)) {
      armed = id;
      select(id);
      return;
    }
    buy(id);
  });

  shell();
  showTab(groupOf(selected));
  updateHeader();
  renderStock();
  paintCredits(shop.credits);
  say(greeting);
  modal.hidden = false;
  offerButton(selected)?.focus({ preventScroll: true });
  return {
    dispose() {
      cancelAnimationFrame(creditFrame);
      narrow.removeEventListener("change", layoutChanged);
      split.removeEventListener("change", layoutChanged);
      coarse.removeEventListener("change", layoutChanged);
      root.remove();
    },
    keydown(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target.closest("button") : null;
      const scope = choice ? choiceBox : root;
      const focused = target && scope.contains(target) ? target : null;
      if (matchesBinding("pause", event)) {
        event.preventDefault();
        if (choice) {
          closeChoice();
          find("[data-rd=buy]").focus({ preventScroll: true });
        } else actions.close();
        return true;
      }
      const focusBack = matchesBinding("menuFocusBack", event);
      if (focusBack || matchesBinding("menuFocus", event)) {
        event.preventDefault();
        const buttons = Array.from(scope.querySelectorAll<HTMLButtonElement>("button:not([hidden]):not([tabindex='-1']):not(:disabled)"))
          .filter((button) => button.offsetWidth > 0);
        const current = focused ? buttons.indexOf(focused) : -1;
        const next = current < 0 ? (focusBack ? buttons.length - 1 : 0)
          : (current + (focusBack ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
        return true;
      }
      const confirm = matchesBinding("confirm", event);
      if (confirm || matchesBinding("menuActivate", event)) {
        event.preventDefault();
        if (event.repeat) return true;
        if (confirm && !choice && (!focused || focused.hasAttribute("data-offer"))) buy();
        else focused?.click();
        return true;
      }
      const columns = choice || narrow.matches ? 1 : getComputedStyle(stock).gridTemplateColumns.split(" ").length;
      const directions = [["moveLeft", -1], ["moveRight", 1], ["moveUp", -columns], ["moveDown", columns]] as const;
      const direction = directions.find(([action]) => matchesBinding(action, event));
      if (!direction) return true;
      event.preventDefault();
      const [, offset] = direction;
      if (choice) {
        const buttons = Array.from(choiceBox.querySelectorAll("button"));
        const current = focused ? buttons.indexOf(focused) : 0;
        buttons[(current + offset + buttons.length) % buttons.length]?.focus();
      } else {
        const current = offers.findIndex((item) => item.id === selected);
        select(offers[(current + offset + offers.length) % offers.length].id, true);
      }
      return true;
    },
  };
}

type RoomContext = {
  time: number;
  p: { x: number; y: number };
  room: { type: string };
  stock: readonly string[];
  sold: ReadonlySet<number>;
};
const greetings = [
  "¿Qué te instalo hoy, choomba?",
  "Acércate. El calibrador está listo.",
  "Tengo piezas frescas del subsuelo.",
];
const speech = new WeakMap<RoomContext, { line: string; until: number }>();
const setSpeech = (game: RoomContext, line: string) => {
  speech.set(game, { line, until: game.time + 2.8 });
  return line;
};
export const ripperdocGreeting = (game: RoomContext) =>
  setSpeech(game, greetings[Math.floor(Math.random() * greetings.length)]);
export const ripperdocGoodbye = (game: RoomContext) =>
  setSpeech(game, "Cuídate ahí fuera, choomba.");

const images = new Map<string, HTMLImageElement>();
function shelfIcon(name: string, color: string) {
  const key = `${name}:${color}`;
  let img = images.get(key);
  if (!img) {
    const svg = shopIcon(name)
      .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" ')
      .replace("currentColor", color);
    img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    images.set(key, img);
  }
  return img;
}

export function drawRipperdocRoom(c: CanvasRenderingContext2D, game: RoomContext, control: string) {
  const x = W / 2, y = SHOP_TUNING.npcY, counter = RIPPERDOC_COUNTER;
  const warm = "#ffaa62", cyan = "#54faff";
  const hood = new Path2D("M-41 56L-36 28L-21 14L-23 -11L-12 -30L9 -33L25 -17L28 14L39 31L43 56Z");
  const mask = new Path2D("M-13 -6L5 -17L19 -9L16 13L4 22L-11 13Z");
  c.save();
  const glow = c.createRadialGradient(x, y + 32, 20, x, y + 32, 340);
  glow.addColorStop(0, "#ff965c36");
  glow.addColorStop(0.45, "#a8445850");
  glow.addColorStop(1, "#a8445800");
  c.fillStyle = glow;
  c.fillRect(12, 12, W - 24, H - 24);

  c.textAlign = "center";
  c.font = 'bold 25px "IBM Plex Mono", monospace';
  c.fillStyle = "#151327";
  c.strokeStyle = "#684660";
  c.lineWidth = 2;
  c.strokeRect(x - 140, 57, 280, 49);
  c.fillRect(x - 139, 58, 278, 47);
  c.fillStyle = warm;
  c.shadowColor = warm;
  c.shadowBlur = 16;
  c.fillText("R I P P E R D O C", x, 90);
  c.shadowBlur = 0;

  for (let i = 0; i < game.stock.length; i++) {
    const slotX = x + (i - (game.stock.length - 1) / 2) * 72;
    const sold = game.sold.has(i), color = sold ? "#4f424b" : ["#bdff6d", "#55f5ff", "#ff70b2"][i % 3];
    const side = x + (i % 2 ? 204 : -204);
    const level = y - 43 + Math.floor(i / 2) * 53;
    c.fillStyle = "#17151fee";
    c.strokeStyle = "#795364";
    c.fillRect(side - 52, level, 104, 46);
    c.strokeRect(side - 52, level, 104, 46);
    c.strokeStyle = color;
    c.shadowColor = color;
    c.shadowBlur = sold ? 0 : 10;
    c.beginPath();
    c.moveTo(side - 43, level + 41);
    c.lineTo(side + 43, level + 41);
    c.stroke();
    const icon = shelfIcon(game.stock[i], color);
    if (icon.complete && icon.naturalWidth) {
      c.drawImage(icon, side - 15, level + 3, 30, 30);
      c.drawImage(icon, slotX - 13, counter.y + counter.h + 13, 26, 26);
    }
  }
  c.shadowBlur = 0;

  c.save();
  c.translate(x, y + Math.sin(game.time * 2.7) * 2);
  c.fillStyle = "#171724";
  c.strokeStyle = "#b5678b";
  c.lineWidth = 2;
  c.fill(hood);
  c.stroke(hood);
  c.strokeStyle = "#4d6280";
  c.stroke(mask);
  c.strokeStyle = "#8db2b8";
  c.beginPath();
  c.moveTo(-25, 25);
  c.lineTo(-7, 40);
  c.lineTo(0, 57);
  c.moveTo(26, 23);
  c.lineTo(12, 42);
  c.lineTo(7, 57);
  c.stroke();
  c.fillStyle = cyan;
  c.shadowColor = cyan;
  c.shadowBlur = 11;
  const blink = game.time % 4.3 > 4.16;
  c.fillRect(2, -7, 11, blink ? 1 : 5);
  c.restore();

  c.fillStyle = "#281d2e";
  c.fillRect(counter.x, counter.y + 10, counter.w, counter.h - 10);
  c.strokeStyle = "#a75d72";
  c.strokeRect(counter.x, counter.y + 10, counter.w, counter.h - 10);
  const tabletop = new Path2D(`M${counter.x - 12} ${counter.y + 10}l13 -13h${counter.w - 2}l13 13Z`);
  c.fillStyle = "#442b3a";
  c.fill(tabletop);
  c.strokeStyle = warm;
  c.shadowColor = warm;
  c.shadowBlur = 8;
  c.stroke(tabletop);
  c.shadowBlur = 0;
  c.strokeStyle = "#744557";
  c.strokeRect(counter.x + 15, counter.y + 21, counter.w - 30, counter.h - 29);
  c.fillStyle = warm;
  for (let led = 0; led < 3; led++) c.fillRect(counter.x + 25 + led * 8, counter.y + 28, 4, 4);
  c.fillStyle = cyan;
  c.fillRect(counter.x + counter.w - 50, counter.y + 28, 24, 3);

  if (control === "tactil" && nearRipperdoc(game)) {
    c.fillStyle = warm;
    c.font = 'bold 15px "IBM Plex Mono", monospace';
    c.fillText("USAR · Hablar", x, counter.y + counter.h + 65);
  }
  const bubble = speech.get(game);
  if (bubble && game.time < bubble.until) {
    c.font = '14px "IBM Plex Mono", monospace';
    const width = c.measureText(bubble.line).width + 24, left = x + 38, top = y - 27;
    c.fillStyle = "#121520";
    c.strokeStyle = warm;
    c.lineWidth = 1;
    c.fillRect(left, top, width, 30);
    c.strokeRect(left, top, width, 30);
    c.beginPath();
    c.moveTo(left, top + 18);
    c.lineTo(left - 9, top + 27);
    c.lineTo(left, top + 24);
    c.stroke();
    c.fillStyle = "#ffe0bf";
    c.fillText(bubble.line, left + width / 2, top + 20);
  }
  c.restore();
}
