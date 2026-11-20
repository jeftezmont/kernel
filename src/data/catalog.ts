export const W = 1080,
  H = 600,
  STEP = 1 / 60,
  TAU = Math.PI * 2;
export const weapons = [
  "Disco de plasma",
  "Katana térmica",
  "Escopeta de distorsión",
  "Cañón de riel de rebote",
];
export const implants = [
  "Refrigeración líquida",
  "Piernas hidráulicas",
  "Amplificador de rebotes",
  "Escudo de emergencia",
  "Imán de créditos",
  "Córnea táctica",
];
export const enemies = {
  sentry: { hp: 38, speed: 65, color: "#ff488d" },
  aegis: { hp: 64, speed: 47, color: "#ffc548" },
  node: { hp: 58, speed: 0, color: "#bc72ff" },
  hunter: { hp: 46, speed: 48, color: "#ff714d" },
  boss: { hp: 620, speed: 0, color: "#ff347b" },
};
export type Kind = keyof typeof enemies;
export const cyan = "#00f0ff",
  pink = "#ff347b",
  lime = "#a8ff35";

export const roomNames = {
  start: "Entrada",
  combat: "Combate",
  chest: "Cofre",
  clinic: "Clínica",
  boss: "Jefe",
} as const;
