import type { Level } from "./types";

// The yard's squares and its clock, and what a level says of its ground. Everything else leans on this, and it leans on nothing.

/** Ticks in a second, and so many seconds in ticks. */
export const HZ = 60;
export const sec = (s: number) => Math.round(s * HZ);
export const ROWS = 5;
export const COLS = 9;
/** Squares to a lane where the henhouse is in the middle, with a lane like it on its other side. */
const HALF = 5;
/** From the number of a lane to that of its other end, over the henhouse. The numbers between are no lanes at all, so that nobody at one end is ever near anybody at the other. See ends.ts. */
export const ACROSS = ROWS * 2;
/** Lanes on a night: one more where there is a gate, whether it is open or not (see gate.ts), and two for one with a hedge at either end. */
export const rowsOf = (level: Pick<Level, "gate" | "ends">) => (level.gate ? ROWS + 1 : level.ends ? ACROSS + ROWS : ROWS);
/** Squares to a lane. */
export const colsOf = (level: Pick<Level, "ends">) => (level.ends ? HALF : COLS);
/** Whether there is a lane of that number. */
export const isLane = (level: Pick<Level, "gate" | "ends">, row: number) => row >= 0 && row < rowsOf(level) && !(level.ends && row >= ROWS && row < ACROSS);
/** Whether a lane is at the far end, on the left, on a night that has one. */
export const isFar = (row: number) => row >= ACROSS;
/** The other end of a lane, and how far down the yard it is, whichever end it is at. */
export const otherEnd = (row: number) => (isFar(row) ? row - ACROSS : row + ACROSS);
export const downYard = (row: number) => (isFar(row) ? row - ACROSS : row);
/** The lane behind the gate: the paddock, past the last of the yard's own. */
export const PADDOCK = ROWS;
/** All of a night's lanes, from the top. */
export const lanesOf = (level: Pick<Level, "gate" | "ends">): number[] => Array.from({ length: rowsOf(level) }, (_, row) => row).filter((row) => isLane(level, row));
/**
 * The lanes beside one that a raider may go over into by itself. There is a low fence between the yard and the paddock, which
 * nobody climbs: what is thrown goes over it, and so does whoever is sent over, but the only way in for the rest is the gate.
 */
export const beside = (row: number): number[] => (row === PADDOCK ? [] : [row - 1, row + 1].filter((r) => r >= 0 && (r < ROWS || (isFar(r) && r < ACROSS + ROWS))));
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
