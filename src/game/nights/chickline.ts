import type { Game, Raider } from "../core/types";
import { ENTRY } from "../core/numbers";
import { HZ, ROWS, sec } from "../core/grid";

// "The long way home": chicks who have been out in the hedge all day come home across the yard, one at a time. A signpost
// says which lane the next of them takes. Raiders in that lane go for her, and she sits down and waits to be rescued.

/** How many there are, and how many have to get home for the night to be held. */
export const CHICKS = 6;
export const CHICKS_NEEDED = 3;
/** The wave each of them comes with. Going by the waves, sending for one early hurries the chicks along too. */
const WITH = [2, 3, 5, 6, 8, 9];
/** How long she stands at the signpost before she sets out, which is when there is time to move it. */
export const CHICK_WAITS = sec(7);
/** Squares a second. Quicker than a fox and slower than a weasel. */
export const CHICK_PACE = 0.42;
/** How long she lasts with one raider at her, and how much of that comes back for every tick she is left alone. */
export const CHICK_LASTS = sec(7);
const PLUCKS_UP = 0.2;
/** Where a raider has come far enough out of the hedge to read the signpost. */
const READS = 9.2;
/** Where she is safe. */
const HOME = -0.25;

export interface Walker {
  /** Which of them she is, from 1. */
  id: number;
  row: number;
  x: number;
  /** Ticks she has left in her with a raider at her. */
  pluck: number;
  /** Above nothing while somebody has got to her, and for a tick after. */
  caught: number;
}

export interface ChickLine {
  kind: "chicks";
  /** The lane the signpost is in. */
  post: number;
  /** How many have set out, and the ticks until the next does, once she is at the signpost, or -1. */
  sent: number;
  wait: number;
  out: Walker[];
  home: number;
  lost: number;
}

export const chickLine = (): ChickLine => ({ kind: "chicks", post: (ROWS - 1) / 2, sent: 0, wait: -1, out: [], home: 0, lost: 0 });

export const chicksToCome = (a: ChickLine) => CHICKS - a.home - a.lost;
/** Three stars for all of them, two for all but one or two. */
export const chickStars = (a: ChickLine) => (a.home >= CHICKS ? 3 : a.home >= CHICKS - 2 ? 2 : 1);

/** Turns the signpost to a lane. Whoever is out already goes on as she was going. */
export function pointTo(g: Game, row: number): boolean {
  const a = g.aim;
  if (g.status !== "playing" || a?.kind !== "chicks" || !Number.isInteger(row) || row < 0 || row >= ROWS || row === a.post || a.sent >= CHICKS) return false;
  a.post = row;
  g.events.push({ type: "aim", what: "post", row, x: ENTRY });
  return true;
}

const reaches = (r: Raider, c: Walker) => c.row === r.row && r.x - c.x < 0.45 && r.x - c.x > -0.45;

/** A raider with a chick in reach and nothing else in its mouth stops for her. */
export function snapAt(a: ChickLine, r: Raider): boolean {
  const c = a.out.find((o) => reaches(r, o));
  if (!c) return false;
  c.caught = 2;
  c.pluck--;
  r.eating = true;
  return true;
}

/** The signpost is there for anyone to read: raiders coming out of the hedge in the next lane to it follow it too. */
function misled(g: Game, a: ChickLine) {
  for (const r of g.raiders) {
    if (r.x > READS || r.x < READS - 0.03 || Math.abs(r.row - a.post) !== 1 || r.flying || r.under || r.push > 0) continue;
    r.row = a.post;
    g.events.push({ type: "aim", what: "drawn", row: r.row, x: r.x });
  }
}

/** Returns the lane the last hope was lost in, or -1. */
export function chickLineStep(g: Game, a: ChickLine): number {
  misled(g, a);
  setOut(g, a);
  for (const c of [...a.out]) {
    if (c.pluck <= 0) {
      a.out.splice(a.out.indexOf(c), 1);
      a.lost++;
      g.events.push({ type: "aim", what: "chickLost", row: c.row, x: c.x });
      if (CHICKS - a.lost < CHICKS_NEEDED) return c.row;
    } else if (c.caught) c.caught--;
    else {
      c.pluck = Math.min(CHICK_LASTS, c.pluck + PLUCKS_UP);
      c.x -= CHICK_PACE / HZ;
      if (c.x > HOME) continue;
      a.out.splice(a.out.indexOf(c), 1);
      a.home++;
      g.events.push({ type: "aim", what: "chickHome", row: c.row, x: c.x });
    }
  }
  return -1;
}

function setOut(g: Game, a: ChickLine) {
  if (a.sent >= CHICKS || g.wave < WITH[a.sent]) return;
  if (a.wait < 0) {
    a.wait = CHICK_WAITS;
    g.events.push({ type: "aim", what: "chickWaits", row: a.post, x: ENTRY });
  }
  if (a.wait-- > 0) return;
  a.sent++;
  a.out.push({ id: a.sent, row: a.post, x: ENTRY - 0.2, pluck: CHICK_LASTS, caught: 0 });
  g.events.push({ type: "aim", what: "chickOff", row: a.post, x: ENTRY });
}
