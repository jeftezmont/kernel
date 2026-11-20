import { matchesBinding } from "./input";

type LegacyRoot = HTMLElement & {
  webkitRequestFullscreen?: () => void | Promise<void>;
};
type LegacyDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type LandscapeOrientation = ScreenOrientation & {
  lock?: (value: "landscape") => Promise<void>;
};
type KeyboardLockNavigator = Navigator & {
  keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void };
};
const keyboard = () => (navigator as KeyboardLockNavigator).keyboard;

type FullscreenOptions = {
  onChange: (active: boolean, externalExit: boolean) => void;
  onError: (message: string) => void;
};

export function createFullscreenController({ onChange, onError }: FullscreenOptions) {
  const root = document.documentElement as LegacyRoot;
  const doc = document as LegacyDocument;
  const displayMode = matchMedia("(display-mode: fullscreen)");
  const apiActive = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  const browserActive = () => displayMode.matches ||
    (screen.height > 0 && window.innerHeight === screen.height);
  const active = () => apiActive() || browserActive();
  let previous = active();
  let exitRequested = false;
  let busy = false;

  function sync() {
    const current = active();
    const externalExit = previous && !current && !exitRequested;
    if (!current) {
      exitRequested = false;
      keyboard()?.unlock?.();
    }
    previous = current;
    onChange(current, externalExit);
  }

  async function enter(lockLandscape = false) {
    if (busy || active()) return;
    const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
    if (!request) {
      if (!lockLandscape) onError("Este navegador no admite la pantalla completa desde el juego.");
      return;
    }
    busy = true;
    try {
      await request.call(root);
      // Prompt 20: Esc only closes windows. Chromium lets the page keep Esc while in fullscreen
      // (holding Esc still leaves); F11 or the ✕ button are the normal way out.
      if (!lockLandscape) {
        try { await keyboard()?.lock?.(["Escape"]); } catch {}
      }
      if (lockLandscape) {
        const orientation = screen.orientation as LandscapeOrientation | undefined;
        // El bloqueo de orientación es opcional, incluso al entrar correctamente.
        try { await orientation?.lock?.("landscape"); } catch {}
      }
    } catch {
      if (!lockLandscape) onError("El navegador no permitió activar la pantalla completa.");
    } finally {
      busy = false;
      sync();
    }
  }

  async function exit() {
    if (busy || !apiActive()) return;
    const leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
    if (!leave) return;
    busy = true;
    exitRequested = true;
    try {
      await leave.call(doc);
    } catch {
      exitRequested = false;
      onError("El navegador no permitió salir de pantalla completa.");
    } finally {
      busy = false;
      sync();
    }
  }

  function toggle() {
    if (apiActive()) return exit();
    if (browserActive()) {
      onError("Sal de pantalla completa con el control de tu navegador.");
      return;
    }
    return enter();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!matchesBinding("fullscreen", event)) return false;
    // El navegador es el único que puede cerrar su propio modo F11.
    if (!apiActive() && browserActive()) return true;
    if (!root.requestFullscreen && !root.webkitRequestFullscreen && !apiActive()) return true;
    event.preventDefault();
    if (!event.repeat) void toggle();
    return true;
  }

  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  window.addEventListener("resize", sync);
  displayMode.addEventListener("change", sync);
  return { enter, exit, toggle, handleKeydown, sync, get active() { return active(); } };
}
