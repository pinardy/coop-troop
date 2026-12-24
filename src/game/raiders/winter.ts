import type { Game, Raider } from "../core/types";
import { next } from "../core/rng";
import { CLOSE, lantern } from "../core/sight";
import { ENTRY, makeRaider, spawn } from "../core/yard";
import { follow } from "../nights/crossing";
import { ROWS, sec } from "../nights/levels";
import { MOONLIT, isMoonlit } from "../nights/weather";
import { hurry } from "./marks";
import { TUSKER } from "./harvest";
import { letOut, toughOf } from "./tricks";

// Who comes when it snows: the stoat nobody can pick out, a sledge with three foxes on it, and Boreas, the white wolf.
// Their health, pace and bite are in raiders.ts with everyone else's.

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

/** Whether a stoat is lost against the snow just now. Any chicken it comes near sees it, and then they all do, and so does everybody by the light of a lantern. */
export function isHidden(g: Game, r: Raider): boolean {
  if (r.kind !== "stoat" || !g.level.cold || r.hp <= 0 || r.shift > 0 || r.x <= STOAT.shows) return false;
  return !lantern(g, r.row) && !g.birds.some((b) => b.row === r.row && Math.abs(r.x - (b.col + 0.5)) <= CLOSE);
}

/** One tick of what wears off: a stoat that has been hit is lost sight of again, a howl is forgotten, and a sledge gets up speed, or loses it all when it is stopped. */
export function winterStep(r: Raider) {
  if (r.keen) r.keen--;
  if (r.kind === "stoat" && r.shift > 0) r.shift--;
  if (r.kind !== "sledge") return;
  if (r.eating || r.push > 0 || r.daze > 0) r.shift = sec(SLEDGE.run);
  else if (r.shift > 0) r.shift--;
}

/** How much of its pace, or more than all of it, a raider has from getting going, from ice under its runners, from a howl, from being a quick one, and from the light of a clear moon. */
export function quickness(g: Game, r: Raider): number {
  let q = (r.keen ? BOREAS.hurry : 1) * hurry(r) * (isMoonlit(g) ? MOONLIT : 1);
  if (r.kind === "sledge" && !r.eating) {
    q *= 1 - ((1 - SLEDGE.from) * r.shift) / sec(SLEDGE.run);
    if (g.level.terrain?.ice?.some(([row, col]) => row === r.row && col === Math.floor(r.x))) q *= SLEDGE.ice;
  }
  return q;
}

/**
 * A sledge has come to bits, and off it come three foxes: one straight on, and one into the lane either side, near
 * enough for one Pepper. Where that would be behind a chicken's back, or off the grass, it lands behind the first
 * instead. As with the rats, what was left of the blow goes on to each of them. The honey was on the runners.
 */
export function tumble(g: Game, r: Raider) {
  if (r.kind !== "sledge") return;
  g.events.push({ type: "split", row: r.row, x: r.x, kind: r.kind });
  const x = Math.max(0.1, r.x);
  let behind = 0;
  for (const side of [0, -1, 1]) {
    const row = r.row + side;
    const wide = side !== 0 && row >= 0 && row < ROWS && !g.birds.some((b) => b.row === row && b.col + 1 > x);
    const at = Math.min(ENTRY, x + (wide ? 1 : behind++) * SLEDGE.apart);
    const o = makeRaider(g, "fox", wide ? row : r.row, at);
    o.maxHp = Math.round(o.hp * toughOf(r));
    o.hp = o.maxHp + Math.min(0, r.hp);
    Object.assign(o, { daze: sec(SLEDGE.tumble), hurt: 8 });
    if (!wide) follow(g, o, r.x);
    letOut(g, o);
  }
}

/** Boreas breaks off a howl, if he was in the middle of one. Tusker leaves off pawing the ground in the same way. */
export function hush(g: Game, r: Raider) {
  if ((r.kind !== "boreas" && r.kind !== "tusker") || r.windup === 0) return;
  r.windup = 0;
  // Tusker has only been put off.
  if (r.kind === "tusker") r.roar = sec(TUSKER.again);
  g.events.push({ type: "hush", row: r.row, x: r.x });
}

/** Whether there is a Tom right in front of Boreas. */
const faced = (g: Game, r: Raider) => g.birds.some((b) => b.kind === "tom" && b.row === r.row && r.x > b.col && r.x - (b.col + 0.5) <= BOREAS.front);

/**
 * Boreas's own business, each tick he is free to move: stopping, putting his head back, and howling. Returns true while
 * he is at it, when he neither walks nor bites. It is over the moment he is crowed at or has been hurt enough, and a Tom
 * in front of him by the time it comes makes it a short one that nobody answers.
 */
export function boreas(g: Game, r: Raider): boolean {
  if (r.hp <= 0) return false;
  if (r.windup === 0) {
    if (r.x > BOREAS.out || --r.roar > 0) return false;
    r.roar = sec(BOREAS.every);
    r.shift = r.hp;
  } else if (r.hp <= r.shift - BOREAS.spoil) {
    hush(g, r);
    return false;
  }
  r.eating = false;
  if (++r.windup < BOREAS.windup) return true;
  r.windup = 0;
  const short = faced(g, r);
  g.events.push({ type: "howl", row: r.row, x: r.x, short });
  for (const o of g.raiders) if (Math.abs(o.row - r.row) <= BOREAS.lanes && Math.abs(o.x - r.x) <= BOREAS.reach) o.keen = sec(BOREAS.lasts / (short ? 2 : 1));
  if (!short) for (let i = 0; i < BOREAS.calls; i++) spawn(g, next(g) < 0.6 ? "fox" : "weasel", Math.floor(next(g) * ROWS));
  return true;
}
