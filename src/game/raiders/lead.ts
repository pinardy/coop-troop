import type { FlockId, Game, LeadRule, Level, Raider, RaiderId } from "../core/types";
import { HZ, ROWS, isWater, sec } from "../core/grid";
import { next } from "../core/rng";
import { ENTRY } from "../core/numbers";
import { settle } from "../core/yard";
import { makeRaider } from "./basics";
import { comeWith } from "./rival";

// Slink's side of it: the player leads the raid, and the yard is kept by the stand-in player (see keeper.ts), who does no
// more than a player could and has nothing to go by but the yard. It is versus for one: the den has corn of its own that
// comes in by itself, faster as the night goes on, and a pack to spend it on, each sent from the hedge down whichever
// lane the player likes.
//
// The raid is won the moment anybody gets into the henhouse, which means down a lane whose bale has already gone. It is
// lost once it is light: after that nobody else will go, and the last of those on the grass is seen off. As far as the
// yard goes that is the other way about, and a raid that has won is a night that is "lost".
//
// `corn` on the yard is the keeper's, so that everything a chicken does is as it ever was. The den's is kept in `lead`.

export const LEAD_NAME = "Slink's side of it";
/** They are numbered from here. */
export const LEAD_ID = 700;

/** Nobody goes for so many seconds at the start. */
export const LEAD_LULL = 15;
/** The den's corn comes in this much at a time. */
const DRIP = 5;

type Yard = Pick<Level, "name" | "line" | "time" | "startCorn" | "sky" | "terrain" | "cold"> & { flock: FlockId[]; lead: LeadRule };

const YARDS: readonly Yard[] = [
  {
    name: "The new keeper", line: "They had the chickens delivered yesterday. Nobody has mentioned foxes.", time: "day",
    startCorn: 100, sky: 11, flock: ["goldie", "henrietta", "tom", "shelly"],
    lead: {
      note: "Two bales have gone already, at the top and the bottom. Whoever gets to the end of one of those lanes is in.",
      dawn: 200, by: [180, 200], every: 2, most: 20, gone: [0, 4], stands: ["g.hh", "g", "g..h", "g", "g.hh"],
      den: { starts: 150, from: 6, to: 9 },
      pack: { fox: 50, weasel: 60, bucket: 125, badger: 200 },
    },
  },
  {
    name: "Lovely weather for it", line: "A pond down the middle, and only one of them can swim.", time: "dusk",
    startCorn: 150, sky: 10, flock: ["goldie", "henrietta", "puddles", "tom", "pepper"], terrain: { pond: [2] },
    lead: {
      note: "Only Puddles can stand in the pond, and otters are quick down it. The bale in the second lane has gone.",
      dawn: 195, by: [170, 195], every: 1.5, most: 16, gone: [1], stands: ["g.h", "g.hh", "", "g..h", "g.h"],
      den: { starts: 150, from: 10, to: 60 },
      pack: { fox: 50, otter: 110, bucket: 125, toad: 175, badger: 200 },
    },
  },
  {
    name: "Can't see a thing", line: "Fog to the hedge. Neither can they.", time: "night",
    startCorn: 150, sky: 9, flock: ["goldie", "henrietta", "pip", "tom", "pepper", "dot"], terrain: { fog: 5 },
    lead: {
      note: "Nobody throws at what the fog hides. Dot's lamp shows up whoever comes near it.",
      dawn: 205, by: [180, 205], every: 1.5, most: 23, stands: ["g.h", "g.dh", "g..h", "g.dh", "g.h"],
      den: { starts: 200, from: 13, to: 82 }, slink: "mask",
      pack: { fox: 50, hedgehog: 100, coat: 175, newt: 225, badger: 200 },
    },
  },
  {
    name: "Cock of the walk", line: "Rusty is on. He hears everything, and has opinions about most of it.", time: "day",
    startCorn: 150, sky: 9, flock: ["goldie", "henrietta", "rusty", "puddles", "tom", "pepper"],
    lead: {
      note: "Rusty shouts up moles and shouts down hawks, in his own lane and the ones beside it, so they come cheap. The middle bale has gone.",
      dawn: 200, by: [150, 200], every: 1.5, most: 19, gone: [2], stands: ["g.h", "g..h", "g..r", "g..h", "g.h"],
      den: { starts: 150, from: 9, to: 90 }, slink: "edge",
      pack: { fox: 50, weasel: 65, hawk: 75, mole: 110, bucket: 125, badger: 200 },
    },
  },
  {
    name: "White coats", line: "Snow. The stoats have been looking forward to this.", time: "dusk",
    startCorn: 150, sky: 9, flock: ["goldie", "henrietta", "pip", "ember", "tom", "pepper"], terrain: { ice: [[0, 5], [1, 3], [2, 6], [3, 4], [4, 6]] },
    cold: { every: 32, lasts: 9 },
    lead: {
      note: "Ice slides you a square further on. In a cold snap most of the chickens throw slower.",
      dawn: 210, by: [175, 210], every: 1.2, most: 26, stands: ["g.h", "ge.h", "g..h", "ge.h", "g.h"],
      den: { starts: 150, from: 8, to: 32 }, slink: "spade",
      pack: { fox: 50, stoat: 80, bucket: 125, badger: 200, sledge: 275, wolf: 650 },
    },
  },
  {
    name: "Saving up", line: "This one is saving for Pip, and has a jar for it. Magpies like jars.", time: "day",
    startCorn: 175, sky: 9, flock: ["goldie", "pip", "tom", "clover", "pepper"],
    lead: {
      note: "No Henriettas here, so a lane is thin until its Pip comes. Magpies bring the keeper's corn home to you. The fourth bale has gone.",
      dawn: 210, by: [170, 210], every: 1.2, most: 20, gone: [3], stands: ["g", "gg.p", "gg", "gg.p", "g"],
      den: { starts: 175, from: 8, to: 50 }, slink: "sack",
      pack: { fox: 50, magpie: 30, weasel: 65, raccoon: 125, bucket: 125, badger: 200 },
    },
  },
  {
    name: "The old hand", line: "Forty years at it, and has never lost an egg. Slink takes it personally.", time: "night",
    startCorn: 175, sky: 8, flock: ["goldie", "henrietta", "pip", "rusty", "tom", "ziggy", "pepper", "clover"],
    lead: {
      note: "This keeper promotes, and every bale is there. Save up for somebody big.",
      dawn: 240, by: [215, 240], every: 1, most: 28, promotes: true, stands: ["g.h", "g.hr", "g.h.", "g.hr", "g.h"],
      den: { starts: 225, from: 15, to: 94 }, slink: "mask",
      pack: { fox: 50, weasel: 65, coat: 175, badger: 200, goat: 160, wolf: 525 },
    },
  },
];

