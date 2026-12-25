import type { Level, Spawn, RaiderId, Wave } from "../core/types";
import { isBoss } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { weighted, next, between, fork } from "../core/rng";
import { HZ, PADDOCK, ROWS, isPond, sec } from "../core/grid";
import { withGate } from "./gate";
import { withLean } from "./duo";
import { standPlan } from "../puzzles/stand";
import { rushPlan } from "./rush";
import { swollen } from "./swell";
import { weekRaids } from "./busyweek";

// Works out who comes, down which lane and when: a wave at a time, or the whole of a night ahead.

/** Every this many waves, somebody has one. */
const EVERY = 3;

/** Which of the raiders of wave `n` (from 1) has a golden cob on it, or -1. */
export function goldAt(level: Level, n: number, spawns: readonly Spawn[]): number {
  if (n % EVERY !== 0 || level.id === 1 || level.stand) return -1;
  // From the middle of the wave: neither the first in, before anything is ready, nor a magpie or a raccoon, who would only take it away again.
  // Nor anybody who comes by the gate, who may yet be kept out: see gate.ts.
  const from = Math.floor(spawns.length / 2);
  for (let i = 0; i < spawns.length; i++) {
    const at = (from + i) % spawns.length;
    if (spawns[at].row !== PADDOCK && spawns[at].kind !== "magpie" && spawns[at].kind !== "raccoon" && spawns[at].kind !== "slink" && !isBoss(spawns[at].kind)) return at;
  }
  return -1;
}

/** The wave each raider first joins the endless night in. */
const ENDLESS_FROM: Record<RaiderId, number> = {
  fox: 0, weasel: 2, bucket: 3, magpie: 4, hawk: 5, badger: 7, mole: 9, wolf: 11, coat: 13, hedgehog: 15, newt: 17, stoat: 999, sledge: 999,
  raccoon: 999, reynard: 999, bruin: 999, boreas: 999, tusker: 999, slink: 999, rats: 999, rat: 999, otter: 999, toad: 999, stilts: 999, lizard: 999, goat: 999, percival: 999,
};

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

/** The most a raid of the endless night grows to. Past this the yard is only a crowd, and slow to draw, so the raiders get tougher instead. */
const CROWD = 75;
/** How much faster an endless night grows with two holding it. */
const PAIR_GROWTH = 1.6;
/** How much tougher the raiders of an endless wave are, counting from 1: nothing for the first ten waves, then more and more. */
export const toughness = (wave: number): number => {
  const past = Math.max(0, wave - 10);
  return 1 + past * 0.03 + past * past * 0.0025;
};

/** How far through the night wave `i` (from 0) is, from 0 to 1. */
const through = (level: Level, i: number) => (level.waves > 1 ? i / (level.waves - 1) : 1);

/** How big wave `i` (from 0) is, before a big raid's extra. */
function sizeOf(level: Level, i: number): number {
  // The last part hardly shows for twenty waves. It is there to catch up with a flock that has a dozen boons.
  if (level.endless) return Math.min(CROWD, level.from + (i * 1.4 + i * i * 0.12 + i * i * i * 0.0015) * (level.pair ? PAIR_GROWTH : 1));
  return swollen(level, i, level.from + (level.to - level.from) * Math.pow(through(level, i), 1.15));
}

