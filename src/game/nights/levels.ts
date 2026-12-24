import type { Challenge, FlockId, Level, RaiderId, Spawn, Terrain, Wave } from "../core/types";
import { DEALT, FLOCK, FLOCK_ORDER, LOADOUT } from "../birds/flock";
import { RAIDERS } from "../raiders/raiders";
import { between, fork, next, weighted } from "../core/rng";
import { DEN_YARDS, EGG_YARDS } from "../puzzles/yards";
import { STAND_YARDS, standPlan } from "../puzzles/stand";
import { RUSH, rushPlan } from "./rush";
import { SHOWDOWN } from "./showdown";
import { twisted } from "./twists";

// Ten nights, each a little worse than the last, five more in the snow, five at harvest, one that does not end, and one a day that is
// the same yard for everybody.

/** Ticks in a second, and so many seconds in ticks. */
export const HZ = 60;
export const sec = (s: number) => Math.round(s * HZ);
export const ROWS = 5;
export const COLS = 9;

export const LEVELS: readonly Level[] = [
  {
    id: 1, name: "Afternoon nap", line: "A few foxes try their luck before dark.", time: "day",
    startCorn: 150, sky: 9, lull: 24, gap: 26, waves: 6, from: 1, to: 3.2, bigEvery: 6,
    pool: { fox: [1, 0] }, unlock: "tom", meet: "fox", challenge: { kind: "noLoss" },
  },
  {
    id: 2, name: "Bucket list", line: "One of them has found a bucket.", time: "day",
    startCorn: 100, sky: 9, lull: 24, gap: 26, waves: 8, from: 1, to: 5.5, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.4] }, unlock: "shelly", meet: "bucket", challenge: { kind: "maxBirds", n: 16 },
  },
  {
    id: 3, name: "Pop goes the weasel", line: "Quick ones, in ones and twos, and the rain has left mud.", time: "day",
    startCorn: 100, sky: 9, lull: 24, gap: 26, waves: 9, from: 1.2, to: 7, bigEvery: 3,
    pool: { fox: [1, 0], bucket: [0.3, 0.45], weasel: [0.6, 0.25] }, unlock: "pepper", meet: "weasel",
    terrain: { mud: [[1, 3], [3, 4], [2, 6]] }, challenge: { kind: "without", birds: ["tom"] },
  },
  {
    id: 4, name: "Something shiny", line: "Not everything out there wants eggs.", time: "day",
    startCorn: 100, sky: 9, lull: 22, gap: 25, waves: 10, from: 1.5, to: 9, bigEvery: 5,
    pool: { fox: [1, 0], bucket: [0.35, 0.2], weasel: [0.35, 0.2], magpie: [0.45, 0.3] }, unlock: "clover", meet: "magpie",
    terrain: { mud: [[0, 5], [2, 3], [4, 4]] }, challenge: { kind: "early", n: 3 },
  },
  {
    id: 5, name: "Shadows overhead", line: "Dusk. Something is circling, and an old fox is waiting in the hedge for the rest to go first.", time: "dusk",
    startCorn: 125, sky: 11, lull: 24, gap: 25, waves: 10, from: 1.5, to: 14, bigEvery: 5,
    pool: { fox: [1, 0], bucket: [0.3, 0.3], weasel: [0.3, 0.3], magpie: [0.2, 0.2], hawk: [0.5, 0.25] }, unlock: "puddles", meet: "hawk",
    boss: "reynard", challenge: { kind: "without", birds: ["shelly", "pepper"] },
  },
  {
    id: 6, name: "Down by the pond", line: "The middle lane is under water, and something heavy is wading up it.", time: "dusk",
    startCorn: 150, sky: 9, lull: 26, gap: 25, waves: 11, from: 1.5, to: 12, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.3, 0.2], weasel: [0.3, 0.2], magpie: [0.15, 0.2], hawk: [0.25, 0.3], badger: [0.3, 0.35] }, unlock: "rusty", meet: "badger",
    terrain: { pond: [2] }, challenge: { kind: "maxBirds", n: 26 },
  },
  {
    id: 7, name: "Molehills", line: "The grass is moving, and not from the top.", time: "dusk",
    startCorn: 175, sky: 9, lull: 26, gap: 25, waves: 11, from: 1.5, to: 11, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.35, 0.1], weasel: [0.35, 0.1], magpie: [0.15, 0.1], hawk: [0.25, 0.2], badger: [0.25, 0.35], mole: [0.24, 0.3] }, unlock: "pip", meet: "mole",
    terrain: { mud: [[1, 5], [3, 5], [0, 3]] }, challenge: { kind: "early", n: 4 },
  },
  {
    id: 8, name: "Lights out", line: "Night. Less corn falls in the dark, and fog sits on the far squares.", time: "night",
    startCorn: 225, sky: 13, lull: 28, gap: 26, waves: 12, from: 1.5, to: 22, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], magpie: [0.15, 0.1], hawk: [0.3, 0.2], badger: [0.35, 0.3], mole: [0.25, 0.2] }, unlock: "ziggy",
    terrain: { fog: 6 }, challenge: { kind: "noLoss" },
  },
  {
    id: 9, name: "The long night", line: "Fog, a flooded lane, and the foxes have brought a friend.", time: "night",
    startCorn: 250, sky: 13, lull: 28, gap: 26, waves: 12, from: 1.5, to: 12.5, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], magpie: [0.15, 0.1], hawk: [0.3, 0.15], badger: [0.35, 0.25], mole: [0.25, 0.2], wolf: [0.06, 0.95] }, unlock: "duke", meet: "wolf",
    terrain: { fog: 6, pond: [1] }, challenge: { kind: "without", birds: ["tom"] },
  },
  {
    id: 10, name: "Everything with teeth", line: "Hold until sunrise and the yard is yours. Bruin comes last.", time: "night",
    startCorn: 275, sky: 13, lull: 28, gap: 26, waves: 12, from: 2, to: 24, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.5, 0.1], weasel: [0.45, 0.1], magpie: [0.15, 0.1], hawk: [0.35, 0.15], badger: [0.4, 0.2], mole: [0.25, 0.2], wolf: [0.06, 0.6] }, meet: "bruin",
    terrain: { fog: 6, mud: [[0, 4], [4, 4], [2, 5]] }, boss: "bruin", challenge: { kind: "maxBirds", n: 42 }, unlock: "ember",
  },
];

