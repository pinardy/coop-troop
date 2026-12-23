import type { Bird, Game, Level, Terrain } from "../core/types";
import { COLS, ROWS, sec } from "./levels";
import { THROWS } from "../core/yard";

// A rail down one column, and one wheelbarrow on it that holds one chicken. The player sends it to a lane and it
// rolls there. She does nothing while it rolls, and it rests between one trip and the next, so she can be in any
// lane but never in all of them.

/** Ticks to roll past one lane, and to stand before it can be sent off again. */
export const ROLL_TICKS = 18;
export const BARROW_REST = sec(3);
/** Ticks she takes to get her balance once it stops, before she throws. */
const STEADY = sec(0.3);

export interface Barrow {
  col: number;
  /** The lane it is in, which while it rolls is the nearest one. A raider in that lane can reach what is in it. */
  row: number;
  /** Where it is down the rail, in lanes, and the lane it is rolling to. The same number when it is standing. */
  at: number;
  to: number;
  /** The lane it has been told to go to once it has rested, or -1. */
  want: number;
  rest: number;
  /** Trips it has made, so that how it is done is only explained until it has been. */
  trips: number;
}

/** The column with a rail down it, or -1. A rail is not laid over water or mud, whatever the level says. */
export function railOf(t: Terrain | undefined): number {
  const col = t?.barrow;
  if (col === undefined || !Number.isInteger(col) || col < 0 || col >= COLS) return -1;
  return t!.pond?.length || t!.mud?.some(([, c]) => c === col) ? -1 : col;
}

export function newBarrow(level: Level): Barrow | null {
  const col = railOf(level.terrain);
  const row = (ROWS - 1) / 2;
  return col < 0 ? null : { col, row, at: row, to: row, want: -1, rest: 0, trips: 0 };
}

export const rolling = (g: Game) => !!g.barrow && g.barrow.at !== g.barrow.to;
/** The chicken in it. Nothing else can stand in that column. */
export const inBarrow = (g: Game): Bird | undefined => (g.barrow ? g.birds.find((b) => b.col === g.barrow!.col) : undefined);
export const isBarrowAt = (g: Game, row: number, col: number) => !!g.barrow && g.barrow.col === col && g.barrow.row === row;
/** The lane it will end up in, once it has done as it was last told. */
export const boundFor = (b: Barrow) => (b.want >= 0 ? b.want : b.to);

/** Sends the barrow to a lane. If it is rolling or resting it goes as soon as it can, and a new word takes the place of the last. */
export function wheel(g: Game, row: number): boolean {
  const b = g.barrow;
  if (g.status !== "playing" || !b || !Number.isInteger(row) || row < 0 || row >= ROWS || row === boundFor(b)) return false;
  b.want = row === b.to ? -1 : row;
  return true;
}

/** One tick of the barrow. Only called on a yard that has one. */
export function barrowStep(g: Game) {
  const b = g.barrow!;
  if (b.at !== b.to) {
    const left = b.to - b.at;
    b.at = Math.abs(left) < 1.5 / ROLL_TICKS ? b.to : b.at + Math.sign(left) / ROLL_TICKS;
    const row = Math.round(b.at);
    if (row !== b.row) {
      const bird = inBarrow(g);
      b.row = row;
      if (bird) bird.row = row;
    }
    if (b.at === b.to) {
      b.rest = BARROW_REST;
      const bird = inBarrow(g);
      if (bird && THROWS[bird.kind]) bird.cd = Math.max(bird.cd, STEADY);
      g.events.push({ type: "parked", row: b.row, col: b.col });
    }
    return;
  }
  if (b.rest > 0) b.rest--;
  if (b.want < 0 || b.rest > 0) return;
  b.to = b.want;
  b.want = -1;
  b.trips++;
  g.events.push({ type: "wheel", row: b.row, col: b.col });
}
