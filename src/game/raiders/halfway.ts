import type { Corn, Game, Raider, RaiderId } from "../core/types";
import { HZ, beside, isWater, sec } from "../core/grid";
import { throwsAhead } from "../core/numbers";
import { isBoss, isReeling, isShowing } from "./basics";

// What a boss of a main night gets up to once half its health is gone. First it stops where it is and makes it plain
// that something has changed, and does nothing else for as long as that takes. After that it has one thing it did not
// have before, or does one of its old ones another way, and it gives a sign each time before it does.
//
//   Reynard   shams dead, and mends while nobody throws at him. Those who saw him fall are taken in. Anybody put down beside him after is not.
//   Bruin     no longer wanders. He follows his nose: to corn that has been left lying, or to the lane that throws least.
//   Boreas    a howl that is let out whole brings the cold down in place of more foxes: see winter.ts and cold.ts.
//   Tusker    rolls in the mud. Little of what is thrown gets through it until it dries, or he runs into something.
//   Stilts    has her eye on two squares at once, and takes the second if there is nobody on the first: see spring.ts.
//   Percival  has a tail that dazzles the lanes either side of him as well: see summer.ts.
//
// It is only so where a level says so with `halfway`: the boss rush, the winding road and every yard with a score that is
// held up against older ones have them as they always were.

/** What a boss has going on once it has turned. Nobody has this before. */
export interface Half {
  /** Ticks left of turning, when it only stands there. */
  turn: number;
  /** Ticks to the next go at what is new about it, and how far into the sign of one it is, or 0. */
  next: number;
  at: number;
  /** Ticks left of what came of the last: of lying there, of eating, of cold, or of mud. */
  on: number;
  /** The health it had when it began. */
  was: number;
  /** Bruin: the lane he has a mind to be in. Stilts: the column of her second square. Otherwise, or if there is none, -1. */
  to: number;
}

// ---- The numbers ----

/** Ticks one takes to turn, and how far down the lane it has to be first, so that all of it is out of the hedge to be seen. */
export const TURNING = 130;
const OUT = 8.5;

/** How much of its health a boss is sent out with on these nights, on Hard and otherwise. On Hard there is no bale at the end of the lane to take the last of it. */
export const STRENGTH: Partial<Record<RaiderId, { hard: number; other: number }>> = {
  bruin: { hard: 0.95, other: 1 },
  boreas: { hard: 0.87, other: 1 },
  // Whoever gets as far as him on Hard has taught the flock a thing or two, so there is more of him.
  percival: { hard: 1.03, other: 1 },
};

export const SHAM = {
  /** Seconds from turning to the first, from one to the next, and after it has come to nothing. */
  first: 1,
  every: 11,
  again: 6,
  /** Ticks he staggers about beforehand: the sign. */
  sign: 80,
  /** Seconds he lies there, and the health he gets back in each of them, though never past half. */
  lies: 5,
  mends: 40,
  /** How near somebody has to be put down to see him breathing, in squares and in lanes, and what has to be taken off him to have him up. */
  near: 1.6,
  lanes: 1,
  poke: 150,
  /** Seconds he then sees stars for, and the nearest the henhouse he bothers with it. */
  dizzy: 2.5,
  last: 1,
};

export const NOSE = {
  first: 1,
  every: 9,
  again: 4,
  /** Ticks he stands with his nose up: the sign. */
  sign: 130,
  /** How far ahead he can smell corn, in squares. */
  far: 4,
  /** Seconds he sits over a cob, how much more everything does to him for that long, and seconds before he has room for another. */
  eats: 3.5,
  soft: 1.5,
  full: 7,
  last: 1.2,
};

export const CHILL = {
  /** Seconds of cold that a howl brings. */
  lasts: 7,
};

export const MUD = {
  first: 0.5,
  every: 15,
  again: 6,
  /** Ticks he rolls about on his back: the sign, and this much taken off him in that time has him up again without. */
  sign: 110,
  spoil: 350,
  /** Seconds it takes to dry and drop off, and what is left of anything thrown at it until then. */
  dries: 8,
  through: 0.5,
  last: 3,
};

export const PAIR = {
  /** How much further off than the first the second may be, in squares. */
  further: 1.5,
  /** Seconds her beak is stuck when there was nobody on either. */
  stuck: 4.5,
};

// ---- What the rest of the game asks ----

