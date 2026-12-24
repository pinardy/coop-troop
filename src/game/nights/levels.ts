import type { Challenge, FlockId, Level } from "../core/types";
import { FLOCK } from "../birds/flock";

// The nights: ten, each a little worse than the last, five more in the snow, five at harvest, five in the spring, one that does not end, and
// four off the road with a rule of their own. Who comes in them is worked out in plan.ts.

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
    pool: {
      fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], hawk: [0.3, 0.15], badger: [0.35, 0.2], mole: [0.2, 0.2], newt: [0.18, 0.25],
      hedgehog: [0.15, 0.3], wolf: [0.06, 0.6], raccoon: [0.25, 0.2],
    },
    terrain: { fog: 7, mud: [[2, 5]], stalks: [[0, 5], [0, 6], [1, 6], [3, 6], [4, 5], [4, 6]] }, fires: { every: 12, lasts: 8 }, challenge: { kind: "maxBirds", n: 40 },
  },
  {
    id: 20, name: "The last load home", line: "One field left to bring in, and something very big has been sleeping in it.", time: "night",
    startCorn: 275, sky: 13, lull: 28, gap: 26, waves: 14, from: 2, to: 44, bigEvery: 4,
    pool: {
      fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.35, 0.15], badger: [0.4, 0.2], mole: [0.2, 0.2], coat: [0.15, 0.3],
      hedgehog: [0.12, 0.3], wolf: [0.06, 0.6], raccoon: [0.2, 0.15],
    },
    meet: "tusker",
    terrain: { stalks: [[0, 5], [0, 6], [1, 6], [1, 7], [2, 5], [2, 6], [3, 6], [3, 7], [4, 5], [4, 6]] }, fires: { every: 14, lasts: 8 },
    boss: "tusker", challenge: { kind: "maxBirds", n: 46 },
  },
];
/** And five in the spring, for whoever has held the harvest: the river comes up into the lanes, and goes down again. See flood.ts. */
export const SPRING: readonly Level[] = [
  {
    id: 21, name: "Wet feet", line: "The snow has melted somewhere upstream. The ditch by the bottom lane has started to glug.", time: "day",
    startCorn: 225, sky: 9, lull: 28, gap: 26, waves: 12, from: 1.5, to: 30, bigEvery: 4,
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.2], newt: [0.2, 0.3] }, unlock: "brolly",
    flood: { lanes: [3, 4], every: 34, lasts: 11 }, challenge: { kind: "early", n: 3 },
  },
  {
    id: 22, name: "Up to the knees", line: "The river has been in twice this week, and did not wipe its feet. Somebody has been swimming in it.", time: "day",
    startCorn: 250, sky: 9, lull: 28, gap: 26, waves: 12, from: 1.5, to: 40, bigEvery: 4,
    // The otter is to be met here: in `pool` from about [0.3, 0.1], and in `meet`.
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.35, 0.1], badger: [0.35, 0.2], mole: [0.2, 0.2], newt: [0.2, 0.25], raccoon: [0.2, 0.2] },
    terrain: { mud: [[0, 5], [4, 4]] }, flood: { lanes: [0, 1, 3, 4], every: 30, lasts: 12 }, challenge: { kind: "without", birds: ["puddles"] },
  },
  {
    id: 23, name: "A voice in the ditch", line: "It has been croaking since teatime, and it sounds large.", time: "dusk",
    startCorn: 250, sky: 10, lull: 28, gap: 26, waves: 12, from: 1.5, to: 37, bigEvery: 4,
    // The toad is to be met here: in `pool` from about [0.2, 0.2], and in `meet`. The otter too, as on the night before.
    pool: { fox: [1, 0], bucket: [0.4, 0.1], weasel: [0.4, 0.1], magpie: [0.15, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.2], hedgehog: [0.18, 0.3], coat: [0.15, 0.3] },
    terrain: { mud: [[2, 5]] }, flood: { lanes: [1, 2, 3], every: 28, lasts: 13 }, challenge: { kind: "without", birds: ["tom"] },
  },
  {
    id: 24, name: "Both banks", line: "Two lanes at a time now, and mist on what is left. The ducks think it is marvellous.", time: "dusk",
    startCorn: 250, sky: 11, lull: 28, gap: 26, waves: 13, from: 1.5, to: 41, bigEvery: 4,
    // The otter and the toad both come here too.
    pool: {
      fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.4, 0.1], badger: [0.35, 0.2], mole: [0.2, 0.2], newt: [0.2, 0.25], raccoon: [0.2, 0.15], wolf: [0.06, 0.6],
    },
    terrain: { fog: 7 }, flood: { lanes: [0, 1, 2, 3, 4], every: 30, lasts: 12, wide: 2 }, challenge: { kind: "maxBirds", n: 42 },
  },
  {
    id: 25, name: "High water", line: "The river has come to see what all the fuss is about. Something tall is standing in it, on one leg.", time: "night",
    startCorn: 275, sky: 13, lull: 28, gap: 26, waves: 14, from: 2, to: 50, bigEvery: 4,
    // Stilts is the boss here: `boss` and `meet`, with the otter and the toad in `pool`. With a boss the last raid is an ordinary big one.
    pool: {
      fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], hawk: [0.35, 0.15], badger: [0.4, 0.2], mole: [0.2, 0.2], newt: [0.15, 0.3],
      hedgehog: [0.12, 0.3], wolf: [0.06, 0.6], raccoon: [0.2, 0.15],
    },
    flood: { lanes: [0, 1, 2, 3, 4], every: 28, lasts: 13, wide: 2 }, challenge: { kind: "maxBirds", n: 46 },
  },
];
/** Every night that goes by a number, in order. */
export const ROAD: readonly Level[] = [...LEVELS, ...WINTER, ...HARVEST, ...SPRING];
export const isWinter = (id: number) => WINTER.some((l) => l.id === id);
export const isHarvest = (id: number) => HARVEST.some((l) => l.id === id);
export const isSpring = (id: number) => SPRING.some((l) => l.id === id);

