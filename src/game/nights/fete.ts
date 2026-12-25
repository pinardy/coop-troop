import type { Bird, Corn, Game, Level, Raider } from "../core/types";
import { COLS, HZ, ROWS, sec } from "../core/grid";
import { birdAt, toolAt } from "../core/ground";
import { pay } from "../core/corn";
import { between, fork, next } from "../core/rng";
import { hurt, wake } from "../core/yard";
import { RAIDERS } from "../raiders/raiders";
import { isBig, isStubborn } from "../raiders/basics";
import { isSnap } from "./cold";
import { gild, whyNotGild } from "./golden";
import { seedFor } from "./plan";

// What there is about each of the nights that come round with the calendar. One rule to a night, which a player can learn
// by watching it happen once. When they are on is in calendar.ts, and what it all looks like in the render folder.
//
// Everything is worked out from the night's seed and a count of what there has been, and never by drawing from the yard's
// own luck, so that no other night is any different for these being here.

/**
 * Snowmen: one in each lane, which raiders on foot stop to knock over. A cold snap builds them again.
 * Pancakes: they come down on the grass. Tap one for corn, or leave it, and whoever gets to it stops to eat it.
 * Eggs: hidden in the grass, and all the corn there is. Raiders pinch what they walk over.
 * Band: when it strikes up, raiders in lanes next to each other change places.
 * Sun: it lights a lane at a time, and whoever is in it is quicker.
 * Stars: each comes down on a square that is marked first. A chicken there gets her wish.
 * Corn: it is tall, and pays when it is cut.
 * Sheets: some raiders come in them, and go straight through the first chicken they meet.
 * Rockets: left in the grass. Tap one and it goes off up its lane.
 */
export type FeteId = "snowmen" | "pancakes" | "eggs" | "band" | "sun" | "stars" | "corn" | "sheets" | "rockets";
export const FETES: readonly FeteId[] = ["snowmen", "pancakes", "eggs", "band", "sun", "stars", "corn", "sheets", "rockets"];

/** What can lie on the grass to be tapped besides corn. */
export type Treat = "egg" | "pancake" | "rocket";
export const TREATS: readonly Treat[] = ["egg", "pancake", "rocket"];

/** What there is to tell of it, for the drawing and the sounds. */
export type FeteNews =
  | "built" | "crunch" | "knocked" | "flop" | "munch" | "eaten" | "stale" | "peep" | "pinched" | "missed" | "soon" | "swap" | "light" | "mark" | "wish" | "fizzle" | "husk"
  | "through" | "unsheet" | "left" | "rocket";

/** Something the day has put on a square: a snowman, with what is left of him; the mark a star is coming down on, which has no `hp`; or a square of corn not yet paid for. */
export interface FeteThing {
  id: number;
  row: number;
  col: number;
  /** Ticks it has been there, or for a star, ticks until it is. */
  t: number;
  hp: number;
}

export interface Fete {
  seed: number;
  /** How many of them there have been, of whatever comes tonight, and ticks to the next. */
  n: number;
  clock: number;
  /** The lane with the sun in it, and the one it is going to. -1 for none. */
  at: number;
  then: number;
  things: FeteThing[];
  /** How many of them went the player's way. */
  had: number;
}

/** Which of the things worked out from a night's seed this is. */
const FETE = 0x66e7e5;

export const SNOWMAN = { hp: 420, cols: [5, 6, 5, 6, 5] } as const;
export const PANCAKE = { first: 6, every: [6, 9], lies: 15, pays: 25, eats: 5.5, falls: 4.5, from: 3 } as const;
export const EGG = { first: 2, every: [3.4, 5], lies: 13, pays: 25, golden: 11 } as const;
/** `least` is how near the henhouse is too near to join in. */
export const BAND = { first: 20, every: 21, warns: 5, least: 0.9 } as const;
export const SUN = { every: 15, warns: 5, card: 0.5 } as const;
export const STAR = { first: 14, every: [10, 14], falls: 6, dmg: 190, reach: 1.1, pays: 25 } as const;
export const CORN_PAYS = 20;
/** One in so many of those on foot comes as a ghost. */
export const SHEETS = 0.4;
export const ROCKET = { first: 8, every: [13, 18], most: 4, dmg: 150, push: 1.7, daze: 2.5 } as const;

const feteOf = (g: Game) => g.level.fete!;
/** The luck for the `n`th of whatever it is. */
const luck = (f: Fete, n: number) => ({ seed: fork(f.seed, n) });
const tell = (g: Game, what: FeteNews, row: number, x: number, n?: number) => void g.events.push({ type: "fete", what, row, x, ...(n !== undefined && { n }) });

