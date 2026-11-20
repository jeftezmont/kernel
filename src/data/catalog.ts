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
export const firstFloorEncounters: Kind[][] = [
  ["sentry"],
  ["sentry", "sentry"],
  ["sentry", "node"],
  ["sentry", "hunter", "node"],
  ["sentry", "aegis", "node"],
];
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

export const weaponFiles = [
  {
    skill:
      "Atraviesa enemigos y rebota hasta tres veces. Salta mientras el disco está en vuelo para teletransportarte hasta él.",
    lore: "Los mensajeros del subsuelo usaban discos de retorno para cruzar puertas selladas. Alguien cambió el destino de retorno por las coordenadas del portador.",
  },
  {
    skill:
      "Avanza con un corte que devuelve los proyectiles enemigos. La sobrecarga amplía el arco de la hoja.",
    lore: "Esta hoja cortaba cables en las fundiciones del piso cero. Su dueña grabó en la empuñadura los nombres de quienes salieron por aquella brecha.",
  },
  {
    skill:
      "Lanza cinco perdigones que aturden. Un impacto cercano disipa 15 °C de calor.",
    lore: "Un técnico de refrigeración desvió la purga de sus compresores hacia cinco bocas. Cada disparo conserva el silbido de la vieja fábrica.",
  },
  {
    skill:
      "Dispara un proyectil perforante de alta velocidad que rebota una vez. Usa una pared para alcanzar al enemigo por detrás.",
    lore: "Dos raíles del último tren orbital siguen acelerando metal en este fusil. Bajo la culata aún se lee el nombre de su estación final.",
  },
];
