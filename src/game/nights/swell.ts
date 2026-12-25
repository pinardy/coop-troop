import type { Level } from "../core/types";

// How the raids go on Hard. There are no bales there, so one fox at a lane that has nobody in it yet is the end of the
// night. That made the opening a matter of luck, and what came after a yard was built was no harder than on Normal. So
// the first raids are smaller than they were, and from the fourth on they are more and more of a handful, until they are
// at their worst a little after half way and stay so. Only part of that is numbers. The rest is that each of them takes
// more to see off, or there would be no seeing the grass.
//
// It has a file of its own since the raids, the dens and the gate all go by it.

/** What the size of the first raids is times, and what is added to the size of the last ones and to what each raider in them takes, on a night with a `swell` of 1. */
const SWELL = { first: 0.55, size: 0.5, tough: 0.9 };
/** The last of the raids that are as easy as the first, counting from 1. */
const EASY_UNTIL = 3;
/** And the first of those that are as bad as they get. */
export const FULL_BY = 7;

/** How far along the way wave `i` (from 0) is, from 0 to 1. */
const along = (i: number) => Math.max(0, Math.min(1, (i + 1 - EASY_UNTIL) / (FULL_BY - EASY_UNTIL)));

/** How big a raid that would have been `size` is, as wave `i` (from 0) of a night. If there was anybody in it, there still is. */
export function swollen({ swell }: Pick<Level, "swell">, i: number, size: number): number {
  if (swell === undefined) return size;
  const by = SWELL.first + (1 + SWELL.size * swell - SWELL.first) * along(i);
  return Math.max(Math.min(1, size), size * by);
}

/** What the health of a raider in wave `i` (from 0) is times, and its bucket. */
export const toughened = ({ swell = 0 }: Pick<Level, "swell">, i: number): number => 1 + SWELL.tough * swell * along(i);
