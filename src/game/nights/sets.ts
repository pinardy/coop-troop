import type { Level, SetId } from "../core/types";
import { GANG_NIGHTS } from "../raiders/gang";
import { LEAD_NAME, LEAD_YARDS } from "../raiders/lead";
import { CART_NIGHTS } from "./cart";
import { HER_NIGHTS } from "./hers";

// The sets: a few yards that go together, on a page of their own behind one card, with stars that are kept apart from the
// rest and buy nothing. A night knows which it is of by its `set`, but for Slink's, which are all to do with the raiders.

export const SETS: Readonly<Record<SetId, readonly Level[]>> = { led: LEAD_YARDS, cart: CART_NIGHTS, gang: GANG_NIGHTS, hers: HER_NIGHTS };
export const SET_NAMES: Readonly<Record<SetId, string>> = { led: LEAD_NAME, cart: "The travelling coop", gang: "Thick as thieves", hers: "A night of their own" };
export const SET_ORDER = Object.keys(SETS) as SetId[];

export const setOf = (level: Level): SetId | undefined => (level.lead ? "led" : level.set);
/** Which it is in its set, from 1. */
export const setNo = (level: Level): number => SETS[setOf(level)!].findIndex((l) => l.id === level.id) + 1;
/** Whether there is another after it. */
export const setGoesOn = (level: Level): boolean => setNo(level) < SETS[setOf(level)!].length;
