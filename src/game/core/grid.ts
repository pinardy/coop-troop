import type { Level } from "./types";

// The yard's squares and its clock, and what a level says of its ground. Everything else leans on this, and it leans on nothing.

/** Ticks in a second, and so many seconds in ticks. */
export const HZ = 60;
export const sec = (s: number) => Math.round(s * HZ);
export const ROWS = 5;
export const COLS = 9;

export const isPond = (level: Level, row: number) => !!level.terrain?.pond?.includes(row);
/** A pond that has not frozen over, which only Puddles can stand on. */
export const isWater = (level: Level, row: number) => isPond(level, row) && !level.terrain!.frozen;
/** Where fog starts in a lane that has none: past the end of it. */
export const NOWHERE = 99;
/** The first column in the fog, or NOWHERE. */
export const fogFrom = (level: Level) => level.terrain?.fog ?? NOWHERE;