/**
 * Winter: five more, numbered on from the ten and kept apart from them, since one long night, the hats and a night for two
 * are all made of the ten. Each brings one thing the snow does, and the last two have all of it.
 */
export const WINTER: readonly Level[] = [
  {
    id: 11, name: "First snow", line: "White from the henhouse to the hedge. Now and then the cold snaps, and gets into everybody's feathers.", time: "day",
    startCorn: 225, sky: 9, lull: 28, gap: 26, waves: 11, from: 1.5, to: 22, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.25] },
    cold: { every: 34, lasts: 8 }, challenge: { kind: "early", n: 4 }, unlock: "flo",
  },
  {
    id: 12, name: "Thin ice", line: "The puddles have frozen where they lay. Whatever sets foot on one keeps going.", time: "day",
    startCorn: 225, sky: 9, lull: 28, gap: 26, waves: 12, from: 1.5, to: 23, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.35, 0.1], weasel: [0.35, 0.1], magpie: [0.15, 0.1], badger: [0.35, 0.25], mole: [0.2, 0.3], stoat: [0.3, 0.3] }, meet: "stoat",
    terrain: { ice: [[0, 5], [1, 3], [2, 6], [3, 4], [4, 6]] }, cold: { every: 45, lasts: 7 }, challenge: { kind: "without", birds: ["pepper"] }, unlock: "maggie",
  },
  {
    id: 13, name: "Skating on it", line: "The pond has frozen from end to end. It will bear a chicken now, and anything else that cares to cross.", time: "dusk",
    startCorn: 225, sky: 10, lull: 28, gap: 26, waves: 12, from: 1.5, to: 22, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.35, 0.1], hawk: [0.3, 0.15], badger: [0.35, 0.2], coat: [0.15, 0.4], sledge: [0.22, 0.4] }, meet: "sledge",
    terrain: { pond: [2], frozen: true }, cold: { every: 40, lasts: 8 }, challenge: { kind: "maxBirds", n: 34 }, unlock: "dolly",
  },
  {
    id: 14, name: "Dark by teatime", line: "The shortest day there is. Ice on the grass, ice on the pond, and fog over the lot of it.", time: "night",
    startCorn: 250, sky: 13, lull: 28, gap: 26, waves: 12, from: 1.5, to: 23, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], hawk: [0.3, 0.15], badger: [0.35, 0.2], mole: [0.2, 0.2], wolf: [0.06, 0.6], stoat: [0.3, 0.25], sledge: [0.2, 0.4] },
    terrain: { fog: 6, pond: [3], frozen: true, ice: [[0, 4], [1, 6], [4, 5]] }, cold: { every: 34, lasts: 9 }, challenge: { kind: "without", birds: ["dot"] },
  },
  {
    id: 15, name: "The white wolf", line: "Something out there howls, and everything else goes quiet. It comes last.", time: "night",
    startCorn: 275, sky: 13, lull: 28, gap: 26, waves: 13, from: 2, to: 21, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.35, 0.15], badger: [0.4, 0.2], mole: [0.2, 0.2], wolf: [0.06, 0.6], stoat: [0.3, 0.1], sledge: [0.2, 0.2] }, meet: "boreas",
    terrain: { fog: 6, ice: [[0, 5], [1, 3], [4, 5]] }, cold: { every: 40, lasts: 8 },
    boss: "boreas", challenge: { kind: "maxBirds", n: 42 },
  },
];
/** Five more, for whoever has held the winter: tall corn that hides whoever is in it, and fires in the dry. See harvest.ts. No new chicken joins. */
export const HARVEST: readonly Level[] = [
  {
    id: 16, name: "As high as a fox", line: "Nobody has got round to cutting the corn. Now and then a bit of it rustles, and there is no wind.", time: "day",
    startCorn: 225, sky: 9, lull: 28, gap: 26, waves: 12, from: 1.5, to: 25.5, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.45, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.2], coat: [0.15, 0.35], newt: [0.15, 0.3] },
    terrain: { stalks: [[0, 5], [0, 6], [0, 7], [1, 4], [1, 5], [1, 6], [2, 6], [2, 7], [3, 4], [3, 5], [3, 6], [4, 5], [4, 6], [4, 7]] }, challenge: { kind: "early", n: 3 },
  },
  {
    id: 17, name: "Somebody at the bins", line: "Corn on the cob, corn in the bins, and somebody out there with a mask on who likes both.", time: "dusk",
    startCorn: 225, sky: 10, lull: 28, gap: 26, waves: 12, from: 1.5, to: 25, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], magpie: [0.2, 0.1], badger: [0.35, 0.2], mole: [0.25, 0.25], hedgehog: [0.18, 0.35], raccoon: [0.3, 0.1] }, meet: "raccoon",
    terrain: { stalks: [[0, 5], [0, 6], [1, 7], [2, 5], [2, 6], [3, 7], [4, 5], [4, 6]], mud: [[1, 4], [3, 4]] }, challenge: { kind: "without", birds: ["tom"] },
  },
  {
    id: 18, name: "Dry as a bone", line: "No rain for a month. Something in the stubble has begun to smoke.", time: "day",
    startCorn: 250, sky: 9, lull: 28, gap: 26, waves: 12, from: 1.5, to: 36, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.3, 0.15], badger: [0.35, 0.2], coat: [0.18, 0.3], wolf: [0.06, 0.6] },
    terrain: { stalks: [[0, 6], [1, 6], [1, 7], [3, 6], [3, 7], [4, 6]] }, fires: { every: 10, lasts: 8 }, challenge: { kind: "without", birds: ["puddles"] },
  },
  {
    id: 19, name: "Smoke or fog", line: "One of them is only weather. It is hard to say which from the henhouse.", time: "dusk",
    startCorn: 250, sky: 11, lull: 28, gap: 26, waves: 13, from: 1.5, to: 43, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], hawk: [0.3, 0.15], badger: [0.35, 0.2], mole: [0.2, 0.2], newt: [0.18, 0.25], hedgehog: [0.15, 0.3], wolf: [0.06, 0.6], raccoon: [0.25, 0.2] },
    terrain: { fog: 7, mud: [[2, 5]], stalks: [[0, 5], [0, 6], [1, 6], [3, 6], [4, 5], [4, 6]] }, fires: { every: 12, lasts: 8 }, challenge: { kind: "maxBirds", n: 40 },
  },
  {
    id: 20, name: "The last load home", line: "One field left to bring in, and something very big has been sleeping in it.", time: "night",
    startCorn: 275, sky: 13, lull: 28, gap: 26, waves: 14, from: 2, to: 44, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.35, 0.15], badger: [0.4, 0.2], mole: [0.2, 0.2], coat: [0.15, 0.3], hedgehog: [0.12, 0.3], wolf: [0.06, 0.6], raccoon: [0.2, 0.15] }, meet: "tusker",
    terrain: { stalks: [[0, 5], [0, 6], [1, 6], [1, 7], [2, 5], [2, 6], [3, 6], [3, 7], [4, 5], [4, 6]] }, fires: { every: 14, lasts: 8 },
    boss: "tusker", challenge: { kind: "maxBirds", n: 46 },
  },
];
/** Every night that goes by a number, in order. */
export const ROAD: readonly Level[] = [...LEVELS, ...WINTER, ...HARVEST];
export const isWinter = (id: number) => WINTER.some((l) => l.id === id);
export const isHarvest = (id: number) => HARVEST.some((l) => l.id === id);

