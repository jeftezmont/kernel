type Key = { code: string; shift?: boolean } | { key: string };
type KeyBinding = { description: string; keys: readonly Key[] };

export const INPUT_BINDINGS = {
  keyboard: {
    moveUp: { description: "Moverse / elegir en la clínica", keys: [{ code: "KeyW" }, { code: "ArrowUp" }] },
    moveLeft: { description: "Moverse / elegir en la clínica", keys: [{ code: "KeyA" }, { code: "ArrowLeft" }] },
    moveDown: { description: "Moverse / elegir en la clínica", keys: [{ code: "KeyS" }, { code: "ArrowDown" }] },
    moveRight: { description: "Moverse / elegir en la clínica", keys: [{ code: "KeyD" }, { code: "ArrowRight" }] },
    blink: { description: "Saltar o ir al disco", keys: [{ code: "Space" }] },
    emp: { description: "Ranura 2 · lanzar PEM", keys: [{ code: "Digit2" }, { code: "KeyC" }] },
    powerup: { description: "Ranura 3 · usar power-up", keys: [{ code: "Digit3" }] },
    interact: { description: "Interactuar / reanudar desde un punto de control", keys: [{ code: "KeyF" }] },
    weaponPrevious: { description: "Ciclar armas", keys: [{ code: "KeyQ" }] },
    weaponNext: { description: "Ciclar armas", keys: [{ code: "KeyE" }] },
    weaponSlot1: { description: "Ranura 1 · cambiar de arma", keys: [{ code: "Digit1" }] },
    // Inside the inventory window the number keys pick a weapon slot (they are PEM / power-up in play).
    menuSlot1: { description: "Elegir arma en el inventario", keys: [{ code: "Digit1" }] },
    menuSlot2: { description: "Elegir arma en el inventario", keys: [{ code: "Digit2" }] },
    menuSlot3: { description: "Elegir arma en el inventario", keys: [{ code: "Digit3" }] },
    inventory: { description: "Abrir inventario y baúl", keys: [{ code: "Tab", shift: false }] },
    minimap: { description: "Mostrar u ocultar el mapa", keys: [{ code: "KeyM" }] },
    largeMode: { description: "Modo grande", keys: [{ code: "KeyG" }] },
    fullscreen: { description: "Pantalla completa", keys: [{ code: "F11" }] },
    pause: { description: "Pausar / cerrar menú", keys: [{ code: "Escape" }] },
    restart: { description: "Reiniciar tras derrota o piso superado", keys: [{ code: "KeyR" }] },
    controls: { description: "Ver controles", keys: [{ key: "?" }] },
    menuFocus: { description: "Recorrer opciones del menú", keys: [{ code: "Tab", shift: false }] },
    menuFocusBack: { description: "Recorrer opciones del menú", keys: [{ code: "Tab", shift: true }] },
    confirm: { description: "Confirmar en el menú", keys: [{ code: "Enter" }] },
    menuActivate: { description: "Confirmar en el menú", keys: [{ code: "Space" }] },
  } satisfies Record<string, KeyBinding>,
  pointer: {
    aim: { label: "Ratón", description: "Apuntar" },
    follow: { label: "Cursor", description: "Moverse hacia el puntero" },
    fire: { label: "Clic izquierdo", description: "Disparar o lanzar", button: 0, mask: 1 },
    blink: { label: "Clic derecho", description: "Saltar o ir al disco", button: 2 },
    cycle: { label: "Rueda", description: "Ciclar armas" },
  },
};

export const { keyboard: KEY_BINDINGS, pointer: POINTER_BINDINGS } = INPUT_BINDINGS;
export type KeyAction = keyof typeof KEY_BINDINGS;
export const WEAPON_SLOT_ACTIONS = ["weaponSlot1"] as const;
export const MENU_SLOT_ACTIONS = ["menuSlot1", "menuSlot2", "menuSlot3"] as const;
export const MOVEMENT_ACTIONS = ["moveUp", "moveLeft", "moveDown", "moveRight"] as const;

const specialLabels: Record<string, string> = {
  Escape: "Esc", Space: "Espacio", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
};

const keysFor = (action: KeyAction): readonly Key[] => KEY_BINDINGS[action].keys;
const keyId = (binding: Key) => "key" in binding ? binding.key :
  (binding.shift ? "Shift+" : "") + binding.code;
const keyLabel = (binding: Key) => "key" in binding ? binding.key :
  (binding.shift ? "Shift+" : "") + (specialLabels[binding.code] ?? binding.code.replace(/^(Key|Digit)/, ""));

function matchesKey(binding: Key, event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return false;
  if ("key" in binding) return event.key === binding.key;
  return event.code === binding.code && (binding.shift === undefined || event.shiftKey === binding.shift);
}

export function matchesBinding(action: KeyAction, event: KeyboardEvent) {
  return keysFor(action).some((binding) => matchesKey(binding, event));
}

export function bindingHeld(action: KeyAction, held: ReadonlySet<string>) {
  return keysFor(action).some((binding) => "code" in binding && held.has(binding.code));
}

export function bindingLabels(action: KeyAction) {
  return keysFor(action).map(keyLabel);
}

export function pressedBindingIds(event: KeyboardEvent) {
  return Object.values(KEY_BINDINGS).flatMap(({ keys }: KeyBinding) =>
    keys.filter((binding) => matchesKey(binding, event)).map(keyId));
}

export function keyCaps(...actions: KeyAction[]) {
  const keys = new Map(actions.flatMap((action) => keysFor(action).map((binding) => [keyId(binding), keyLabel(binding)])));
  return Array.from(keys, ([id, label]) =>
    `<kbd class="keycap keyboard-hint" data-key-bind="${id}">${label}</kbd>`).join("");
}
