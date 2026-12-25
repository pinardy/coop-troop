import type { Level } from "./types";

// The yard's squares and its clock, and what a level says of its ground. Everything else leans on this, and it leans on nothing.

/** Ticks in a second, and so many seconds in ticks. */
export const HZ = 60;
export const sec = (s: number) => Math.round(s * HZ);
export const ROWS = 5;
export const COLS = 9;
/** Lanes on a night: one more where there is a gate, whether it is open or not. See gate.ts. */
export const rowsOf = (level: Pick<Level, "gate">) => (level.gate ? ROWS + 1 : ROWS);
/** The lane behind the gate: the paddock, past the last of the yard's own. */
export const PADDOCK = ROWS;
/** All of a night's lanes, from the top. */
export const lanesOf = (level: Pick<Level, "gate">): number[] => Array.from({ length: rowsOf(level) }, (_, row) => row);
/**
 * The lanes beside one that a raider may go over into by itself. There is a low fence between the yard and the paddock, which
 * nobody climbs: what is thrown goes over it, and so does whoever is sent over, but the only way in for the rest is the gate.
 */
export const beside = (row: number): number[] => (row === PADDOCK ? [] : [row - 1, row + 1].filter((r) => r >= 0 && r < ROWS));
/** Where whoever a raider calls for comes out: one down the lane either side of its own, or down its own where there is none it could go to. */
export const eitherSide = (row: number): number[] => [row - 1, row + 1].map((r) => (beside(row).includes(r) ? r : row));
/** A night that is won in a way of its own, or has a lane more than the rest. Extras made for ordinary nights leave these alone. */
export const ownRules = (level: Pick<Level, "aim" | "gate" | "siege" | "ends" | "duo">) => !!level.aim || !!level.gate || !!level.siege || !!level.ends || !!level.duo;

export const isPond = (level: Level, row: number) => !!level.terrain?.pond?.includes(row);
/** A pond that has not frozen over, which only Puddles can stand on. */
export const isWater = (level: Level, row: number) => isPond(level, row) && !level.terrain!.frozen;
/** Where fog starts in a lane that has none: past the end of it. */
export const NOWHERE = 99;
/** The first column in the fog, or NOWHERE. */
export const fogFrom = (level: Level) => level.terrain?.fog ?? NOWHERE;