/** The night that does not end: raids grow until something gets through. */
export const ENDLESS: Level = {
  id: 0, name: "Until sunrise", line: "No last wave, and a boon to pick after every fifth.", time: "night",
  startCorn: 250, sky: 11, lull: 26, gap: 24, waves: 999, from: 2, to: 0, bigEvery: 5,
  pool: { fox: [1, 0], bucket: [0.45, 0], weasel: [0.4, 0], magpie: [0.15, 0], hawk: [0.35, 0], badger: [0.35, 0], mole: [0.25, 0], wolf: [0.06, 0], coat: [0.14, 0], hedgehog: [0.12, 0], newt: [0.14, 0] },
  terrain: { mud: [[1, 4], [3, 4], [2, 6]] },
  endless: true,
};

/** The wave each raider first joins the endless night in. */
const ENDLESS_FROM: Record<RaiderId, number> = { fox: 0, weasel: 2, bucket: 3, magpie: 4, hawk: 5, badger: 7, mole: 9, wolf: 11, coat: 13, hedgehog: 15, newt: 17, stoat: 999, sledge: 999, raccoon: 999, reynard: 999, bruin: 999, boreas: 999, tusker: 999, slink: 999, rats: 999, rat: 999 };

export const DAILY_ID = -1;
/** The first day a daily yard may have a wheelbarrow in it, so that those before it are as they were. How many do, and where the rail goes. */
const BARROW_FROM = "2026-12-24";
const BARROW_DAYS = 0.3;
const BARROW_COL = 2;