/** Whether it has turned, and has got over it. */
export const isHalf = (r: Raider): r is Raider & { half: Half } => !!r.half && r.half.turn === 0;
/** Reynard, lying there with his legs in the air, when nobody throws at him. */
export const isShamming = (r: Raider) => r.kind === "reynard" && !!r.half?.on;
/** Bruin, sat over a cob. */
export const isMunching = (r: Raider) => r.kind === "bruin" && !!r.half?.on;
/** Tusker, with the mud still on him. */
export const isMuddy = (r: Raider) => r.kind === "tusker" && !!r.half?.on;

/** How much of a hit gets through to one, for what it is up to. `through` is what goes through a bucket too: quills, and anything that goes off. */
export const madeOf = (r: Raider, through: boolean) => (isMunching(r) ? NOSE.soft : isMuddy(r) && !through ? MUD.through : 1);

/** The health one is sent out with, as a share of what is written down for its kind. */
export const strengthOf = (g: Game, kind: RaiderId) => (g.level.halfway ? STRENGTH[kind]?.[g.level.hard ? "hard" : "other"] ?? 1 : 1);

const say = (g: Game, r: Raider, what: HalfNews) => void g.events.push({ type: "halfway", what, kind: r.kind, row: r.row, x: r.x });
/** What there is to tell of one: that it has turned, that it has begun on the sign, that it has done it, that it was put off or found out, and that whatever came of it is over. */
export type HalfNews = "turn" | "sign" | "does" | "foiled" | "over";

// ---- Reynard ----

/** Whether a square is near enough to him to see from it that he is breathing. */
export const bySham = (r: Raider, row: number, col: number) => Math.abs(row - r.row) <= SHAM.lanes && Math.abs(r.x - (col + 0.5)) <= SHAM.near;
/** Whether anybody has been put down near him since he began on it. */
function seenThrough(g: Game, r: Raider, h: Half): boolean {
  const since = h.on > 0 ? SHAM.sign + sec(SHAM.lies) - h.on : h.at;
  return g.birds.some((b) => b.age < since && b.hp > 0 && bySham(r, b.row, b.col));
}

function foundOut(g: Game, r: Raider, h: Half) {
  Object.assign(h, { at: 0, on: 0, next: sec(SHAM.every) });
  r.daze = sec(SHAM.dizzy);
  say(g, r, "foiled");
}

function sham(g: Game, r: Raider, h: Half): boolean {
  if (h.on > 0) {
    r.eating = false;
    if (r.hp <= h.was - SHAM.poke || seenThrough(g, r, h)) {
      foundOut(g, r, h);
      return true;
    }
    r.hp = Math.min(r.maxHp / 2, r.hp + SHAM.mends / HZ);
    if (--h.on > 0) return true;
    // Up he gets, pleased with himself, and straight down into a crouch.
    h.next = sec(SHAM.every);
    r.shift = 1;
    say(g, r, "over");
    return true;
  }
  if (h.at === 0) {
    if (r.windup > 0 || r.landAt !== null) return false;
    if (h.next > 0) h.next--;
    if (h.next > 0 || r.slip || r.x < SHAM.last) return false;
    say(g, r, "sign");
  }
  r.eating = false;
  if (++h.at < SHAM.sign) return true;
  if (seenThrough(g, r, h)) {
    foundOut(g, r, h);
    return true;
  }
  Object.assign(h, { at: 0, on: sec(SHAM.lies), was: r.hp });
  say(g, r, "does");
  return true;
}

// ---- Bruin ----

/** Where his nose would take him: to the nearest corn lying in his lane or one beside it, not too far ahead, and failing that to the lane beside that throws less than his own. */
export function nosesTo(g: Game, r: Raider): { row: number; cob?: Corn } {
  const lanes = beside(r.row);
  let best: { row: number; cob?: Corn } = { row: r.row };
  let near = Infinity;
  for (const d of g.drops) {
    const row = Math.floor(d.y);
    // A golden one is nothing to eat, and he is too big to chase popcorn about.
    if (!d.landed || d.gold || d.pop || (row !== r.row && !lanes.includes(row)) || d.x > r.x + 0.3 || d.x < r.x - NOSE.far) continue;
    const far = Math.abs(d.x - r.x) + Math.abs(row - r.row);
    if (far < near) {
      near = far;
      best = { row, cob: d };
    }
  }
  if (best.cob) return best;
  const throwers = (row: number) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length;
  for (const row of lanes) if (!isWater(g.level, row) && throwers(row) < throwers(best.row)) best = { row };
  return best;
}

