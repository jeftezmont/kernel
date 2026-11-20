import "./style.css";
import { itemIcon } from "./render/itemIcon";
import { Game, Input } from "./game/sim";
import { arena } from "./render/arena";
import { titleArt } from "./render/title";
import { Synth } from "./audio/synth";
import { FixedClock } from "./game/clock";
import {
  W,
  H,
  weapons,
  implants,
  weaponFiles,
  roomNames,
} from "./data/catalog";
const el = (id: string) => document.getElementById(id)!;
const canvas = el("screen") as HTMLCanvasElement,
  ctx = canvas.getContext("2d")!;
const clock = new FixedClock();
const synth = new Synth(),
  held = new Set<string>();
let g: Game | undefined,
  mode: "title" | "play" | "pause" | "dead" | "clear" = "title",
  panel = "",
  crt = true,
  best = 0,
  record = 0,
  prev = 0,
  fire = false,
  px = W / 2 + 120,
  py = H / 2;
type Control = "teclado" | "raton" | "tactil";
const nombres = {
  teclado: "Teclado + ratón",
  raton: "Solo ratón",
  tactil: "Multitáctil",
};
let control: Control = navigator.maxTouchPoints > 0 ? "tactil" : "teclado";
let seguir = false;
const movimiento = { x: 0, y: 0 },
  disparo = { x: 0, y: 0 };
const liberar: (() => void)[] = [];
function mostrarControl() {
  document.body.dataset.control = control;
  el("tipo-mando").textContent = nombres[control].toUpperCase();
}
function limpiarEntrada() {
  seguir = false;
  fire = false;
  held.clear();
  liberar.forEach((fn) => fn());
}
try {
  const previo = localStorage.getItem("kernel-control");
  if (previo === "teclado" || previo === "raton" || previo === "tactil")
    control = previo;
  best = Number(localStorage.getItem("kernel-floor")) || 0;
  record = Number(localStorage.getItem("kernel-score")) || 0;
  crt = localStorage.getItem("kernel-crt") !== "off";
  synth.muted = localStorage.getItem("kernel-muted") === "on";
} catch {}
const save = (key: string, value: string) => {
  try {
    localStorage.setItem("kernel-" + key, value);
  } catch {}
};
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
const input = (): Input => {
  if (g && control === "raton") {
    const dx = px - g.p.x,
      dy = py - g.p.y;
    const mover = seguir && Math.hypot(dx, dy) > 6;
    return {
      dx: mover ? dx : 0,
      dy: mover ? dy : 0,
      aim: { x: px, y: py },
      fire,
    };
  }
  if (g && control === "tactil") {
    const activo = Math.hypot(disparo.x, disparo.y) > 0;
    const a = activo ? Math.atan2(disparo.y, disparo.x) : g.aim;
    return {
      dx: movimiento.x,
      dy: movimiento.y,
      aim: { x: g.p.x + 100 * Math.cos(a), y: g.p.y + 100 * Math.sin(a) },
      fire: activo,
    };
  }
  return {
    dx:
      Number(held.has("KeyD") || held.has("ArrowRight")) -
      Number(held.has("KeyA") || held.has("ArrowLeft")),
    dy:
      Number(held.has("KeyS") || held.has("ArrowDown")) -
      Number(held.has("KeyW") || held.has("ArrowUp")),
    aim: { x: px, y: py },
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
    l2: playing ? (g!.vent > 0 ? "VENTILANDO" : "CALOR") : "PUNTUACIÓN MÁXIMA",
    s2: playing ? Math.ceil(g!.heat) + " °C" : String(record).padStart(6, "0"),
    l3: playing ? g!.credits + " CR · PEM ×" + g!.emp : "ARMA INICIAL",
    mode: playing
      ? "PISO " +
        String(g!.level).padStart(2, "0") +
        "  /  " +
        roomNames[g!.room.type].toUpperCase()
      : "SISTEMA EN LÍNEA",
    link: playing
      ? g!.vent > 0
        ? "SOBRECALENTAMIENTO"
        : g!.hot
          ? "SOBRECARGA ACTIVA"
          : "ENLACE NEURONAL ACTIVO"
      : "ENLACE NEURONAL LISTO",
    version: playing
      ? "PUNTOS  " + String(g!.score).padStart(6, "0")
      : "SO KERNEL // V1.0",
  };
  for (const [k, v] of Object.entries(val))
    if (el(k).textContent !== v) el(k).textContent = v;
  if (g) {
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
    const heat = el("termometro");
    heat.style.setProperty("--carga", Math.ceil(g.heat / 10) * 10 + "%");
    heat.style.setProperty("--tinte", g.heat >= 50 ? "#ff537f" : "#ffc456");
  }
  const weapon = weapons[g?.weapon ?? 0];
  if (el("s3").dataset.w !== weapon) {
    el("s3").dataset.w = weapon;
    el("s3").innerHTML = itemIcon(weapon) + weapon;
  }
  el("s1").style.color = g ? "#53f8ed" : "";
  el("s2").style.color = g ? (g.heat >= 50 ? "#ff668c" : "#ffcc64") : "";
}
function remember() {
  if (!g) return;
  best = Math.max(best, g.level);
  record = Math.max(record, g.score);
  save("floor", String(best));
  save("score", String(record));
}
function close() {
  panel = "";
  el("modal").hidden = true;
  mode = g ? "play" : "title";
  clock.reset();
}
function start() {
  synth.start();
  g = new Game();
  close();
  document.body.classList.add("playing");
  el("title").hidden = true;
  held.clear();
  fire = false;
  remember();
  hud();
  canvas.focus();
}
const btn = (action: string, s: string, primary = false) =>
  '<button data-action="' +
  action +
  '" class="' +
  (primary ? "primary" : "") +
  '">' +
  s +
  "</button>";
