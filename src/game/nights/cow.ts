import type { Game } from "../core/types";
import { sec } from "../core/grid";

// Gladys, a cow from next door. She comes in through the hedge, stands about in a lane for as long as she likes the grass
// there, and goes home again. She is on nobody's side. While she is in a lane nothing gets past her: what is thrown stops
// at her, and raiders on foot queue up behind. Whatever is on the wing goes over, a boot goes over, and a mole goes under.
//
// Where she is and what she is in the way of is here, and leans on next to nothing. What she does about it is in graze.ts.

export const COW = "Gladys";

/** Half as long as she is, in squares, and how much room she leaves between herself and a chicken. */
export const FLANK = 0.7;
export const SPARE = 0.05;
/** Ticks it takes her to step over into the next lane, and to make up her mind to go anywhere, when she shows which way. */
export const STEP_OVER = sec(1.6);
export const PONDERS = sec(2.5);
/** Seconds of warning before she comes in. */
export const COW_WARNING = 5;
/** How much further back each raider behind the first of them stands, and how many are kept in line before they bunch up. */
const APART = 0.32;
const LINE = 4;
/** How far past the hedge she is when she is out of sight. */
export const GATE_OUT = 11;

export type CowNews = "coming" | "in" | "over" | "home" | "gone" | "munch" | "pat" | "bump" | "shooed";

export interface Cow {
  id: "cow";
  /** The box all of it is drawn from. */
  seed: number;
  /** Visits there are still to come tonight, the wave of the next, or 0, and ticks into it. */
  calls: number;
  wave: number;
  after: number;
  /** Next door, about to come in, on her way in, standing about, stepping over into the next lane, or on her way home. */
  at: "away" | "coming" | "in" | "grazing" | "over" | "home";
  /** Ticks of that so far. */
  t: number;
  /** The lane she is in or stepping into, and the one she is stepping out of. */
  row: number;
  from: number;
  /** The middle of her along the lane, where she means to stop, and which way she faces: -1 is towards the henhouse. */
  x: number;
  to: number;
  way: 1 | -1;
  /** She got somewhere this tick, and was not kept standing. */
  goes: boolean;
  /** Ticks left before she has had enough of this lane, how many more corn may add to that, and lanes she will still try. */
  stay: number;
  fill: number;
  moves: number;
  /** Where she goes after: a lane up or down, or 0 for home. */
  next: 1 | -1 | 0;
  /** Ticks into a cob. */
  bite: number;
  /** Fern has had a word. */
  quick: boolean;
}

/** The cow, if she is on the grass. */
export const cowOut = (g: Game): Cow | undefined => (g.visitor?.id === "cow" && g.visitor.at !== "away" && g.visitor.at !== "coming" ? g.visitor : undefined);
/** The lane she is in the way in, which half way over into another is that one. */
export const cowLane = (c: Cow) => (c.at === "over" && c.t * 2 < STEP_OVER ? c.from : c.row);
const cowIn = (g: Game, row: number): Cow | undefined => { const c = cowOut(g); return c && cowLane(c) === row ? c : undefined; };

/** Whether any of her is over a square, so that nobody can be put there. */
export function cowOn(g: Game, row: number, col: number): boolean {
  const c = cowOut(g);
  if (!c || (row !== c.row && (c.at !== "over" || row !== c.from))) return false;
  return col < c.x + FLANK - SPARE && col + 1 > c.x - FLANK + SPARE;
}

/** Whether she stands between two places in a lane. */
export function cowBetween(g: Game, row: number, near: number, far: number): boolean {
  const c = cowIn(g, row);
  return !!c && near < c.x && far > c.x;
}

/** Something thrown has come to her, and that is as far as it goes. */
export function cowStops(g: Game, row: number, x: number): boolean {
  const c = cowIn(g, row);
  if (!c || Math.abs(x - c.x) > FLANK) return false;
  g.events.push({ type: "cow", what: "pat", row, x });
  return true;
}

/** Where a raider behind her has to wait: at her heels, or behind whoever is there already. Null if she is not in its way. */
export function queueAt(g: Game, r: { id: number; row: number; x: number }): number | null {
  const c = cowIn(g, r.row);
  if (!c || r.x <= c.x) return null;
  const before = g.raiders.filter((o) => o.row === r.row && o.x > c.x && !o.flying && !o.under && (o.x < r.x || (o.x === r.x && o.id < r.id))).length;
  return c.x + FLANK + APART * Math.min(LINE, before);
}

/** The cow, if she is who Fern would come to first in a lane. Half way between two of them she cannot be hurried. */
export function cowFor(g: Game, row: number): Cow | undefined {
  const c = cowIn(g, row);
  return c && c.at !== "over" && c.at !== "home" && c.x < 9 ? c : undefined;
}

/** She is told to go home, and goes. */
export function moveCow(g: Game) {
  const c = cowOut(g);
  if (!c || c.at === "over") return;
  Object.assign(c, { at: "home", t: 0, way: 1, quick: true, bite: 0 });
  g.events.push({ type: "cow", what: "shooed", row: c.row, x: c.x });
}
