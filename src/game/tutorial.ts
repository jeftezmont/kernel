// Prompts 22 + 24 · Tutorial in two parts.
// 1) Basics: a short list of steps that complete when the player does the thing.
// 2) Mechanic tips: shown once, the first time something happens (Overclock, overheat, chests,
//    Ripperdoc, NULLWALL, bosses, low health, a new power-up). Desktop and touch texts differ.
import { keyCaps } from "./input";
import type { Game } from "./sim";
import { POWERUPS } from "../data/powerups";

type Snapshot = { x: number; y: number; room: unknown; kills: number; emp: number; used: number; weapon: number };
type Ctx = { g: Game; t: number; at: Snapshot };
type Text = string | ((autoAim: boolean) => string);
type Step = { title: string; desk: () => string; touch: Text; done: (c: Ctx) => boolean };
type Tip = { id: string; title: string; desk: (g: Game) => string; touch: (g: Game) => string; when: (g: Game) => boolean };

const STORAGE = "kernel-tutorial-done";
const TIPS_SEEN = "kernel-tips-seen";
const TIPS_OFF = "kernel-tips-off";
const TIP_TIME = 7;

const kbd = (k: string) => `<kbd class="keycap">${k}</kbd>`;

const STEPS: Step[] = [
  {
    title: "Moverte",
    desk: () => `${["W", "A", "S", "D"].map(kbd).join("")} o las flechas para moverte por la sala.`,
    touch: "Arrastra el pulgar en la mitad izquierda para moverte.",
    done: ({ g, at }) => Math.hypot(g.p.x - at.x, g.p.y - at.y) > 100,
  },
  {
    title: "Salto",
    desk: () => `${keyCaps("blink")} o clic derecho: blink hacia donde te mueves, o hasta tu disco si está en vuelo. Sube 9 °C.`,
    touch: "Toca SALTO: blink hacia donde te mueves, o hasta tu disco si está en vuelo (+9 °C).",
    done: ({ g }) => g.blinkCD > 0,
  },
  {
    title: "Puertas",
    desk: () => "Camina hacia la puerta iluminada para pasar de sala. No necesitas ninguna tecla.",
    touch: "Sigue la flecha cian y camina hacia la puerta.",
    done: ({ g, at }) => g.room !== at.room,
  },
  {
    title: "Combate",
    desk: () => "Apunta con el mouse y mantén el clic izquierdo para disparar. El disco rebota en las paredes; un kill con rebote da más calor y créditos.",
    touch: (auto) => auto
      ? "Disparas solo al enemigo marcado en lima. Tú esquiva las balas rosas."
      : "Mantén el mando rosa para disparar: la mira se pega al enemigo más cercano (marca lima). Arrástralo hacia otro para cambiar.",
    done: ({ g, at }) => g.kills > at.kills,
  },
  {
    title: "Ranuras 1 · 2 · 3",
    desk: () => `${kbd("1")} cambia de arma · ${kbd("2")} lanza PEM (borra balas cercanas) · ${kbd("3")} usa tu power-up. Prueba el ${kbd("2")} o el ${kbd("3")}.`,
    touch: "Abajo: 1 cambia de arma, 2 lanza PEM (borra balas cercanas), 3 usa tu power-up. Toca el 2 o el 3.",
    done: ({ g, at, t }) => g.powerupsUsed > at.used || g.emp < at.emp || g.weapon !== at.weapon || (!g.powerup && g.emp === 0) || t > 20,
  },
  {
    title: "Listo",
    desk: () => `Te iré dando consejos cuando pase algo nuevo. ${keyCaps("pause")} pausa: Controles, Repetir tutorial y Consejos.`,
    touch: "Te iré dando consejos cuando pase algo nuevo. ⏸ pausa: Controles, Repetir tutorial y Consejos.",
    done: ({ t }) => t > 5,
  },
];

