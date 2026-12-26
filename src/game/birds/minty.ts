import type { Bird, Game, Raider } from "../core/types";
import type { Mods } from "../core/stats";
import { credit, spoil } from "../core/doings";
import { COLS, sec } from "../core/grid";
import { isTagging } from "../raiders/acts";
import { charging, isBig, isHopping, isStubborn } from "../raiders/basics";
import { hurt } from "../core/yard";

// Minty, with a jug of lemonade. Keeping the others cool is in heat.ts, since it is only asked about when it is hot. What
// is here is what she does on any night: she has never been able to see somebody go past thirsty, and does not ask who
// they are. Each raider on foot that comes up her lane stops once for a glass, and stands there pulling a face over it.

/** Seconds between one glass and the next, and how long a raider is over one. */
export const POUR_EVERY = 4;
export const SIP = 3;
/** How far in front of her one can be to be handed it, in squares from the middle of hers. */
export const POUR_REACH = 2.6;
/** With pips in it, what a glass takes off a raider, and how much longer it is over it. */
const PIPS = { dmg: 50, slow: 1.4 };
/** How long everybody is over a glass from a golden cob, in seconds. */
const PARTY = 6;
/** Any further out than this and a raider is still in the hedge. */
const ON_GRASS = COLS + 0.4;

/** Whether somebody would take a glass if it was held out: on foot, not on the way home, and neither a boss nor one that will not be stopped. */
const thirsty = (r: Raider) =>
  r.hp > 0 && !r.flying && !r.under && !r.fled && !r.fleeing && r.kind !== "magpie" && !isBig(r) && !isStubborn(r) && !charging(r) && !isHopping(r) && !isTagging(r) && r.x < ON_GRASS;

/** Whether a raider is stood there with a glass just now. */
export const isSipping = (r: Raider) => (r.sip ?? 0) > 0 && r.daze > 0;

/** Those in her lane who have come near enough and have not had theirs, nearest first. One that is stopped already keeps its place. */
const due = (g: Game, b: Bird, reach: number) =>
  g.raiders.filter((r) => r.row === b.row && r.sip === undefined && thirsty(r) && r.push <= 0 && r.daze <= 0 && r.x > b.col && r.x <= b.col + 0.5 + POUR_REACH + reach)
    .sort((p, q) => p.x - q.x || p.id - q.id);

function hand(g: Game, b: Bird, r: Raider, secs: number) {
  r.daze = Math.max(r.daze, sec(secs));
  r.sip = r.daze;
  credit(g, b, "helped");
  g.events.push({ type: "pour", row: r.row, x: r.x });
}

/** One tick of Minty. */
export function pourStep(g: Game, b: Bird, mods: Mods) {
  if (b.cd > 0) return;
  const [r] = due(g, b, mods.reach);
  if (!r) return;
  b.cd = sec(POUR_EVERY * mods.pace);
  b.act = 0;
  hand(g, b, r, SIP * (b.rank === 2 ? PIPS.slow : 1));
  if (b.rank === 2) hurt(g, r, PIPS.dmg * mods.dmg, true, b);
  spoil(g, b.id);
}

/** Those who would stop for one from her power, whether they have had theirs or not: any on foot in three lanes. */
export const thirstyBy = (g: Game, b: Bird) => g.raiders.filter((r) => Math.abs(r.row - b.row) <= 1 && thirsty(r));
export const onTheHouse = (g: Game, b: Bird, on: readonly Raider[]) => on.forEach((r) => hand(g, b, r, SIP));
/** And from a golden cob, any in the yard. */
export const gardenParty = (g: Game, b: Bird, on: readonly Raider[]) => on.filter(thirsty).forEach((r) => hand(g, b, r, PARTY));
