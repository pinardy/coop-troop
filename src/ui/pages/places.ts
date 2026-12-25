import { HARVEST, LEVELS, ROAD, SPRING, WINTER, isHarvest, isSpring, isSummer, isWinter, wasNight } from "../../game";
import { nextGoal, type Start } from "./goals";
import { harvestWaits, held, inBarn, isNew, needsTeaching, reach, springWaits, summerWaits, winterWaits, type Save } from "../save/save";
import type { IconName } from "../common/Icon";

// Where the menus lead: what the title's big button offers, which groups of places are under it, and which tab the
// Nights page opens on. All of it is worked out from the save.

export type Offer =
  /** A night left part way through, or the first there is, each with a button of its own and a way round it. */
  | { kind: "waiting" | "first" }
  /** The next night, or once every night has been held the best goal there is. */
  | { kind: "next"; word: string; icon: IconName; line: string; start: Start };

/** The one thing the title asks the player to do. `waiting` is whether a night has been left part way through. */
export function offerOf(save: Save, today: string, waiting: boolean): Offer {
  if (waiting) return { kind: "waiting" };
  if (needsTeaching(save)) return { kind: "first" };
  if (held(save) >= ROAD.length) return { kind: "next", word: "Next", icon: "next", ...nextGoal(save, today) };
  const next = reach(save);
  const [word, icon]: [string, IconName] = winterWaits(save) ? ["Winter is here", "winter"]
    : harvestWaits(save) ? ["Harvest is here", "harvest"]
    : springWaits(save) ? ["Spring is here", "spring"]
    : summerWaits(save) ? ["Summer is here", "summer"]
    : [held(save) ? "Carry on" : "Play", "play"];
  return { kind: "next", word, icon, line: `Night ${next}: ${ROAD[next - 1].name}`, start: { level: next } };
}

/** The two groups of places on the title, each behind a button. */
export type Group = "play" | "farmyard";

/**
 * The groups there are. The farmyard is the player's own chickens, barn and goals, so it comes in with the first thing done
 * in any yard. Everything in the other is open from the start, so that is always there.
 */
export function groupsOf(save: Save): Group[] {
  const any = (o: object) => Object.keys(o).length > 0;
  const begun = !isNew(save) || any(save.hats) || save.puzzles.length > 0 || inBarn(save) > 0 || any(save.barn.farm);
  return begun ? ["play", "farmyard"] : ["play"];
}

export type Tab = "ten" | "winter" | "harvest" | "spring" | "summer" | "special";

/** Whether the Nights page opens on the second year: only for somebody who has just come away from a night of it. */
export const isSecondFrom = (from?: number) => from !== undefined && wasNight(from) !== from;

/** The tab a yard is on. Not every yard is on one: a puzzle has a page of its own. */
export const tabOf = (id: number): Tab => (isSummer(id) ? "summer" : isSpring(id) ? "spring" : isHarvest(id) ? "harvest" : isWinter(id) ? "winter"
  : LEVELS.some((l) => l.id === wasNight(id)) ? "ten" : "special");

/**
 * The tab the Nights page opens on: where the next night to hold is, or where the yard just come away from is, if there was one.
 * Whoever has come away from the last of ten, or of the winter, the harvest or the spring, is shown what comes after it.
 */
export function tabFor(save: Save, from?: number): Tab {
  const last = [LEVELS, WINTER, HARVEST, SPRING].some((of) => of[of.length - 1].id === from);
  if (from !== undefined && !last) return tabOf(from);
  return held(save) < ROAD.length ? tabOf(reach(save)) : "ten";
}
