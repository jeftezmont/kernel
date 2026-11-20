import { weapons, implants } from "../data/catalog";

const shapes = [
  '<ellipse cx="16" cy="17" rx="13" ry="7" transform="rotate(-28 16 17)"/><ellipse cx="16" cy="17" rx="5" ry="2.7" transform="rotate(-28 16 17)"/><path d="m3 20 6-7m14 7 6-7"/>',
  '<path d="m5 28 7-8m-5-2 8 7m-4-6L27 3q1 8-13 19z"/>',
  '<path d="m3 17 17-10 5 4-17 11zm5 4-1 5 3 1 4-7m4-10 4 4m1-6 4-2m-2 7 5-1"/>',
  '<path d="m2 23 20-18 3 2L7 25zm7 4L28 9l2 2-18 17M12 15l6 6m-3-9 6 6"/>',
  '<path d="M16 3q-9 12-9 17a9 9 0 0 0 18 0q0-5-9-17zm-4 17q0 4 4 5"/>',
  '<path d="m12 4 7 2-3 9-4 2-2 7 6 1-1 3H5l4-14 3-2zm10 4 4 2-4 10-3 1"/>',
  '<path d="m3 24 9-15 6 12 9-16m-6 1 7-2-1 7"/>',
  '<path d="m16 3 11 4-2 13-9 8-9-8L5 7zm-6 12h12m-6-6v12"/>',
  '<path d="M5 5v13a11 11 0 0 0 22 0V5h-6v13a5 5 0 0 1-10 0V5zm0 6h6m10 0h6"/>',
  '<path d="M2 16q14-19 28 0-14 19-28 0z"/><circle cx="16" cy="16" r="5"/>',
];
export function itemIcon(name: string) {
  const w = weapons.indexOf(name),
    index = w < 0 ? weapons.length + implants.indexOf(name) : w;
  return (
    '<svg class="obj-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
    shapes[index] +
    "</svg>"
  );
}
