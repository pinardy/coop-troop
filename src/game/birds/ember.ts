import type { Bird, Game, Raider } from "../core/types";
import type { Mods } from "../core/stats";
import { spoil } from "../core/doings";
import { THROWS } from "../core/numbers";
import { hurt } from "../core/yard";
import { EMBER_REACH } from "../nights/cold";
import { airOf } from "../nights/vane";
import { HZ, colsOf } from "../core/grid";

// Ember, and the brazier she carries. Keeping the others warm is in cold.ts, since it is only asked about when it is
// cold. What is here is what she does to raiders, on any night: whoever comes up close is singed, once a second.

/** What a second beside the brazier takes off a raider. */
export const SINGE = 8;
/** Ticks between one singe and the next. */
export const SINGE_EVERY = HZ;
/** What the sparks of her power take off each raider they fall on, and what a bonfire does. */
export const SPARKS = 45;
export const BONFIRE = 80;
/** How long a bonfire burns, in ticks. */
export const BLAZE = 25 * HZ;
/** Banked coals: for throwers near her one tick in this many counts twice, so that each go comes that much sooner. */
const BANKED = 7;

/** The raiders near enough to be singed, on the wing or on foot, but not under the ground. `reach` is squares more than usual. */
export const nearFire = (g: Game, b: Pick<Bird, "row" | "col">, reach: number): Raider[] =>
  g.raiders.filter((r) => r.hp > 0 && !r.under && Math.abs(r.row - b.row) <= EMBER_REACH + reach && Math.abs(r.x - (b.col + 0.5)) <= EMBER_REACH + 0.5 + reach && r.x < colsOf(g.level) + 0.4);

/** Whether a tick counts twice for a thrower, for standing by an Ember with banked coals. */
export const quickened = (g: Game, b: Bird) =>
  g.tick % BANKED === 0 && !!THROWS[b.kind] && g.birds.some((o) => o.kind === "ember" && o.rank === 2 && o.hp > 0 && Math.abs(o.row - b.row) <= 1 && Math.abs(o.col - b.col) <= 1);

/** One tick of Ember. */
export function emberStep(g: Game, b: Bird, mods: Mods) {
  if (b.blaze && !--b.blaze) delete b.blaze;
  // The rain has it out for as long as it lasts, bonfire and all.
  if (b.cd > 0 || airOf(g) === "rain") return;
  const near = nearFire(g, b, mods.reach);
  if (!near.length) return;
  b.cd = Math.round(SINGE_EVERY * mods.pace);
  b.act = 0;
  for (const r of near) {
    hurt(g, r, SINGE * mods.dmg, false, b);
    g.events.push({ type: "singe", row: r.row, x: r.x });
  }
  spoil(g, b.id);
}

/** Every raider in some lanes is burnt, for her power and for a golden cob. */
export function burn(g: Game, b: Bird, on: readonly Raider[], dmg: number) {
  for (const r of on) {
    hurt(g, r, dmg, false, b);
    g.events.push({ type: "singe", row: r.row, x: r.x });
  }
}