const TIPS: Tip[] = [
  {
    id: "overclock", title: "Overclock",
    desk: () => "Pasaste de 50 °C: +35 % de daño, +18 % de velocidad y créditos ×2. Mata seguido para mantenerlo; el calor baja si pasas 2 s sin matar.",
    touch: () => "Arriba de 50 °C: +35 % de daño y créditos ×2. Mata seguido para mantenerlo.",
    when: (g) => g.heat >= 50 && g.vent <= 0,
  },
  {
    id: "overheat", title: "Sobrecalentado",
    desk: () => `A 100 °C ventilas 3 s: sin Overclock ni blink. La Purga térmica (${kbd("3")}) o el implante Refrigeración líquida te sacan antes.`,
    touch: () => "A 100 °C ventilas 3 s: sin Overclock ni blink. La Purga térmica te saca antes.",
    when: (g) => g.vent > 0,
  },
  {
    id: "powerup", title: "Power-up",
    desk: (g) => g.powerup ? `En la ranura 3: ${POWERUPS[g.powerup].name} — ${POWERUPS[g.powerup].desc}. Úsalo con ${kbd("3")}. Solo cabe uno; salen de cofres.` : "",
    touch: (g) => g.powerup ? `Ranura 3: ${POWERUPS[g.powerup].name} — ${POWERUPS[g.powerup].desc}. Tócalo para usarlo.` : "",
    when: (g) => !!g.powerup && g.kills > 0,
  },
  {
    id: "chest", title: "Cofres",
    desk: () => `Acércate y presiona ${keyCaps("interact")}. Común: créditos, curación, fragmentos o power-up. Raro: implante. Bóveda: llave de élite o 30 CR, siempre un legendario.`,
    touch: () => "Acércate y toca USAR. Común: créditos, curación o power-up. Raro: implante. Bóveda: llave o 30 CR.",
    when: (g) => !!g.nearbyChest,
  },
  {
    id: "ripperdoc", title: "Ripperdoc",
    desk: () => "Mejora tu arma (Mk II +20 %, Mk III elige un mod), compra implantes, curación y el Backup de conciencia (60 CR), que te revive una vez.",
    touch: () => "Mejora tu arma (Mk II, Mk III con mod), compra implantes y el Backup de conciencia, que te revive.",
    when: (g) => g.nearRipperdoc,
  },
  {
    id: "nullwall", title: "Grieta NULLWALL",
    desk: () => "Esa marca glitch es una sala secreta. Golpéala con 80 °C o más para abrirla: Bóveda gratis, 5 fragmentos y un terminal de lore.",
    touch: () => "Esa grieta es una sala secreta: golpéala con 80 °C o más para abrirla.",
    when: (g) => g.nearbyInteraction?.kind === "wall",
  },
  {
    id: "boss", title: "Jefe",
    desk: () => "Cada ataque avisa con un destello neón antes de golpear. Al vencerlo: 10 fragmentos y la salida al siguiente piso.",
    touch: () => "Cada ataque avisa con un destello neón. Al vencerlo: 10 fragmentos y el siguiente piso.",
    when: (g) => g.foes.some((f) => f.k === "boss" && f.hp > 0 && f.spawn <= 0),
  },
  {
    id: "lowhp", title: "Último corazón",
    desk: () => "Los orbes verdes curan y se recogen al pasar. Los fragmentos se conservan al morir; créditos, implantes y mejoras no.",
    touch: () => "Los orbes verdes curan. Al morir conservas los fragmentos; lo demás se pierde.",
    when: (g) => g.hp === 1 && g.maxHp > 1,
  },
];

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* memory only */ } };

export function tutorialDone() { return read(STORAGE) === "on"; }
export function tipsEnabled() { return read(TIPS_OFF) !== "on"; }
export function setTipsEnabled(on: boolean) { write(TIPS_OFF, on ? "off" : "on"); }

