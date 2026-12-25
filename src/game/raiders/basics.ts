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

export const OTTER = {
  /** How much quicker it is in water with its head under, and with its head up. */
  swim: 2.2,
  up: 1.6,
  /** What is left of anything thrown at it while its head is under, and seconds it has it up for after a hit. */
  under: 0.35,
  gasp: 1.1,
  /** From this far along it has its head up whoever is about. */
  shows: 2.5,
  /** Ticks it looks across at the water in the next lane before it goes, and how far along it may be to think of it. */
  look: 40,
  from: 8.8,
  to: 1.5,
};

export const TOAD = {
  /** Squares it covers in an ordinary hop, and squares a second it goes at in the air. */
  hop: 0.65,
  pace: 1.5,
  /** Seconds it sits between one hop and the next, and ticks it crouches before each: the warning. */
  rest: 2.4,
  crouch: 36,
  /** Not worth getting off the ground for less than this. */
  least: 0.3,
};

export const STILTS = {
  /** How far down the lane she has to be before she tries anything, so all of her is out of the hedge to be seen. */
  out: 8.5,
  /** Seconds from there to her first stab, from one to the next, and after a crow has put her off. */
  first: 2,
  every: 6.5,
  again: 2.5,
  /** Ticks she stands with her neck drawn back, with her wings up, and with her beak in the air: the warnings. */
  stab: 120,
  fly: 90,
  call: 110,
  /** The nearest and the furthest a square may be for her to stab at, in squares from her toes to the middle of it. */
  near: 1.1,
  far: 4.2,
  /** What a stab takes off whoever is there, and seconds her beak is stuck if that was Tom, or nobody. */
  peck: 700,
  /** Ticks more she stands with her neck back when she has two squares to look at, which she does once she is half beaten: see halfway.ts. */
  pair: 45,
  stuck: 3,
  /** Chickens she steps over in each lane she comes down in. */
  over: 2,
  /** Half beaten, she takes to her wings: seconds from one time to the next, and never nearer the henhouse than this. */
  wings: 14,
  last: 3,
};

export const LIZARD = {
  /** How much of its pace, or more than all of it, it has in the sun and in the shade, on a night where there is any difference. */
  sun: 1.8,
  shade: 0.55,
  /** The health it goes on with once its tail is off, how much quicker it then goes, and for how many seconds. */
  left: 60,
  dart: 2,
  darts: 0.9,
};

export const GOAT = {
  /** How far in front of its nose the middle of somebody's square is when it stops for her, in squares. */
  near: 1.15,
  /** Ticks it stands with its head down: the warning. And squares a second it then goes at. */
  down: 50,
  pace: 5,
  /** What it takes off somebody with no room behind her, and off Tom. */
  knock: 80,
  /** Seconds it stands there seeing stars after Tom, and seconds before it will butt anybody again. */
  stars: 2,
  rest: 9,
};

export const PERCIVAL = {
  /** How far down the lane he has to be before he tries anything, so that all of him is out of the hedge to be seen. */
  out: 8.5,
  /** Seconds from there to the first time his tail goes up, from when it is shut to the next, and after something has spoilt it. */
  first: 2,
  every: 7,
  again: 4,
  /** Ticks he stands shaking it out: the warning. And this much taken off him in that time spoils it. */
  shake: 110,
  spoil: 400,
  /** Seconds it is open for, and how much of that he bothers with when everybody is looking at a Dolly. */
  open: 5,
  upstaged: 0.4,
  /** How much of his pace he has behind it. It is a strut, and not to be hurried. */
  strut: 0.5,
  /** How much more whatever does reach him does while it is open. */
  soft: 1.5,
};

/** What Stilts is getting ready to do and to which square, seconds in ticks to her next go with her wings, whether she has called the river, and who she has stepped over in this lane. */
export interface Wade {
  does: "stab" | "fly" | "call";
  row: number;
  col: number;
  wings: number;
  called: boolean;
  over: number[];
}

// ---- Which is which ----

/** Too big to flatten: a bale only knocks one back, and it gets a bar of its own. */
export const isBoss = (kind: RaiderId) => kind === "bruin" || kind === "reynard" || kind === "boreas" || kind === "tusker" || kind === "stilts" || kind === "percival";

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

/** Tusker getting over a charge, or Stilts with her beak in the ground, when everything does more to them. */
export const isReeling = (r: Raider) => (r.kind === "tusker" || r.kind === "stilts") && r.shift > 0;

/** An otter in water, and one with its head under it. */
export const isSwimming = (r: Raider) => r.kind === "otter" && r.roar > 0;
export const isDucked = (r: Raider) => r.kind === "otter" && r.roar === 2;

