import type { FlockId, Level, RaiderId, Week } from "../core/types";
import { FLOCK_ORDER, LOADOUT } from "../birds/flock";
import { fork, next } from "../core/rng";
import { ROWS } from "../core/grid";

// The busy week: seven nights in a row with one flock, where whoever has worked two nights running has to have one off.
// The player's own chickens come with their upgrades, as they do for one long night, and every night starts from a
// clear yard with all its bales, so what goes from one night to the next is who is tired. The first night lost ends it.
//
// The nights are worked out from the week's seed, and so are their raids, and all seven are shown from the start. What
// is kept of a week is that seed, who worked which nights and the bales kept, and it is read back by doing it again.

export const WEEK_ID = 180;
export const WEEK_NAME = "The busy week";
export const WEEK_NIGHTS = 7;
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** The day a week has got to. */
export const dayOf = ({ held }: Pick<Week, "held">) => DAY_NAMES[Math.min(held, WEEK_NIGHTS - 1)];

/** A generator of its own for each thing there is to work out: what order the nights come in, what each is like, and its raids. */
const ORDER = 1, NIGHTS = 16, RAIDS = 64;

// ---- The nights ----

interface Step {
  corn: number;
  sky: number;
  waves: number;
  /** The size of the last raid, before what sort of night it is has its say. */
  to: number;
}
/** What a night is like by the day of the week, whatever sort of night it is. */
const STEPS: readonly Step[] = [
  { corn: 175, sky: 9, waves: 8, to: 6 },
  { corn: 175, sky: 9, waves: 9, to: 10 },
  { corn: 200, sky: 9, waves: 10, to: 15 },
  { corn: 225, sky: 9, waves: 10, to: 22 },
  { corn: 225, sky: 9, waves: 11, to: 25 },
  { corn: 250, sky: 9, waves: 13, to: 36 },
  { corn: 275, sky: 9, waves: 12, to: 43 },
];

export type WeekSort = "hawks" | "moles" | "badgers" | "wet" | "fog" | "crowd" | "boss";
interface Sort {
  /** What it is known by on the strip of days. */
  word: string;
  names: readonly [string, string];
  line: string;
  /** What its raids are times, since a hawk is less of a handful than its size and a badger more. */
  size: number;
  time: Level["time"];
  pool: Level["pool"];
  ground?(box: { seed: number }): Partial<Level>;
}
const anyRow = (box: { seed: number }, from: number, n: number) => from + Math.floor(next(box) * n);
const mudAt = (box: { seed: number }, n: number): [number, number][] =>
  Array.from({ length: n }, (_, i): [number, number] => [(i * 2 + anyRow(box, 0, 2)) % ROWS, anyRow(box, 3, 4)]);

const SORTS: Record<WeekSort, Sort> = {
  hawks: {
    word: "Hawks", names: ["Eyes on the sky", "A good evening for flying"], line: "They have been going round and round up there since noon.", size: 1.55, time: "dusk",
    pool: { fox: [1, 0], weasel: [0.3, 0.2], magpie: [0.25, 0.1], hawk: [0.8, 0.1] },
  },
  moles: {
    word: "Moles", names: ["Lumps in the lawn", "Soft ground"], line: "The grass has come up in lumps, and the lumps are on the move.", size: 1.45, time: "day",
    pool: { fox: [1, 0], weasel: [0.35, 0.2], mole: [0.6, 0.1] }, ground: (box) => ({ terrain: { mud: mudAt(box, 3) } }),
  },
  badgers: {
    word: "Badgers", names: ["Pots and pans", "Heavy feet"], line: "You can hear them from here, buckets and all. None of them is in a hurry.", size: 1.25, time: "dusk",
    pool: { fox: [1, 0], bucket: [0.6, 0], badger: [0.5, 0.15] },
  },
  wet: {
    word: "Wet", names: ["Weather for ducks", "Low lane"], line: "It has rained since breakfast. One lane has gone altogether, and the rest are thinking about it.", size: 1.15, time: "day",
    pool: { fox: [1, 0], bucket: [0.3, 0.2], weasel: [0.4, 0.1], magpie: [0.15, 0.2] },
    ground: (box) => ({ terrain: { pond: [anyRow(box, 1, 3)] }, storm: { every: 14, most: 9 } }),
  },
  fog: {
    word: "Fog", names: ["Somewhere out there", "No sign of the gate"], line: "You can see as far as the trough. Beyond that it is only noises.", size: 1.0, time: "night",
    pool: { fox: [1, 0], bucket: [0.35, 0.1], weasel: [0.45, 0.1], coat: [0.15, 0.4] }, ground: () => ({ terrain: { fog: 7 } }),
  },
  crowd: {
    word: "Crowd", names: ["Saturday night", "Everybody's night off"], line: "Nobody out there has to be up in the morning, and they have all come.", size: 1, time: "night",
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.25, 0.2], badger: [0.3, 0.25], mole: [0.15, 0.3], wolf: [0.06, 0.7] },
    ground: (box) => ({ terrain: { mud: mudAt(box, 2) } }),
  },
  boss: {
    word: "Boss", names: ["Day of rest", "No lie-in"], line: "", size: 1, time: "night",
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.25, 0.2], badger: [0.3, 0.25], mole: [0.12, 0.3] },
  },
};
/** The nights from Monday to Friday, in whatever order the week has them. The weekend is always the weekend. */
const WEEKDAYS: readonly WeekSort[] = ["hawks", "moles", "badgers", "wet", "fog"];
const BOSSES: readonly { boss: RaiderId; size: number; line: string }[] = [
  { boss: "reynard", size: 0.95, line: "Nobody has told Reynard what Sundays are for." },
  { boss: "bruin", size: 1, line: "Bruin has slept all week, and is feeling very well." },
];

