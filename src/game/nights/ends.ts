import type { Game, Level } from "../core/types";

// Nights with a hedge at either end and the henhouse in the middle, so that they come from both sides.

export interface EndsRule {
  /** The wave the first of them come round the back with. */
  from: number;
}

export interface Ends {
  /** Whether anybody has come round the back yet. */
  round: boolean;
}

export const newEnds = (_level: Level, _seed: number): Ends => ({ round: false });

/** Once a tick, before the waves. */
export function endsStep(_g: Game) {}