function dialog(type: string) {
  limpiarEntrada();
  panel = type;
  fire = false;
  held.clear();
  if (g && mode === "play") mode = "pause";
  let text = "";
  if (type === "arsenal" && g) {
    const game = g,
      swap = game.pendingWeapon !== null;
    text =
      "<h2>INVENTARIO</h2><p>" +
      (swap
        ? "Para recoger " +
          weapons[game.pendingWeapon!] +
          (game.stash.length < game.stashCapacity
            ? ", elige qué arma enviar al baúl."
            : ", elige qué arma descartar. El baúl está lleno.")
        : "Elige tu arma · " + game.inventory.length + " de 3 espacios") +
      "</p>";
    game.inventory.forEach((w, i) => {
      const file = weaponFiles[w];
      text +=
        '<article class="ficha"><h3>' +
        itemIcon(weapons[w]) +
        weapons[w] +
        "</h3><p>" +
        file.skill +
        "</p><blockquote>" +
        file.lore +
        "</blockquote>" +
        btn(
          "slot-" + w,
          swap
            ? "Reemplazar"
            : game.weapon === w
              ? "Equipada · volver"
              : "Equipar [" + (i + 1) + "]",
        ) +
        (!swap &&
        game.inventory.length > 1 &&
        game.stash.length < game.stashCapacity
          ? btn("guardar-" + w, "Al baúl")
          : "") +
        "</article>";
    });
    if (!swap) {
      for (const m of game.mods) {
        text +=
          '<article class="ficha"><h3>' +
          itemIcon(implants[m]) +
          implants[m] +
          "</h3>" +
          (game.stash.length < game.stashCapacity
            ? btn("guardar-" + (weapons.length + m), "Al baúl")
            : "") +
          "</article>";
      }
      text +=
        '<section class="ficha"><h3>Baúl · ' +
        game.stash.length +
        " / " +
        game.stashCapacity +
        "</h3>";
      if (!game.stash.length)
        text +=
          "<p>Vacío. Guarda aquí armas e implantes. La clínica vende espacios por 15 créditos.</p>";
      game.stash.forEach((name, i) => {
        text +=
          '<div class="reserva">' +
          itemIcon(name) +
          name +
          btn(
            "retirar-" + i,
            weapons.includes(name) && game.inventory.length === 3
              ? "Cambiar por " + weapons[game.weapon]
              : "Equipar",
          ) +
          "</div>";
      });
      text += "</section>";
    }
    text += btn("back", swap ? "Dejar la nueva arma" : "Volver");
  }
  if (type === "controls") {
    const rows =
      control === "raton"
        ? [
            ["Cursor", "Moverse hacia el puntero"],
            ["Clic izquierdo", "Disparar"],
            ["Clic derecho", "Saltar"],
            ["Rueda", "Cambiar arma"],
            ["Botones bajo la arena", "PEM e interacción"],
          ]
        : control === "tactil"
          ? [
              ["Mando izquierdo", "Arrastra para moverte"],
              ["Mando derecho", "Arrastra para apuntar y disparar"],
              ["Salto", "Esquivar o ir al disco"],
              ["PEM", "Limpiar proyectiles"],
              ["Inv.", "Inventario"],
              ["Usar", "Abrir, comprar o subir"],
            ]
          : [
              ["WASD / Flechas", "Moverse"],
              ["Ratón", "Apuntar"],
              ["Clic izquierdo", "Disparar o lanzar"],
              ["Espacio / Clic derecho", "Saltar o ir al disco"],
              ["Q", "Lanzar pulso PEM"],
              ["E", "Inventario"],
              ["1–3 / Rueda", "Cambiar de arma"],
              ["F", "Interactuar"],
              ["Esc", "Pausar"],
              ["R", "Reiniciar tras la derrota"],
            ];
    text =
      "<h2>CONTROLES</h2>" +
      rows
        .map(
          ([k, v]) =>
            '<div class="row"><kbd>' + k + "</kbd><span>" + v + "</span></div>",
        )
        .join("") +
      btn("back", "Volver");
  }
  if (type === "settings")
    text =
      "<h2>" +
      (g ? "PARTIDA EN PAUSA" : "AJUSTES DEL SISTEMA") +
      "</h2>" +
      '<label class="selector">Controles <select id="control-mode">' +
      Object.entries(nombres)
        .map(
          ([key, name]) =>
            '<option value="' +
            key +
            '"' +
            (key === control ? " selected" : "") +
            ">" +
            name +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      btn("mute", synth.muted ? "Activar sonido" : "Silenciar sonido") +
      btn("crt", crt ? "Desactivar efecto CRT" : "Activar efecto CRT") +
      btn("controls", "Controles") +
      (g
        ? "<p>Implantes · " +
          ([...g.mods].map((i) => implants[i]).join(", ") ||
            "Ninguno instalado") +
          "</p>"
        : "") +
      btn("back", g ? "Reanudar partida" : "Volver", true);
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
      (won ? btn("next", "Avanzar al siguiente piso", true) : "") +
      btn("restart", "Reiniciar [R]", !won) +
      btn("home", "Menú principal");
  }
  el("modal").innerHTML =
    '<div class="card" role="dialog" aria-modal="true" aria-labelledby="titulo-dialogo">' +
    text.replace("<h2>", '<h2 id="titulo-dialogo">') +
    "</div>";
  el("modal").hidden = false;
  el("modal").querySelector("button")?.focus();
}
el("modal").onchange = (e) => {
  const selector = e.target as HTMLSelectElement;
  if (selector.id !== "control-mode") return;
  control = selector.value as Control;
  limpiarEntrada();
  save("control", control);
  mostrarControl();
};
function back() {
  if (g) g.pendingWeapon = null;
  if (panel === "controls" && g) dialog("settings");
  else close();
}
el("modal").onclick = (e) => {
  const action = (e.target as HTMLElement).closest("button")?.dataset.action;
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
      if (g.pendingWeapon !== null) g.interact(w);
      else g.weapon = w;
    }
    close();
    hud();
    return;
  }
  if (action === "back") back();
  if (action === "controls") dialog("controls");
  if (action === "mute") mute();
  if (action === "crt") {
    crt = !crt;
    save("crt", crt ? "on" : "off");
    toggles();
    dialog("settings");
  }
  if (action === "restart") start();
  if (action === "next") {
    g!.next();
    remember();
    close();
  }
  if (action === "home") {
    g = undefined;
    close();
    el("title").hidden = false;
    document.body.classList.remove("playing");
    hud();
  }
};
el("arsenal").onclick = () => {
  if (mode === "play") dialog("arsenal");
};
function interact() {
  if (!g) return;
  g.interact();
  if (g.pendingWeapon !== null) dialog("arsenal");
}
el("controls").onclick = () => dialog("controls");
el("audio").onclick = mute;
el("settings").onclick = () => {
  if (mode === "dead" || mode === "clear") return;
  if (panel === "arsenal" && g) g.pendingWeapon = null;
  if (panel === "settings") close();
  else dialog("settings");
};
el("start").onclick = start;
window.addEventListener("keydown", (e) => {
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    ) &&
    mode === "play"
  )
    e.preventDefault();
  if (!e.repeat) {
    if (e.code === "KeyE" && panel === "arsenal") {
      back();
      return;
    }
    if (e.code === "KeyR" && (mode === "dead" || mode === "clear"))
      return start();
    if (e.code === "Escape" && mode !== "dead" && mode !== "clear") {
      if (panel) back();
      else dialog("settings");
      return;
    }
    if (e.key === "?" && (mode === "title" || mode === "play"))
      return dialog("controls");
  }
  if (mode !== "play" || !g) return;
  held.add(e.code);
  if (e.repeat) return;
  if (e.code === "Space") g.blink(input());
  if (e.code === "KeyQ") g.pulse();
  if (e.code === "KeyF") interact();
  if (e.code === "KeyE") dialog("arsenal");
  if (/^Digit[1-3]$/.test(e.code)) {
    const w = Number(e.code.slice(-1)) - 1;
    if (g.inventory[w] !== undefined) g.weapon = g.inventory[w];
    else g.msg("ESPACIO VACÍO");
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => {
  if (mode === "play") dialog("settings");
});
function aim(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  px = ((e.clientX - r.left) / r.width) * W;
  py = ((e.clientY - r.top) / r.height) * H;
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
  g.aim = Math.atan2(py - g.p.y, px - g.p.x);
  if (e.button === 0) {
    fire = true;
    if (g.fireCD <= 0) g.fire();
  }
  if (e.button === 2) g.blink(input());
  canvas.focus();
};
window.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch") fire = !!(e.buttons & 1);
});
window.addEventListener("pointercancel", (e) => {
  if (e.pointerType !== "touch") {
    fire = false;
    seguir = false;
  }
});
for (const [id, vector] of [
  ["mover", movimiento],
  ["apuntar", disparo],
] as const) {
  const pad = el(id),
    knob = pad.querySelector("i")!;
  let pointer: number | null = null;
  const reset = () => {
    pointer = null;
    vector.x = vector.y = 0;
    knob.style.transform = "";
  };
  liberar.push(reset);
  const update = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2,
      d = Math.hypot(x, y);
    vector.x = d > 5 ? x / d : 0;
    vector.y = d > 5 ? y / d : 0;
    knob.style.transform =
      "translate(" +
      vector.x * Math.min(18, d) +
      "px," +
      vector.y * Math.min(18, d) +
      "px)";
  };
  pad.onpointerdown = (e) => {
    if (mode !== "play" || pointer !== null) return;
    e.preventDefault();
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    update(e);
  };
  pad.onpointermove = (e) => {
    if (pointer === e.pointerId) update(e);
  };
  pad.onpointerup =
    pad.onpointercancel =
    pad.onlostpointercapture =
      (e) => {
        if (pointer === e.pointerId) reset();
      };
}
el("mandos").onclick = (e) => {
  if (mode !== "play" || !g) return;
  switch ((e.target as HTMLElement).closest("button")?.dataset.juego) {
    case "salto":
      g.blink(input());
      break;
    case "pem":
      g.pulse();
      break;
    case "usar":
      interact();
      break;
    case "arma":
      dialog("arsenal");
      break;
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "play") dialog("settings");
});