export function newFete(level: Level, seed: number): Fete {
  const f: Fete = { seed: fork(seedFor(level, seed), FETE), n: 0, clock: 0, at: -1, then: -1, things: [], had: 0 };
  const stand = (row: number, col: number, hp: number) => void f.things.push({ id: f.things.length + 1, row, col, t: 999, hp });
  switch (level.fete!) {
    case "snowmen": SNOWMAN.cols.forEach((col, row) => stand(row, col, SNOWMAN.hp)); break;
    // Nought to knock over: a square of corn is only here until it has been paid for.
    case "corn": for (const [row, col] of level.terrain?.stalks ?? []) stand(row, col, 0); break;
    case "pancakes": f.clock = sec(PANCAKE.first); break;
    case "eggs": f.clock = sec(EGG.first); break;
    case "band": f.clock = sec(BAND.first); break;
    case "stars": f.clock = sec(STAR.first); break;
    case "rockets": f.clock = sec(ROCKET.first); break;
    case "sun":
      f.clock = sec(SUN.every);
      f.at = 2;
      f.then = laneAfter(f, 1);
      break;
    case "sheets": break;
  }
  return f;
}

const isFree = (g: Game, row: number, col: number) => !birdAt(g, row, col) && !toolAt(g, row, col) && !g.drops.some((d) => d.treat && Math.floor(d.x) === col && Math.floor(d.restY) === row);

/** A square with nothing on it, from the columns there are to choose from, or null. */
function square(g: Game, box: { seed: number }, from: number, to: number, rows: (row: number) => boolean = () => true): [number, number] | null {
  const all: [number, number][] = [];
  for (let row = 0; row < ROWS; row++) for (let col = from; col <= to; col++) if (rows(row) && isFree(g, row, col)) all.push([row, col]);
  return all.length ? all[Math.floor(next(box) * all.length)] : null;
}

/** On foot, and so there to be stopped, danced with or tripped up. */
const onFoot = (r: Raider) => r.hp > 0 && !r.flying && !r.under && !r.fleeing && r.kind !== "magpie";
/** Whether its nose is at a square, as it would be at a chicken's. */
const noseAt = (r: Raider, row: number, col: number) => r.row === row && r.x - (col + 0.5) < 0.42 && r.x - (col + 0.5) > -0.35;

/** Puts something on the grass to be tapped. They are numbered on their own, backwards, so that nothing else in the yard gets another number for them. */
function lay(g: Game, f: Fete, treat: Treat, row: number, col: number, more: Partial<Corn> = {}): Corn {
  const restY = row + (treat === "pancake" ? 0.68 : 0.76);
  const d: Corn = { id: -f.n, x: col + 0.5, y: restY, vx: 0, vy: 0, restY, landed: true, life: 0, value: 0, treat, ...more };
  g.drops.push(d);
  return d;
}

// ---- What comes, and when ----

/** One tick of whatever the day brings. */
export function feteStep(g: Game) {
  const f = g.fete!;
  for (const t of f.things) t.t++;
  switch (feteOf(g)) {
    case "snowmen": return snowmen(g, f);
    case "pancakes": return every(g, f, PANCAKE.every, (box) => {
      const at = square(g, box, 1, 7);
      if (at) lay(g, f, "pancake", ...at, { y: at[0] + 0.68 - PANCAKE.from, vy: PANCAKE.falls / HZ, landed: false, life: sec(PANCAKE.lies), value: PANCAKE.pays, left: sec(PANCAKE.eats) });
    });
    case "eggs":
      pinch(g);
      return every(g, f, EGG.every, (box) => {
        const at = square(g, box, 0, COLS - 1);
        if (!at) return;
        const gold = f.n % EGG.golden === 0;
        lay(g, f, "egg", ...at, { life: sec(EGG.lies), value: gold ? 0 : EGG.pays, ...(gold && { gold }) });
        tell(g, "peep", at[0], at[1] + 0.5);
      });
    case "band": return band(g, f);
    case "sun": return sun(g, f);
    case "stars": return stars(g, f);
    case "corn": return corn(g, f);
    case "sheets": return sheets(g, f);
    case "rockets":
      for (const d of [...g.drops]) if (d.treat === "rocket" && g.raiders.some((r) => onFoot(r) && r.row === Math.floor(d.restY) && Math.abs(r.x + 0.2 - d.x) < 0.25)) light(g, d, false);
      return every(g, f, ROCKET.every, (box) => {
        const there = g.drops.filter((d) => d.treat === "rocket").map((d) => Math.floor(d.restY));
        const at = there.length < ROCKET.most ? square(g, box, 1, 4, (row) => !there.includes(row)) : null;
        if (!at) return;
        lay(g, f, "rocket", ...at, { life: 1 });
        tell(g, "left", at[0], at[1] + 0.5);
      });
  }
}

