import type { ActId, Level } from "../core/types";

// Thick as thieves: raiders who have talked it over first, and come at a yard together. What they get up to is in acts.ts
// and together.ts. The first four nights teach an act each, the fifth has all of them, and the last has a bear in on it.

/** They are numbered from here. */
export const GANG_ID = 920;

const NIGHTS: readonly Omit<Level, "id" | "set">[] = [
  {
    name: "Piggyback", line: "The badger has a bad back. That is what he says it is.", time: "day",
    startCorn: 250, sky: 9, lull: 28, gap: 26, waves: 10, from: 1.5, to: 13.5, bigEvery: 5,
    pool: { fox: [1, 0], weasel: [0.4, 0.1], bucket: [0.35, 0.2] },
    gang: acts("", "", "r", "", "r", "r", "rr", "r", "rr", "rr"), challenge: { kind: "maxBirds", n: 34 },
  },
  {
    name: "Borrowed from the barn", line: "There is a ladder missing. There are two foxes who would rather not say.", time: "dusk",
    startCorn: 250, sky: 10, lull: 28, gap: 26, waves: 11, from: 1.5, to: 17, bigEvery: 4,
    pool: { fox: [1, 0], weasel: [0.35, 0.1], bucket: [0.3, 0.1], hawk: [0.2, 0.3], badger: [0.25, 0.3] },
    gang: acts("", "", "l", "", "l", "ll", "l", "ll", "l", "ll", "lll"), challenge: { kind: "noLoss" },
  },
  {
    name: "Community singing", line: "He knows one song. The rest of them know what it means.", time: "night",
    startCorn: 250, sky: 11, lull: 28, gap: 26, waves: 11, from: 1.5, to: 19.5, bigEvery: 4,
    pool: { fox: [1, 0], weasel: [0.4, 0.1], bucket: [0.4, 0.1], magpie: [0.15, 0.2], badger: [0.35, 0.25] },
    gang: acts("", "", "", "h", "", "h", "", "h", "", "h", "hh"), challenge: { kind: "early", n: 3 },
  },
  {
    name: "Room for one more", line: "The mole has been digging alone for years. It turns out you only have to ask.", time: "dusk",
    startCorn: 250, sky: 10, lull: 28, gap: 26, waves: 11, from: 1.5, to: 20, bigEvery: 4,
    pool: { fox: [1, 0], weasel: [0.35, 0.1], bucket: [0.4, 0.1], badger: [0.3, 0.25], mole: [0.15, 0.3], hawk: [0.2, 0.35] },
    gang: acts("", "", "o", "", "o", "oo", "o", "oo", "oo", "o", "ooo"), challenge: { kind: "without", birds: ["pepper"] },
  },
  {
    name: "They held a meeting", line: "There were minutes. There was a vote. You were the only item.", time: "night",
    startCorn: 275, sky: 11, lull: 28, gap: 26, waves: 12, from: 1.5, to: 21.5, bigEvery: 4,
    pool: { fox: [1, 0], weasel: [0.4, 0.1], bucket: [0.45, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.2], mole: [0.15, 0.3], hedgehog: [0.12, 0.35] },
    gang: acts("", "r", "l", "o", "h", "rl", "ro", "hl", "lo", "hr", "rlo", "hrlo"), challenge: { kind: "maxBirds", n: 44 },
  },
  {
    name: "On the shoulders of Bruin", line: "He is as big as a shed and has never known which way to go. Now he has somebody to tell him.", time: "night",
    startCorn: 275, sky: 9.5, lull: 28, gap: 26, waves: 12, from: 1.5, to: 18, bigEvery: 4,
    pool: { fox: [1, 0], weasel: [0.4, 0.1], bucket: [0.45, 0.1], hawk: [0.25, 0.2], badger: [0.35, 0.2], mole: [0.15, 0.3], coat: [0.12, 0.35] },
    boss: "bruin", gang: acts("", "", "r", "", "l", "r", "o", "hr", "l", "ro", "h", "l"), challenge: { kind: "maxBirds", n: 46 },
  },
];

/** What is arranged for each raid of a night, a letter for each: a rider, a ladder, a howl or a hole. */
function acts(...waves: string[]): ActId[][] {
  const by: Record<string, ActId> = { r: "rider", l: "ladder", h: "howl", o: "hole" };
  return waves.map((w) => [...w].map((c) => by[c]));
}

export const GANG_NIGHTS: readonly Level[] = NIGHTS.map((night, i) => ({ id: GANG_ID + 1 + i, ...night, set: "gang" }));