/** A toad half way through a hop: what is thrown goes under it, and it goes over what is on the ground. */
export const isHopping = (r: Raider) => r.kind === "toad" && r.landAt !== null;
/** How far through it is, from 0 to 1. */
export const hopOf = (r: Raider) => (isHopping(r) ? Math.max(0, Math.min(1, (r.roar - r.x) / Math.max(0.01, r.roar - r.landAt!))) : 0);

/** A lizard that still has its tail. */
export const hasTail = (r: Raider) => r.kind === "lizard" && r.shift === 0;
/** Percival with his tail open. */
export const isShowing = (r: Raider) => r.kind === "percival" && r.windup === 0 && r.shift > 0;
/** And that, or on the way there, when he can be put off. */
export const isPreening = (r: Raider) => r.kind === "percival" && (r.windup > 0 || r.shift > 0);

/** A hedgehog about to throw another round of leaves. */
export const hasLeaves = (r: Raider) => r.kind === "hedgehog" && r.shift < HZ && !r.daze;

/** Ticks before a sledge that has been stopped is going as fast as it can. */
export const gettingUpSpeed = (r: Raider) => r.shift;

/** Ticks each of the ones that give a sign of what is coming gives it for. */
const WINDUPS: Partial<Record<RaiderId, number>> = { bruin: BRUIN.swat, reynard: REYNARD.crouch, boreas: BOREAS.windup, tusker: TUSKER.paw, otter: OTTER.look,
  toad: TOAD.crouch, goat: GOAT.down, percival: PERCIVAL.shake,
};
/** For Stilts it goes by what she is about to do, and she takes longer over a stab with two squares to look at. */
export const wadeFor = (r: Raider) => STILTS[r.wade!.does] + (r.wade!.does === "stab" && (r.half?.to ?? -1) >= 0 ? STILTS.pair : 0);
/** How far one is into that, from 0 to 1. `most` is for those whose own files know how long theirs is. */
export const windupOf = (r: Raider, most = r.wade ? wadeFor(r) : WINDUPS[r.kind] ?? BRUIN.swat) => r.windup / most;

// ---- What happens to them ----

/** Ticks before a raider first does whatever it is that `shift` is counting to. */
const firstShift = (kind: RaiderId) =>
  sec(kind === "reynard" ? REYNARD.first
    : kind === "sledge" ? SLEDGE.run
    : ["newt", "hedgehog", "stoat", "boreas", "tusker", "otter", "toad", "stilts", "lizard", "goat", "percival"].includes(kind) ? 0 : BRUIN.shiftEvery);

/** And before it first does what `roar` is counting to. An otter's is only whether it is in water. */
const firstRoar = (kind: RaiderId) =>
  sec(kind === "boreas" ? BOREAS.first : kind === "tusker" ? TUSKER.first : kind === "stilts" ? STILTS.first
    : kind === "percival" ? PERCIVAL.first : ["otter", "toad", "lizard", "goat"].includes(kind) ? 0 : BRUIN.roarEvery * 0.6);

/** A raider as it comes out of the hedge. */
export function makeRaider(g: Game, kind: RaiderId, row: number, x: number): Raider {
  const def = RAIDERS[kind];
  return {
    id: g.nextId++, kind, row, x, hp: def.hp, maxHp: def.hp, armor: def.armor,
    slow: 0, thick: 0, knock: 0, gold: false, biteCd: sec(def.biteEvery), eating: false,
    flying: kind === "hawk" || kind === "magpie", landAt: null, hurt: 0, push: 0, daze: 0, heard: 0, stride: next(g) * 6,
    under: kind === "mole", fleeing: false, loot: 0, fled: false,
    roar: firstRoar(kind), shift: firstShift(kind), windup: 0,
    ...(kind === "stilts" && { wade: { does: "stab" as const, row, col: 0, wings: sec(STILTS.wings / 3), called: false, over: [] } }),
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

/** Boreas breaks off a howl, if he was in the middle of one. Tusker leaves off pawing the ground in the same way, and Stilts whatever she was about to do. */
export function hush(g: Game, r: Raider) {
  // Percival shuts his tail, whether it was open yet or not.
  if (isPreening(r)) {
    Object.assign(r, { windup: 0, shift: 0, roar: sec(PERCIVAL.again) });
    g.events.push({ type: "hush", row: r.row, x: r.x });
  }
  if ((r.kind !== "boreas" && r.kind !== "tusker" && r.kind !== "stilts") || r.windup === 0) return;
  r.windup = 0;
  // Tusker has only been put off.
  if (r.kind === "tusker") r.roar = sec(TUSKER.again);
  // And so has she, but for the river, which she calls only once.
  if (r.wade?.does === "stab") r.roar = sec(STILTS.again);
  if (r.wade?.does === "fly") r.wade.wings = sec(STILTS.again * 2);
  g.events.push({ type: "hush", row: r.row, x: r.x });
}