function nose(g: Game, r: Raider, h: Half): boolean {
  // What was the count to his next wander is now how long he is full for.
  if (r.shift > 0) r.shift--;
  if (h.on > 0) {
    r.eating = false;
    if (--h.on === 0) say(g, r, "over");
    return true;
  }
  const at = r.shift > 0 ? -1 : g.drops.findIndex((d) => d.landed && !d.gold && !d.pop && Math.floor(d.y) === r.row && Math.abs(d.x - r.x) < 0.35);
  if (at >= 0) {
    g.drops.splice(at, 1);
    Object.assign(h, { on: sec(NOSE.eats), at: 0, to: -1 });
    Object.assign(r, { shift: sec(NOSE.full + NOSE.eats), eating: false, windup: 0 });
    say(g, r, "does");
    return true;
  }
  if (h.at === 0) {
    if (r.eating) return false;
    if (h.next > 0) h.next--;
    if (h.next > 0 || r.x < NOSE.last || nosesTo(g, r).row === r.row) return false;
    say(g, r, "sign");
  }
  // Asked again all the while, because something may be left lying, or somebody put down, to change his mind.
  h.to = nosesTo(g, r).row;
  if (++h.at < NOSE.sign) return true;
  Object.assign(h, { at: 0, next: sec(NOSE.every) });
  r.row = h.to;
  h.to = -1;
  return true;
}

// ---- Tusker ----

function wallow(g: Game, r: Raider, h: Half): boolean {
  if (h.on > 0 && --h.on === 0) say(g, r, "over");
  if (h.at === 0) {
    if (h.on > 0 || r.windup > 0 || r.landAt !== null || r.shift > 0) return false;
    if (h.next > 0) h.next--;
    if (h.next > 0 || r.slip || r.x < MUD.last) return false;
    h.was = r.hp;
    say(g, r, "sign");
  }
  r.eating = false;
  if (r.hp <= h.was - MUD.spoil) {
    Object.assign(h, { at: 0, next: sec(MUD.again) });
    say(g, r, "foiled");
    return true;
  }
  if (++h.at < MUD.sign) return true;
  Object.assign(h, { at: 0, on: sec(MUD.dries), next: sec(MUD.every) });
  say(g, r, "does");
  return true;
}

/** He has run into something, and the mud comes off him all at once. */
export function shakeOff(g: Game, r: Raider) {
  if (!isMuddy(r)) return;
  r.half!.on = 0;
  say(g, r, "over");
}

// ---- All of them ----

/** Seconds from turning to the first go, for those whose new thing has a clock of its own. */
const FIRST: Partial<Record<RaiderId, number>> = { reynard: SHAM.first, bruin: NOSE.first, tusker: MUD.first };
const KNACKS: Partial<Record<RaiderId, (g: Game, r: Raider, h: Half) => boolean>> = { reynard: sham, bruin: nose, tusker: wallow };

/** Half way through something else, which it finishes first. */
const isBusy = (r: Raider) => r.windup > 0 || r.landAt !== null || !!r.slip || isReeling(r) || isShowing(r);

/**
 * Called on each tick a boss is free to move, before anything it has always done. Returns true while it is turning, or at
 * whatever is new about it, when it neither walks nor bites nor does anything else.
 */
export function halfway(g: Game, r: Raider): boolean {
  if (!isBoss(r.kind) || r.hp <= 0) return false;
  if (!r.half) {
    if (r.hp > r.maxHp / 2 || r.x > OUT || isBusy(r)) return false;
    r.half = { turn: TURNING, next: sec(FIRST[r.kind] ?? 0), at: 0, on: 0, was: r.hp, to: -1 };
    if (r.kind === "bruin") r.shift = 0;
    say(g, r, "turn");
  }
  if (r.half.turn > 0) {
    r.half.turn--;
    r.eating = false;
    return true;
  }
  return KNACKS[r.kind]?.(g, r, r.half) ?? false;
}

/** Called instead while one is being shoved or has been left blinking, which puts it off whatever it was about to do. */
export function putOff(g: Game, r: Raider) {
  const h = r.half!;
  if (isShamming(r)) return foundOut(g, r, h);
  if (h.at === 0) return;
  Object.assign(h, { at: 0, to: -1, next: sec((r.kind === "reynard" ? SHAM : r.kind === "bruin" ? NOSE : MUD).again) });
  say(g, r, "foiled");
}

/** Whatever else is happening to him, the cold that Boreas has brought passes. */
export function halfStep(g: Game, r: Raider) {
  if (r.kind === "boreas" && r.half!.on > 0 && --r.half!.on === 0) say(g, r, "over");
}
