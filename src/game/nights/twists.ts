import type { FlockId, Level, RaiderId } from "../core/types";
import { SWIFT, WEARY, fives } from "./handicaps";
import { fork, next } from "../core/rng";

// The daily yard's twist: one small thing that is not as it usually is, and different from one day to the next. It is
// something done to the yard once the rest of it has been worked out, and is the same for everyone, as the yard is.

export type TwistId = "nohen" | "lean" | "plenty" | "quick" | "bare" | "alone" | "rain" | "weary";

/** The first day with one, so that the yards before it are as they were. */
export const TWIST_FROM = "2026-12-26";

interface Twist {
  name(level: Level): string;
  /** What it does, for the sheet. */
  line(level: Level): string;
  /** Whether it makes sense in a yard, and would change anything there. */
  fits(level: Level): boolean;
  /** `box` is for anything there is to draw lots for. */
  on(level: Level, box: { seed: number }): Level;
}

const PLAIN: readonly FlockId[] = ["henrietta", "pip"];
/** Who throws in place of those two, the plainest first. */
const INSTEAD: readonly FlockId[] = ["puddles", "ziggy", "duke", "clover"];
const HARVEST = { corn: 2, raids: 1.3 };
export const QUICK = { cards: 0.6, sky: 0.6 };
/** How long corn takes to fall on a day with half of it to begin with. */
const HALF_SKY = 0.85;
/** How big the raids are with no bales. */
const BARE = 0.7;
const RAIN = { every: 10, most: 20 };
/**
 * Raiders that can make up a whole raid, what a crowd of them is called, and how big a raid of them alone is beside a
 * mixed one. Moles are not among them: nothing in most hands can deal with that many.
 */
const CROWDS: Partial<Record<RaiderId, [name: string, size: number]>> = { bucket: ["bucket foxes", 0.8], weasel: ["weasels", 1], hawk: ["hawks", 1], badger: ["badgers", 0.9] };
const crowds = (level: Level) => (Object.keys(CROWDS) as RaiderId[]).filter((k) => level.pool[k]);

export const TWISTS: Record<TwistId, Twist> = {
  nohen: {
    name: () => "No Henrietta",
    line: () => "She and Pip have the day off. Somebody else has to do the throwing.",
    fits: (l) => !!l.given?.some((k) => PLAIN.includes(k)),
    on: (l) => {
      const given = l.given!.filter((k) => !PLAIN.includes(k));
      for (const k of INSTEAD) if (given.length < l.given!.length && !given.includes(k)) given.push(k);
      return { ...l, given };
    },
  },
  lean: {
    name: () => "Half the corn",
    line: () => "Half as much to start with. After that it falls from the sky a little faster.",
    fits: (l) => l.startCorn > 0,
    on: (l) => ({ ...l, startCorn: fives(l.startCorn / 2), sky: l.sky * HALF_SKY }),
  },
  plenty: {
    name: () => "Harvest day",
    line: () => "Twice the corn to start with, and the raiders have heard about it: every raid is bigger.",
    fits: (l) => l.startCorn > 0,
    on: (l) => ({ ...l, startCorn: fives(l.startCorn * HARVEST.corn), from: l.from * HARVEST.raids, to: l.to * HARVEST.raids }),
  },
  quick: {
    name: () => "All in a hurry",
    line: () => "Raiders are quicker, cards come back sooner and corn falls faster.",
    fits: () => true,
    on: (l) => ({ ...l, haste: (l.haste ?? 1) * SWIFT, weary: (l.weary ?? 1) * QUICK.cards, sky: l.sky * QUICK.sky }),
  },
  bare: {
    name: () => "No bales",
    line: () => "The first raider through ends it, but the raids are smaller.",
    fits: (l) => !l.hard,
    on: (l) => ({ ...l, hard: true, from: l.from * BARE, to: l.to * BARE }),
  },
  alone: {
    name: (l) => `Only ${CROWDS[Object.keys(l.pool)[0] as RaiderId]?.[0] ?? "one kind"}`,
    line: () => "Nobody else is coming.",
    fits: (l) => crowds(l).length > 0,
    on: (l, box) => {
      const open = crowds(l), kind = open[Math.floor(next(box) * open.length)], [, size] = CROWDS[kind]!;
      return { ...l, pool: { [kind]: [1, 0] }, from: l.from * size, to: l.to * size };
    },
  },
  rain: {
    name: () => "Rain",
    line: () => "It does not let up, and the mud spreads.",
    // It spreads from mud that is there already.
    fits: (l) => !l.storm && !!l.terrain?.mud?.length,
    on: (l) => ({ ...l, storm: RAIN }),
  },
  weary: {
    name: () => "Sleepy heads",
    line: () => "Every card takes half as long again to come back.",
    fits: () => true,
    on: (l) => ({ ...l, weary: (l.weary ?? 1) * WEARY.cards }),
  },
};
export const TWIST_ORDER: readonly TwistId[] = ["nohen", "lean", "plenty", "quick", "bare", "alone", "rain", "weary"];

/** A yard with one twist or another. */
export const withTwist = (level: Level, id: TwistId, seed = 0): Level => ({ ...TWISTS[id].on(level, { seed }), twist: id });

/** What the twists' own lots are drawn from. */
const SEED = 20261226;
/** The `i`th time round the twists: all of them once, in an order of its own. */
function deck(i: number): TwistId[] {
  const box = { seed: fork(SEED, i) };
  const left = [...TWIST_ORDER];
  return TWIST_ORDER.map(() => left.splice(Math.floor(next(box) * left.length), 1)[0]);
}

/**
 * The daily yard with its twist for the day, or as it is if it comes before there were any. They are dealt like cards,
 * so that each comes round about as often as the rest. One that will not do for the day's yard gives way to the next
 * that will.
 */
export function twisted(level: Level): Level {
  if (!level.daily || level.daily < TWIST_FROM) return level;
  const [y, m, d] = level.daily.split("-").map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 86400000) || 0;
  const n = TWIST_ORDER.length, at = day % n, round = Math.floor(day / n);
  const order = deck(round);
  // The last of one time round is not the first of the next.
  if (order[0] === deck(round - 1)[n - 1]) [order[0], order[1]] = [order[1], order[0]];
  const id = [...order.slice(at), ...order.slice(0, at)].find((t) => TWISTS[t].fits(level));
  return id ? withTwist(level, id, fork(SEED, day)) : level;
}

/** What to say about a yard's twist, or null if it has none. */
export const twistWords = (level: Level) => (level.twist ? { name: TWISTS[level.twist].name(level), line: TWISTS[level.twist].line(level) } : null);