/** Has something come every so often, a little sooner or later each time. */
function every(g: Game, f: Fete, [lo, hi]: readonly [number, number], bring: (box: { seed: number }) => void) {
  if (g.status !== "playing" || --f.clock > 0) return;
  f.n++;
  const box = luck(f, f.n);
  f.clock = sec(between(box, lo, hi));
  bring(box);
}

// ---- Snowmen ----

/** A cold snap builds them all again, as good as new, wherever nobody is standing in the way. */
function snowmen(g: Game, f: Fete) {
  const on = isSnap(g) ? 1 : 0;
  if (on === f.n) return;
  f.n = on;
  if (!on) return;
  SNOWMAN.cols.forEach((col, row) => {
    const was = f.things.find((t) => t.row === row);
    if (was) return void (was.hp = Math.max(was.hp, SNOWMAN.hp));
    if (birdAt(g, row, col) || toolAt(g, row, col) || g.raiders.some((r) => onFoot(r) && noseAt(r, row, col))) return;
    f.things.push({ id: row + 1, row, col, t: 0, hp: SNOWMAN.hp });
    tell(g, "built", row, col + 0.5);
  });
}

/** A raider at a snowman, which it cannot leave alone. Says whether it has stopped for him. A boss does not so much as slow down. */
function atSnowman(g: Game, f: Fete, r: Raider, stuck: number): boolean {
  const t = f.things.find((o) => noseAt(r, o.row, o.col));
  if (!t) return false;
  const big = isBig(r);
  if (!big) {
    r.eating = true;
    if (--r.biteCd > 0) return true;
    r.biteCd = Math.round(sec(RAIDERS[r.kind].biteEvery) / stuck);
    t.hp -= RAIDERS[r.kind].bite;
  }
  if (big || t.hp <= 0) {
    f.things.splice(f.things.indexOf(t), 1);
    f.had++;
    tell(g, "knocked", t.row, t.col + 0.5);
  } else tell(g, "crunch", t.row, t.col + 0.5);
  return !big;
}

// ---- Pancakes, eggs and rockets ----

/** A raider at a pancake, which it stops to eat. Two at one get through it in half the time. */
function atPancake(g: Game, r: Raider): boolean {
  if (isBig(r)) return false;
  const d = g.drops.find((o) => o.treat === "pancake" && o.landed && noseAt(r, Math.floor(o.restY), Math.floor(o.x)));
  if (!d) return false;
  r.eating = true;
  d.left = d.left! - 1;
  // It does not go cold while somebody is at it.
  d.life = Math.max(d.life, 2);
  if (d.left <= 0) {
    g.drops.splice(g.drops.indexOf(d), 1);
    tell(g, "eaten", r.row, d.x);
  } else if (d.left % 26 === 0) tell(g, "munch", r.row, d.x);
  return true;
}

/** Whoever is walking over an egg has it, and drops it again if she is seen off. */
function pinch(g: Game) {
  for (const d of [...g.drops]) {
    if (d.treat !== "egg") continue;
    const r = g.raiders.find((o) => onFoot(o) && !o.loot && !o.gold && o.row === Math.floor(d.restY) && Math.abs(o.x + 0.2 - d.x) < 0.2);
    if (!r) continue;
    g.drops.splice(g.drops.indexOf(d), 1);
    if (d.gold) r.gold = true;
    else r.loot = d.value;
    tell(g, "pinched", r.row, d.x);
  }
}

/** Anybody at something the day has left in a raider's way. Says whether it has stopped there. */
export function atFete(g: Game, r: Raider, stuck: number): boolean {
  const kind = feteOf(g);
  return kind === "snowmen" ? atSnowman(g, g.fete!, r, stuck) : kind === "pancakes" && atPancake(g, r);
}

/** How far from something of the day's a tap counts, given how far it does from corn. A pancake or a rocket may be wanted left where it is, so it has to be meant. */
export const treatReach = (d: Corn, reach: number) => (d.treat === "pancake" || d.treat === "rocket" ? Math.min(reach, 0.42) : reach);

