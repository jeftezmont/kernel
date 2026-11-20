import type { LoreLog } from "../data/lore";
import { matchesBinding } from "../game/input";
import "./lore.css";

export function openLore(modal: HTMLElement, log: LoreLog, close: () => void) {
  modal.innerHTML = `<section class="card card--lore" role="dialog" aria-modal="true"
      aria-labelledby="lore-title" aria-describedby="lore-description">
    <header class="lore-bar">
      <h2 id="lore-title"></h2>
      <button type="button" class="card-x lore-x" aria-label="Cerrar">✕</button>
    </header>
    <div class="lore-body">
      <p id="lore-description" class="lore-reader"></p>
      <p class="lore-output" aria-hidden="true"><span class="lore-visible"></span><span class="lore-pending"></span></p>
    </div>
    <footer class="lore-foot"><button type="button" class="lore-action"></button></footer>
  </section>`;
  const visible = modal.querySelector<HTMLElement>(".lore-visible")!;
  const pending = modal.querySelector<HTMLElement>(".lore-pending")!;
  const action = modal.querySelector<HTMLButtonElement>(".lore-action")!;
  modal.querySelector<HTMLElement>("#lore-title")!.textContent = "> " + log.title;
  modal.querySelector<HTMLElement>("#lore-description")!.textContent = log.text;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const started = performance.now();
  let length = -1, frame = 0;

  function draw(count: number) {
    if (count === length) return;
    length = count;
    visible.textContent = log.text.slice(0, length);
    pending.textContent = log.text.slice(length);
    action.textContent = length === log.text.length ? "Cerrar" : "Mostrar texto completo";
  }
  function reveal() {
    cancelAnimationFrame(frame);
    draw(log.text.length);
  }
  function advance(now: number) {
    draw(Math.min(log.text.length, Math.floor((now - started) * 45 / 1000)));
    if (length < log.text.length) frame = requestAnimationFrame(advance);
  }
  let revealedByTap = 0;
  function activate(event: Event) {
    event.stopPropagation();
    // The X always closes, even mid-typewriter.
    if ((event.target as Element).closest(".lore-x")) return close();
    // Audit: a stray second tap right after skipping the typewriter must not close the log unread.
    if (length < log.text.length) {
      reveal();
      revealedByTap = performance.now();
    } else if (performance.now() - revealedByTap > 600) close();
  }
  function motionChanged() {
    if (motion.matches) reveal();
  }
  function wheel() {
    if (length < log.text.length) reveal();
  }

  modal.hidden = false;
  if (motion.matches) reveal();
  else advance(started);
  action.focus({ preventScroll: true });
  modal.addEventListener("click", activate);
  modal.addEventListener("wheel", wheel, { passive: true });
  motion.addEventListener("change", motionChanged);
  return {
    keydown(event: KeyboardEvent) {
      if (event.repeat) {
        if (event.key !== "Escape") event.preventDefault();
        return true;
      }
      // Enter and Space activate the focused button through its native click.
      if ((event.key === "Enter" || event.key === " ") && document.activeElement === action) return true;
      if (event.key === "Tab") event.preventDefault();
      if (length < log.text.length) {
        if (event.key !== "Escape") event.preventDefault();
        reveal();
      } else if (matchesBinding("pause", event) || matchesBinding("interact", event)) {
        close();
      }
      return true;
    },
    dispose() {
      cancelAnimationFrame(frame);
      modal.removeEventListener("click", activate);
      modal.removeEventListener("wheel", wheel);
      motion.removeEventListener("change", motionChanged);
    },
  };
}