/** What sort of night each day of a week is. */
export function weekSorts(seed: number): WeekSort[] {
  const box = { seed: fork(seed, ORDER) };
  const left = [...WEEKDAYS];
  return [...WEEKDAYS.map(() => left.splice(Math.floor(next(box) * left.length), 1)[0]), "crowd", "boss"];
}
/** What a day is known by on the strip: who or what it is that makes it different. */
export const sortWord = (sort: WeekSort) => SORTS[sort].word;

/** The night on a day of a week, from 0, as anybody can see it coming. */
export function weekNight(seed: number, day: number): Level {
  const { corn, sky, waves, to } = STEPS[day];
  const sort = SORTS[weekSorts(seed)[day]];
  const box = { seed: fork(seed, NIGHTS + day) };
  const night: Level = {
    id: WEEK_ID, name: sort.names[Math.floor(next(box) * 2)], line: sort.line, time: sort.time,
    startCorn: corn, sky, lull: 26, gap: 25, waves, from: 1.5, to: to * sort.size, bigEvery: 4, pool: sort.pool, ...sort.ground?.(box),
  };
  if (day < WEEK_NIGHTS - 1) return night;
  const { boss, size, line } = BOSSES[Math.floor(next(box) * BOSSES.length)];
  return { ...night, boss, line, to: night.to * size };
}

/**
 * What a night has to live on without Goldie: this much more in the store, and what is left of the time between cobs from
 * the sky. It is enough to go on with, and less than she would have made of it.
 */
export const GOLDIE_OFF = { corn: 75, sky: 0.5 };

/** Tonight's yard. Where it has been settled that Goldie is not coming, there is more corn to begin with, and more falls. */
export function weekYard(week: Week): Level {
  const night = weekNight(week.seed, Math.min(week.held, WEEK_NIGHTS - 1));
  const off = week.tonight && !week.tonight.includes("goldie");
  return { ...night, week, ...(off && { startCorn: night.startCorn + GOLDIE_OFF.corn, sky: night.sky * GOLDIE_OFF.sky }) };
}
/** The seed of tonight's raids, so that leaving before it starts is no way to a kinder night. */
export const weekRaids = ({ seed, held }: Week) => fork(seed, RAIDS + held);

// ---- Who is tired ----

/** Nights running anybody can work before she has to have one off. */
export const NIGHTS_ON = 2;
/** How many nights running she has just worked. One off, and it is none. */
export function nightsOn({ hands }: Week, k: FlockId): number {
  let n = 0;
  while (n < hands.length && hands[hands.length - 1 - n].includes(k)) n++;
  return n;
}
/** She has worked two nights running, and is asleep tonight. */
export const isAsleep = (w: Week, k: FlockId) => nightsOn(w, k) >= NIGHTS_ON;
/** How many of the nights so far she has worked. */
export const nightsWorked = ({ hands }: Week, k: FlockId) => hands.filter((h) => h.includes(k)).length;

/** Whether a hand can be taken tonight: somebody, no more than six, or `most` between two, once each, and nobody who is asleep. */
export const mayTake = (w: Week, cards: readonly FlockId[], most = LOADOUT) =>
  w.held < WEEK_NIGHTS && cards.length > 0 && cards.length <= most && new Set(cards).size === cards.length
    && cards.every((k) => FLOCK_ORDER.includes(k) && !isAsleep(w, k));

// ---- Where a week stands ----

export const newWeek = (seed: number): Week => ({ seed, held: 0, hands: [], bales: 0 });

/** The week with tonight's hand settled. One that cannot be taken changes nothing, and gives back the very same week. */
export const takeHand = (w: Week, cards: readonly FlockId[], most = LOADOUT): Week => (mayTake(w, cards, most) ? { ...w, tonight: FLOCK_ORDER.filter((k) => cards.includes(k)) } : w);
/** And the next day, once tonight has been held with so many bales kept. */
export function afterWeekNight(w: Week, bales: number): Week {
  if (!w.tonight || !Number.isInteger(bales) || bales < 0 || bales > ROWS) return w;
  return { seed: w.seed, held: w.held + 1, hands: [...w.hands, w.tonight], bales: w.bales + bales };
}

/** Makes a week out of what was kept of one, or nothing at all if it could not have been played. */
export function readWeek(x: unknown, most = LOADOUT): Week | null {
  const { seed, hands, bales, tonight } = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  if (!Number.isInteger(seed) || (seed as number) < 0 || (seed as number) > 0x7fffffff) return null;
  if (!Array.isArray(hands) || hands.length > WEEK_NIGHTS || !Number.isInteger(bales) || (bales as number) < 0 || (bales as number) > hands.length * ROWS) return null;
  let w = newWeek(seed as number);
  const settle = (cards: unknown) => {
    const to = Array.isArray(cards) ? takeHand(w, cards as FlockId[], most) : w;
    return to === w ? null : to;
  };
  for (const h of hands as unknown[]) {
    const to = settle(h);
    if (!to) return null;
    w = afterWeekNight(to, 0);
  }
  w = { ...w, bales: bales as number };
  return tonight === undefined ? w : settle(tonight);
}