/** One tick of something lying there. Says whether it is to be picked up now, for a player who has it done for them, or is gone. A rocket keeps. */
export function treatStep(g: Game, d: Corn): "take" | "gone" | "" {
  if (d.treat === "rocket") return "";
  d.life--;
  // An egg is picked up almost at once, as corn is. A pancake is left to do some good first, and had at the last.
  if (g.autoCollect && d.life <= (d.treat === "egg" ? sec(EGG.lies - 0.5) : 1) && !(d.treat === "pancake" && d.left! < sec(PANCAKE.eats))) return "take";
  if (d.life > 0) return "";
  tell(g, d.treat === "egg" ? "missed" : "stale", Math.floor(d.restY), d.x);
  return "gone";
}

/** Somebody has tapped one: a rocket goes off, and anything else has been paid for already. */
export function takeTreat(g: Game, d: Corn) {
  if (d.treat === "rocket") light(g, d, true);
  else g.fete!.had++;
}

/** Up its lane it goes. Everybody from there on runs back a way and stands blinking, and it stings. `meant` is whether anybody lit it, or somebody trod on it. */
function light(g: Game, d: Corn, meant: boolean) {
  const i = g.drops.indexOf(d);
  if (i >= 0) g.drops.splice(i, 1);
  const row = Math.floor(d.restY);
  if (meant) g.fete!.had++;
  tell(g, "rocket", row, d.x);
  for (const r of g.raiders) {
    if (r.row !== row || r.hp <= 0 || r.x < d.x - 0.7) continue;
    if (r.kind === "magpie") {
      r.fleeing = true;
      continue;
    }
    wake(g, r, ROCKET.push, ROCKET.daze);
    hurt(g, r, ROCKET.dmg, true);
  }
}

/** Which of them a key takes, for whoever is not tapping: the rocket in the lane with somebody nearest, or whatever has been there longest. */
export function handiest(g: Game): Corn | undefined {
  const near = (d: Corn) => g.raiders.reduce((m, r) => (r.row === Math.floor(d.restY) && r.x > d.x - 0.7 ? Math.min(m, r.x) : m), 99);
  const all = g.drops.filter((d) => d.treat && d.landed);
  return all.sort((a, b) => (a.treat === "rocket" ? near(a) - near(b) : a.life - b.life))[0];
}

// ---- The band ----

/** Whether the band is about to strike up. */
export const isTuning = (g: Game) => g.level.fete === "band" && !!g.fete && g.fete.clock <= sec(BAND.warns);
/** The lanes that change places next time, in pairs. First from the top, and then from the one below. */
export const partners = (f: Pick<Fete, "n">): readonly (readonly [number, number])[] => (f.n % 2 ? [[1, 2], [3, 4]] : [[0, 1], [2, 3]]);
/** Whoever joins in. A boss does not dance, and the stubborn ones say they do not know how. */
const dances = (r: Raider) => onFoot(r) && !isBig(r) && !isStubborn(r) && r.x >= BAND.least && r.x <= COLS + 0.2;

function band(g: Game, f: Fete) {
  if (g.wave < 1) return;
  f.clock--;
  if (f.clock === sec(BAND.warns)) tell(g, "soon", 0, 0);
  if (f.clock > 0) return;
  let n = 0;
  for (const [a, b] of partners(f)) for (const r of g.raiders) {
    if ((r.row !== a && r.row !== b) || !dances(r)) continue;
    r.row = r.row === a ? b : a;
    r.eating = false;
    n++;
    tell(g, "swap", r.row, r.x);
  }
  tell(g, "swap", -1, 0, n);
  f.n++;
  f.clock = sec(BAND.every);
}

// ---- The sun ----

/** Where the sun goes for the `n`th time: some other lane from the one it is in. */
const laneAfter = (f: Fete, n: number) => {
  const others = [0, 1, 2, 3, 4].filter((row) => row !== f.at);
  return others[Math.floor(next(luck(f, n)) * others.length)];
};
export const isLit = (g: Game, row: number) => g.level.fete === "sun" && g.fete?.at === row;
/** Whether it is about to move on. */
export const isMovingOn = (g: Game) => g.level.fete === "sun" && !!g.fete && g.fete.clock <= sec(SUN.warns);

function sun(g: Game, f: Fete) {
  if (--f.clock > 0) return;
  f.clock = sec(SUN.every);
  f.n++;
  f.at = f.then;
  f.then = laneAfter(f, f.n + 1);
  tell(g, "light", f.at, 0);
}

/** Whether this is a tick that counts twice towards a chicken's next go: every other one, for whoever is in the sun. */
export const basks = (g: Game, b: Bird) => g.tick % 2 === 0 && isLit(g, b.row);
/** What the wait for a card is times, if she is set down in a lane. */
export const feteRest = (g: Game, row: number) => (isLit(g, row) ? SUN.card : 1);

// ---- Falling stars ----

