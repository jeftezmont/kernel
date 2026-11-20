// Prompt 24 · Power-ups: a single consumable slot (key 3 / tap), all tied to heat.
export type PowerUpId = "purga" | "sobrecarga" | "escudo" | "dron";

export const POWERUPS: Record<PowerUpId, { name: string; short: string; desc: string; color: string }> = {
  purga: { name: "Purga térmica", short: "Purga", desc: "−40 °C al instante", color: "#79dfff" },
  sobrecarga: { name: "Sobrecarga", short: "Sobrecarga", desc: "Overclock 6 s aunque estés frío", color: "#ff537f" },
  escudo: { name: "Escudo de datos", short: "Escudo", desc: "absorbe el siguiente golpe", color: "#53f8ed" },
  dron: { name: "Dron centinela", short: "Dron", desc: "dispara 8 s al enemigo más cercano", color: "#a8ff35" },
};

export const POWERUP_IDS = Object.keys(POWERUPS) as PowerUpId[];

export const POWERUP_TUNING = {
  purge: 40,            // °C removed by Purga térmica
  overdrive: 6,         // s of forced Overclock from Sobrecarga
  shieldCap: 3,         // max armor after Escudo de datos
  drone: 8,             // s the Dron centinela lasts
  droneRate: 0.35,      // s between drone shots
  droneRange: 560,
  droneSpeed: 820,
  droneOrbit: 26,
  commonChestChance: 0.4, // common / small chest gives a power-up instead of its usual loot (if the slot is empty)
  rareChestChance: 0.25,  // rare chest also gives a power-up
  duplicateCredits: 10,   // slot already full: credits instead
};

export const randomPowerup = () => POWERUP_IDS[Math.floor(Math.random() * POWERUP_IDS.length)];
