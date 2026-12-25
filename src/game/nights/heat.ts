import type { Bird, Game, Level } from "../core/types";

// The heat of the summer, and the shade there is from it.

export interface HeatRule {
  /** How far out from the henhouse there is shade to begin with, in squares, and how far by the last wave. */
  from: number;
  to: number;
}

export interface Heat {
  /** How far out the shade reaches now. */
  shade: number;
}

export const newHeat = (level: Level, _seed: number): Heat => ({ shade: level.heat!.from });

/** Whether a square is out of the sun, as every one is on a night without any. */
export const isShaded = (g: Game, _row: number, col: number): boolean => !g.heat || col < g.heat.shade;
/** Whether the sun has got to somebody, who is the slower for it. */
export const isHot = (g: Game, b: Pick<Bird, "row" | "col">): boolean => !!g.heat && !isShaded(g, b.row, b.col);

/** Once a tick, before anybody moves. */
export function heatStep(_g: Game) {}
