import type { Game, Level } from "../core/types";

// Nights made for two, who have half of the yard each.

export interface DuoRule {
  /** The lanes that are the first player's. The rest are the second's. */
  mine: readonly number[];
}

export interface Duo {
  /** How many have been handed over the fence. */
  passed: number;
}

export const newDuo = (_level: Level, _seed: number): Duo => ({ passed: 0 });

/** Once a tick, before anybody moves. */
export function duoStep(_g: Game) {}
