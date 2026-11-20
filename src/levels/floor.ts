import { W, H } from "../data/catalog";
export type Box = { x: number; y: number; w: number; h: number };
export type Room = {
  x: number;
  y: number;
  type: "start" | "combat" | "chest" | "clinic" | "boss";
  clear: boolean;
  used: boolean;
  orbs: { x: number; y: number; kind: "curacion" | "dorado" | "vital" }[];
  cover: Box[];
};
export const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export function floor(): Room[] {
  const rooms: Room[] = [];
  function add(x: number, y: number, type: Room["type"]) {
    const offset = Math.random() * 55;
    rooms.push({
      x,
      y,
      type,
      clear: type !== "combat" && type !== "boss",
      used: false,
      orbs: [],
      cover:
        type === "combat"
          ? [
              { x: W * 0.28, y: H * 0.3 + offset, w: 60, h: 70 },
              { x: W * 0.66, y: H * 0.6 - offset, w: 60, h: 70 },
            ]
          : [],
    });
  }
  // La ruta de combate no se cruza consigo misma. Las salas laterales albergan el cofre y la clínica.
  const vacant = (x: number, y: number) =>
    !rooms.some((r) => r.x === x && r.y === y);
  const options = (r: Room) =>
    dirs
      .map(([dx, dy]) => ({ x: r.x + dx, y: r.y + dy }))
      .filter(
        (p) =>
          vacant(p.x, p.y) &&
          rooms.filter((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1)
            .length === 1,
      );
  for (;;) {
    rooms.length = 0;
    add(0, 0, "start");
    const count = Math.random() < 0.5 ? 4 : 5;
    for (let i = 0; i <= count; i++) {
      const choices = options(rooms.at(-1)!);
      if (!choices.length) break;
      const p = choices[Math.floor(Math.random() * choices.length)];
      add(p.x, p.y, i === count ? "boss" : "combat");
    }
    if (rooms.at(-1)?.type !== "boss") continue;
    for (const [index, kind] of [
      [1, "chest"],
      [Math.ceil(count / 2), "clinic"],
    ] as const) {
      const choices = options(rooms[index]);
      if (!choices.length) break;
      const p = choices[Math.floor(Math.random() * choices.length)];
      add(p.x, p.y, kind);
    }
    if (rooms.at(-1)?.type === "clinic") return rooms;
  }
}
