import type { FlockId, Level, RaiderId } from "../core/types";
import { COLS, ROWS } from "../core/grid";
import { next } from "../core/rng";

// The puzzle yards themselves: what is in the eggs, and which chickens the foxes have to get past.
// The rules they are played by are in puzzles.ts.

// ---- Crack the eggs ----

const eggYard = (id: number, name: string, line: string, eggs: NonNullable<Level["eggs"]>, time: Level["time"] = "day"): Level => ({
  id, name, line, time, startCorn: 0, sky: 0, lull: 0, gap: 0, waves: 0, from: 0, to: 0, bigEvery: 99, pool: {}, eggs,
  // No bales here: with them, the way to do it would be to crack every egg at once and let them roll.
  hard: true, belt: { every: 0, holds: 7, deal: {} },
});

export const EGG_YARDS: readonly Level[] = [
  eggYard(201, "A dozen or so", "Crack them all. Some have a chicken in. Some do not.", { from: 6, birds: { henrietta: 7, tom: 2 }, raiders: { fox: 6 }, sure: 4 }),
  eggYard(
    202, "Mixed grill", "There is a Pepper in there somewhere, and so are the weasels.",
    { from: 5, birds: { henrietta: 8, pip: 1, shelly: 2, pepper: 2 }, raiders: { fox: 5, weasel: 2 }, sure: 6 }
  ),
  eggYard(203, "Sticky situation", "Clover, Ziggy and a great many buckets.", { from: 5, birds: { henrietta: 2, ziggy: 7, clover: 2, shelly: 2 }, raiders: { fox: 3, bucket: 4 }, sure: 7 }, "dusk"),
  eggYard(
    204, "Bad eggs", "Two badgers got in. Nobody knows how.",
    { from: 5, birds: { pip: 7, tom: 1, clover: 1, pepper: 2 }, raiders: { fox: 5, bucket: 1, weasel: 1, badger: 2 }, sure: 5 }, "dusk"
  ),
  eggYard(
    205, "The whole basket", "Twenty-five eggs, and one of them is a wolf.",
    { from: 4, birds: { pip: 9, henrietta: 1, duke: 2, pepper: 3 }, raiders: { fox: 6, bucket: 2, hawk: 1, wolf: 1 }, sure: 8 }, "night"
  ),
];

export const BASKET_ID = 200;
export const BASKET_NAME = "The bottomless basket";

/** The basket with no bottom: yard after yard until one is lost. `n` counts from 0. */
export function basketYard(n: number): Level {
  const deep = Math.min(4, 3 + Math.floor(n / 2));
  const total = deep * ROWS;
  const raiders: Partial<Record<RaiderId, number>> = {};
  const birds: Partial<Record<FlockId, number>> = {};
  const add = <K extends string>(to: Partial<Record<K, number>>, k: K, many: number) => {
    const m = Math.floor(many);
    if (m > 0) to[k] = (to[k] ?? 0) + m;
  };
  add(raiders, "bucket", n * 0.4);
  add(raiders, "weasel", n * 0.4);
  add(raiders, "hawk", n * 0.34);
  add(raiders, "badger", Math.min(5, (n - 3) * 0.34));
  add(raiders, "wolf", Math.min(3, (n - 8) * 0.25));
  let bad = Object.values(raiders).reduce((a, b) => a + b, 0);
  const foes = Math.min(total - 7, Math.round(total * Math.min(0.52, 0.4 + n * 0.012)));
  // Once the special ones fill it there are no plain foxes, and the plainest of what is left are dropped to fit.
  for (const k of ["weasel", "bucket", "hawk"] as const) while (bad > foes && (raiders[k] ?? 0) > 0) {
    raiders[k]!--;
    bad--;
  }
  add(raiders, "fox", foes - bad);
  const good = total - Math.max(foes, bad);
  // Once there are wolves in it there is something in it for wolves.
  add(birds, "pepper", n < 9 ? 1 : 2);
  add(birds, "duke", n < 9 ? 0 : 1);
  add(birds, "tom", good / 7);
  add(birds, "clover", good / 9);
  add(birds, "ziggy", n > 1 ? good / 7 : 0);
  let left = good - Object.values(birds).reduce((a, b) => a + b, 0);
  const pips = Math.floor(left * Math.min(0.9, 0.3 + n * 0.1));
  add(birds, "pip", pips);
  left -= pips;
  add(birds, "henrietta", left);
  const time = (["day", "dusk", "night"] as const)[n % 3];
  return eggYard(BASKET_ID, BASKET_NAME, "One yard after another, until one is lost.", { from: COLS - deep, birds, raiders, sure: 5 }, time);
}

