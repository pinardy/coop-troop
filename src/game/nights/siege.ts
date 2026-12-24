import type { Game, Level } from "../core/types";

// The dens in the hedge, and going out to knock them down.

export interface SiegeRule {
  /** The lanes that have a den at the end of them. */
  dens: readonly number[];
}

export interface Siege {
  dens: { row: number; hp: number }[];
}

export const newSiege = (level: Level): Siege => ({ dens: level.siege!.dens.map((row) => ({ row, hp: 1 })) });

/** Once a tick, after everybody has moved. */
export function siegeStep(_g: Game) {}
