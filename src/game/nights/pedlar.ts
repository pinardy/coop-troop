import type { Game, Level } from "../core/types";

// The pedlar, who calls between two waves with a bargain or two.

export interface Pedlar {
  /** The wave he comes after. */
  after: number;
}

export const newPedlar = (_level: Level, _seed: number): Pedlar => ({ after: 0 });

/** Once a tick, before the waves. */
export function pedlarStep(_g: Game) {}