export const LEAD_YARDS: readonly Level[] = YARDS.map(({ flock, lead, ...of }, i) => ({
  id: LEAD_ID + 1 + i, ...of, given: flock, lead, lull: LEAD_LULL, gap: 0, waves: 0, from: 0, to: 0, bigEvery: 99,
  // Nobody comes by themselves. This is who might be sent, for anything that asks what to be ready for.
  pool: Object.fromEntries(Object.keys(lead.pack).map((k) => [k, [1, 0]])) as Level["pool"],
}));

const LETTER: Record<string, FlockId> = { g: "goldie", h: "henrietta", t: "tom", u: "puddles", r: "rusty", p: "pip", z: "ziggy", c: "clover", e: "ember", d: "dot" };

/** The yard as it is at dusk: the keeper's first few chickens on their squares, and the den with its corn. */
export function openLead(g: Game) {
  const rule = g.level.lead!;
  rule.stands.forEach((line, row) => [...line].forEach((c, col) => LETTER[c] && settle(g, LETTER[c], row, col)));
  g.lead = { corn: rule.den.starts, clock: dripEvery(rule, 0), sent: 0 };
}

/** Ticks between one lot of corn for the den and the next. It rises as the square of the time gone, as a flock's own does. */
function dripEvery({ den, dawn }: LeadRule, tick: number): number {
  const gone = Math.min(1, tick / sec(dawn));
  return Math.round((DRIP * HZ) / (den.from + (den.to - den.from) * gone * gone));
}

