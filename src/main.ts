import "./style.css";
import "./render/arsenal.css";
import "./mobile.css";
import "./render/progression.css";
import { itemIcon } from "./render/itemIcon";
import { weaponUpgradePips } from "./render/weaponHud";
import {
  arsenalDialog,
  bindSwapPreview,
  hideWeaponSelector,
  inventoryKeydown,
  showWeaponSelector,
  updateWeaponPips,
} from "./render/arsenal";
import { Game, Input, type Foe } from "./game/sim";
import { autoAimInRange, autoAimTarget, coneTarget, resetAutoAim, readAimAssist, readAutoAim, writeAimAssist, writeAutoAim } from "./game/autoAim";
import { drawAutoAimBracket, drawOffscreenMarkers, touchView } from "./render/touchCamera";
import { createTutorial, tutorialDone, tipsEnabled, setTipsEnabled } from "./game/tutorial";
import { DIFFICULTY, readDifficulty, writeDifficulty, type Difficulty } from "./data/difficulty";
import { POWERUPS } from "./data/powerups";
import { loadVerse } from "./render/verse";
import { account, emailLink, emailLinkVerify, login as accountLogin, logout as accountLogout, register as accountRegister, setPassword as accountSetPassword, onAccount, passkeyCreate, passkeyLogin, refreshAccount, startAutoSync, syncNow, takeRedirectResult } from "./net/account";
import {
  KEY_BINDINGS, POINTER_BINDINGS, MOVEMENT_ACTIONS, WEAPON_SLOT_ACTIONS,
  bindingHeld, bindingLabels, keyCaps, matchesBinding, pressedBindingIds, type KeyAction,
} from "./game/input";
import { arena } from "./render/arena";
import { fullMapHtml, paintFullMap, MINIMAP_AVOID, MINIMAP_LAYOUT } from "./render/minimap";
import { openLore } from "./render/lore";
import type { LoreLog } from "./data/lore";
import { createFullscreenController } from "./game/fullscreen";
import { arenaTransform, backingSize, pointInArena, readLargeMode, writeLargeMode, syncDesktopLayout, setArenaBottomReserve } from "./render/desktopLayout";
import { createWorldPrompt } from "./render/worldPrompt";
import { titleArt } from "./render/title";
import { Synth } from "./audio/synth";
import { FixedClock } from "./game/clock";
import { readSave, writeSave } from "./game/save";
import { floorDebug } from "./levels/floor";
import { openRipperdoc, ripperdocGreeting, ripperdocGoodbye } from "./render/ripperdoc";
import { shopBackupPrice, shopStashPrice, shopStockPrice, shopUpgradePrice, type ShopId } from "./data/shop";
import { describeEvent } from "./game/floorEvents";
import { activeModifiers, describeModifier, endlessScoreMultiplier } from "./game/endless";
import { openVestidor } from "./render/vestidor";
import {
  W,
  H,
  weapons,
  implants,
  roomNames,
  CHEST_TUNING, PROGRESSION, IMPLANT, RIPPERDOC_PRICES, SHOP_TUNING,
} from "./data/catalog";
const el = (id: string) => document.getElementById(id)!;
const canvas = el("screen") as HTMLCanvasElement,
  ctx = canvas.getContext("2d")!;
const updateWorldPrompt = createWorldPrompt(canvas, () => interact(true));
const interactToast = document.createElement("div");
interactToast.id = "interact-toast";
interactToast.className = "keyboard-hint";
interactToast.setAttribute("role", "status");
interactToast.hidden = true;
canvas.after(interactToast);
const clock = new FixedClock();
const progression = readSave();
if (import.meta.env.DEV) floorDebug();
const synth = new Synth(),
  held = new Set<string>();
let g: Game | undefined,
  mode: "title" | "play" | "pause" | "dead" | "clear" | "victory" = "title",
  panel = "",
  crt = true,
  best = 0,
  record = 0,
  prev = 0,
  fire = false,
  px = W / 2 + 120,
  py = H / 2;
let startingFloor = 1, startingWeapon = 0;
let lore: ReturnType<typeof openLore> | undefined;
let shop: ReturnType<typeof openRipperdoc> | undefined;
type Control = "teclado" | "raton" | "tactil";
const nombres = {
  teclado: "Teclado + ratón",
  raton: "Solo ratón",
  tactil: "Multitáctil",
};
const coarse = matchMedia("(pointer: coarse)"),
  portrait = matchMedia("(orientation: portrait)"),
  standalone = matchMedia("(display-mode: standalone), (display-mode: fullscreen)"),
  viewportMeta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!,
  viewportDefault = viewportMeta.content;
