import type { Game, Level } from "../core/types";

// One thing in a pocket, out of the barn, to be used once in a night.

export type PocketId = "firework" | "bell" | "lolly" | "whistle";
export const POCKET_ORDER: readonly PocketId[] = ["firework", "bell", "lolly", "whistle"];

export interface Pocket {
  id: PocketId;
  used: boolean;
}

export const readPocket = (x: unknown): PocketId | null => POCKET_ORDER.find((k) => k === x) ?? null;
/** The nights there may be something in a pocket on. */
export const takesPocket = (_level: Level): boolean => false;

/** Once a tick, before the waves. */
export function pocketStep(_g: Game) {}
