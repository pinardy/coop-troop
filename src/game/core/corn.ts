import type { Game, Corn } from "./types";
import { cornBonus } from "../nights/boons";
import type { Doer } from "./doings";
import { sec } from "./grid";
import { cornOf } from "../nights/duo";

// Corn: what a cob is worth, how one comes to be on the grass, and how it is paid out.

/** The share of what was spent on a bird that comes back if she is shooed in good health. */
export const REFUND = 0.5;
/** What a cob is worth tonight. */
export const cobValue = (g: Game) => 25 + cornBonus(g.boons);

/** Corn for everyone who is playing: each gets all of it. */
export function pay(g: Game, n: number) {
  // In a versus night it is the keeper's and nobody else's.
  if (g.vs) return void ((g.who === g.vs.keeper ? g : g.mate!).corn += n);
  g.corn += n;
  if (g.mate) g.mate.corn += n;
}

/** Corn off the grass. With a fence across the yard it is for whoever's side it was on, and everyone's only if that is nobody's. */
export function payFor(g: Game, d: Corn) {
  if (g.duo && cornOf(g, d) !== null) g.corn += d.value;
  else pay(g, d.value);
}

/** `by` is whoever scratched it up, and gets the credit if it is picked up. */
export function dropCorn(g: Game, x: number, y: number, restY: number, vx: number, vy: number, by?: Doer): Corn {
  const d: Corn = { id: g.nextId++, x, y, vx, vy, restY, landed: false, life: sec(11), value: cobValue(g), ...(by && { by: { id: by.id, kind: by.kind } }) };
  g.drops.push(d);
  return d;
}
