import type { Bird, Game, Raider } from "../core/types";
import type { Mods } from "../core/stats";
import { spoil } from "../core/doings";
import { USED_TO } from "../core/numbers";
import { COLS, HZ, ROWS, sec } from "../core/grid";
import { hurt, wake } from "../core/yard";
import { RAIDERS } from "../raiders/raiders";
import { drain } from "../nights/flood";

// Brolly, with an umbrella and wellingtons. Keeping the others dry is in flood.ts, since it is only asked about when
// there is a flood. What is here is what she does on any night, wet or dry: she snaps the umbrella open in the face of
// whatever walks up to her, and it goes back a step.

/** Seconds between one snap and the next. */
export const SNAP_EVERY = 6;
/** What the point of it takes off a raider, and how far it sends one back, in squares. They get used to it as they do to a crow. */
export const POKE = 40;
export const SNAP_BACK = 0.9;
/** How far in front of her she can get one, in squares from the middle of hers. */
export const SNAP_REACH = 1.3;
/** The share of a bite that gets past a big umbrella. */
const COVERED = 0.75;
/** How long nothing hurts anybody under it, when she uses her power, in ticks. */
const UNDER = 3 * HZ;
/** What a golden cob's cloudburst does to every raider on foot: squares back, seconds of blinking, and damage. */
const BURST = { back: 3, daze: 1, dmg: 40 };

const close = (b: Bird, o: { row: number; col: number }) => Math.abs(o.row - b.row) <= 1 && Math.abs(o.col - b.col) <= 1;

/** Whoever has walked up to her, nearest first. She does nothing about what is over her head or under her feet. */
const upClose = (g: Game, b: Bird) =>
  g.raiders.filter((r) => r.row === b.row && r.hp > 0 && !r.flying && !r.under && r.kind !== "magpie" && r.push <= 0 && r.x > b.col + 0.1 && r.x <= b.col + 0.5 + SNAP_REACH)
    .sort((p, q) => p.x - q.x || p.id - q.id);

/** One tick of Brolly. */
export function snapStep(g: Game, b: Bird, mods: Mods) {
  if (b.cd > 0) return;
  const on = upClose(g, b);
  if (!on.length) return;
  b.cd = sec(SNAP_EVERY * mods.pace);
  b.act = 0;
  for (const r of on) {
    hurt(g, r, POKE * mods.dmg, false, b);
    wake(g, r, SNAP_BACK, 0, RAIDERS[r.kind].give * Math.pow(USED_TO, r.heard++));
  }
  spoil(g, b.id);
  g.events.push({ type: "brolly", row: b.row, col: b.col });
}

/** What is left of a bite for whoever has a big umbrella over her. */
export const coveredFrom = (g: Game, b: Bird, bite: number) =>
  (g.birds.some((o) => o.kind === "brolly" && o.rank === 2 && o.hp > 0 && close(o, b)) ? Math.round(bite * COVERED) : bite);

/** The raiders that make it worth getting everyone under: any on foot near enough to bite somebody. */
export const pressing = (g: Game, b: Bird): Raider[] =>
  g.raiders.filter((r) => r.hp > 0 && !r.under && r.kind !== "magpie" && Math.abs(r.row - b.row) <= 1 && r.x > b.col - 1 && r.x < b.col + 3);
/** Everyone under the umbrella, for a moment. A Pepper is past helping. */
export function takeCover(g: Game, b: Bird) {
  for (const o of g.birds) if (o.kind !== "pepper" && close(b, o)) o.proof = Math.max(o.proof, UNDER);
}

/** Down it comes, on everyone but the flock. Whatever was in the lanes already is washed away with it. */
export function cloudburst(g: Game, b: Bird, on: readonly Raider[]) {
  for (const r of on) {
    if (r.x > COLS + 0.4 || r.under) continue;
    hurt(g, r, BURST.dmg, false, b);
    wake(g, r, BURST.back, BURST.daze);
  }
  drain(g);
  g.events.push({ type: "cloudburst", rows: Array.from({ length: ROWS }, (_, r) => r) });
}
