import type { Game, Level } from "../core/types";
import { ENDLESS } from "./levels";

// The farm between nights. Corn left in the store when a night has been held goes into the barn, and buys small
// things for the farmyard that last. As handicaps are, what has been built is something done to a night before it
// starts, so a yard with it is as fixed by its seed and its taps as any other. All of it together is worth about as
// much as one or two upgrades: enough to be felt, and not enough to hold a night.

export type PerkId = "store" | "butt" | "trough" | "pan" | "ribbons" | "loft" | "bell" | "perch";
/** How many steps of each have been built. What has not been started is left out. */
export type Farm = Partial<Record<PerkId, number>>;

interface Perk {
  name: string;
  /** What it does once so many steps are built, and what each step costs, in corn from the barn. */
  steps: readonly { line: string; cost: number }[];
}

/** What each step comes to. Corn to begin with; what is left of the time between cobs from the sky, of a card's rest and of the price of a promotion; and corn for popcorn. */
const STORE = [0, 20, 40, 60];
const BUTT = [1, 0.9, 0.83];
const TROUGH = [1, 0.9, 0.83];
const PAN = [0, 25, 50];
const RIBBONS = [1, 0.9, 0.8];
/** What is left of the price of the first bale of a night. */
const LOFT = 0.5;

export const PERKS: Record<PerkId, Perk> = {
  store: { name: "Corn store", steps: [{ line: "20 more corn to start with.", cost: 60 }, { line: "40 more corn to start with.", cost: 90 }, { line: "60 more corn to start with.", cost: 120 }] },
  butt: { name: "Water butt", steps: [{ line: "Corn falls from the sky a tenth more often.", cost: 80 }, { line: "Corn falls from the sky a fifth more often.", cost: 120 }] },
  trough: { name: "Long trough", steps: [{ line: "Cards are ready again a tenth sooner.", cost: 70 }, { line: "Cards are ready again a sixth sooner.", cost: 110 }] },
  pan: { name: "Popping pan", steps: [{ line: "Popcorn is worth 100 corn, not 75.", cost: 60 }, { line: "Popcorn is worth 125 corn, not 75.", cost: 90 }] },
  ribbons: { name: "Ribbon box", steps: [{ line: "Promotions cost a tenth less.", cost: 80 }, { line: "Promotions cost a fifth less.", cost: 120 }] },
  loft: { name: "Hayloft", steps: [{ line: "The first bale you buy each night is half price.", cost: 100 }] },
  bell: { name: "Gate bell", steps: [{ line: "Shows which lanes the next raid is coming down.", cost: 120 }] },
  perch: { name: "Seventh perch", steps: [{ line: "Take seven cards, not six.", cost: 280 }] },
};
/** In the order they are shown, which is also the order they are kept in if there is not the corn for all of them. */
export const PERK_ORDER = Object.keys(PERKS) as PerkId[];

const at = (level: Level, id: PerkId) => level.farm?.[id] ?? 0;

/** Whether the farm counts for anything in a night: only one played alone, as it was made or on Easy. A medal for Hard, points for handicaps and a score all mean what they always have. */
export const takesFarm = (l: Level) =>
  !l.hard && !l.handicaps && !l.pair && !l.versus && !l.own && !l.daily && !l.leg && !l.week && !l.draft && !l.way && !l.sandbox && !l.eggs && !l.den && !l.stand && !l.rush && l.set !== "hers";

/** The same night with what has been built. With nothing built, or on a night it does not count for, it is the night as it was. */
export function farmed(level: Level, farm: Farm | undefined): Level {
  if (!farm || !PERK_ORDER.some((id) => farm[id]) || !takesFarm(level)) return level;
  const { store = 0, butt = 0, trough = 0 } = farm;
  return {
    ...level, farm, sky: level.sky * BUTT[butt],
    // On a belt there is no store, and nothing to come back, so it is the belt that is quicker.
    ...(level.belt ? { belt: { ...level.belt, every: level.belt.every * TROUGH[trough] } } : { startCorn: level.startCorn + STORE[store], weary: (level.weary ?? 1) * TROUGH[trough] }),
  };
}

/** Corn added to what popcorn is worth. */
export const panPays = (g: Game) => PAN[at(g.level, "pan")];
/** What is left of the price of a promotion. */
export const ribbonBox = (g: Game) => RIBBONS[at(g.level, "ribbons")];
/** What is left of the price of a bale: the first one bought is cheaper. The one Easy puts back in a lane was not bought. */
export const loftOff = (g: Game, bought: number) => (at(g.level, "loft") && !bought ? LOFT : 1);
/** Cards on top of the usual six. */
export const morePerches = (level: Level) => at(level, "perch");

/** How many are coming down each lane in the next raid, once the last of this one is in and if there is a bell to say so. */
export function bellRings(g: Game): number[] | null {
  const wave = at(g.level, "bell") && g.status === "playing" && !g.queue.length ? (g.level.endless ? g.upcoming : g.plan[g.wave]) : null;
  return wave ? g.bales.map((_, row) => wave.spawns.filter((s) => s.row === row).length) : null;
}

// ---- The barn ----

/** The share of what is left over that goes into the barn, and the least and the most a night held can bring. */
const SHARE = 0.5;
export const BARN_LEAST = 20;
export const BARN_MOST = 60;
/** The endless night is never held. There it is at most this much for each wave turned back. */
const BARN_WAVE = 3;

/**
 * What a night that is over puts in the barn. The most comes with no more left over than anyone has at the end, so that
 * there is nothing to be had by sitting on corn, and what came back for chickens sent home is not counted, or the yard
 * would be sold every sunrise. Which kinds of night bring any is for the save to say.
 */
export function intoBarn(g: Game): number {
  const over = Math.floor(Math.max(0, g.corn - g.tally.refund) * SHARE);
  const most = g.level.id === ENDLESS.id ? Math.min(BARN_MOST, Math.max(0, g.wave - 1) * BARN_WAVE) : g.status === "won" ? BARN_MOST : 0;
  return Math.min(most, Math.max(BARN_LEAST, over));
}

// ---- Building ----

/** What the first `n` steps of a perk cost between them. */
const costUpTo = (id: PerkId, n: number) => PERKS[id].steps.slice(0, n).reduce((sum, s) => sum + s.cost, 0);
/** What a farm has cost. */
export const farmCost = (farm: Farm) => PERK_ORDER.reduce((sum, id) => sum + costUpTo(id, farm[id] ?? 0), 0);
export const farmSteps = (farm: Farm) => PERK_ORDER.reduce((n, id) => n + (farm[id] ?? 0), 0);
export const WHOLE_FARM: Farm = Object.fromEntries(PERK_ORDER.map((id) => [id, PERKS[id].steps.length]));
/** The next step of a perk, or nothing once it is finished. */
export const nextStep = (farm: Farm, id: PerkId) => PERKS[id].steps[farm[id] ?? 0] as Perk["steps"][number] | undefined;

/** Makes a farm out of whatever was kept: whole steps that there are, as far as `corn` goes. */
export function readFarm(from: unknown, corn = Infinity): Farm {
  const out: Farm = {};
  if (!from || typeof from !== "object" || Array.isArray(from)) return out;
  for (const id of PERK_ORDER) {
    const want = (from as Record<string, unknown>)[id];
    if (typeof want !== "number" || !Number.isFinite(want)) continue;
    let n = Math.max(0, Math.min(PERKS[id].steps.length, Math.floor(want)));
    while (n > 0 && costUpTo(id, n) > corn) n--;
    if (n) out[id] = n;
    corn -= costUpTo(id, n);
  }
  return out;
}
