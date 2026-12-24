import type { RaiderId, Game, Raider } from "../core/types";
import { HZ, sec } from "../core/grid";
import { RAIDERS } from "./raiders";
import { next } from "../core/rng";

// What there is to know about a raider whatever it gets up to: the numbers behind the ones with a trick, how one is
// made, and the small things that can happen to any of them. What each of them does with its turn is in a file of its own.

// ---- The numbers ----

export const HEDGEHOG = {
  /** Seconds between one round of leaves and the next. */
  every: 3,
  /** Health a leaf gives back, and how far off somebody can be to get one, in squares and in lanes. */
  leaf: 32,
  reach: 1.6,
};

export const NEWT = {
  /** Seconds without a scratch before it starts to mend, and health a second once it has. */
  rest: 1.3,
  mend: 55,
};

export const STOAT = {
  /** From this far along it is seen whoever is about, and for this many seconds after anything has hit it. */
  shows: 4.5,
  seen: 4,
};

export const SLEDGE = {
  /** Seconds it takes to get going, and the share of its pace it starts with. */
  run: 3.5,
  from: 0.35,
  /** How much faster it goes on ice. */
  ice: 1.5,
  /** How far behind the first the others land, in squares, and seconds before any of them has its feet under it. */
  apart: 0.5,
  tumble: 0.6,
};

/** Bruin: seconds between roars and between changes of lane, and ticks to wind up a swat. */
export const BRUIN = { roarEvery: 10, shiftEvery: 16, swat: 60 };

export const REYNARD = {
  /** How far down the lane he has to be before he tries anything, so all of him is out of the hedge to be seen. */
  out: 8.3,
  /** Seconds from there to his first crouch, and from one crouch to the next. */
  first: 0.5,
  every: 7,
  /** Ticks he stays down before he goes: the warning. */
  crouch: 60,
  /** Squares a dash covers, how much of that he manages with honey on his feet, and squares a second. */
  dash: 2.2,
  honeyed: 0.5,
  pace: 7,
  /** No dash ends nearer the henhouse than this, and none shorter than `least` is worth crouching for. */
  floor: 2.6,
  least: 0.6,
  /** He changes lane only from further out than this, so there is time to answer it. */
  slipFrom: 5,
  /** Seconds he sees stars for after running into Tom. */
  bump: 1.5,
};

export const BOREAS = {
  /** How far down the lane he has to be before he howls, so all of him is out of the hedge to be seen. */
  out: 8.5,
  /** Seconds from there to his first howl, and from one to the next, whatever became of it. */
  first: 1.5,
  every: 10,
  /** Ticks he stands with his head going back: the warning. */
  windup: 100,
  /** This much taken off him before it is out, and it never is. */
  spoil: 350,
  /** A Tom this close in front of him, in squares, cuts it short. */
  front: 2.5,
  /** Who hears it, in squares and in lanes, how much faster it makes them, and for how many seconds. */
  reach: 4,
  lanes: 2,
  hurry: 1.6,
  lasts: 6,
  /** How many come when he calls. */
  calls: 2,
};

export const TUSKER = {
  /** How far down the lane he has to be before he charges, so all of him is out of the hedge to be seen. */
  out: 8.5,
  /** Seconds from there to the first time he paws the ground, and from one time to the next, not counting any he spends getting over a charge. */
  first: 1,
  every: 8,
  /** And after a crow has put him off, which only makes him wait. */
  again: 1.5,
  /** Ticks he paws the ground before he goes: the warning. */
  paw: 110,
  /** Squares a second he charges at, how many he covers, and how many with honey on his feet. */
  pace: 5.5,
  run: 4.5,
  honeyed: 1.6,
  /** The run-up he wants: with less room than this he backs off up the lane for it first, at so many squares a second. */
  room: 2,
  back: 1.1,
  /** No charge ends nearer the henhouse than this. Nearer than `last` he has no more need of them, and just walks. */
  floor: 2,
  last: 3,
  /** What Tom takes for standing in front of one. */
  butt: 700,
  /** Seconds he reels after running into Tom, a fence or mud or being tripped by honey, and seconds he stands blowing after running into anybody else. */
  reel: 3.5,
  puff: 2.75,
  /** How much more everything does to him in that time. */
  soft: 1.5,
};

