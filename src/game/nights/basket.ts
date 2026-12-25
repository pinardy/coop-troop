import type { Game, Level, Raider } from "../core/types";
import { ENTRY } from "../core/numbers";
import { HZ, ROWS, sec } from "../core/grid";
import { fork, next } from "../core/rng";
import { makeRaider } from "../raiders/basics";
import { seedFor } from "./plan";

// "Somebody has the basket": now and then a thief comes out of the henhouse with a basket of eggs and makes for the hedge
// with it, the wrong way down a lane. Knocked down, or crowed at, it drops the basket, and there it lies for the next
// raider along to pick up unless it is fetched home first.

/** The waves a thief comes with, a while into each, once everybody is looking the other way. */
const WITH = [2, 4, 6, 8, 10, 11];
export const BASKETS = WITH.length;
const LATE = sec(7);
/** Baskets that can go before the night is lost. */
export const BASKETS_SPARE = 3;
/** What a thief takes to knock down: so much, and more for each wave. With two throwing at it, that many times as much. */
const TOUGH = { hp: 260, grows: 34, two: 2.4 };
/** Squares a second with the basket. */
const LADEN = 0.21;
/** How near one has to come to pick it up. */
const REACH = 0.35;
/** How long the eggs can lie out on the grass before they are cold, and no good to anybody. */
export const EGGS_KEEP = sec(14);
/** Where it comes out of the henhouse, and where it is gone for good. */
const OUT = 0.1;
const GONE = ENTRY + 0.3;
const THIEVES = 0x6261;

export interface Baskets {
  kind: "basket";
  seed: number;
  /** Thieves that have come, and the ticks until the next does, once its wave is in, or -1. */
  come: number;
  wait: number;
  /** The one with the basket, or 0. */
  thief: number;
  /** The basket, if it is out: where, whether the thief has it, and how many ticks it has lain there. */
  at: { row: number; x: number; held: boolean; lain: number } | null;
  home: number;
  lost: number;
}

export const newBaskets = (level: Level, seed: number): Baskets => ({
  kind: "basket", seed: fork(seedFor(level, seed), THIEVES), come: 0, wait: -1, thief: 0, at: null, home: 0, lost: 0,
});

/** Three stars for losing none, and one fewer for each that went. */
export const basketStars = (a: Baskets) => (a.lost ? (a.lost === 1 ? 2 : 1) : 3);
/** There is one out, or a thief still to come for one. */
export const basketsOut = (a: Baskets) => !!a.at || a.come < BASKETS;
export const lyingBasket = (g: Game) => (g.aim?.kind === "basket" && g.aim.at && !g.aim.at.held ? g.aim.at : null);
/** Whether this is the one with the basket. */
export const isThief = (g: Game, r: Raider) => g.aim?.kind === "basket" && g.aim.thief === r.id;

/** Fetches the basket home, if nobody has hold of it. */
export function fetchBasket(g: Game): boolean {
  const at = g.status === "playing" && lyingBasket(g);
  if (!at) return false;
  const a = g.aim as Baskets;
  a.at = null;
  a.home++;
  g.events.push({ type: "aim", what: "basketHome", row: at.row, x: at.x });
  return true;
}

/** Moves the thief along towards the hedge. Returns false for anybody else. */
export function carry(a: Baskets, r: Raider, stuck: number): boolean {
  if (r.id !== a.thief || r.hp <= 0) return false;
  r.eating = false;
  const step = (LADEN * stuck) / HZ;
  r.x += step;
  r.stride += step * 14;
  return true;
}

/** Returns the lane the last of them went by, or -1. */
export function basketStep(g: Game, a: Baskets): number {
  sendThief(g, a);
  if (!a.at) return -1;
  const thief = g.raiders.find((r) => r.id === a.thief);
  if (a.at.held && thief) {
    a.at.row = thief.row;
    a.at.x = Math.max(0.2, thief.x);
    if (thief.x > GONE) thief.fled = true;
    if (thief.fled) return gone(g, a, "basketLost");
  }
  // Seen off, or made to jump: down it goes.
  if (a.at.held && (!thief || thief.push > 0)) {
    if (thief) thief.fleeing = false;
    a.thief = 0;
    Object.assign(a.at, { held: false, lain: 0, x: Math.min(a.at.x, 8.7) });
    g.events.push({ type: "aim", what: "basketDown", row: a.at.row, x: a.at.x });
  } else if (!a.at.held && !pickUp(g, a, a.at) && ++a.at.lain >= EGGS_KEEP) return gone(g, a, "eggsCold");
  return -1;
}

/** One basket fewer. Says which lane it went by if that was one too many, or -1. */
function gone(g: Game, a: Baskets, what: "basketLost" | "eggsCold"): number {
  const { row, x } = a.at!;
  a.at = null;
  a.thief = 0;
  a.lost++;
  g.events.push({ type: "aim", what, row, x: Math.min(x, ENTRY) });
  return a.lost >= BASKETS_SPARE ? row : -1;
}

/** Whoever on foot comes by it first has it, unless it has its mouth full. Says whether anybody did. */
function pickUp(g: Game, a: Baskets, at: NonNullable<Baskets["at"]>): boolean {
  const r = g.raiders.find((o) => o.row === at.row && Math.abs(o.x - at.x) < REACH && o.hp > 0 && !o.flying && !o.under && !o.eating && !o.fled && o.push <= 0 && o.daze <= 0);
  if (!r) return false;
  a.thief = r.id;
  r.fleeing = true;
  at.held = true;
  g.events.push({ type: "aim", what: "basketUp", row: at.row, x: r.x });
  return true;
}

/** The next thief, when it is time for one. There is never more than one basket out. */
function sendThief(g: Game, a: Baskets) {
  if (a.at || a.come >= BASKETS || g.wave < WITH[a.come]) return;
  if (a.wait < 0) a.wait = LATE;
  if (a.wait-- > 0) return;
  a.come++;
  const row = Math.floor(next(a) * ROWS);
  const r = makeRaider(g, "fox", row, OUT);
  r.hp = r.maxHp = Math.round((TOUGH.hp + TOUGH.grows * g.wave) * (g.level.pair ? TOUGH.two : 1));
  r.fleeing = true;
  g.raiders.push(r);
  a.thief = r.id;
  a.at = { row, x: 0.2, held: true, lain: 0 };
  g.events.push({ type: "aim", what: "basketOut", row, x: OUT });
}