const appleNavigator = navigator as Navigator & { standalone?: boolean };
const ua = navigator.userAgent;
const iosSafari = (/iPhone|iPad|iPod/.test(ua) ||
  (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) &&
  /Version\/[\d.]+.*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
let installDismissed = false, stickHintsSeen = false, stickHintTime = 0;
let toastWeapon = "", weaponToastTime = 0;
let chestHintSeen = false, chestHintUntil = 0;
let lastInput: "keyboard-mouse" | "touch" = coarse.matches ? "touch" : "keyboard-mouse";
const pressedKeys = new Map<string, number>();
let keysLit = false;
let desktopControl: Exclude<Control, "tactil"> = "teclado";
let control: Control = coarse.matches ? "tactil" : desktopControl;
let seguir = false;
const movimiento = { x: 0, y: 0 },
  disparo = { x: 0, y: 0 };
const liberar: (() => void)[] = [];
const keyboardHintsVisible = () => progression.settings.showKeys && !coarse.matches && lastInput === "keyboard-mouse";
function syncKeyHints() {
  document.body.toggleAttribute("data-keyboard-input", !coarse.matches && lastInput === "keyboard-mouse");
  document.body.toggleAttribute("data-key-hints", keyboardHintsVisible());
}
function markInput(source: typeof lastInput) {
  if (lastInput === source) return;
  lastInput = source;
  syncKeyHints();
}
function lightPressedKeys(now: number) {
  if (!keysLit && !pressedKeys.size) return;
  for (const [id, until] of pressedKeys) {
    if (now >= until) pressedKeys.delete(id);
  }
  document.querySelectorAll<HTMLElement>("[data-key-bind]").forEach((cap) => {
    cap.classList.toggle("is-pressed", pressedKeys.has(cap.dataset.keyBind!));
  });
  keysLit = pressedKeys.size > 0;
}
function mostrarControl() {
  document.body.dataset.control = control;
  el("tipo-mando").textContent = nombres[control].toUpperCase();
}
function limpiarEntrada() {
  g?.cancelChargedShot();
  seguir = false;
  fire = false;
  held.clear();
  liberar.forEach((fn) => fn());
}
try {
  const previo = localStorage.getItem("kernel-control");
  if (previo === "teclado" || previo === "raton") desktopControl = previo;
  if (!coarse.matches) control = desktopControl;
  best = Number(localStorage.getItem("kernel-floor")) || 0;
  record = Number(localStorage.getItem("kernel-score")) || 0;
  crt = localStorage.getItem("kernel-crt") !== "off";
  synth.muted = localStorage.getItem("kernel-muted") === "on";
  installDismissed = localStorage.getItem("kernel-ios-install") === "off";
  stickHintsSeen = localStorage.getItem("kernel-stick-hints") === "seen";
} catch {}
const save = (key: string, value: string) => {
  try {
    localStorage.setItem("kernel-" + key, value);
  } catch {}
};
function updateInstallHint() {
  el("ios-install").hidden = !!g || !!panel || !coarse.matches || !iosSafari ||
    installDismissed || appleNavigator.standalone === true || standalone.matches;
}
function hideStickHints() {
  stickHintTime = 0;
  el("mandos").classList.remove("show-stick-hints");
}
el("ios-install-close").onclick = () => {
  installDismissed = true;
  save("ios-install", "off");
  updateInstallHint();
};
standalone.addEventListener("change", updateInstallHint);
function toggles() {
  document.body.classList.toggle("crt-off", !crt);
  el("audio").innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>' +
    (synth.muted
      ? '<path d="m16 9 6 6m0-6-6 6"/>'
      : '<path d="M16 8q5 4 0 8m3-11q8 7 0 14"/>') +
    "</svg> " +
    (synth.muted ? "Sin sonido" : "Con sonido");
  el("audio").setAttribute(
    "aria-label",
    synth.muted ? "Activar sonido" : "Silenciar sonido",
  );
}
function mute() {
  synth.start();
  synth.muted = !synth.muted;
  save("muted", synth.muted ? "on" : "off");
  toggles();
  if (panel === "settings") dialog("settings");
}
// autoAim = auto-FIRE (off by default); aimAssist = the aim snaps to enemies (on by default on touch).
let autoAim = readAutoAim();
let aimAssist = readAimAssist();
// Prompt 31: optional aim assist on desktop too (off by default; the mouse already aims precisely).
let deskAssist = (() => { try { return localStorage.getItem("kernel-aim-assist-desktop") === "on"; } catch { return false; } })();
function syncAssistFlags() {
  if (!g) return;
  syncAssistFlags();
  g.assisted = coarse.matches ? aimAssist || autoAim : deskAssist;
}
// With the assist on, the shot snaps to the enemy closest to the cursor direction (narrow cone).
const deskAim = (game: Game) => {
  const t = deskAssist ? coneTarget(game, Math.atan2(py - game.p.y, px - game.p.x), 0.3) : undefined;
  autoTarget = t;
  return t ? { x: t.x, y: t.y } : { x: px, y: py };
};
document.body.classList.toggle("auto-aim", autoAim);
let autoTarget: Foe | undefined;
// True while a finger is on the right (aim) pad, even before it moves.
let aimHeld = false;
const input = (): Input => {
  if (g && control === "raton") {
    const dx = px - g.p.x,
      dy = py - g.p.y;
    const mover = seguir && Math.hypot(dx, dy) > 6;
    return {
      dx: mover ? dx : 0,
      dy: mover ? dy : 0,
      aim: deskAim(g),
      fire,
    };
  }
  if (g && control === "tactil") {
    const activo = Math.hypot(disparo.x, disparo.y) > 0;
    // Prompt 21: with auto-aim, the nearest visible enemy is targeted and fired at while in range;
    // dragging the right pad overrides it.
    // Prompt 26: dragging the pink pad aims toward the enemy closest to that direction (assist);
    // holding it without dragging fires at the nearest enemy; auto-fire (optional) needs no touch.
    const stick = activo ? Math.atan2(disparo.y, disparo.x) : null;
    const target = stick !== null
      ? (aimAssist ? coneTarget(g, stick, 0.8) : undefined)
      : (aimAssist || autoAim) ? autoAimTarget(g) : undefined;
    autoTarget = target;
    const a = target
      ? Math.atan2(target.y - g.p.y, target.x - g.p.x)
      : stick !== null
        ? stick
        : Math.hypot(movimiento.x, movimiento.y) > 0 ? Math.atan2(movimiento.y, movimiento.x) : g.aim;
    return {
      dx: movimiento.x,
      dy: movimiento.y,
      // Prompt 30: aim at the enemy itself (or a far point). A point only 100 units away made the shot
      // drift off the target when the player moved, because the sim moves the ship before reading aim.
      aim: target ? { x: target.x, y: target.y } : { x: g.p.x + 10000 * Math.cos(a), y: g.p.y + 10000 * Math.sin(a) },
      fire: activo || aimHeld || (autoAim && !!target && autoAimInRange(g, target)),
    };
  }
  return {
    dx: Number(bindingHeld("moveRight", held)) - Number(bindingHeld("moveLeft", held)),
    dy: Number(bindingHeld("moveDown", held)) - Number(bindingHeld("moveUp", held)),
    aim: g ? deskAim(g) : { x: px, y: py },
    fire,
  };
};
function hud() {
  const playing = !!g;
  const stats = el("estadisticas");
  const campo = canvas.parentElement!;
  if (playing && stats.parentElement !== campo) campo.append(stats);
  else if (!playing && stats.parentElement === campo) el("mandos").after(stats);
  const val: Record<string, string> = {
    l1: playing ? "VIDA" : "MEJOR PISO",
    s1: playing
      ? g!.hp + " / " + g!.maxHp + (g!.armor ? "  ✦" + g!.armor : "")
      : String(best).padStart(2, "0"),
    l2: playing ? (g!.breaching ? "BRECHA" : g!.vent > 0 ? "VENTILANDO" : "CALOR") : "PUNTUACIÓN MÁXIMA",
    s2: playing ? Math.ceil(g!.heat) + " °C" : String(record).padStart(6, "0"),
    l3: playing ? g!.credits + " CR · PEM ×" + g!.emp + " · " + (g!.powerup ? POWERUPS[g!.powerup].short.toUpperCase() : "SIN POWER-UP") + (g!.keys ? " · LLAVE ×" + g!.keys : "") : "ARMA INICIAL",
    mode: playing
      ? "PISO " +
        String(g!.level).padStart(2, "0") +
        "  /  " +
        (g!.objective || roomNames[g!.room.type].toUpperCase())
      : "SISTEMA EN LÍNEA",
    link: playing
      ? g!.breaching
        ? "NULLWALL · BRECHA ACTIVA"
        : g!.vent > 0
        ? "SOBRECALENTAMIENTO"
        : g!.hot
          ? "SOBRECARGA ACTIVA"
          : "ENLACE NEURONAL ACTIVO"
      : "ENLACE NEURONAL LISTO",
    version: playing
      ? "PUNTOS  " + String(g!.score).padStart(6, "0")
      : "SO KERNEL // V2.0",
  };
  for (const [k, v] of Object.entries(val))
    if (el(k).textContent !== v) el(k).textContent = v;
  const puButton = el("btn-powerup"), puName = puButton.querySelector(".pu-name")!;
  const puLabel = g?.powerup ? POWERUPS[g.powerup].short : "Sin power-up";
  if (puName.textContent !== puLabel) puName.textContent = puLabel;
  puButton.classList.toggle("is-empty", !g?.powerup);
  if (g) {
    if (coarse.matches) touchHud(g, val.mode);
    const hearts = el("corazones"),
      key = [g.hp, g.maxHp, g.armor].join("/");
    if (hearts.dataset.state !== key) {
      hearts.dataset.state = key;
      hearts.setAttribute(
        "aria-label",
        g.hp + " de " + g.maxHp + " corazones, blindaje " + g.armor,
      );
      const icon = (type: string) =>
        '<b aria-hidden="true" class="' + type + '"></b>';
      hearts.innerHTML =
        g.maxHp <= 6
          ? icon("heart").repeat(Math.max(0, g.hp)) +
            icon("heart empty").repeat(g.maxHp - Math.max(0, g.hp))
          : icon("heart") + "<small>" + g.hp + "/" + g.maxHp + "</small>";
      hearts.innerHTML += icon("shield").repeat(g.armor);
    }
    updateWeaponPips(el("s3-pips"), g);
    const heat = el("termometro");
    heat.style.setProperty("--carga", Math.ceil(g.heat / 10) * 10 + "%");
    heat.style.setProperty("--tinte", g.cooling ? "#79dfff" : g.hot ? "#ff537f" : "#ffc456");
  }
  const weapon = weapons[g?.weapon ?? 0];
  const upgrade = g?.weaponUpgrade();
  const weaponKey = [weapon, upgrade?.level, upgrade?.mod].join(":");
  if (el("s3").dataset.w !== weaponKey) {
    el("s3").dataset.w = weaponKey;
    el("s3").innerHTML = itemIcon(weapon) + "<span>" + weapon + "</span>" +
      (upgrade ? weaponUpgradePips(upgrade) : "");
  }
  el("s1").style.color = g ? "#53f8ed" : "";
  el("s2").style.color = g ? (g.cooling ? "#79dfff" : g.hot ? "#ff668c" : "#ffcc64") : "";
  document.body.classList.toggle("heat-draining", !!g?.cooling);
}
const salto = document.querySelector<HTMLButtonElement>(".btn-salto")!,
  pem = document.querySelector<HTMLButtonElement>(".btn-pem")!,
  usar = document.querySelector<HTMLButtonElement>(".btn-usar")!;
function touchHud(game: Game, floorLabel: string) {
  const setText = (id: string, value: string) => {
    if (el(id).textContent !== value) el(id).textContent = value;
  };
  setText("girar-piso", floorLabel.replace(/\s+\/\s+/, " · "));
  setText("piso-movil", el("girar-piso").textContent!);
  setText("puntos-movil", String(game.score).padStart(6, "0"));
  setText("pem-n", String(game.emp));
  pem.disabled = game.emp === 0;
  salto.style.setProperty("--cd", String(Math.min(1, Math.max(0, game.blinkCD) / game.blinkCooldown)));
  salto.querySelector("small")!.hidden = !game.shots.some((shot) => shot.type === "disc");
  const near = (x: number, y: number, radius: number) => Math.hypot(game.p.x - x, game.p.y - y) < radius;
  const { room } = game;
  usar.classList.toggle("is-ready",
    !!game.nearbyChest || game.nearNullwallTerminal || game.nearRipperdoc ||
      room.type === "boss" && room.clear && near(W / 2, H / 2, CHEST_TUNING.interactRadius),
  );
  // Prompt 24: three slots on touch too: 1 Arma (tap = next weapon, swipe = cycle), 2 PEM, 3 Power-up.
  const tray = el("wstrip-tray");
  const { level, mod } = game.weaponUpgrade(game.weapon);
  const inventory = [game.weapon, level, mod, game.inventory.join("."), game.emp, game.powerup ?? "-"].join(":");
  if (tray.dataset.inventory !== inventory) {
    tray.dataset.inventory = inventory;
    const name = weapons[game.weapon];
    const upgrade = game.weaponUpgrade(game.weapon);
    const next = (game.inventory.indexOf(game.weapon) + 1) % game.inventory.length;
    const pu = game.powerup ? POWERUPS[game.powerup] : undefined;
    tray.innerHTML =
      `<button type="button" class="wslot is-active" data-slot="${next}" aria-label="1: ${name}, Mk ${upgrade.level}. Toca para cambiar de arma"><kbd>1</kbd>${itemIcon(name)}${weaponUpgradePips(upgrade)}</button>` +
      `<button type="button" class="wpow wpow--pem${game.emp ? "" : " is-empty"}" data-juego="pem" aria-label="2: PEM, ${game.emp} cargas"><kbd>2</kbd><b>PEM</b><em>×${game.emp}</em></button>` +
      `<button type="button" class="wpow wpow--pu${pu ? "" : " is-empty"}" data-juego="powerup" aria-label="3: ${pu ? pu.name + ", " + pu.desc : "Sin power-up"}"${pu ? ` style="--pu:${pu.color}"` : ""}><kbd>3</kbd><b>${pu ? pu.short : "Vacío"}</b></button>`;
  }
  const name = weapons[game.weapon];
  if (name !== toastWeapon) {
    toastWeapon = name;
    weaponToastTime = 1.6;
    setText("wstrip-name", name);
  }
  const tutorial = game.room.type === "start" && game.level === 1;
  el("wstrip-name").hidden = weaponToastTime <= 0;
  el("tutorial-puerta").hidden = !tutorial;
  el("mensajes-movil").hidden = !tutorial && weaponToastTime <= 0;
  tray.querySelectorAll(".wslot").forEach((button) => {
    const active = true;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}
function remember() {
  if (!g) return;
  best = Math.max(best, g.level);
  record = Math.max(record, g.score);
  save("floor", String(best));
  save("score", String(record));
}
// Audit: while a window is open, everything behind it is inert, so Tab stays inside the window.
const behindModal = () => document.querySelectorAll<HTMLElement>(
  "main > header, main > footer, #title, #estadisticas, #mouse-actions, #frame > .rail, #desktop-minimap, #mandos");
function setBehindInert(on: boolean) {
  behindModal().forEach((node) => { node.inert = on; });
}
function close() {
  setBehindInert(false);
  const restoreFocus = panel === "arsenal" || panel === "shop" || panel === "lore" || panel === "mapa";
  lore?.dispose();
  lore = undefined;
  if (shop) {
    shop.dispose();
    shop = undefined;
    if (g) ripperdocGoodbye(g);
  }
  panel = "";
  el("modal").hidden = true;
  mode = g ? "play" : "title";
  updateInstallHint();
  if (restoreFocus) canvas.focus({ preventScroll: true });
  clock.reset();
}
let largeMode = readLargeMode(coarse.matches);
function updateDisplay() {
  syncDesktopLayout(largeMode, fullscreen.active, coarse.matches);
  const button = el("desktop-fullscreen");
  button.hidden = coarse.matches;
  button.setAttribute("aria-pressed", String(fullscreen.active));
  const label = button.querySelector(".fs-label"), icon = button.querySelector(".fs-ico");
  if (label) label.textContent = fullscreen.active ? "Salir" : "Pantalla completa";
  if (icon) icon.textContent = fullscreen.active ? "✕" : "⛶";
  button.setAttribute("aria-label", fullscreen.active ? "Salir de pantalla completa" : "Pantalla completa");
  const large = el("desktop-large");
  large.hidden = coarse.matches;
  large.setAttribute("aria-pressed", String(largeMode || fullscreen.active));
  resizeCanvas();
}
function toggleLargeMode() {
  largeMode = !largeMode;
  writeLargeMode(largeMode);
  updateDisplay();
  if (panel === "settings") dialog("settings");
}
const fullscreen = createFullscreenController({
  onChange(_active, externalExit) {
    updateDisplay();
    if (externalExit && mode === "play") dialog("settings");
    else if (panel === "settings") dialog("settings");
  },
  onError(message) { if (g) g.msg(message); },
});
el("desktop-fullscreen").onclick = () => { void fullscreen.toggle(); };
el("desktop-large").onclick = () => { toggleLargeMode(); canvas.focus({ preventScroll: true }); };
const tutorial = createTutorial(document.body, () => autoAim);
let startingDifficulty: Difficulty = readDifficulty();
let forceTutorial = false;
function start() {
  if (coarse.matches && !standalone.matches && !appleNavigator.standalone) void fullscreen.enter(true);
  synth.start();
  hideStickHints();
  toastWeapon = "";
  chestHintSeen = false;
  chestHintUntil = 0;
  g = new Game(progression, startingFloor, startingWeapon, startingDifficulty);
  resetAutoAim();
  seguir = false;
  g.tactile = coarse.matches;
  g.discRecycle = coarse.matches && aimAssist;
  // Prompt 22: the tutorial runs on the first run, or when asked for from the title or pause menu.
  if (forceTutorial || !tutorialDone()) tutorial.begin(g, coarse.matches);
  else tutorial.attach(g, coarse.matches);
  forceTutorial = false;
  close();
  document.body.classList.add("playing");
  el("title").hidden = true;
  held.clear();
  fire = false;
  remember();
  hud();
  canvas.focus({ preventScroll: true });
  syncTouchLayout();
}
const btn = (action: string, s: string, primary = false) =>
  '<button data-action="' +
  action +
  '" class="' +
  (primary ? "primary" : "") +
  '">' +
  s +
  "</button>";
function controlsReference() {
  const row = (keys: readonly string[], description: string, style = "") =>
    `<div class="row ${style}"><div class="row-keys">${keys.map((key) => `<kbd>${key}</kbd>`).join("")}</div><span>${description}</span></div>`;
  if (control === "tactil") return [
    ["Mando izquierdo", "Arrastra para moverte"],
    ["Mando derecho", "Apunta y dispara solo; arrastra para apuntar a mano"],
    ["Salto", "Esquivar o ir al disco"],
    ["PEM", "Limpiar proyectiles"],
    ["Inv.", "Inventario"],
    ["Usar", "Abrir, comprar o subir"],
  ].map(([key, description]) => row([key], description)).join("");

  const grouped = new Map<string, string[]>();
  for (const action of Object.keys(KEY_BINDINGS) as KeyAction[]) {
    const { description } = KEY_BINDINGS[action];
    const keys = [...(grouped.get(description) ?? []), ...bindingLabels(action)];
    grouped.set(description, keys);
  }
  const keyboard = Array.from(grouped, ([description, keys]) => row(keys, description, "keyboard-reference")).join("");
  const pointer = Object.entries(POINTER_BINDINGS).filter(([action]) => action !== "follow" || control === "raton");
  return keyboard + pointer.map(([, { label, description }]) => row([label], description)).join("");
}
function home() {
  tutorial.stop();
  g = undefined;
  close();
  el("title").hidden = false;
  document.body.classList.remove("playing");
  if (coarse.matches) void fullscreen.exit();
  syncTouchLayout();
  hud();
}
function terminal() {
  const unlocks = progression.unlocks;
  const item = (id: string, label: string, cost: number, bought: boolean) =>
    `<button type="button" data-action="unlock-${id}" ${bought || progression.fragments < cost ? "disabled" : ""}>
      <span>${label}</span><b>${bought ? "DESBLOQUEADO" : cost + " ◆"}</b></button>`;
  return `<h2>TERMINAL</h2><p class="terminal-balance">${progression.fragments} ◆ FRAGMENTOS</p>
    <div class="terminal-grid">
      ${weapons.map((name, index) => item("weapon-" + index, name, PROGRESSION.weaponUnlock, unlocks.weapons.includes(index))).join("")}
      ${implants.slice(IMPLANT.siphon).map((name, index) => {
        const id = index + IMPLANT.siphon;
        if (id === IMPLANT.nullwall) return ""; // Prompt 32: chest/vault legendary, not sold here.
        return item("implant-" + id, name, PROGRESSION.implantUnlock, unlocks.implants.includes(id));
      }).join("")}
      ${item("credits", "+10 CR iniciales", PROGRESSION.startingCreditsCost, unlocks.credits)}
      ${item("reroll", "1 reroll gratis por piso", PROGRESSION.rerollCost, unlocks.reroll)}
      ${item("heart", "+1 corazón máximo", PROGRESSION.heartCost, unlocks.heart)}
    </div>
    <div class="progression-actions">${btn("vestidor", "Vestidor", true)}</div>`;
}
function unlock(id: string) {
  const u = progression.unlocks;
  const [kind, raw] = id.split("-");
  const index = Number(raw);
  if (kind === "weapon" || kind === "implant") {
    const pool = kind === "weapon" ? u.weapons : u.implants;
    const limit = kind === "weapon" ? weapons.length : implants.length;
    const cost = kind === "weapon" ? PROGRESSION.weaponUnlock : PROGRESSION.implantUnlock;
    if (!Number.isInteger(index) || index < 0 || index >= limit || pool.includes(index) || progression.fragments < cost) return;
    pool.push(index);
    progression.fragments -= cost;
  } else {
    if (kind !== "credits" && kind !== "reroll" && kind !== "heart") return;
    const cost = { credits: PROGRESSION.startingCreditsCost, reroll: PROGRESSION.rerollCost, heart: PROGRESSION.heartCost }[kind];
    if (u[kind] || progression.fragments < cost) return;
    progression.fragments -= cost;
    u[kind] = true;
  }
  writeSave(progression);
  synth.play("pickup");
  dialog("terminal");
}
function shopPurchase(game: Game, item: ShopId, choice?: string | number) {
  if (item === "upgrade") {
    const { level } = game.weaponUpgrade();
    if (level === 3) return { status: "unavailable" } as const;
    if (game.credits < shopUpgradePrice(level === 1 ? 2 : 3, game.level))
      return { status: "insufficient" } as const;
    const options = game.weaponModOptions();
    const mod = options.find((option) => option.id === choice);
    if (level === 2 && !mod) return {
      status: "choice", title: "Elige un mod Mk III",
      options: options.map((option) => ({ id: option.id, name: option.name, detail: option.stats })),
    } as const;
    return { status: game.buyWeaponUpgrade(mod?.id) ? "ok" : "unavailable" } as const;
  }
  if (item === "stash" || item === "backup") {
    const price = item === "stash" ? shopStashPrice() : shopBackupPrice(game.level);
    if (game.credits < price) return { status: "insufficient" } as const;
    const bought = item === "stash" ? game.buyStash() : game.buyBackup();
    return { status: bought ? "ok" : "unavailable" } as const;
  }
  const index = Number(item.slice("stock:".length));
  const name = game.stock[index];
  if (!name) return { status: "unavailable" } as const;
  if (game.credits < shopStockPrice(name, game.level)) return { status: "insufficient" } as const;
  const weapon = weapons.indexOf(name);
  if (weapon >= 0 && game.inventory.length >= 3 && typeof choice !== "number") return {
    status: "choice", title: "Elige el arma que quieres sustituir",
    options: game.inventory.map((id) => ({ id, name: weapons[id] })),
  } as const;
  return { status: game.buyStock(index, typeof choice === "number" ? choice : undefined) ? "ok" : "unavailable" } as const;
}
// Prompt 33: the pause family of menus is one window with numbered tabs.
let settingsTab: "partida" | "ajustes" = "partida";
let tabJump = false;
function menuTabs(): [string, string][] {
  return [...(g ? [["partida", "Partida"] as [string, string]] : []), ["ajustes", "Ajustes"], ["cuenta", "Cuenta"], ["controls", "Controles"]];
}
function openTab(id: string) {
  if (id === "partida" || id === "ajustes") { settingsTab = id; tabJump = true; dialog("settings"); }
  else dialog(id);
}
function dialog(type: string, log?: LoreLog) {
  // Opening the pause menu fresh always lands on tab 1.
  if (type === "settings" && panel !== "settings" && !tabJump) settingsTab = "partida";
  tabJump = false;
  setBehindInert(true);
  lore?.dispose();
  lore = undefined;
  hideWeaponSelector();
  limpiarEntrada();
  panel = type;
  updateInstallHint();
  fire = false;
  held.clear();
  if (g && mode === "play") mode = "pause";
  if (type === "lore" && log) {
    lore = openLore(el("modal"), log, close);
    return;
  }
  let text = "";
  if (type === "terminal") text = terminal();
  if (type === "cuenta") text = accountPanel();
  if (type === "vestidor") {
    openVestidor(el("modal"), progression, () => writeSave(progression), () => dialog("terminal"));
    return;
  }
  if (type === "shop" && g) {
    const game = g;
    shop = openRipperdoc(el("modal"), {
      state: () => ({ ...game, mk: game.weaponUpgrade().level }),
      buy: (id, choice) => shopPurchase(game, id, choice),
      reroll: () => game.rerollShop(),
      close,
      sound: () => {
        game.sound = game.sound.filter((key) => key !== "pickup");
        synth.play("pickup");
        hud();
      },
    }, ripperdocGreeting(game));
    return;
  }
  if (type === "run-start") {
    const options = (ids: number[], title: (id: number) => string, selected: number) =>
      ids.map((id) => `<option value="${id}" ${id === selected ? "selected" : ""}>${title(id)}</option>`).join("");
    text = `<h2>INICIAR INCURSIÓN</h2>
      <label class="selector">Elevador <select id="start-floor">${options(progression.checkpoints,
        (id) => id === 1 ? "Piso 1" : `Piso ${id} · ${(id - 1) * PROGRESSION.checkpointCredits} CR · puntos ×0.5`,
        startingFloor)}</select></label>
      <label class="selector">Arma <select id="start-weapon">${options(progression.unlocks.weapons, (id) => weapons[id], startingWeapon)}</select></label>
      <label class="selector">Dificultad <select id="start-difficulty">${(Object.keys(DIFFICULTY) as Difficulty[]).map((d) =>
        `<option value="${d}" ${d === startingDifficulty ? "selected" : ""}>${DIFFICULTY[d].label}</option>`).join("")}</select></label>
      <p class="difficulty-note">${DIFFICULTY[startingDifficulty].note}</p>
      <div class="progression-actions">${btn("launch", `Jugar ${keyCaps("interact")}`, true)}</div>`;
  }
  if (type === "victory" && g) {
    const elapsed = Math.floor(g.runTime);
    const time = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    text = `<h2>ROOT // KERNEL CAÍDO</h2>
      <p class="victory-kicker">VICTORIA · PISO ${g.level}</p>
      <div class="victory-stats">
        <div><b>${time}</b><span>TIEMPO</span></div>
        <div><b>${g.kills}</b><span>BAJAS</span></div>
        <div><b>+${g.runFragments}</b><span>FRAGMENTOS</span></div>
      </div>
      ${g.cosmeticToastTime > 0 ? `<p class="victory-kicker">${g.cosmeticToast}</p>` : ""}
      <div class="progression-actions">${btn("next", `Modo sin fin ${keyCaps("interact")}`, true)}${btn("victory-terminal", "Terminal")}</div>`;
  }
  // Prompt 36: endless mode. After the kernel falls, every floor starts by choosing one of three
  // modifiers: each makes the run harder and raises the score multiplier. They stack.
  if (type === "endless-pick" && g) {
    const active = activeModifiers(g.endlessState);
    text = `<h2>MODO SIN FIN · ELIGE UN MODIFICADOR</h2>
      <p class="run-meta">Piso ${g.level + 1} · cada uno sube la dificultad y tus puntos. Se acumulan.</p>
      <div class="endless-cards">${g.prepareEndlessOffer().map((m, i) => {
        const d = describeModifier(m, g!.endlessState);
        return `<button type="button" class="endless-card" data-action="endless-${m.id}"><kbd>${i + 1}</kbd><small>${d.stackLabel}</small><b>${d.title}</b><span>${d.line}</span><em>${d.scoreLabel}</em></button>`;
      }).join("")}</div>
      ${active.length ? `<p class="endless-active">Activos · ${active.map((a) => a.modifier.name + (a.stacks > 1 ? " ×" + a.stacks : "")).join(" · ")}</p>` : ""}`;
  }
  if (type === "arsenal" && g) {
    const modal = el("modal");
    modal.innerHTML = arsenalDialog(g, coarse.matches);
    const card = modal.querySelector<HTMLElement>(".card--arsenal")!;
    if (g.pendingWeapon !== null) bindSwapPreview(card, coarse.matches);
    modal.hidden = false;
    card.focus({ preventScroll: true });
    return;
  }
  if (type === "controls") {
    text = "<h2>CONTROLES</h2>" + controlsReference();
  }
  // Prompt 37: full floor map (M / "Mapa" button / tap on the minimap).
  if (type === "mapa" && g) text = fullMapHtml(g);
  if (type === "settings" && (!g || settingsTab === "ajustes"))
    text =
      "<h2>AJUSTES</h2>" +
      (coarse.matches ? "" : '<label class="selector">Controles <select id="control-mode">' +
      Object.entries(nombres)
        .filter(([key]) => key !== "tactil")
        .map(([key, name]) => '<option value="' + key + '"' + (key === control ? " selected" : "") + ">" + name + "</option>")
        .join("") +
      "</select></label>") +
      (coarse.matches
        ? `<label class="selector"><input type="checkbox" id="aim-assist" ${aimAssist ? "checked" : ""}> Apuntado asistido</label>` +
          `<label class="selector"><input type="checkbox" id="auto-aim" ${autoAim ? "checked" : ""}> Disparo automático</label>`
        : `<label class="selector"><input type="checkbox" id="desk-assist" ${deskAssist ? "checked" : ""}> Apuntado asistido</label>` +
          `<label class="selector"><input type="checkbox" id="large-mode" ${largeMode ? "checked" : ""}> Modo grande ${keyCaps("largeMode")}</label>` +
          `<label class="selector key-settings"><input type="checkbox" id="show-keys" ${progression.settings.showKeys ? "checked" : ""}> Mostrar teclas</label>`) +
      `<label class="selector"><input type="checkbox" id="tips" ${tipsEnabled() ? "checked" : ""}> Consejos de juego</label>` +
      '<div class="menu-grid">' +
      btn("mute", synth.muted ? "Activar sonido" : "Silenciar sonido") +
      btn("crt", crt ? "Desactivar efecto CRT" : "Activar efecto CRT") +
      (coarse.matches
        // On touch, offer a way back to fullscreen if the system dropped it mid-run.
        ? (!standalone.matches && !appleNavigator.standalone && (document.documentElement.requestFullscreen || (document.documentElement as HTMLElement & { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen)
          ? btn("fullscreen", fullscreen.active ? "✕ Salir de pantalla completa" : "⛶ Pantalla completa") : "")
        : btn("fullscreen", `${fullscreen.active ? "✕ Salir de pantalla completa" : "⛶ Pantalla completa"} ${keyCaps("fullscreen")}`)) +
      "</div>";
  else if (type === "settings" && g)
    text =
      "<h2>PARTIDA EN PAUSA</h2>" +
      `<p class="run-meta">Piso ${g.level} · Dificultad ${DIFFICULTY[g.difficulty].label} · Puntos ${g.score}</p>` +
      runStatusHtml(g) +
      "<p>Implantes · " + ([...g.mods].map((i) => implants[i]).join(", ") || "Ninguno instalado") + "</p>" +
      btn("back", `Reanudar partida ${keyCaps("pause")}`, true) +
      '<div class="menu-grid">' + btn("tutorial", "Repetir tutorial") + btn("home", "Salir al menú principal") + "</div>";
  if (type === "dead" || type === "clear") {
    const won = type === "clear";
    text =
      "<h2>" +
      (won ? "PISO SUPERADO" : "SEÑAL PERDIDA") +
      "</h2><p>Piso " +
      g!.level +
      " &nbsp; / &nbsp; Puntos " +
      g!.score +
      "</p>" +
      (!won && g!.canRevive ? btn("revive", `Revivir · ${PROGRESSION.reviveCost} fragmentos ${keyCaps("interact")}`, true) : "") +
      (won ? btn("next", `Avanzar al siguiente piso ${keyCaps("interact")}`, true) : "") +
      btn("restart", `Reiniciar ${keyCaps("restart")}`, !won && !g!.canRevive) +
      btn("home", "Menú principal");
  }
  // Audit: re-rendering the same panel keeps what was typed and where the focus was.
  const samePanel = !el("modal").hidden && el("modal").querySelector(".card--" + type);
  const typed = samePanel ? Array.from(el("modal").querySelectorAll<HTMLInputElement>("input[id]:not([type=checkbox])")).map((i) => [i.id, i.value] as const) : [];
  const active = samePanel ? document.activeElement as HTMLElement | null : null;
  const focusKey = active?.id ? "#" + active.id : active?.dataset?.action ? `[data-action="${active.dataset.action}"]` : "";
  // Prompt 33: every menu has a top bar with its title (or numbered tabs for the pause family)
  // and an X to close it. On touch the card fills the screen.
  const title = /<h2>(.*?)<\/h2>/.exec(text)?.[1] ?? "";
  const body = text.replace(/<h2>.*?<\/h2>/, "");
  const tabs = menuTabs();
  const current = type === "settings" ? (g && settingsTab === "partida" ? "partida" : "ajustes") : type;
  const inFamily = tabs.some(([id]) => id === current);
  const closable = inFamily || type === "terminal" || type === "run-start" || type === "mapa" || type === "endless-pick";
  const bar = inFamily
    ? '<nav class="card-tabs" aria-label="Menús">' + tabs.map(([id, label], i) =>
        `<button type="button" class="card-tab${id === current ? " is-on" : ""}" data-action="tab-${id}" aria-current="${id === current ? "page" : "false"}"><b>${i + 1}</b>${label}</button>`).join("") + "</nav>"
    : `<h2 id="titulo-dialogo">${title}</h2>`;
  el("modal").innerHTML =
    '<div class="card card--' + type + ' has-bar" role="dialog" aria-modal="true" ' +
    (inFamily ? `aria-label="${title}"` : 'aria-labelledby="titulo-dialogo"') + ">" +
    '<header class="card-bar">' + bar +
    (closable ? '<button type="button" class="card-x" data-action="back" aria-label="Cerrar" title="Cerrar (Esc)">✕</button>' : "") +
    '</header><div class="card-body">' + body + "</div></div>";
  el("modal").hidden = false;
  if (type === "mapa" && g) paintFullMap(el("modal"), g);
  for (const [id, value] of typed) { const input = el("modal").querySelector<HTMLInputElement>("#" + id); if (input) input.value = value; }
  ((focusKey ? el("modal").querySelector<HTMLElement>(focusKey) : null) ??
    (type === "cuenta" ? el("modal").querySelector<HTMLElement>("#acc-email") : null) ??
    el("modal").querySelector<HTMLElement>(".card-body button.primary") ??
    el("modal").querySelector<HTMLElement>(".card-tab.is-on, .card-body button, .card-x"))?.focus({ preventScroll: true });
}
el("modal").onchange = (e) => {
  if (e.target instanceof HTMLInputElement && e.target.id === "show-keys") {
    progression.settings.showKeys = e.target.checked;
    writeSave(progression);
    syncKeyHints();
    return;
  }
  const selector = e.target as HTMLSelectElement;
  if (selector.id === "start-floor") startingFloor = Number(selector.value);
  if (selector.id === "start-difficulty") { startingDifficulty = selector.value as Difficulty; writeDifficulty(startingDifficulty); const note = el("modal").querySelector(".difficulty-note"); if (note) note.textContent = DIFFICULTY[startingDifficulty].note; }
  if (selector.id === "start-weapon") startingWeapon = Number(selector.value);
  if (selector.id === "large-mode") { toggleLargeMode(); return; }
  if (selector.id === "tips") { setTipsEnabled(!tipsEnabled()); return; }
  if (selector.id === "desk-assist") { deskAssist = !deskAssist; try { localStorage.setItem("kernel-aim-assist-desktop", deskAssist ? "on" : "off"); } catch {} syncAssistFlags(); return; }
  if (selector.id === "aim-assist") { aimAssist = !aimAssist; writeAimAssist(aimAssist); syncAssistFlags(); return; }
  if (selector.id === "auto-aim") { autoAim = !autoAim; writeAutoAim(autoAim); document.body.classList.toggle("auto-aim", autoAim); syncAssistFlags(); return; }
  if (selector.id !== "control-mode") return;
  if (selector.value !== "teclado" && selector.value !== "raton") return;
  control = desktopControl = selector.value;
  limpiarEntrada();
  save("control", control);
  mostrarControl();
};
// Floor event + endless modifiers, shown in the pause menu (the full map shows them too).
function runStatusHtml(game: Game) {
  const event = game.floorEvent ? describeEvent(game.floorEvent) : null;
  const active = activeModifiers(game.endlessState);
  return (event ? `<p class="run-event"><b>${event.title}</b> ${event.line}</p>` : "") +
    (active.length ? `<p class="endless-active">Sin fin · ${active.map((a) => a.modifier.name + (a.stacks > 1 ? " ×" + a.stacks : "")).join(" · ")} · puntos ×${endlessScoreMultiplier(game.endlessState).toFixed(2)}</p>` : "");
}
function back() {
  if (g) g.pendingWeapon = null;
  if (panel === "vestidor") dialog("terminal");
  else if (panel === "endless-pick") dialog(mode);
  else close();
}
el("modal").onclick = (e) => {
  let action = (e.target as HTMLElement).closest("button")?.dataset.action;
  if (g && panel === "arsenal" && g.pendingWeapon === null && action) {
    if (action.startsWith("guardar-")) {
      g.storeItem([...weapons, ...implants][Number(action.slice(8))]);
      dialog("arsenal");
      hud();
      return;
    }
    if (action.startsWith("retirar-")) {
      g.retrieveItem(Number(action.slice(8)));
      dialog("arsenal");
      hud();
      return;
    }
  }
  if (action?.startsWith("slot-") && g) {
    const w = Number(action.slice(5));
    if (g.inventory.includes(w)) {
      if (g.pendingWeapon === null) g.weapon = w;
    }
    close();
    hud();
    return;
  }
  if (action === "back") back();
  if (action === "vestidor") dialog("vestidor");
  if (action === "controls") dialog("controls");
  if (action === "mute") mute();
  if (action === "fullscreen") void fullscreen.toggle();
  if (action === "crt") {
    crt = !crt;
    save("crt", crt ? "on" : "off");
    toggles();
    dialog("settings");
  }
  if (action?.startsWith("unlock-")) unlock(action.slice(7));
  if (action === "restart" || action === "launch") start();
  if (action === "revive" && g?.reviveWithFragments()) close();
  if (action === "next" && g!.needsEndlessPick) return dialog("endless-pick");
  if (action?.startsWith("endless-") && g) {
    if (!g.chooseEndless(action.slice(8))) return;
    action = "next";
  }
  if (action === "next") {
    g!.next();
    remember();
    close();
  }
  if (action === "home") home();
  if (action === "cuenta") return dialog("cuenta");
  if (action?.startsWith("tab-")) return openTab(action.slice(4));
  if (action?.startsWith("acc-")) return void accountAction(action);
  if (action === "tutorial" && g) { close(); tutorial.resetTips(); tutorial.begin(g, coarse.matches); }
  if (action === "victory-terminal") {
    home();
    dialog("terminal");
  }
};
el("arsenal").onclick = () => {
  if (mode === "play") dialog("arsenal");
};
function interact(fromPrompt = false) {
  if (!g || mode !== "play") return;
  if (coarse.matches && !fromPrompt && g.nearRipperdoc) return dialog("shop");
  const result = g.interact(fromPrompt || !coarse.matches);
  if (result === "shop") dialog("shop");
  else if (result) {
    const pickup = g.sound.lastIndexOf("pickup");
    if (pickup >= 0) { g.sound.splice(pickup, 1); synth.play("pickup"); }
    dialog("lore", result);
  }
}
// Prompt 37: the minimap is always on; M, the "Mapa" button or a tap on the minimap (touch)
// opens the full floor map, which pauses like any other dialog. M or Esc closes it.
function toggleFullMap() {
  if (panel === "mapa") return close();
  if (mode === "play" && g && g.state === "play" && !panel) dialog("mapa");
}
// Keep the canvas minimap clear of the HTML buttons that share its corner.
function placeMinimap() {
  const rect = canvas.getBoundingClientRect();
  const box = (coarse.matches ? document.getElementById("pausa-movil") : el("desktop-minimap"))?.getBoundingClientRect();
  MINIMAP_AVOID.leftOf = Infinity; MINIMAP_AVOID.below = 0;
  if (!box || !box.width || !rect.width) return;
  const a = pointInArena(box.left, box.bottom, rect);
  if (coarse.matches) { if (a.y > 14) MINIMAP_AVOID.leftOf = a.x; } else MINIMAP_AVOID.below = a.y;
}
window.addEventListener("resize", placeMinimap);
el("desktop-minimap").onclick = () => toggleFullMap();
canvas.addEventListener("pointerdown", (e) => {
  if (!coarse.matches || mode !== "play" || !g || g.state !== "play" || panel) return;
  const p = pointInArena(e.clientX, e.clientY, canvas.getBoundingClientRect()), m = MINIMAP_LAYOUT, slop = 10;
  if (p.x < m.left - slop || p.x > m.right + slop || p.y < m.top - slop || p.y > m.bottom + slop) return;
  e.preventDefault();
  e.stopPropagation();
  dialog("mapa");
});
window.addEventListener("resize", () => { if (panel === "mapa" && g) paintFullMap(el("modal"), g); });
el("desktop-salto").onclick = () => juego("salto");
el("controls").onclick = () => dialog("controls");
el("audio").onclick = () => { mute(); if (mode === "play") canvas.focus({ preventScroll: true }); };
el("settings").onclick = () => {
  if (mode === "dead" || mode === "clear" || mode === "victory") return;
  if (shop) return close();
  if (panel === "arsenal" && g) g.pendingWeapon = null;
  if (panel === "settings") close();
  else dialog("settings");
};
el("pausa-movil").onclick = el("settings").onclick;
el("start").onclick = () => dialog("run-start");
el("tutorial-start").onclick = () => { forceTutorial = true; startingFloor = 1; start(); };
el("terminal").onclick = () => dialog("terminal");
el("account").onclick = () => dialog("cuenta");
const markPointerInput = (e: PointerEvent) => {
  if (e.pointerType === "mouse") markInput("keyboard-mouse");
  else if (e.pointerType === "touch" || e.pointerType === "pen") markInput("touch");
};
window.addEventListener("pointerdown", markPointerInput, { capture: true, passive: true });
window.addEventListener("pointermove", markPointerInput, { capture: true, passive: true });
window.addEventListener("keydown", (e) => {
  // Prompt 29: typing in a form field (account email / password) never triggers game keys.
  if ((e.target as HTMLElement | null)?.closest?.("input:not([type=checkbox]), textarea, select")) {
    if (e.key === "Enter" && panel === "cuenta" && !e.repeat) {
      e.preventDefault();
      el("modal").querySelector<HTMLButtonElement>("button.primary[data-action^='acc-']")?.click();
    }
    if (e.key !== "Escape") return;
  }
  markInput("keyboard-mouse");
  // Prompt 33: number keys switch menu tabs while the tabbed menu is open.
  if (!e.repeat && (panel === "settings" || panel === "cuenta" || panel === "controls") && /^Digit[1-9]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const tab = menuTabs()[Number(e.code.slice(5)) - 1];
    if (tab) { e.preventDefault(); return openTab(tab[0]); }
  }
  if (!e.repeat) {
    const until = performance.now() + 300;
    for (const id of pressedBindingIds(e)) pressedKeys.set(id, until);
  }
  if (g && coarse.matches && portrait.matches) return;
  if (!coarse.matches && fullscreen.handleKeydown(e)) return;
  if (lore?.keydown(e)) return;
  if (!coarse.matches && matchesBinding("largeMode", e)) {
    if (!e.repeat) toggleLargeMode();
    return;
  }
  if (shop?.keydown(e)) return;
  if (panel === "endless-pick" && !e.repeat) {
    const pick = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    const card = pick && el("modal").querySelectorAll<HTMLButtonElement>(".endless-card")[Number(pick[1]) - 1];
    if (card) { e.preventDefault(); return card.click(); }
    if (e.code === "Escape") { e.preventDefault(); return back(); }
  }
  if (panel === "arsenal") {
    const card = el("modal").querySelector<HTMLElement>(".card--arsenal");
    if (card && inventoryKeydown(card, e)) return;
  }
  const bound = (action: KeyAction) => matchesBinding(action, e);
  const inventoryKey = bound("inventory");
  if (mode === "play" && (inventoryKey || bound("blink") || MOVEMENT_ACTIONS.some(bound))) e.preventDefault();
  if (!e.repeat) {
    if (bound("interact") && panel) {
      const action = panel === "run-start" ? "launch" : panel === "dead" ? "revive" :
        panel === "clear" || panel === "victory" ? "next" : undefined;
      const button = action && el("modal").querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
      if (button) {
        e.preventDefault();
        return button.click();
      }
    }
    if (bound("restart") && (mode === "dead" || mode === "clear") && panel !== "endless-pick") return start();
    if (bound("pause") && mode !== "dead" && mode !== "clear" && mode !== "victory") {
      if (panel) back();
      else dialog("settings");
      return;
    }
    if (bound("controls") && !panel && (mode === "title" || mode === "play")) return dialog("controls");
    if (bound("controls") && (panel === "settings" || panel === "cuenta")) return openTab("controls");
    if (bound("minimap") && panel === "mapa") { e.preventDefault(); return close(); }
  }
  if (mode !== "play" || !g) return;
  if (stickHintTime > 0) hideStickHints();
  if (MOVEMENT_ACTIONS.some(bound)) held.add(e.code);
  if (e.repeat) return;
  if (bound("blink")) g.blink(input());
  if (bound("emp")) g.pulse();
  if (bound("interact")) interact();
  if (bound("weaponPrevious")) cycleWeapon(-1);
  if (bound("weaponNext")) cycleWeapon(1);
  if (inventoryKey) dialog("arsenal");
  if (bound("minimap") && g.state === "play") dialog("mapa");
  // Prompt 24: 1 = weapon (cycles), 2 = PEM (emp binding), 3 = power-up.
  if (WEAPON_SLOT_ACTIONS.some(bound)) cycleWeapon(1);
  if (bound("powerup")) { if (!g.usePowerup()) g.msg("RANURA 3 VACÍA"); hud(); }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => {
  if (mode === "play") dialog("settings");
});
function aim(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  const point = pointInArena(e.clientX, e.clientY, r);
  px = point.x;
  py = point.y;
}
canvas.tabIndex = -1;
canvas.onpointermove = (e) => {
  if (mode === "play" && e.pointerType !== "touch" && control !== "tactil") {
    aim(e);
    seguir = true;
  }
};
canvas.onpointerleave = () => {
  seguir = false;
};

canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (mode !== "play" || !g) return;
  if (e.pointerType === "touch" || control === "tactil") return;
  seguir = true;
  aim(e);
  { const point = deskAim(g); g.aim = Math.atan2(point.y - g.p.y, point.x - g.p.x); }
  if (e.button === POINTER_BINDINGS.fire.button) {
    fire = true;
    g.pressFire();
  }
  if (e.button === POINTER_BINDINGS.blink.button) g.blink(input());
  canvas.focus();
};
window.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch") fire = !!(e.buttons & POINTER_BINDINGS.fire.mask);
});
window.addEventListener("pointercancel", (e) => {
  if (e.pointerType !== "touch") {
    fire = false;
    seguir = false;
    g?.cancelChargedShot();
  }
});
for (const [id, vector] of [
  ["mover", movimiento],
  ["apuntar", disparo],
] as const) {
  const pad = el(id),
    knob = pad.querySelector("i")!,
    zone = id === "mover" ? pad.parentElement! : pad;
  let pointer: number | null = null;
  const reset = () => {
    const previous = pointer;
    pointer = null;
    if (id === "apuntar") { aimHeld = false; origin = null; }
    if (previous !== null && zone.hasPointerCapture(previous)) zone.releasePointerCapture(previous);
    vector.x = vector.y = 0;
    knob.style.transform = "";
    pad.style.left = pad.style.top = pad.style.bottom = "";
  };
  liberar.push(reset);
  // Prompt 30: the aim pad measures the drag from where the thumb first touched, not from the pad
  // centre. Otherwise the landing spot alone (most touches land >24 px off centre) counted as a
  // direction and switched the assisted target the moment you touched the pad.
  let origin: { x: number; y: number } | null = null;
  const update = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    const x = origin ? e.clientX - origin.x : e.clientX - r.left - r.width / 2,
      y = origin ? e.clientY - origin.y : e.clientY - r.top - r.height / 2,
      d = Math.hypot(x, y);
    // Prompt 28: the aim pad has a dead zone. A thumb rarely lands dead centre; a small offset used
    // to count as "aim that way" and pulled the shot off the assisted target. Inside ~24 px it is a
    // plain hold (fire at the nearest enemy); only a real drag picks a direction.
    const dead = id === "apuntar" ? 24 : 5;
    vector.x = d > dead ? x / d : 0;
    vector.y = d > dead ? y / d : 0;
    knob.style.transform =
      "translate(" +
      vector.x * Math.min(40, d) +
      "px," +
      vector.y * Math.min(40, d) +
      "px)";
  };
  zone.onpointerdown = (e) => {
    if (!coarse.matches || e.pointerType !== "touch" || mode !== "play" || pointer !== null) return;
    e.preventDefault();
    if (id === "apuntar") {
      aimHeld = true;
      origin = { x: e.clientX, y: e.clientY };
    }
    if (id === "mover" && !(e.target instanceof Node && pad.contains(e.target))) {
      const r = zone.getBoundingClientRect(), size = pad.offsetWidth;
      const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
      const left = parseFloat(getComputedStyle(pad).left) - 14;
      const bottom = parseFloat(getComputedStyle(pad).bottom) - 20;
      const top = Math.max(0, parseFloat(getComputedStyle(el("pausa-movil")).top) - r.top);
      const trayLeft = el("wstrip-tray").getBoundingClientRect().left;
      const right = Math.min(r.width - size / 2, trayLeft - r.left - size - 12);
      pad.style.left = `${clamp(e.clientX - r.left - size / 2, left, right)}px`;
      pad.style.top = `${clamp(e.clientY - r.top - size / 2, top, r.height - bottom - size - 18)}px`;
      pad.style.bottom = "auto";
    }
    pointer = e.pointerId;
    zone.setPointerCapture(pointer);
    update(e);
  };
  zone.onpointermove = (e) => {
    if (pointer === e.pointerId) update(e);
  };
  zone.onpointerup =
    zone.onpointercancel =
    zone.onlostpointercapture =
      (e) => {
        if (pointer !== e.pointerId) return;
        if (id === "apuntar" && e.type !== "pointerup") g?.cancelChargedShot();
        reset();
      };
}
function juego(action?: string) {
  if (mode !== "play" || !g) return;
  switch (action) {
    case "salto":
      g.blink(input());
      break;
    case "pem":
      g.pulse();
      break;
    case "powerup":
      if (!g.usePowerup()) g.msg("RANURA 3 VACÍA");
      break;
    case "usar":
      interact();
      break;
    case "arma":
      dialog("arsenal");
      break;
  }
  if (coarse.matches) hud();
}
const gameAction = (e: Event) => (e.target as Element).closest<HTMLButtonElement>("button[data-juego]");
el("mandos").onpointerdown = (e) => {
  if (stickHintTime > 0) hideStickHints();
  const button = gameAction(e);
  if (e.button === 0 && button && !button.disabled &&
      (button.dataset.juego === "salto" || button.dataset.juego === "pem" || button.dataset.juego === "powerup")) {
    e.preventDefault();
    juego(button.dataset.juego);
  }
};
el("mandos").onclick = (e) => {
  const action = gameAction(e)?.dataset.juego;
  if (e.detail !== 0 && (action === "salto" || action === "pem" || action === "powerup")) return;
  if (action) juego(action);
};
el("mouse-actions").onclick = (e) => juego(gameAction(e)?.dataset.juego);
function selectTouchSlot(slot: number) {
  if (mode !== "play" || !g || !coarse.matches) return;
  const weapon = g.inventory[slot];
  if (weapon === undefined) return g.msg("ESPACIO VACÍO");
  g.weapon = weapon;
  showWeaponSelector(g);
  hud();
}
function cycleWeapon(direction: number) {
  if (!g || mode !== "play") return;
  const inv = g.inventory;
  g.weapon = inv[(inv.indexOf(g.weapon) + direction + inv.length) % inv.length];
  showWeaponSelector(g);
}
for (const [surface, target] of [
  [el("wstrip"), ".wslot"],
  [el("selector-arma"), ".wcard"],
] as const) {
  let gesture: { id: number; x: number; slot: string | undefined } | undefined;
  surface.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || gesture || mode !== "play") return;
    const node = e.target as Element;
    if (node.closest(".wstrip-inv, .wpow")) return;
    const card = node.closest<HTMLElement>(target);
    gesture = { id: e.pointerId, x: e.clientX, slot: card?.dataset.slot };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointerup", (e) => {
    if (gesture?.id !== e.pointerId) return;
    const { x, slot } = gesture;
    gesture = undefined;
    const dx = e.clientX - x;
    if (Math.abs(dx) > 24 && coarse.matches) {
      cycleWeapon(Math.sign(dx));
      hud();
    } else if (slot !== undefined) selectTouchSlot(Number(slot));
  });
  surface.addEventListener("lostpointercapture", (e) => {
    if (gesture?.id === e.pointerId) gesture = undefined;
  });
  surface.addEventListener("click", (e) => {
    const slot = (e.target as Element).closest<HTMLElement>(target)?.dataset.slot;
    if (e.detail === 0 && slot !== undefined) selectTouchSlot(Number(slot));
  });
}
function syncTouchLayout() {
  const playingTouch = !!g && coarse.matches;
  const rotate = playingTouch && portrait.matches;
  const main = document.querySelector("main")!;
  if (rotate && mode === "play") dialog("settings");
  const wasRotated = main.inert;
  main.inert = rotate;
  if (wasRotated && !rotate) el("modal").querySelector<HTMLElement>('[data-action="back"]')?.focus({ preventScroll: true });
  viewportMeta.content = playingTouch ? `${viewportDefault}, user-scalable=no` : viewportDefault;
  updateInstallHint();
  resizeCanvas();
}
portrait.addEventListener("change", syncTouchLayout);
coarse.addEventListener("change", () => {
  limpiarEntrada();
  lastInput = coarse.matches ? "touch" : "keyboard-mouse";
  syncKeyHints();
  updateDisplay();
  if (g) g.tactile = coarse.matches;
  control = coarse.matches ? "tactil" : desktopControl;
  mostrarControl();
  if (panel === "arsenal" || panel === "settings" || panel === "controls") dialog(panel);
  syncTouchLayout();
  hud();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "play") dialog("settings");
});

