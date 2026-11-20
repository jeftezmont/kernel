import { arenaTransform } from "./desktopLayout";
import { keyCaps } from "../game/input";
import type { WorldInteraction } from "../game/sim";
import { MINIMAP_LAYOUT } from "./minimap";
import "./worldPrompt.css";

type Area = Pick<DOMRectReadOnly, "left" | "right" | "top" | "bottom">;
const HUD = "#estadisticas, #desktop-minimap, #frame > .rail:first-child, #interact-toast:not([hidden]), #selector-arma.is-visible :is(.wsel-head, .wcard, .wsel-hints)";
const clearance = 7;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function createWorldPrompt(canvas: HTMLCanvasElement, interact: () => void) {
  const arena = canvas.closest("#frame")!;
  const prompt = document.createElement("button");
  prompt.type = "button";
  prompt.onclick = interact;
  prompt.id = "context-prompt";
  prompt.className = "world-prompt keyboard-hint";
  prompt.innerHTML = keyCaps("interact") + " <span></span>";
  const action = prompt.querySelector("span")!;
  prompt.querySelectorAll("kbd").forEach((key) => { key.textContent = `[${key.textContent}]`; });
  canvas.after(prompt);

  const hasBinding = !!prompt.querySelector("kbd");
  return (target: WorldInteraction | undefined, showMap: boolean) => {
    if (!target || !hasBinding) {
      prompt.classList.remove("is-visible");
      return;
    }
    prompt.classList.toggle("keyboard-hint", target.kind !== "terminal");
    prompt.tabIndex = target.kind === "terminal" ? 0 : -1;
    if (action.textContent !== target.label) action.textContent = target.label;
    prompt.dataset.kind = target.kind;
    prompt.classList.toggle("is-unavailable", target.available === false);

    const scene = canvas.getBoundingClientRect();
    const width = prompt.offsetWidth, height = prompt.offsetHeight;
    if (!width || !height) return;
    const {scale,x: offsetX,y: offsetY} = arenaTransform(scene.width, scene.height);
    const anchorX = offsetX + target.x * scale, anchorY = offsetY + target.y * scale;
    const desiredLeft = anchorX - width / 2, desiredTop = anchorY - target.offset * scale - height;
    const obstacles: Area[] = [];
    arena.querySelectorAll(HUD).forEach((hud) => {
      const rect = hud.getBoundingClientRect();
      if (rect.width && rect.height) obstacles.push({
        left: rect.left - scene.left, right: rect.right - scene.left,
        top: rect.top - scene.top, bottom: rect.bottom - scene.top,
      });
    });
    if (showMap) obstacles.push({
      // The minimap box is measured each frame (it grows with the floor), so read it live.
      left: offsetX + MINIMAP_LAYOUT.left * scale, right: scene.width,
      top: 0, bottom: offsetY + MINIMAP_LAYOUT.bottom * scale,
    });

    const xs = [desiredLeft], ys = [desiredTop];
    for (const area of obstacles) {
      xs.push(area.left - width - clearance, area.right + clearance);
      ys.push(area.top - height - clearance, area.bottom + clearance);
    }
    let best: { x: number; y: number; distance: number } | undefined;
    for (const left of xs) {
      const x = clamp(left, clearance, scene.width - width - clearance);
      for (const top of ys) {
        const y = clamp(top, clearance, scene.height - height - clearance);
        if (obstacles.some((area) => x < area.right + clearance && x + width > area.left - clearance &&
          y < area.bottom + clearance && y + height > area.top - clearance)) continue;
        const distance = (x - desiredLeft) ** 2 + (y - desiredTop) ** 2;
        if (!best || distance < best.distance) best = { x, y, distance };
      }
    }
    if (!best) {
      prompt.classList.remove("is-visible");
      return;
    }
    prompt.style.translate = `${Math.round(best.x)}px ${Math.round(best.y)}px`;
    prompt.classList.add("is-visible");
  };
}