// ---- Which is which ----

/** Too big to flatten: a bale only knocks one back, and it gets a bar of its own. */
export const isBoss = (kind: RaiderId) => kind === "bruin" || kind === "reynard" || kind === "boreas" || kind === "tusker";

/** A boss, or Slink when he has come to settle it, who is as hard to impress. */
export const isBig = (r: Raider) => isBoss(r.kind) || r.grand !== undefined;

/** Nothing slows this one, shoves it or turns it. */
export const isStubborn = (r: Raider) => r.mark === "stubborn";

/** Tusker at full tilt, when he hears nothing and nobody can shove him. */
export const charging = (r: Raider) => r.kind === "tusker" && r.landAt !== null;

// ---- What one is about ----
//
// Each kind has its own use for the three counts a raider carries, `roar`, `shift` and `windup`: see types.ts. What of
// that has to be known outside its own file is asked here.

/** Tusker getting over a charge, when everything does more to him. */
export const isReeling = (r: Raider) => r.kind === "tusker" && r.shift > 0;

/** A hedgehog about to throw another round of leaves. */
export const hasLeaves = (r: Raider) => r.kind === "hedgehog" && r.shift < HZ && !r.daze;

/** Ticks before a sledge that has been stopped is going as fast as it can. */
export const gettingUpSpeed = (r: Raider) => r.shift;

/** Ticks each of the ones that give a sign of what is coming gives it for. */
const WINDUPS: Partial<Record<RaiderId, number>> = { bruin: BRUIN.swat, reynard: REYNARD.crouch, boreas: BOREAS.windup, tusker: TUSKER.paw };
/** How far one is into that, from 0 to 1. `most` is for those whose own files know how long theirs is. */
export const windupOf = (r: Raider, most = WINDUPS[r.kind] ?? BRUIN.swat) => r.windup / most;

// ---- What happens to them ----

/** Ticks before a raider first does whatever it is that `shift` is counting to. */
const firstShift = (kind: RaiderId) =>
  sec(kind === "reynard" ? REYNARD.first : kind === "sledge" ? SLEDGE.run : ["newt", "hedgehog", "stoat", "boreas", "tusker"].includes(kind) ? 0 : BRUIN.shiftEvery);

/** A raider as it comes out of the hedge. */
export function makeRaider(g: Game, kind: RaiderId, row: number, x: number): Raider {
  const def = RAIDERS[kind];
  return {
    id: g.nextId++, kind, row, x, hp: def.hp, maxHp: def.hp, armor: def.armor,
    slow: 0, thick: 0, knock: 0, gold: false, biteCd: sec(def.biteEvery), eating: false,
    flying: kind === "hawk" || kind === "magpie", landAt: null, hurt: 0, push: 0, daze: 0, heard: 0, stride: next(g) * 6,
    under: kind === "mole", fleeing: false, loot: 0, fled: false,
    roar: sec(kind === "boreas" ? BOREAS.first : kind === "tusker" ? TUSKER.first : BRUIN.roarEvery * 0.6), shift: firstShift(kind), windup: 0,
  };
}

/** A hawk comes down where it is. */
export function land(g: Game, r: Raider) {
  r.flying = false;
  r.landAt = null;
  g.events.push({ type: "land", row: r.row, x: r.x });
}

/** A mole comes up where it is. */
export function surface(g: Game, r: Raider) {
  r.under = false;
  g.events.push({ type: "surface", row: r.row, x: r.x });
}

/** Boreas breaks off a howl, if he was in the middle of one. Tusker leaves off pawing the ground in the same way. */
export function hush(g: Game, r: Raider) {
  if ((r.kind !== "boreas" && r.kind !== "tusker") || r.windup === 0) return;
  r.windup = 0;
  // Tusker has only been put off.
  if (r.kind === "tusker") r.roar = sec(TUSKER.again);
  g.events.push({ type: "hush", row: r.row, x: r.x });
}
