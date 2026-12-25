import type { Level } from "../core/types";
import { LEVELS } from "./levels";

// One long night: the ten nights back to back, and the first one lost ends it. Each starts from a clear yard with
// its own corn, as it always does, so what goes from one to the next is only how many have been held.

export const LONG_ID = 500;
export const LONG_NAME = "One long night";

/** Night `n` of the run, counting from 0: the night it is made from, with nobody to win and no challenge. */
export function longNight(n: number): Level {
  const leg = Math.min(n + 1, LEVELS.length);
  return { ...LEVELS[leg - 1], id: LONG_ID, leg, unlock: undefined, challenge: undefined, halfway: undefined };
}
