import type { Bird, Game, Raider, RaiderId } from "../core/types";
import { COLS, HZ, NOWHERE, fogFrom, lanesOf } from "../core/grid";
import { dotLights, fogAt } from "../core/sight";
import { CLOSE } from "../core/numbers";
import { isHopping } from "../raiders/basics";
import { isSnap } from "./cold";
import { isKeptDry } from "./flood";
import { AIR_ORDER, BLOWN, BLOWN_TO, DRIPPING, SODDEN_GROUND, airOf, isOutdone, isThick, lasts, type AirId } from "./vane";
import { isMoonlit, isSpell, windOf } from "./weather";

// Turning the weathervane, what it does to whoever is out, and what comes of it on a night that has weather already.
//
// Where the night has the very thing it is refused, and kept. Otherwise the two meet as they would: wind takes the fog
// with it and holds the rain off, rain puts fires out, takes the sun off everybody, thaws a cold snap and brings the river
// up, and no sun gets through fog. Each is said in a line as it happens.

/**
 * Why it cannot be turned to one of them, or "". `same` is that it is turned to that already, `there` that the night has it,
 * and `lit` that there is a lantern in every lane, for raiders to go by as well.
 */
export function whyNotTurn(g: Game, to: AirId): "" | "same" | "there" | "lit" {
  if (airOf(g) === to) return "same";
  if (to === "fog") return fogFrom(g.level) < NOWHERE ? "there" : litLanes(g) === lanesOf(g.level).length ? "lit" : "";
  if (to === "rain") return g.level.storm ? "there" : "";
  return !airOf(g) && windOf(g) > 0 ? "there" : "";
}
/** How many lanes there is a Dot to light. */
const litLanes = (g: Game) => lanesOf(g.level).filter((row) => dotLights(g, row)).length;
/** Whether there is any that it could be turned to. */
export const canTurn = (g: Game) => AIR_ORDER.some((to) => !whyNotTurn(g, to));

/** What else comes of turning it, on the night there is, in a line. "" on one with nothing for it to meet. It has to be asked before it is turned. */
export function meets(g: Game, to: AirId): string {
  const burning = !!g.harvest?.fires.length;
  switch (to) {
    case "wind":
      if (fogFrom(g.level) < NOWHERE || isThick(g)) return "The wind takes the fog with it.";
      if (g.level.storm || airOf(g) === "rain") return "The wind has blown the rain away.";
      if (windOf(g) < 0) return "The wind has gone right round.";
      return burning ? "Mind the fires. They go with the wind." : "";
    case "rain":
      if (isSnap(g)) return "The rain has brought a thaw.";
      if (burning) return "The rain is putting the fires out.";
      if (g.heat) return "Rain, and nobody is too hot in it.";
      if (g.flood) return "The river will be up the sooner for it.";
      return isMoonlit(g) ? "Cloud has come over the moon." : isThick(g) ? "The rain has cleared the fog." : "";
    case "fog":
      if (g.heat) return "Fog, and no sun gets through it.";
      if (windOf(g)) return "The wind has dropped, and fog is down.";
      if (airOf(g) === "rain") return "The rain has gone over to fog.";
      if (litLanes(g)) return "Where Dot has a lantern there is no fog.";
      return isMoonlit(g) ? "The moon is lost in the fog." : "";
  }
}

/** Turns it. The caller has seen that it can be. */
export function turnTo(g: Game, to: AirId) {
  g.pocket!.turned = { to, left: lasts(to) };
  g.events.push({ type: "vane", what: "on", to });
}

/** One tick of whatever it is turned to. */
export function airStep(g: Game) {
  const t = g.pocket!.turned!;
  if (--t.left > 0) return;
  const outdone = isOutdone(g);
  delete g.pocket!.turned;
  g.events.push({ type: "vane", what: "over", to: t.to });
  // Whatever the night was up to under it is there again.
  if (t.to === "rain" && isSnap(g)) g.events.push({ type: "snap", what: "on" });
  if (outdone && g.weather!.t > 0) g.events.push({ type: "weather", id: g.level.weather!, what: isSpell(g) ? "on" : "coming", way: g.weather!.way });
}

// ---- Who minds ----

/** Those the rain is nothing to: an otter and a toad like it, and Stilts has the legs for it. */
const WET_ALREADY: readonly RaiderId[] = ["otter", "toad", "stilts"];
/** What the rain leaves of a raider's pace on foot. */
export const footing = (g: Game, r: Raider): number => (airOf(g) === "rain" && r.x < COLS + 0.5 && !WET_ALREADY.includes(r.kind) ? SODDEN_GROUND : 1);

/** Whether a Goldie is out in the rain with nobody to hold an umbrella over her. */
export const isDripping = (g: Game, b: Bird): boolean => b.kind === "goldie" && airOf(g) === "rain" && !isKeptDry(g, b.row, b.col);
/** Whether this is a tick that does not count for her. */
export const drips = (g: Game, b: Bird) => g.tick % DRIPPING === 0 && isDripping(g, b);

/** Whether a raider is out in the vane's fog with no idea where it is. A chicken it is nearly on top of, a lantern or a crow puts it right: what lets the flock see in lets it see out. */
export function isLost(g: Game, r: Raider): boolean {
  if (!isThick(g) || r.hp <= 0 || r.fled || r.fleeing || r.under || r.slip || isHopping(r) || r.x <= fogAt(g, r.row)) return false;
  return !g.birds.some((b) => b.row === r.row && Math.abs(r.x - (b.col + 0.5)) <= CLOSE);
}
/** Whether a raider is in the air with the vane's wind against it. */
export const isBlown = (g: Game, r: Raider) => airOf(g) === "wind" && r.flying && !r.fleeing && r.hp > 0;

/** What the vane has a raider do in place of its own business, if anything: go back on the wind, or stand about in the fog. Returns whether it did. */
export function astray(g: Game, r: Raider): boolean {
  if (isBlown(g, r)) {
    r.stride++;
    r.landAt = null;
    if (r.x < BLOWN_TO) r.x = Math.min(BLOWN_TO, r.x + BLOWN / HZ);
    return true;
  }
  if (r.push > 0 || r.daze > 0 || !isLost(g, r)) return false;
  r.eating = false;
  // Whatever it was winding itself up to, it has lost its place.
  r.windup = 0;
  return true;
}