/** The first day one may have the raiders with tricks in it, how many do, and how each comes. */
const TRICKS_FROM = "2026-12-27";
const TRICKS_DAYS = 0.45;
const TRICKS: readonly [RaiderId, number, number][] = [["coat", 0.25, 0.3], ["hedgehog", 0.25, 0.35], ["newt", 0.25, 0.3]];

/** Today, as the daily yard knows it: the player's own calendar date. */
export function todayKey(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

/** The yard for a date: the one below, with the twist the day has. */
export const dailyLevel = (key: string): Level => twisted(dealtLevel(key));

/** The yard for a date before its twist: its weather, its ground, who comes, and the six birds everyone is dealt. */
export function dealtLevel(key: string): Level {
  const box = { seed: hash(`coop-troop ${key}`) };
  const time = (["day", "dusk", "night"] as const)[Math.floor(next(box) * 3)];
  // Three or four kinds of raider besides foxes, the tougher ones arriving later in the night.
  const pool: Level["pool"] = { fox: [1, 0] };
  const extras: [RaiderId, number, number][] = [["bucket", 0.4, 0.15], ["weasel", 0.4, 0.15], ["magpie", 0.2, 0.2], ["hawk", 0.35, 0.25], ["badger", 0.3, 0.35], ["mole", 0.3, 0.3]];
  const want = 3 + Math.floor(next(box) * 2);
  while (Object.keys(pool).length - 1 < want) {
    const [kind, weight, from] = extras[Math.floor(next(box) * extras.length)];
    pool[kind] ??= [weight, from];
  }
  if (next(box) < 0.3) pool.wolf = [0.06, 0.95];
  const terrain: Terrain = {};
  if (next(box) < 0.35) terrain.pond = [1 + Math.floor(next(box) * 3)];
  const mud: [number, number][] = [];
  const patches = 2 + Math.floor(next(box) * 4);
  for (let i = 0; i < patches * 3 && mud.length < patches; i++) {
    const at: [number, number] = [Math.floor(next(box) * ROWS), 3 + Math.floor(next(box) * 4)];
    if (!terrain.pond?.includes(at[0]) && !mud.some(([r, c]) => r === at[0] && c === at[1])) mud.push(at);
  }
  terrain.mud = mud;
  if (time === "night") terrain.fog = 6;
  // The flock: Goldie, something that throws, whatever the ground and the raiders call for, and the rest by lot.
  const given: FlockId[] = ["goldie", next(box) < 0.5 ? "henrietta" : "pip"];
  if (terrain.pond) given.push("puddles");
  if (pool.mole) given.push(next(box) < 0.5 ? "rusty" : "shelly");
  const called = given.length;
  const rest = DEALT.filter((k) => !given.includes(k) && k !== "henrietta" && k !== "pip" && k !== "dot");
  while (given.length < LOADOUT) given.push(rest.splice(Math.floor(next(box) * rest.length), 1)[0]);
  const to = 11 + Math.floor(next(box) * 3);
  // On half the foggy days Dot takes the place of one of those drawn by lot. This is drawn for last, so nothing else about the yard depends on it.
  if (terrain.fog !== undefined && next(box) < 0.5) given[called + Math.floor(next(box) * (LOADOUT - called))] = "dot";
  // After that comes the wheelbarrow, for the same reason. The mud never reaches its column.
  if (key >= BARROW_FROM && !terrain.pond && next(box) < BARROW_DAYS) terrain.barrow = BARROW_COL;
  // These have a box of their own, so that nothing else about any yard has to be drawn before or after them.
  const more = { seed: hash(`coop-troop tricks ${key}`) };
  if (key >= TRICKS_FROM && next(more) < TRICKS_DAYS) {
    const [kind, weight, from] = TRICKS[Math.floor(next(more) * TRICKS.length)];
    pool[kind] = [weight, from];
  }
  given.sort((a, b) => FLOCK_ORDER.indexOf(a) - FLOCK_ORDER.indexOf(b));
  return {
    id: DAILY_ID, name: "Daily yard", line: "One yard a day, the same for everyone, with the birds you are dealt.", time,
    startCorn: 175, sky: time === "night" ? 13 : time === "dusk" ? 11 : 9, lull: 24, gap: 24, waves: 10, from: 2, to, bigEvery: 5,
    pool, terrain, given, daily: key,
  };
}

/** Nights off the main road, each with a rule of its own. */
export const SPECIALS: readonly Level[] = [
  {
    id: 101, name: "Market day", line: "No corn today. The chickens come along on a belt, and you take what you are given.", time: "day", special: true, after: 4,
    startCorn: 0, sky: 0, lull: 20, gap: 18, waves: 10, from: 2, to: 18, bigEvery: 5,
    pool: { fox: [1, 0], bucket: [0.55, 0.15], weasel: [0.5, 0.1] }, unlock: "dot",
    // Birds the player has met by then, and Dot, who joins for good if the night is held.
    belt: { every: 8, holds: 7, deal: { henrietta: 0.6, dot: 0.7, clover: 0.3, tom: 0.9, shelly: 0.9, pepper: 0.4 } },
    challenge: { kind: "without", birds: ["tom", "pepper"] },
  },
  {
    id: 102, name: "Cloudburst", line: "It is raining, and the mud is running down towards the henhouse.", time: "dusk", special: true, after: 7,
    startCorn: 175, sky: 9, lull: 24, gap: 21, waves: 11, from: 1.5, to: 16, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.35, 0.1], weasel: [0.35, 0.1], hawk: [0.3, 0.2], badger: [0.35, 0.25] },
    terrain: { mud: [[2, 4]] }, storm: { every: 10, most: 22 },
    challenge: { kind: "maxBirds", n: 24 },
  },
  {
    id: 103, name: "Meals on wheels", line: "One wheelbarrow, one rail, and not the corn for a chicken in every lane.", time: "night", special: true, after: 6,
    startCorn: 50, sky: 18, lull: 16, gap: 24, waves: 11, from: 1.2, to: 22, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.35, 0.3], weasel: [0.3, 0.2], hawk: [0.2, 0.35], badger: [0.3, 0.4] },
    terrain: { barrow: 2 }, rider: "pip",
    challenge: { kind: "maxBirds", n: 20 },
  },
  {
    id: 104, name: "Crossroads", line: "The paths cross. Look where one of them is going, and not where it is.", time: "dusk", special: true, after: 8,
    startCorn: 200, sky: 10, lull: 26, gap: 25, waves: 11, from: 1.5, to: 18, bigEvery: 4,
    pool: { fox: [1, 0], weasel: [0.3, 0.1], coat: [0.3, 0.2], hedgehog: [0.22, 0.4], newt: [0.2, 0.55] }, meet: "coat",
    terrain: { cross: [[0, 5], [3, 5]] },
    challenge: { kind: "without", birds: ["pepper", "shelly"] },
  },
];