export function createTutorial(host: HTMLElement, autoAimOn: () => boolean = () => false) {
  const card = document.createElement("aside");
  card.className = "tutorial";
  card.setAttribute("role", "status");
  card.setAttribute("aria-live", "polite");
  card.hidden = true;
  card.innerHTML = `<div class="tutorial-head"><span class="tutorial-step"></span><b class="tutorial-title"></b>
    <button type="button" class="tutorial-skip">Saltar tutorial</button></div><p class="tutorial-text"></p>
    <div class="tutorial-bar"><i></i></div>`;
  host.append(card);
  const stepEl = card.querySelector<HTMLElement>(".tutorial-step")!;
  const titleEl = card.querySelector<HTMLElement>(".tutorial-title")!;
  const textEl = card.querySelector<HTMLElement>(".tutorial-text")!;
  const bar = card.querySelector<HTMLElement>(".tutorial-bar i")!;
  const skip = card.querySelector<HTMLButtonElement>(".tutorial-skip")!;

  let index = -1, t = 0, touch = false, at: Snapshot | null = null, game: Game | null = null, flash = 0;
  let tip: Tip | null = null, tipTime = 0;
  let seen = new Set<string>((read(TIPS_SEEN) ?? "").split(",").filter(Boolean));

  const snapshot = (g: Game): Snapshot =>
    ({ x: g.p.x, y: g.p.y, room: g.room, kills: g.kills, emp: g.emp, used: g.powerupsUsed, weapon: g.weapon });

  function show() {
    const step = STEPS[index];
    card.classList.remove("is-tip", "is-done");
    stepEl.textContent = `${index + 1}/${STEPS.length}`;
    titleEl.textContent = step.title;
    textEl.innerHTML = touch ? (typeof step.touch === "function" ? step.touch(autoAimOn()) : step.touch) : step.desk();
    bar.style.width = `${(index / STEPS.length) * 100}%`;
    skip.textContent = "Saltar tutorial";
  }
  function showTip(g: Game, next: Tip) {
    const text = touch ? next.touch(g) : next.desk(g);
    seen.add(next.id);
    write(TIPS_SEEN, [...seen].join(","));
    if (!text) return;
    tip = next;
    tipTime = 0;
    card.hidden = false;
    card.classList.add("is-tip");
    card.classList.remove("is-done");
    stepEl.textContent = "CONSEJO";
    titleEl.textContent = next.title;
    textEl.innerHTML = text;
    bar.style.width = "0%";
    skip.textContent = "Cerrar";
  }
  function hide() {
    card.hidden = true;
    document.body.classList.remove("tutorial-on");
  }
  function finishSteps() {
    index = -1;
    hide();
    write(STORAGE, "on");
  }
  skip.onclick = (e) => {
    e.stopPropagation();
    if (tip) { tip = null; hide(); return; }
    finishSteps();
  };

  return {
    get active() { return index >= 0; },
    begin(g: Game, isTouch: boolean) {
      game = g;
      touch = isTouch;
      index = 0;
      t = 0;
      flash = 0;
      tip = null;
      at = snapshot(g);
      card.hidden = false;
      card.classList.toggle("is-touch", isTouch);
      document.body.classList.add("tutorial-on");
      show();
    },
    attach(g: Game, isTouch: boolean) {
      // A run without the basic steps still gets the mechanic tips.
      game = g;
      touch = isTouch;
      index = -1;
      tip = null;
      hide();
      card.classList.toggle("is-touch", isTouch);
    },
    resetTips() {
      seen = new Set();
      write(TIPS_SEEN, "");
    },
    stop() {
      index = -1;
      tip = null;
      hide();
    },
    update(g: Game, dt: number, playing: boolean) {
      if (g !== game) return;
      if (!playing) return;
      if (index >= 0 && at) {
        t += dt;
        if (flash > 0) {
          flash -= dt;
          if (flash <= 0) {
            index++;
            if (index >= STEPS.length) return finishSteps();
            t = 0;
            at = snapshot(g);
            show();
          }
          return;
        }
        if (STEPS[index].done({ g, t, at })) {
          // Short beat so the player sees the step tick before the next one appears.
          flash = 0.7;
          card.classList.add("is-done");
          bar.style.width = `${((index + 1) / STEPS.length) * 100}%`;
        }
        return;
      }
      if (tip) {
        tipTime += dt;
        bar.style.width = `${Math.min(100, (tipTime / TIP_TIME) * 100)}%`;
        if (tipTime >= TIP_TIME) { tip = null; hide(); }
        return;
      }
      if (!tipsEnabled() || g.state !== "play") return;
      const next = TIPS.find((candidate) => !seen.has(candidate.id) && candidate.when(g));
      if (next) showTip(g, next);
    },
  };
}
