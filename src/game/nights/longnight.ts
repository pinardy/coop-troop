import type { Level } from "../core/types";
import { LEVELS } from "./levels";

// One long night: the ten nights back to back, and the first one lost ends it. Each starts from a clear yard with
// its own corn, as it always does, so what goes from one to the next is only how many have been held.

export const LONG_ID = 500;
export const LONG_NAME = "One long night";

/** What has been asked of a night since this was first played. A best here is how many of them were held, so the run goes on asking what it always has. */
const AS_IT_WAS: Partial<Record<number, Pick<Level, "startCorn" | "to">>> = {
  5: { startCorn: 125, to: 14 }, 6: { startCorn: 150, to: 12 }, 8: { startCorn: 225, to: 22 }, 10: { startCorn: 275, to: 24 },
};

/** Night `n` of the run, counting from 0: the night it is made from as it used to be, with nobody to win and no challenge. */
export function longNight(n: number): Level {
  const leg = Math.min(n + 1, LEVELS.length);
  return { ...LEVELS[leg - 1], ...AS_IT_WAS[leg], id: LONG_ID, leg, unlock: undefined, challenge: undefined, halfway: undefined };
}