function stars(g: Game, f: Fete) {
  for (const t of [...f.things]) {
    // The other way about from the rest: it is how long there is to go.
    t.t -= 2;
    if (t.t > 0) continue;
    f.things.splice(f.things.indexOf(t), 1);
    lands(g, f, t);
  }
  every(g, f, STAR.every, (box) => {
    const all: [number, number][] = [];
    for (let row = 0; row < ROWS; row++) for (let col = 1; col <= 6; col++) if (!f.things.some((t) => t.row === row && t.col === col)) all.push([row, col]);
    const [row, col] = all[Math.floor(next(box) * all.length)];
    f.things.push({ id: f.n, row, col, t: sec(STAR.falls), hp: 0 });
    tell(g, "mark", row, col + 0.5);
  });
}

/** Down it comes. A chicken there does what she would with a golden cob. Without one it is only hot, and leaves a little corn's worth of itself behind. */
function lands(g: Game, f: Fete, { row, col }: FeteThing) {
  const b = birdAt(g, row, col);
  if (b) {
    g.gold++;
    if (!whyNotGild(g, b) && gild(g, row, col)) {
      f.had++;
      return tell(g, "wish", row, col + 0.5);
    }
    // She has all she can do with as it is, and may keep it for later.
    return tell(g, "wish", row, col + 0.5, 1);
  }
  tell(g, "fizzle", row, col + 0.5);
  pay(g, STAR.pays);
  g.tally.corn += STAR.pays;
  for (const r of g.raiders) if (r.row === row && r.hp > 0 && !r.under && Math.abs(r.x + 0.2 - (col + 0.5)) <= STAR.reach) hurt(g, r, STAR.dmg, true);
}

// ---- Tall corn ----

/** Pays for whatever has been cut since the last tick, however it was. A square pays once, though she may be taken back and the corn stand up again. */
function corn(g: Game, f: Fete) {
  if (f.things.length === (g.harvest?.stalks.length ?? 0)) return;
  for (const t of [...f.things]) {
    if (g.harvest?.stalks.some(([row, col]) => row === t.row && col === t.col)) continue;
    f.things.splice(f.things.indexOf(t), 1);
    f.had++;
    pay(g, CORN_PAYS);
    g.tally.corn += CORN_PAYS;
    tell(g, "husk", t.row, t.col + 0.5, CORN_PAYS);
  }
}

// ---- Ghosts ----

/** Has some of them come in a sheet, and takes it off again once they are through somebody. */
function sheets(g: Game, f: Fete) {
  for (const r of g.raiders) {
    if (r.sheet === undefined) r.sheet = onFoot(r) && !isBig(r) && r.x >= COLS && next(luck(f, r.id)) < SHEETS ? 0 : -1;
    if (r.sheet <= 0) continue;
    const b = g.birds.find((o) => o.id === r.sheet);
    if (b && b.row === r.row && r.x > b.col) continue;
    r.sheet = -1;
    f.had++;
    tell(g, "unsheet", r.row, r.x);
  }
}

/** Whether a raider goes straight through a chicken it has come to: the first, while it has a sheet on. */
export function isGhostTo(g: Game, r: Raider, b: Bird): boolean {
  if (r.sheet === undefined || r.sheet < 0) return false;
  if (r.sheet === 0) {
    r.sheet = b.id;
    tell(g, "through", r.row, r.x);
  }
  return r.sheet === b.id;
}

// ---- What the rest of the game asks ----

/** Boiled down to numbers, to tell one yard from another by. */
export const feteSum = (g: Game): number[] => {
  const f = g.fete!;
  return [
    f.seed / 64, f.n, f.clock, f.at, f.then, f.had, ...f.things.flatMap((t) => [t.row * 9 + t.col, t.t, t.hp]),
    ...g.drops.flatMap((d) => (d.treat ? [d.id, d.left ?? 0] : [])), ...g.raiders.map((r) => r.sheet ?? -2),
  ];
};

/** Whether the stand-in player would have one of them now. It lets off a rocket for a crowd or for somebody close, and leaves a pancake for whoever is nearly at it. */
export function botWants(g: Game, d: Corn): boolean {
  const row = Math.floor(d.restY);
  const about = g.raiders.filter((r) => r.row === row && r.x > d.x - 0.7 && r.hp > 0);
  if (d.treat === "rocket") return about.some((r) => r.x < 3) || about.filter((r) => r.x < COLS - 0.5).length >= 3;
  if (d.treat === "pancake") return d.life < sec(PANCAKE.lies - 2) && d.left === sec(PANCAKE.eats) && !about.some((r) => r.x < d.x + 4);
  return d.life < sec(EGG.lies - 1.5);
}