export const levelById = (id: number): Level =>
  id === DAILY_ID ? dailyLevel(todayKey()) : [ENDLESS, ...ROAD, ...SPECIALS, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS, RUSH, SHOWDOWN].find((l) => l.id === id)!;

/** What a night is called in passing: its number, or its name if it has none. */
export const nightLabel = (level: Level) => (level.leg ? `Long night ${level.leg}` : level.draft ? `Scratch flock ${level.draft.held + 1}` : level.way ? `The winding road ${level.way.path.length}` : ROAD.some((l) => l.id === level.id) ? `Night ${level.id}` : level.name);

/** One of the three kinds of yard that are puzzles and not nights. */
export const isPuzzle = (level: Level) => !!level.eggs || !!level.den || !!level.stand;

export const isPond = (level: Level, row: number) => !!level.terrain?.pond?.includes(row);
/** A pond that has not frozen over, which only Puddles can stand on. */
export const isWater = (level: Level, row: number) => isPond(level, row) && !level.terrain!.frozen;
/** Where fog starts in a lane that has none: past the end of it. */
export const NOWHERE = 99;
/** The first column in the fog, or NOWHERE. */
export const fogFrom = (level: Level) => level.terrain?.fog ?? NOWHERE;

/** A challenge, in words for the sheet. */
export function challengeText(c: Challenge): string {
  const names = (birds: FlockId[]) => birds.map((k) => FLOCK[k].name).join(" or ");
  switch (c.kind) {
    case "noLoss": return "Lose no chickens";
    case "maxBirds": return `Hold it with ${c.n} chickens or fewer`;
    case "without": return `Hold it without ${names(c.birds)}`;
    case "early": return `Send ${c.n} waves early`;
  }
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
  return level.from + (level.to - level.from) * Math.pow(through(level, i), 1.15);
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

/** The seed a night is played from. The daily yard is the same for everyone, so its comes from the date and not from the clock. A last stand is the same every time, and so is each yard of a run with a scratch flock or along the winding road, so that leaving one before it starts is no way to a kinder raid. */
export const seedFor = (level: Level, seed: number) => (level.daily ? hash(level.daily) : level.stand ? level.id * 7919 : level.draft ? fork(level.draft.seed, level.draft.held * 4 + DRAFT_RAIDS) : level.way ? fork(level.way.seed, WAY_RAIDS + level.way.path.length * 4 + level.way.path[level.way.path.length - 1]) : seed);

/** The whole night, worked out ahead. The endless night is worked out a wave at a time instead. */
export function makePlan(level: Level, seed: number): Wave[] {
  if (level.endless) return [];
  if (level.stand) return standPlan(level);
  if (level.rush) return rushPlan(seedFor(level, seed), level.pair);
  const box = { seed: seedFor(level, seed) ^ 0x51f15e };
  const plan: Wave[] = [];
  for (let i = 0; i < level.waves; i++) plan.push(makeWave(level, i, box));
  return plan;
}