/** The night that does not end: raids grow until something gets through. */
export const ENDLESS: Level = {
  id: 0, name: "Until sunrise", line: "No last wave, and a boon to pick after every fifth.", time: "night",
  startCorn: 250, sky: 11, lull: 26, gap: 24, waves: 999, from: 2, to: 0, bigEvery: 5,
  pool: {
    fox: [1, 0], bucket: [0.45, 0], weasel: [0.4, 0], magpie: [0.15, 0], hawk: [0.35, 0], badger: [0.35, 0], mole: [0.25, 0], wolf: [0.06, 0],
    coat: [0.14, 0], hedgehog: [0.12, 0], newt: [0.14, 0],
  },
  terrain: { mud: [[1, 4], [3, 4], [2, 6]] },
  endless: true,
};

/** Those of the nights off the main road that are not won by holding the lanes and no more: see aims.ts, gate.ts and siege.ts. */
const AIM_NIGHTS: readonly Level[] = [];
const GATE_NIGHTS: readonly Level[] = [];
const SIEGE_NIGHTS: readonly Level[] = [];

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
  ...AIM_NIGHTS, ...GATE_NIGHTS, ...SIEGE_NIGHTS,
];

/** What a night is called in passing: its number, or its name if it has none. */
export const nightLabel = (level: Level) => (level.leg
  ? `Long night ${level.leg}`
  : level.draft ? `Scratch flock ${level.draft.held + 1}` : level.way ? `The winding road ${level.way.path.length}` : ROAD.some((l) => l.id === level.id) ? `Night ${level.id}` : level.name);

/** One of the three kinds of yard that are puzzles and not nights. */
export const isPuzzle = (level: Level) => !!level.eggs || !!level.den || !!level.stand;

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

