import { W, H } from "../data/catalog";

const preferenceKey = "kernel-large-mode";

export function readLargeMode(coarse: boolean): boolean {
  try {
    const stored = localStorage.getItem(preferenceKey);
    if (stored === "on" || stored === "off") return stored === "on";
  } catch {
    // El modo también funciona si el navegador bloquea el almacenamiento.
  }
  return !coarse;
}

export function writeLargeMode(enabled: boolean) {
  try {
    localStorage.setItem(preferenceKey, enabled ? "on" : "off");
  } catch {
    // La selección en memoria dura hasta que se cierre la página.
  }
}

export function syncDesktopLayout(preferred: boolean, fullscreen: boolean, coarse: boolean) {
  document.body.classList.toggle("desktop-large", !coarse && (preferred || fullscreen));
  document.body.classList.toggle("desktop-fullscreen", !coarse && fullscreen);
}

export function backingSize(width: number, height: number, dpr: number, coarse: boolean) {
  // Audit: phones with 3× screens render at 2× (about half the pixels, same look in motion).
  const ratio = coarse ? Math.min(dpr, 2) : Math.min(dpr, 2, 3840 / width, 2160 / height);
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

// Audit: on touch landscape the weapon strip covers the bottom wall and its door, so the arena
// keeps a band free at the bottom (a fraction, so it works in CSS pixels and backing pixels alike).
let bottomReserve = 0;
export function setArenaBottomReserve(fraction: number) {
  bottomReserve = fraction;
}
export function arenaTransform(width: number, height: number) {
  const usable = height * (1 - bottomReserve);
  const scale = Math.min(width / W, usable / H);
  return { scale, x: (width - W * scale) / 2, y: (usable - H * scale) / 2 };
}

export function pointInArena(clientX: number, clientY: number, rect: DOMRectReadOnly) {
  const { x, y, scale } = arenaTransform(rect.width, rect.height);
  return { x: (clientX - rect.left - x) / scale, y: (clientY - rect.top - y) / scale };
}

export function arenaBottomReserve() {
  return bottomReserve;
}