canvas.onwheel = (e) => {
  if (!g || mode !== "play") return;
  e.preventDefault();
  cycleWeapon(Math.sign(e.deltaY));
};
let w = 0,
  h = 0,
  dpr = 0;
function resizeCanvas() {
  const r = canvas.getBoundingClientRect();
  w = r.width;
  h = r.height;
  dpr = devicePixelRatio;
  // Keep the bottom wall and its door above the touch weapon strip (≈58 CSS px) in landscape.
  setArenaBottomReserve(coarse.matches && !portrait.matches && h > 0 ? Math.min(0.18, 58 / h) : 0);
  const { width, height } = backingSize(w, h, dpr, coarse.matches);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
new ResizeObserver(resizeCanvas).observe(canvas);
window.addEventListener("resize", resizeCanvas);
window.addEventListener("orientationchange", resizeCanvas);
window.visualViewport?.addEventListener("resize", resizeCanvas);
document.addEventListener("fullscreenchange", resizeCanvas);
document.addEventListener("webkitfullscreenchange", resizeCanvas);
let frameCount = 0,
  fpsStart = 0,
  fpsFrames = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  if (dpr !== devicePixelRatio) resizeCanvas();
  if (g) tutorial.update(g, dt, mode === "play");
  if (mode === "play" && g) {
    if (coarse.matches && !portrait.matches && !stickHintsSeen) {
      stickHintsSeen = true;
      save("stick-hints", "seen");
      stickHintTime = 4;
      el("mandos").classList.add("show-stick-hints");
    }
    if (stickHintTime > 0) {
      stickHintTime -= dt;
      if (stickHintTime <= 0) hideStickHints();
    }
    weaponToastTime = Math.max(0, weaponToastTime - dt);
    const game = g;
    const controls = input();
    game.railAiming = control === "tactil" ? controls.fire : seguir;
    if (game.state === "victory") game.animateVictory(dt);
    else clock.advance(dt, (step) => game.step(step, controls));
    for (const key of new Set(g.sound)) synth.play(key);
    g.sound = [];
    synth.tick(dt, g.heat);
    if (g.state !== "play" && (g.state !== "victory" || g.victoryTime <= 0)) {
      mode = g.state;
      remember();
      dialog(mode);
    }
  }
  const showKeys = keyboardHintsVisible();
  const keyPrompts = showKeys && mode === "play" && !!g;
  if (keyPrompts && !chestHintSeen && g?.nearbyChest) {
    chestHintSeen = true;
    chestHintUntil = now + 2500;
    interactToast.textContent = `Presiona ${bindingLabels("interact").join(" / ")} para interactuar`;
  }
  interactToast.hidden = !keyPrompts || !g?.nearbyChest || now >= chestHintUntil;
  if (w && h) {
    if (g) {
      // Prompt 21: on touch the camera zooms in and follows the player.
      const view = coarse.matches
        ? touchView(g, canvas.width, canvas.height, dpr, dt)
        : { ...arenaTransform(canvas.width, canvas.height), zoomed: false };
      ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      arena(ctx, g, control, true, showKeys, document.body.classList.contains("desktop-large"),
        view.zoomed ? arenaTransform(canvas.width, canvas.height) : undefined);
      if (!coarse.matches && deskAssist && mode === "play") {
        ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
        drawAutoAimBracket(ctx, autoTarget, now / 1000);
      }
      if (coarse.matches && control === "tactil") {
        ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
        if ((autoAim || aimAssist) && mode === "play") drawAutoAimBracket(ctx, autoTarget, now / 1000);
        drawOffscreenMarkers(ctx, g, view, dpr);
      }
      document.body.classList.toggle("glitch", g.breaching || g.vent > 0 || g.damageFlash > 0);
      if (frameCount % 5 === 0) hud();
      if (frameCount % 30 === 0) placeMinimap();
    } else {
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      titleArt(ctx, w, h, now / 1000);
    }
  }
  const nearby = mode === "play" && g && (keyPrompts || g.nearNullwallTerminal) ? g.nearbyInteraction : undefined;
  updateWorldPrompt(!coarse.matches && (keyPrompts || nearby?.kind === "terminal") ? nearby : undefined, true);
  lightPressedKeys(now);
  fpsFrames++;
  if (now - fpsStart >= 1000) {
    el("fps").textContent =
      Math.round((fpsFrames * 1000) / (now - fpsStart)) + " FPS";
    fpsStart = now;
    fpsFrames = 0;
  }
  frameCount++;
  requestAnimationFrame(frame);
}
mostrarControl();
toggles();
document.querySelectorAll<HTMLElement>("[data-bindings]").forEach((host) => {
  host.innerHTML = keyCaps(...host.dataset.bindings!.split(/\s+/) as KeyAction[]);
});
syncKeyHints();
hud();
syncTouchLayout();
fullscreen.sync();
updateDisplay();
requestAnimationFrame(frame);

