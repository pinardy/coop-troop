import type { Level } from "../core/types";

// The second year: the thirty nights over again, each with one thing about it changed for good, and stars of its own.

/** A night of the second year is known by this much more than the night it was. */
export const YEAR_TWO = 600;
export const SECOND_YEAR: readonly Level[] = [];
/** The night of the first year that one of the second was. */
export const wasNight = (id: number) => id - YEAR_TWO;
