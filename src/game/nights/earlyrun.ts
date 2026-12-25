import type { Game, Level } from "../core/types";
import { sec } from "../core/grid";
import { ROAD, SPECIALS } from "./levels";
import { noBonus } from "./pedlar";

// A run: one wave after another sent for early. The corn for sending one grows with every one before it that was, so a
// quiet yard is a choice between a rest and a risk. It is over when a bale is spent, or when a wave comes without having
// been sent for. Nothing that has been paid is ever taken back, so whoever would rather wait has lost nothing by it.

/** Corn more for each wave already in the run, and the most it ever comes to. */
export const RUN_STEP = 10;
export const RUN_MOST = 50;
/** Ticks there have to have been to send for a wave in, once the one before was all in, for a run to be over when it comes by itself. */
const FAIR = sec(2);
/** From how many in a row it is worth telling of when the night is over. */
export const RUN_TOLD = 5;

/** The waves sent for in a row so far, the most there have been tonight, and what all of it has paid on top of the usual. */
export interface EarlyRun {
  n: number;
  best: number;
  paid: number;
}
/** How a run ends: a bale was spent, a wave came by itself, or one was sent with next to no time in hand. */
export type RunEnds = "bale" | "came" | "slow";

/**
 * Whether there are runs to be had: on the road's nights and those off it that are paid for in corn. Not where a score or a
 * time is kept to be held up against others, nor in a puzzle, a yard of somebody's own or a longer journey. And not where
 * there are dens to knock down: the raids there have no last one, so a run would pay for leaving the dens alone.
 */
export const takesRun = (l: Level): boolean =>
  !l.belt && !l.siege && !l.leg && !l.draft && !l.way && !l.daily && !l.given && !l.own && !l.versus && !l.rush && !l.endless && !l.eggs && !l.den && !l.stand && !l.sandbox && !l.showdown
    && (!!l.second || [...ROAD, ...SPECIALS].some((o) => o.id === l.id));

export const newRun = (): EarlyRun => ({ n: 0, best: 0, paid: 0 });

/** The run, while there is anything in it for anybody: the pedlar has a bargain that puts a stop to corn for sending early. */
export const runOf = (g: Game): EarlyRun | undefined => (g.run && !noBonus(g) ? g.run : undefined);

/** What sending the next wave early would pay on top of the usual, with so many in the run already. */
export const runPays = (n: number) => Math.min(RUN_MOST, n * RUN_STEP);
export const runBonus = (g: Game) => runPays(runOf(g)?.n ?? 0);

/** One more. `more` is what it paid on top. */
export function growRun(g: Game, more: number) {
  const run = runOf(g);
  if (!run) return;
  run.n++;
  run.best = Math.max(run.best, run.n);
  run.paid += more;
}

/** That is the end of it. One wave sent is no run yet, and goes by without a word. */
export function endRun(g: Game, why: RunEnds) {
  const { n } = g.run ?? newRun();
  if (!n) return;
  g.run!.n = 0;
  if (n > 1 && !noBonus(g)) g.events.push({ type: "runOver", n, why });
}

/** A wave is coming in that nobody sent for, though there were `room` ticks to do it in. With next to none, that is nobody's fault. */
export function cameByItself(g: Game, room: number) {
  if (room >= FAIR) endRun(g, "came");
}
