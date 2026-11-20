// Prompt 36 · Room objectives. Each mode is an Encounter plugged into the room when it is entered.
// (Stub: the real modes are implemented by the objectives work.)
import type { Encounter } from "./battle";
import type { Game } from "./sim";
import type { Room } from "../levels/floor";

export function createRoomMode(_g: Game, _room: Room): Encounter | undefined {
  return undefined;
}