loadVerse(document.querySelector<HTMLAnchorElement>("#foot-verse"));

// ── Prompt 27 · Account window and cloud save ──────────────────────────────
let accountNote = "";
const fmtTime = (t?: number | null) => t ? new Date(t).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
let accountMode: "entrar" | "crear" = "entrar";
let setPasswordPrompt = false, changingPassword = false;
const field = (id: string, label: string, type: string, auto: string, placeholder = "") =>
  `<label class="selector acc-field">${label} <input id="${id}" type="${type}" autocomplete="${auto}" ${type === "email" ? 'inputmode="email" autocapitalize="off"' : ""} placeholder="${placeholder}"></label>`;
function accountPanel() {
  const a = account(), p = a.providers;
  const note = accountNote ? `<p class="acc-note">${accountNote}</p>` : "";
  if (a.offline) return `<h2>CUENTA</h2><p>Sin conexión con el servidor. Tu progreso sigue guardado en este dispositivo.</p>${note}`;
  if (a.user) {
    const pw = setPasswordPrompt || changingPassword || !a.user.hasPassword
      ? `<p class="acc-meta">${a.user.hasPassword ? "Elige una contraseña nueva." : "Ponle contraseña a tu cuenta para entrar desde otros dispositivos."}</p>
         ${a.user.hasPassword && !setPasswordPrompt ? field("acc-current", "Actual", "password", "current-password") : ""}
         ${field("acc-new", "Nueva", "password", "new-password", "mínimo 10 caracteres")}${btn("acc-set-password", "Guardar contraseña", true)}`
      : "";
    return `<h2>CUENTA</h2>
      <p>Sesión iniciada como <b>${a.user.email ?? "jugador"}</b>. Tu progreso, desbloqueos y cosméticos se guardan en la nube.</p>
      <p class="acc-meta">Passkeys: ${a.user.passkeys || "ninguna"}<br>Última sincronización: ${a.syncing ? "sincronizando…" : fmtTime(a.lastSync ?? a.user.savedAt)}${a.error ? `<br><span class="acc-error">${a.error}</span>` : ""}</p>${note}${pw}
      <div class="acc-grid">${btn("acc-sync", "Sincronizar ahora")}${btn("acc-passkey-create", "Agregar passkey (opcional)")}
      ${a.user.hasPassword && !setPasswordPrompt && !changingPassword ? btn("acc-change-password", "Cambiar contraseña") : ""}${btn("acc-logout", "Cerrar sesión")}</div>`;
  }
  const creating = accountMode === "crear";
  return `<h2>${creating ? "CREAR CUENTA" : "CUENTA"}</h2>
    <p>Opcional: guarda tu progreso, desbloqueos y cosméticos en la nube y continúa en otro dispositivo. Lo que ya tienes aquí se sube al entrar.</p>${note}
    ${field("acc-email", "Correo", "email", "email", "tu@correo.com")}
    ${field("acc-password", "Contraseña", "password", creating ? "new-password" : "current-password", creating ? "mínimo 10 caracteres" : "")}
    <div class="acc-grid">
      ${creating ? btn("acc-register", "Crear cuenta", true) + btn("acc-mode-entrar", "Ya tengo cuenta") : btn("acc-login", "Entrar", true) + btn("acc-mode-crear", "Crear cuenta")}
      ${!creating ? btn("acc-passkey-login", "Entrar con passkey") : ""}
      ${!creating && p.email ? btn("acc-email", "Olvidé mi contraseña") : ""}
    </div>
    <p class="acc-meta">${creating ? "Tu cuenta usa tu correo. Después puedes agregar una passkey (Face ID, Touch ID o huella) para entrar sin contraseña." : "La passkey funciona si ya la agregaste desde tu cuenta."}</p>`;
}
// Turnstile (off until the keys exist, see worker/index.ts). To turn on, load
// https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit, render the widget inside the
// account form with account().providers.turnstile as sitekey, and send its token as `turnstile`
// in register() / login():
//   const turnstileToken = () => (window as any).turnstile?.getResponse?.() ?? "";
const val = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "";
async function accountAction(action: string) {
  accountNote = "";
  try {
    if (action === "acc-mode-crear" || action === "acc-mode-entrar") { accountMode = action === "acc-mode-crear" ? "crear" : "entrar"; }
    else if (action === "acc-register") { await accountRegister(val("acc-email"), val("acc-password")); await afterLogin("Cuenta creada. Tu progreso ya está en la nube."); }
    else if (action === "acc-login") { await accountLogin(val("acc-email"), val("acc-password")); await afterLogin("Sesión iniciada."); }
    else if (action === "acc-passkey-login") { await passkeyLogin(); await afterLogin("Sesión iniciada con passkey."); }
    else if (action === "acc-passkey-create") { await passkeyCreate(); accountNote = "Passkey agregada. La próxima vez puedes entrar sin contraseña."; await refreshAccount(); }
    else if (action === "acc-change-password") { changingPassword = true; }
    else if (action === "acc-set-password") {
      await accountSetPassword(val("acc-new"), val("acc-current"));
      setPasswordPrompt = false;
      changingPassword = false;
      accountNote = "Contraseña guardada.";
      await refreshAccount();
    }
    else if (action === "acc-email") {
      const email = val("acc-email");
      if (!email) { accountNote = "Escribe tu correo arriba y vuelve a tocar «Olvidé mi contraseña»."; }
      else { await emailLink(email); accountNote = "Si ese correo tiene cuenta, te llegó un enlace para entrar. Ábrelo en este dispositivo."; }
    }
    else if (action === "acc-sync") { await syncNow(progression); accountNote = "Sincronizado."; }
    else if (action === "acc-logout") { await accountLogout(); accountMode = "entrar"; accountNote = "Sesión cerrada. Tu progreso sigue en este dispositivo."; }
  } catch (e) {
    const err = e as Error;
    accountNote = err.name === "NotAllowedError" ? "Se canceló la passkey." : err.message || "Algo falló.";
  }
  if (panel === "cuenta") dialog("cuenta");
}
async function afterLogin(message: string) {
  await refreshAccount();
  await syncNow(progression);
  accountNote = message;
  hud();
}
function updateAccountButton() {
  const a = account(), b = el("account");
  b.classList.toggle("is-on", !!a.user);
  b.setAttribute("aria-label", a.user ? "Cuenta: sesión iniciada" : "Cuenta");
  const label = b.querySelector(".btn-label");
  if (label) label.textContent = a.user ? "En la nube" : "Cuenta";
}
onAccount(() => { updateAccountButton(); if (panel === "cuenta") dialog("cuenta"); });
startAutoSync();
const redirectResult = takeRedirectResult();
(async () => {
  // "Forgot password" link: trade the token for a session before reading the account.
  if (redirectResult?.token) {
    try { await emailLinkVerify(redirectResult.token); }
    catch (e) { redirectResult.ok = false; redirectResult.link = false; redirectResult.message = (e as Error).message; }
  }
  return refreshAccount();
})().then(async (a) => {
  if (a.user) await syncNow(progression);
  if (redirectResult) {
    if (redirectResult.link) setPasswordPrompt = true;
    accountNote = redirectResult.link ? "Entraste con el enlace. Elige una contraseña nueva." : redirectResult.ok ? "Sesión iniciada. Tu progreso ya está en la nube." : `No se pudo iniciar sesión: ${redirectResult.message ?? "inténtalo de nuevo"}.`;
    dialog("cuenta");
  }
});
// Local testing hook (never on the deployed site): lets a dev console reach the running game.
if (location.hostname === "localhost") (window as unknown as { __kernel: unknown }).__kernel = { get g() { return g; }, dialog, hud };
