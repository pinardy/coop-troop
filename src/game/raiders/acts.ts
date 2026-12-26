import type { ActId, FlockId, Game, Level, Raider, RaiderId, Wave } from "../core/types";
import { HZ, ROWS, isWater, sec } from "../core/grid";
import { fork, next } from "../core/rng";
import { isBig, makeRaider } from "./basics";
import { RAIDERS } from "./raiders";

// What raiders can arrange between them, who is in on it, and which raids of a night have any. They are the raiders there
// always were, tied to one another by `Raider.with` for as long as it lasts, and whoever is left when a pair is broken up
// is an ordinary one of its kind from there on. How each act goes is in together.ts.

export interface ActDef {
  id: ActId;
  /** What the pair of them are called. */
  name: string;
  /** How it works, and what to do about that. */
  line: string;
  answer: string;
  /** All that there is room for under the tray, the first time it is seen. */
  short: string;
  /** Whoever goes in front, and whoever is with that one, if anybody is. */
  lead: RaiderId;
  second: RaiderId | null;
  /** How far behind the first the second goes, in squares. */
  gap: number;
  /** Who is good to have along, the best first: whoever did better for the same corn than Henriettas, tried a lane at a time. */
  good: readonly FlockId[];
}

export const ACTS: Record<ActId, ActDef> = {
  rider: {
    id: "rider", name: "Badger with a rider",
    line: "He goes half as fast again with a weasel up on his back. When he drops she goes over whoever is in front of him and runs.",
    answer: "Quills, stones, boots and blasts get them both. A crow or a bark has her off. Or have somebody further back who throws.",
    short: "quills and boots reach the one on top.", lead: "badger", second: "weasel", gap: 0.3,
    good: ["ziggy", "puddles", "rusty", "pepper", "shelly", "duke"],
  },
  ladder: {
    id: "ladder", name: "Foxes with a ladder",
    line: "They put it up against the first in the lane, Tom or not, and go over the top. See either of them off and it is dropped.",
    answer: "Quills and stones go past the first to the one behind, and olives find that one first. A crow or a bark makes them start again.",
    short: "see one of them off and it is dropped.", lead: "bucket", second: "fox", gap: 0.85,
    good: ["ziggy", "rusty", "olive", "shelly", "pepper", "maggie", "puddles"],
  },
  hole: {
    id: "hole", name: "Mole with company",
    line: "He digs, and a fox comes along behind. He is up first, by the henhouse, and a little later she is out of the same hole.",
    answer: "See him off before she is out and it falls in on her. A crow has the pair of them up early.",
    short: "be quick with the mole, before she is out.", lead: "mole", second: "fox", gap: 0.75,
    good: ["rusty", "olive", "shelly", "pepper"],
  },
  howl: {
    id: "howl", name: "Wolf who sings",
    line: "He sits down by the hedge and howls, and everybody in his lane and the ones beside it hurries.",
    answer: "Hit him hard enough and he gives it up and comes on, half the wolf he was. Have three or four in his own lane to throw at him.",
    short: "throw enough at him and he stops.", lead: "wolf", second: null, gap: 0,
    good: ["pip", "henrietta", "puddles"],
  },
};
/** In the order they are taught, and shown. */
export const ACT_ORDER: readonly ActId[] = ["rider", "ladder", "howl", "hole"];

/** What a raider with something arranged is called, and a boss who only has somebody up on him. */
export const actName = (act: ActId, kind: RaiderId) => (kind === ACTS[act].lead || kind === ACTS[act].second ? ACTS[act].name : `${RAIDERS[kind].name} with a rider`);
/** The same in the middle of saying something, as "a badger with a rider". */
export function actSaid(act: ActId, kind: RaiderId) {
  const name = actName(act, kind);
  return act === "ladder" || kind === "bruin" ? name : `A ${name.toLowerCase()}`;
}

// ---- The numbers ----

export const RIDER = {
  /** How much faster a badger goes with her heels in his ribs, and how much faster a bear does. */
  badger: 1.5,
  bear: 1.3,
  /** Squares a second she runs at to get up on a bear who has called for her. */
  run: 1.5,
  /** Where she lands when she goes over somebody: this far behind the front edge of her square. */
  over: 0.12,
};

export const LADDER = {
  /** Ticks to get it up against somebody: the warning. Then ticks each of them is on it, and how long after the first the second starts. */
  prop: 100,
  climb: 45,
  after: 30,
  /** Seconds whoever is left stands looking at it when it is dropped. */
  dropped: 1,
};

/** Seconds between the mole being up and the fox. */
export const HOLE = { after: 4 };

export const HOWL = {
  /** Where he sits down, in squares, and ticks for him to get his breath: the warning. */
  at: 8.2,
  breath: 100,
  /** Lanes to either side he is heard in, and ticks that anybody goes on hurrying for once he has stopped. */
  lanes: 1,
  rings: 20,
  /** What has to be taken off him before he gives it up. */
  takes: 420,
  /**
   * How much of what he has left he still has the heart for after that. Without this it paid to let him sing: he was
   * stood there being thrown at, where one who had given it up was already on his way.
   */
  heart: 0.5,
  /** Seconds a crow or a bark shuts him up for, seconds before he thinks of getting up, and the most he sits there. */
  hush: 5,
  least: 6,
  most: 45,
};