/** Everyone the player may send, in the order they are on the tray, with Slink last where he comes along. */
export const leadPack = ({ pack, slink }: LeadRule): RaiderId[] => [...(Object.keys(pack) as RaiderId[]), ...(slink ? ["slink" as const] : [])];
/** What Slink wants for going himself, which he does once. */
export const SLINK_ASKS = 350;
/** How much more each of a kind who is out there already has the next one ask for, as a share of what the first did. */
export const MORE = 0.3;
/** What somebody asks for just now, to the nearest five. Nobody likes to be the fourth fox, so a mixed raid is a cheaper one. */
export function leadPrice(g: Game, kind: RaiderId): number | undefined {
  const first = g.level.lead!.pack[kind];
  if (kind === "slink") return SLINK_ASKS;
  return first && Math.round((first * (1 + MORE * g.raiders.filter((r) => r.kind === kind).length)) / 5) * 5;
}

/** Seconds until it is light, and whether it is. */
export const lightIn = (g: Game) => Math.max(0, g.level.lead!.dawn - g.tick / HZ);
export const isLight = (g: Game) => g.tick >= sec(g.level.lead!.dawn);

/** What the clock says of that. */
export function lightWords(g: Game): string {
  if (isLight(g)) return "Dawn";
  const left = Math.ceil(lightIn(g));
  return `Dawn in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}
/** How many more chickens the keeper has to put out. Once they have gone there is still Pepper, where she is in the flock, for the worst moments. */
export const henLeft = (g: Game) => Math.max(0, g.level.lead!.most - g.tally.placed);
/** What is said of that, by the clock. */
export function henWords(g: Game): string {
  const n = henLeft(g);
  if (n) return `Keeper has ${n} more ${n === 1 ? "chicken" : "chickens"}`;
  return g.level.given!.includes("pepper") ? "Keeper has only Pepper left" : "Keeper has no more chickens";
}

/** Why somebody cannot be sent down a lane, or "" when they can: too soon, too late, not the corn, Slink has been, or it is a mole and there is a pond. */
export function whyNotLead(g: Game, kind: RaiderId, row: number): "" | "over" | "off" | "lull" | "dawn" | "once" | "water" | "corn" {
  const rule = g.level.lead;
  if (g.status !== "playing" || !g.lead || !rule || !leadPack(rule).includes(kind)) return "over";
  if (!Number.isInteger(row) || row < 0 || row >= ROWS) return "off";
  if (g.tick < sec(g.level.lull)) return "lull";
  if (isLight(g)) return "dawn";
  if (kind === "slink" && g.rival !== "due") return "once";
  if (kind === "mole" && isWater(g.level, row)) return "water";
  return g.lead.corn < leadPrice(g, kind)! ? "corn" : "";
}

/** Sends somebody in from the hedge, for the den's corn. */
export function sendLed(g: Game, kind: RaiderId, row: number): boolean {
  if (whyNotLead(g, kind, row)) return false;
  g.lead!.corn -= leadPrice(g, kind)!;
  g.lead!.sent++;
  if (kind === "slink") return !!comeWith(g, row, g.level.lead!.slink);
  const r = makeRaider(g, kind, row, ENTRY + next(g) * 0.5);
  g.raiders.push(r);
  g.events.push({ type: "send", row, x: r.x, kind });
  return true;
}

/** Somebody has got clear of the yard, and what they made off with goes to the den. */
export function bringHome(g: Game, r: Raider) {
  if (!r.loot) return;
  g.lead!.corn += r.loot;
  g.events.push({ type: "stash", row: r.row, x: r.x, value: r.loot });
}

/** The den's corn coming in, and whether it is all over. Getting into the henhouse is the engine's business. */
export function leadStep(g: Game) {
  if (g.status !== "playing") return;
  if (!isLight(g)) {
    if (--g.lead!.clock > 0) return;
    g.lead!.clock = dripEvery(g.level.lead!, g.tick);
    g.lead!.corn += DRIP;
  } else if (!g.raiders.length) {
    g.status = "won";
    g.events.push({ type: "won" });
  }
}

/** The corn that is the player's to spend, which here is the den's, and everywhere else is the yard's. */
export const cornFor = (g: Game) => (g.lead ? g.lead.corn : g.corn);
/** Whether the player has got in. */
export const gotIn = (g: Game) => !!g.lead && g.status === "lost";
/** One star for getting in, and one more for each of the two times it was done by. */
export const leadStars = (g: Game): number => (gotIn(g) ? 1 + g.level.lead!.by.filter((s) => g.tick <= sec(s)).length : 0);
