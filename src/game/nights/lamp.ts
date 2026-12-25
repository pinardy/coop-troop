import type { Game, Raider, Who } from "../core/types";
import { HZ, NOWHERE, sec } from "../core/grid";
import { RAIDERS } from "../raiders/raiders";

// "Leave the light on": a lantern stands in the middle of a foggy yard. It lights the grass round it, further the
// brighter it is, and burns down all night. Whoever comes past goes for it. Corn buys more oil, and dearer each time.

/** The square it stands on, which nobody else can. */
export const LAMP = { row: 2, col: 4 };
/** Full, and what a can of oil puts in. */
export const LAMP_FULL = 100;
export const OIL = 35;
/** What it burns in a second, and what a raider spills in one. */
const BURNS = 0.42;
const SPILLS = 4;
/** What the first can costs, and how much more each one after. */
const OIL_PRICE = 25;
const OIL_CLIMBS = 15;
/** With two at it, how long after one has filled it the other's can waits, or they would both run up with one at once. In ticks. */
const HOLD_OFF = sec(1.5);
/** Kept above the first all night it is worth three stars, and above the second, two. */
export const LAMP_BRIGHT = 50;
export const LAMP_LOW = 25;
/** How far it lights the grass, in squares: burning low, and full. */
const GLOW = { least: 1.2, most: 5.2 };
/** Raiders in the lanes either side leave them for it, from this far in front. */
const DRAWN = 0.9;

export interface Lamp {
  kind: "lantern";
  oil: number;
  /** The lowest it has been, which is what the stars go by. */
  low: number;
  /** Cans that have gone into it. */
  cans: number;
  /** Ticks for which it still shakes from being knocked about. */
  hurt: number;
  /** With two playing: whose the last can was, and when. */
  last?: { who: Who; tick: number };
}

export const newLamp = (): Lamp => ({ kind: "lantern", oil: LAMP_FULL, low: LAMP_FULL, cans: 0, hurt: 0 });

export const lampStars = (a: Lamp) => (a.low >= LAMP_BRIGHT ? 3 : a.low >= LAMP_LOW ? 2 : 1);
export const oilPrice = (a: Lamp) => OIL_PRICE + OIL_CLIMBS * a.cans;
export const isLamp = (g: Game, row: number, col: number) => g.aim?.kind === "lantern" && row === LAMP.row && col === LAMP.col;

/** Why the lantern cannot be filled just now, or "" when it can. */
export const whyNotFill = (g: Game): "" | "none" | "full" | "corn" | "other" => {
  const a = g.aim;
  if (g.status !== "playing" || a?.kind !== "lantern") return "none";
  if (a.last && a.last.who !== g.who && g.tick - a.last.tick < HOLD_OFF) return "other";
  // A can that would mostly run over is not opened.
  return a.oil > LAMP_FULL - OIL / 2 ? "full" : g.corn < oilPrice(a) ? "corn" : "";
};

export function fillLamp(g: Game): boolean {
  if (whyNotFill(g)) return false;
  const a = g.aim as Lamp;
  g.corn -= oilPrice(a);
  a.cans++;
  if (g.mate) a.last = { who: g.who, tick: g.tick };
  a.oil = Math.min(LAMP_FULL, a.oil + OIL);
  g.events.push({ type: "aim", what: "oil", row: LAMP.row, x: LAMP.col + 0.5 });
  return true;
}

/** How far from the lantern the grass is lit, in squares. */
export const glow = (oil: number) => GLOW.least + (GLOW.most - GLOW.least) * (oil / LAMP_FULL);

/** How far along a lane it lights, as the first column that is still in the fog. It is a round light, so less in the lanes further from it. */
export function lampLight(a: Lamp, row: number, from: number): number {
  const far = glow(a.oil);
  const off = Math.abs(row - LAMP.row);
  if (off >= far) return from;
  const to = LAMP.col + 0.5 + Math.sqrt(far * far - off * off);
  return to >= 9.45 ? NOWHERE : Math.max(from, to);
}

/** A raider that has come to the lantern knocks the oil out of it, and one in the next lane comes over to. */
export function paw(g: Game, a: Lamp, r: Raider): boolean {
  const far = r.x - (LAMP.col + 0.5);
  const off = Math.abs(r.row - LAMP.row);
  if (off === 1 && far < DRAWN && far > DRAWN - 0.2) {
    r.row = LAMP.row;
    g.events.push({ type: "aim", what: "drawn", row: r.row, x: r.x });
    return false;
  }
  if (off || far >= 0.55 || far <= -0.35) return false;
  r.eating = true;
  a.hurt = 8;
  a.oil -= SPILLS / HZ;
  if (--r.biteCd <= 0) {
    r.biteCd = sec(RAIDERS[r.kind].biteEvery);
    g.events.push({ type: "aim", what: "knock", row: LAMP.row, x: LAMP.col + 0.5 });
  }
  return true;
}

/** Returns its lane once it has gone out, or -1. */
export function lampStep(g: Game, a: Lamp): number {
  if (a.hurt > 0) a.hurt--;
  // It is not lit in earnest until the first of them come.
  if (g.wave > 0) a.oil -= BURNS / HZ;
  const was = a.low;
  a.low = Math.max(0, Math.min(a.low, a.oil));
  for (const at of [LAMP_BRIGHT, LAMP_LOW]) if (was >= at && a.low < at) g.events.push({ type: "aim", what: "dims", row: LAMP.row, x: LAMP.col + 0.5 });
  if (a.oil > 0) return -1;
  a.oil = 0;
  return LAMP.row;
}
