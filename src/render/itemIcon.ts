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
  '<path d="M4 10c2-2 4-2 6 0M4 16c2-2 4-2 6 0M4 22c2-2 4-2 6 0"/><path d="M12 22V11a6 6 0 0 1 12 0v14"/>',
  '<path d="M7 22A11 11 0 1 1 26 20"/><path d="M10 21A7.5 7.5 0 1 1 23.5 19.5"/><path d="M16 16l9 3.4"/><circle cx="16" cy="16" r="2.2"/>',
  '<circle cx="16" cy="16" r="8.5"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4"/><circle cx="16" cy="16" r="1.6"/><path d="M6 6l20 20"/>',
  '<path d="M3 8V3h5M29 8V3h-5M3 24v5h5M29 24v5h-5"/><path d="M6 8h6M20 8h6M6 24h6M20 24h6M6 8v16M26 8v16M6 16h3.2M22.8 16H26"/><path d="M16 9.5 22 16 16 22.5 10 16z" stroke="#ff347b" stroke-width="1.2" transform="translate(1.15 -.5)"/><path d="M16 9.5 22 16 16 22.5 10 16z" stroke="#00f0ff" stroke-width="1.2" transform="translate(-1.05 .55)"/><path d="M16 9.5 22 16 16 22.5 10 16z"/>',
];
const placeholder = '<rect x="8" y="8" width="16" height="16" rx="2"/><path d="M12 4v4m8-4v4M12 24v4m8-4v4M4 12h4m-4 8h4m16-8h4m-4 8h4"/><path d="m16 12 4 4-4 4-4-4z"/>';
export function itemIcon(name: string) {
  const w = weapons.indexOf(name), m = implants.indexOf(name);
  const index = w >= 0 ? w : m >= 0 ? weapons.length + m : -1;
  return (
    '<svg class="obj-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
    (shapes[index] ?? placeholder) +
    "</svg>"
  );
}
