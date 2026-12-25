import type { Game, Level } from "../core/types";
import { between, fork, next } from "../core/rng";
import { COLS, HZ, isPond, rowsOf, sec } from "../core/grid";
import { seedFor } from "./plan";
import { isMud } from "../core/ground";
import { panPays } from "./farm";

// Popcorn. Now and then a red cob comes down in the yard, hot, and a few seconds later it goes off. Whoever taps it
// first has the corn. It is nothing to do with a golden cob, which a raider drops and a chicken is given.
//
// When and where are worked out from the night's seed and a count of those there have been, and never by drawing
// from the yard's own luck, so everything else about a night is just as it would be without.

/** What one is worth, whatever cobs are worth tonight, and how long it lies there. */
export const POP_PAYS = 75;
export const POP_LIES = 6 * HZ;
/** Seconds between one and the next, and from the first wave to the first of them. */
const APART = [40, 70] as const;
/** How far up the yard it drops in from, and how many squares it falls in a second. */
const FROM = 3;
const FALLS = 6;
/** The first daily yard to have any, so that those before it are as they were. */
const POP_FROM = "2026-12-26";
/** Which of the things worked out from a night's seed this is. */
const POP = 0x706f70;

/** The popcorn of a night: what it is worked out from, which is next, and ticks until then. */
export interface Popcorn {
  seed: number;
  n: number;
  clock: number;
}

/**
 * Whether a night has any: only where corn falls, and not on the first night, which has enough to learn. A yard somebody made is left as they made it,
 * and a night that comes round with the calendar has enough going on.
 */
export const hasPopcorn = (l: Level) =>
  l.sky > 0 && l.id !== 1 && !l.belt && !l.eggs && !l.den && !l.stand && !l.versus && !l.lead && !l.own && !l.fete && (!l.daily || l.daily >= POP_FROM);

export function newPopcorn(level: Level, seed: number): Popcorn | null {
  if (!hasPopcorn(level)) return null;
  const own = fork(seedFor(level, seed), POP);
  return { seed: own, n: 1, clock: sec(between({ seed: fork(own, 0) }, ...APART)) };
}

/** One tick of waiting for the next. It does not start until the first wave has. */
export function popcornStep(g: Game) {
  const p = g.pop!;
  if (g.wave < 1 || --p.clock > 0) return;
  const box = { seed: fork(p.seed, p.n) };
  p.clock = sec(between(box, ...APART));
  const dry: [number, number][] = [];
  for (let row = 0; row < rowsOf(g.level); row++) for (let col = 0; col < COLS; col++) if (!isPond(g.level, row) && !isMud(g, row, col)) dry.push([row, col]);
  const [row, col] = dry[Math.floor(next(box) * dry.length)];
  const restY = row + 0.6;
  // Numbered on its own, backwards, so that nothing else in the yard gets another number than it would have had.
  g.drops.push({ id: -p.n, x: col + 0.5, y: restY - FROM, vx: 0, vy: FALLS / HZ, restY, landed: false, life: POP_LIES, value: POP_PAYS + panPays(g), pop: true });
  p.n++;
}