canvas.onwheel = (e) => {
  if (!g || mode !== "play") return;
  e.preventDefault();
  const inv = g.inventory;
  g.weapon =
    inv[
      (inv.indexOf(g.weapon) + Math.sign(e.deltaY) + inv.length) % inv.length
    ];
};
let w = 0,
  h = 0;
new ResizeObserver(() => {
  const r = canvas.getBoundingClientRect();
  w = r.width;
  h = r.height;
  canvas.width = Math.round(w * devicePixelRatio);
  canvas.height = Math.round(h * devicePixelRatio);
}).observe(canvas);
let frameCount = 0,
  fpsStart = 0,
  fpsFrames = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  if (mode === "play" && g) {
    const game = g;
    const controls = input();
    clock.advance(dt, (step) => game.step(step, controls));
    for (const key of new Set(g.sound)) synth.play(key);
    g.sound = [];
    synth.tick(dt, g.heat);
    if (g.state !== "play") {
      mode = g.state;
      remember();
      dialog(mode);
    }
  }
  if (w && h) {
    if (g) {
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      arena(ctx, g, control);
      document.body.classList.toggle("glitch", g.vent > 0 || g.damageFlash > 0);
      if (frameCount % 5 === 0) hud();
    } else {
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      titleArt(ctx, w, h, now / 1000);
    }
  }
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
hud();
requestAnimationFrame(frame);
