import type { Level } from "../core/types";
import { ACROSS, ROWS, colsOf } from "../core/grid";
import type { DuoRule } from "../nights/duo";
import type { EndsRule } from "../nights/ends";
import { SPECIALS } from "../nights/levels";

// The nights off the road, as two hold them. Each keeps its own rule, and the two share it out as follows.
//
// On market day each has a belt of their own, and only the other's chickens are seen, never their cards. Anywhere there
// is something to be done besides, either may do it, whoever got there first: turn the signpost, fetch the basket, wheel
// the barrow, fill the lantern, bar the gate, send somebody out at a den or call her back. What costs corn comes out of
// the purse of whoever pressed. When both press at once one of them is first, the same one on both devices, and the
// other's is refused by the yard and costs nothing.
//
// Where they come from both ends each player has one of them, and the henhouse between: see `DuoRule.house`. That goes by
// the same rules as a fence does, but for the corn, which is anybody's.

/** What is changed for two: how many times as big the first raid is and the last, and what the gate and the dens are times. */
interface Doubled {
  from?: number;
  to: number;
  /** How many cards each belt holds. */
  holds?: number;
  /** The raids by the gate, and what the first bar costs. */
  gate?: { size: number; bar: number };
  /** What a den takes, and the raids out of each. */
  siege?: { hp: number; size: number };
  /** Who comes by which end, where there are two. */
  ends?: EndsRule;
  /** Seconds from one raid to the next. */
  gap?: number;
}

/** An end each: whoever asked the other round has the right, tonight and every night, so that another go at it is from the same place. */
const AN_END_EACH: DuoRule = { yard: Array.from({ length: ACROSS + ROWS }, (_, row) => (row < ROWS ? "a" : row < ACROSS ? "" : "b").repeat(colsOf({ ends: { from: 1 } }))), house: true };

const DOUBLED: Partial<Record<number, Doubled>> = {
  // A belt for each is twice the cards, and nobody is ever out of corn. Each holds one fewer, so that there is room beside it for the flag.
  101: { from: 1.9, to: 3.5, holds: 6 },
  102: { from: 1.9, to: 4.1 },
  103: { from: 1.9, to: 4 },
  104: { from: 1.7, to: 3.2 },
  105: { from: 1.7, to: 2.9 },
  106: { from: 1.9, to: 4 },
  107: { from: 1.9, to: 3.9 },
  108: { from: 1.9, to: 4.7, gate: { size: 3.1, bar: 1.5 } },
  109: { from: 1.7, to: 3.2, gate: { size: 1.9, bar: 1.5 } },
  110: { from: 1.6, to: 3.2, siege: { hp: 1.85, size: 2.2 } },
  111: { from: 1.6, to: 3.1, siege: { hp: 1.85, size: 2.1 } },
  // One player has had both ends to see to already, so there are not that many more of them. But they are at both from the
  // first raid on, and closer together, so that nobody is left standing about at the quiet one.
  112: { from: 2.1, to: 1.25, gap: 28, ends: { from: 1, leans: 0.65, over: 0.25 } },
  113: { from: 2.1, to: 1.12, gap: 28, ends: { from: 1, leans: 0.65, over: 0.25, turns: ["badger"] } },
};

/** Every night off the road there is for two, which is all of them. */
export const PAIR_SPECIALS: readonly Level[] = SPECIALS;

/** What a special night has different for two, or nothing for any other night. */
export function oddForTwo(level: Level): Partial<Level> {
  const by = DOUBLED[level.id];
  if (!by) return {};
  const { belt, gate, siege } = level;
  return {
    from: level.from * (by.from ?? 1.6), to: level.to * by.to,
    ...(belt && by.holds && { belt: { ...belt, holds: by.holds } }),
    ...(gate && by.gate && { gate: { ...gate, size: [gate.size[0] * by.gate.size, gate.size[1] * by.gate.size] as const, bar: gate.bar * by.gate.bar } }),
    ...(siege && by.siege && { siege: { ...siege, hp: siege.hp * by.siege.hp, from: siege.from * by.siege.size, to: siege.to * by.siege.size } }),
    ...(by.gap && { gap: by.gap }),
    ...(by.ends && { ends: by.ends, duo: AN_END_EACH }),
  };
}