// ---- The foxes' turn ----

const denYard = (id: number, name: string, line: string, corn: number, pack: readonly RaiderId[], rows: readonly string[], time: Level["time"] = "night"): Level => ({
  id, name, line, time, startCorn: corn, sky: 0, lull: 0, gap: 0, waves: 0, from: 0, to: 0, bigEvery: 99, pool: {}, den: { rows, pack },
});

export const DEN_YARDS: readonly Level[] = [
  denYard(301, "First night out", "Five nests, five lanes, and you are the fox.", 200, ["fox", "bucket"], ["g....", "gh...", "g.h..", "gh...", "g...."], "dusk"),
  denYard(302, "Wall to wall", "There is a Tom in the way. Somebody could go over the rest of them.", 300, ["fox", "bucket", "hawk"], ["ghh..", "gg..t", "g.hh.", "gh..s", "gg.h."]),
  denYard(303, "Underneath", "There is another way in, and it comes out behind them.", 450, ["fox", "bucket", "mole"], ["ghh.t", "hg.p.", "gg.h.", "gs.h.", "g.ppt"]),
  denYard(304, "Sticky feet", "Clover has been busy. Quick feet help, and so do thick skins.", 625, ["fox", "weasel", "bucket", "badger"], ["gg.c.", "ghc.t", "g.hhs", "gc.h.", "gg.p."], "dusk"),
  denYard(305, "The early bird", "Rusty is up, and Ziggy does not care about buckets.", 325, ["fox", "bucket", "hawk", "mole"], ["gz.h.", "ggr..", "gh.pt", "hgs..", "ggz.h"]),
  denYard(306, "Everybody out", "The best of the flock, and all of yours.", 650, ["fox", "weasel", "bucket", "hawk", "mole", "badger"], ["gpd..", "ggh.t", "shz.p", "ggc.h", "gdp.t"]),
];

export const DEN_ID = 300;
export const DEN_NAME = "All night long";

/** Puts a list in any old order. */
export function shuffle<T>(box: { seed: number }, list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(next(box) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

/** The run of yards that does not end. Corn left over goes on to the next. `n` counts from 0. */
export function denRun(n: number, seed: number, corn: number): Level {
  const box = { seed: seed ^ 0x3a7b11 };
  const birds: string[] = [];
  const add = (c: string, many: number) => { for (let i = 0; i < Math.floor(many); i++) birds.push(c); };
  // The Goldies are what pays for it all, so there are always eight.
  add("g", 8);
  add("p", Math.min(4, n * 0.4));
  add("h", 5 - Math.min(4, n * 0.4));
  add("t", Math.min(2, 1 + n * 0.2));
  add("s", Math.min(2, 0.5 + n * 0.25));
  add("c", Math.min(2, n * 0.25));
  add("z", Math.min(1, n * 0.2));
  add("d", Math.min(1, n * 0.125));
  while (birds.length < 25) birds.push(".");
  shuffle(box, birds);
  const rows = Array.from({ length: ROWS }, (_, r) => birds.slice(r * 5, r * 5 + 5).join(""));
  return denYard(DEN_ID, DEN_NAME, "One yard after another. What corn you have left goes with you.", corn, ["fox", "bucket", "weasel", "hawk", "mole", "badger"], rows);
}

