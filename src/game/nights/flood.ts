import type { Game, Level } from "../core/types";

// The river, which comes up into a lane for a while and goes down again.

export interface FloodRule {
  /** The lanes it may come up into, seconds from the end of one flood to the start of the next, and how long each lasts. */
  lanes: readonly number[];
  every: number;
  lasts: number;
}

export interface Flood {
  /** The lanes under water now, and those it is about to come up into. */
  under: number[];
  coming: number[];
}

export const newFlood = (_level: Level, _seed: number): Flood => ({ under: [], coming: [] });

/** Whether a lane is under flood water just now. A pond is another thing, and always there: see `isWater`. */
export const isFlooded = (g: Game, row: number): boolean => !!g.flood?.under.includes(row);
/** Whether it is about to be. */
export const floodComing = (g: Game, row: number): boolean => !!g.flood?.coming.includes(row);

/** Once a tick, before anybody moves. */
export function floodStep(_g: Game) {}