// ---- Asking ----

/** She is up on somebody's back. */
export const isUp = (r: Raider) => r.with?.act === "rider" && !r.with.lead && r.with.t > 0;
/** He has somebody up on his. */
export const isRidden = (r: Raider) => r.with?.act === "rider" && r.with.lead && r.with.t > 0;
/** It goes where another goes, and has no will of its own for now. */
export const isTagging = (r: Raider) => !!r.with && !r.with.lead;
/** He is sat by the hedge with his head back. Not while he has been shut up. */
export const isHowling = (r: Raider) => r.with?.act === "howl" && r.with.sat !== undefined && r.with.t >= HOWL.breath;
/** The other one of a pair, if there is one still about. */
export const partnerOf = (g: Pick<Game, "raiders">, r: Raider) => (r.with?.id ? g.raiders.find((o) => o.id === r.with!.id) : undefined);

/** How much of the way over a ladder one of them is, from 0 to 1. `t` is the tie's. */
export const overBy = (t: number, lead: boolean) => Math.max(0, Math.min(1, (t - LADDER.prop - (lead ? 0 : LADDER.after)) / LADDER.climb));

/** How much faster one goes for having somebody on its back. */
export const spurred = (r: Raider) => (!isRidden(r) || r.eating ? 1 : isBig(r) ? RIDER.bear : RIDER.badger);

// ---- Who comes ----

/** Which of the things worked out from a night's seed this is. */
const LOT = 0x6741;
/** Seconds into a raid the first of them comes, and between one and the next. A wolf is there from the start, being slow. */
const FIRST = 2.5;
const APART = 4;

/** What is arranged for wave `i`, from 0. On Easy a raid that would have two or more has one less. */
export function actsAt(level: Level, i: number): readonly ActId[] {
  const acts = level.gang?.[i] ?? [];
  return level.easy && acts.length > 1 ? acts.slice(0, -1) : acts;
}

/** Every act there is on a night, for whoever wants to be told beforehand. */
export const actsOf = (level: Level): ActId[] => ACT_ORDER.filter((act) => level.gang?.some((_, i) => actsAt(level, i).includes(act)));

/**
 * A night's raids with whatever they have arranged put into them. A pair is one thing in the plan, down one lane, and no
 * two come down the same one at once. It all comes from a seed of its own, so the rest of each raid is as it would be.
 */
export function gangPlan(level: Level, plan: Wave[], seed: number): Wave[] {
  if (!level.gang) return plan;
  const box = { seed: fork(seed, LOT) };
  return plan.map((wave, i) => {
    const lanes = Array.from({ length: ROWS }, (_, row) => row);
    // A bear on such a night never comes by himself.
    const spawns = wave.spawns.map((s) => (s.kind === "bruin" ? { ...s, act: "rider" as const } : s));
    actsAt(level, i).forEach((act, n) => {
      const able = lanes.filter((row) => act !== "hole" || !isWater(level, row));
      const row = able[Math.floor(next(box) * able.length)];
      lanes.splice(lanes.indexOf(row), 1);
      spawns.push({ at: act === "howl" ? 0 : Math.round((FIRST + n * APART + next(box)) * HZ), kind: ACTS[act].lead, row, act });
    });
    return { ...wave, spawns: spawns.sort((a, b) => a.at - b.at) };
  });
}

/** One of them has come out of the hedge, and whoever is in it too comes with it, as tough as it is. */
export function comeTogether(g: Game, r: Raider, act: ActId, tough: number) {
  const { second, gap } = ACTS[act];
  const up = act === "rider" ? 1 : 0;
  r.with = { act, id: 0, lead: true, t: up };
  r.came = act;
  if (!second) return;
  const o = makeRaider(g, second, r.row, r.x + gap);
  o.hp = o.maxHp = Math.round(o.hp * tough);
  o.under = r.under;
  o.came = act;
  o.with = { act, id: r.id, lead: false, t: up };
  r.with.id = o.id;
  g.raiders.push(o);
}

/** A bear has called, and there is nobody on his back: one of those who come is a weasel who sets off to see to that. Says whether one has. */
export function callRider(g: Game, r: Raider): boolean {
  if (!g.level.gang || r.with) return false;
  comeTogether(g, r, "rider", 1);
  const o = partnerOf(g, r)!;
  o.x = 9.7;
  r.with!.t = o.with!.t = 0;
  return true;
}

/** The lane a bear is steered into: whichever has the least to throw, if that is one of those beside him. */
export function steered(r: Raider, lanes: readonly number[], throws: (row: number) => number): number | undefined {
  if (!isRidden(r)) return undefined;
  return [r.row, ...lanes].reduce((a, b) => (throws(b) < throws(a) ? b : a));
}

export const HUSH = -sec(HOWL.hush);