/** Works out one wave: who comes, down which lane, and when. */
export function makeWave(level: Level, i: number, box: { seed: number }): Wave {
  const last = !level.endless && i === level.waves - 1;
  const big = last || (i + 1) % level.bigEvery === 0;
  // A boss is the last wave's extra, so the raid that comes with one is an ordinary big one.
  let budget = sizeOf(level, i) * (last && !level.boss ? 2 : big ? 1.6 : 1);
  const kinds: RaiderId[] = [];
  const add = (k: RaiderId) => {
    kinds.push(k);
    budget -= RAIDERS[k].weight;
  };
  const pool = Object.keys(level.pool) as RaiderId[];
  const from = (k: RaiderId) => level.pool[k]![1];
  // The night a raider is first met, it turns up in the wave that brings it in. Whoever made a yard asked for each
  // of the raiders in it, so there they all do, however small the raids.
  for (const k of level.own ? pool : pool.filter((o) => o === level.meet && o !== "fox")) if (i === Math.ceil(from(k) * (level.waves - 1) - 1e-9)) add(k);
  const open = pool.filter((k) => (level.endless ? i >= ENDLESS_FROM[k] : through(level, i) >= from(k) - 1e-9));
  const odds = Object.fromEntries(open.map((k) => [k, level.pool[k]![0]]));
  while (budget >= 0.95) {
    const k = weighted(box, odds) as RaiderId;
    // No room left for that one: a fox, or where the player's own yard has none, the smallest there is.
    if (RAIDERS[k].weight <= budget + 0.3) add(k);
    else add(level.pool.fox ? "fox" : open.reduce((a, b) => (RAIDERS[b].weight < RAIDERS[a].weight ? b : a)));
  }
  // Slow ones first, so the quick ones catch them up and they arrive together.
  if (big) kinds.sort((a, b) => RAIDERS[a].speed - RAIDERS[b].speed);
  const spawns: Spawn[] = [];
  let at = big ? 3.2 * HZ : 0;
  let lastRow = -1;
  let twice = false;
  const dry = Array.from({ length: ROWS }, (_, r) => r).filter((r) => !isPond(level, r));
  for (const kind of kinds) {
    let row = Math.floor(next(box) * ROWS);
    // Never three in a row down the same lane: a raid spreads out.
    if (row === lastRow && twice) row = (row + 1 + Math.floor(next(box) * (ROWS - 1))) % ROWS;
    // A mole cannot tunnel under water.
    if (kind === "mole" && isPond(level, row)) row = dry[Math.floor(next(box) * dry.length)];
    twice = row === lastRow;
    lastRow = row;
    spawns.push({ at: Math.round(at), kind, row });
    // However many there are, a wave is all in within about eighteen seconds.
    at += Math.min(between(box, big ? 0.35 : 1.4, big ? 1.1 : 3.4), 18 / kinds.length) * HZ;
  }
  if (last && level.boss) spawns.push({ at: sec(6), kind: level.boss, row: 2 });
  spawns.sort((a, b) => a.at - b.at);
  return { big, spawns };
}

/** Which of the things worked out from a scratch flock's seed a yard's raids are: see draft.ts. */
export const DRAFT_RAIDS = 1;
/** And where those of the yards along a winding road begin: see winding.ts. */
export const WAY_RAIDS = 2048;

/**
 * The seed a night is played from. The daily yard is the same for everyone, so its comes from the date and not from the
 * clock. A last stand is the same every time, and so is each yard of a run with a scratch flock or along the winding
 * road, so that leaving one before it starts is no way to a kinder raid.
 */
export const seedFor = (level: Level, seed: number) => (level.daily
  ? hash(level.daily)
  : level.stand
    ? level.id * 7919
    : level.draft
      ? fork(level.draft.seed, level.draft.held * 4 + DRAFT_RAIDS)
      : level.way ? fork(level.way.seed, WAY_RAIDS + level.way.path.length * 4 + level.way.path[level.way.path.length - 1]) : level.week ? weekRaids(level.week) : seed);

/** The whole night, worked out ahead. The endless night is worked out a wave at a time instead. */
export function makePlan(level: Level, seed: number): Wave[] {
  if (level.endless) return [];
  if (level.stand) return standPlan(level);
  if (level.rush) return rushPlan(seedFor(level, seed), level.pair);
  const from = seedFor(level, seed);
  const box = { seed: from ^ 0x51f15e };
  const plan: Wave[] = [];
  for (let i = 0; i < level.waves; i++) plan.push(makeWave(level, i, box));
  return withLean(level, withGate(level, plan, from), from);
}
