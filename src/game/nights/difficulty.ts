import type { Level } from "../core/types";
import { fives, takesHandicaps } from "./handicaps";

// Easy, Normal and Hard: the same night with more or less to spend, and more or less behind it if a raider gets
// through. As handicaps are, each is something done to the night before it starts. Normal is the night as it is.

export type Difficulty = "easy" | "normal" | "hard";
/** From the easy end, which is the order of their medals too: bronze, silver and gold. */
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];
export const DIFFICULTY_NAMES: Record<Difficulty, string> = { easy: "Easy", normal: "Normal", hard: "Hard" };

/** What the corn to begin with and the price of every card are times. On a night with a belt there is neither, so there it is how long the belt takes to bring a card. */
export const EASY = { corn: 1.5, price: 0.8, belt: 0.85 };
export const HARD = { corn: 1, price: 1.1, belt: 1.05 };

/**
 * How far the later raids on Hard outgrow the night, where that is not 1: see swell.ts. A night that is a crowd
 * by the end of it as it is, that asks more than one thing at once or that has a boss to finish on has less room for it.
 */
const SWELL: Partial<Record<number, number>> = {
  1: 0.6, 2: 0.3, 3: 0.2, 4: 0.3, 5: 0.1, 6: 0.15, 7: 0.6, 8: 0.5, 9: 0.2, 10: 0.2,
  11: 0.9, 12: 1.1, 13: 0.85, 14: 0.65, 15: 0.1, 16: 1.05, 17: 0.85, 18: 0.4, 19: 0.4, 20: 0.15, 21: 0.9, 22: 0.75, 23: 0.7, 24: 0.45, 25: 0.1,
  26: 0.83, 27: 0.67, 28: 0.4, 29: 0.68, 30: 0.02,
  101: 0.15, 102: 0.2, 103: 0.1, 104: 0.25, 105: 0.5, 106: 0.6, 107: 0.35, 108: 0.2, 109: 0.25, 110: 0.25, 111: 0.15, 112: 0.02, 113: 0.01, 170: 0.4,
};

/**
 * The ten nights, winter's and those off the main road have a difficulty, played alone: the ones that take handicaps. So have
 * Slink's own and those with rules all of their own, and nothing else. A last stand with two ends is still a puzzle.
 */
export const hasDifficulty = (level: Level) => takesHandicaps({ ...level, easy: undefined, siege: undefined })
  || ((!!level.showdown || !!level.aim || !!level.gate || !!level.ends || !!level.second || !!level.fete || !!level.set) && !level.pair && !level.stand);
/** Whether there is a Hard to it. In the second year there is not, since what has changed is what is hard about it, nor on a night by the calendar, which is for whoever turns up on the day. */
export const hasHard = (level: Level) => hasDifficulty(level) && !level.second && !level.fete && !level.set;

const spending = (level: Level, by: typeof EASY): Partial<Level> =>
  level.belt ? { belt: { ...level.belt, every: level.belt.every * by.belt } } : { startCorn: fives(level.startCorn * by.corn), price: (level.price ?? 1) * by.price };

/** More corn, cheaper cards, and the first bale each lane spends is put back. Its challenge is for the other two: one star is all it is worth. */
export const easyLevel = (level: Level): Level => ({ ...level, ...spending(level, EASY), easy: true, challenge: undefined });

/** Dearer cards and no bales, and raids that begin smaller and end up a good deal worse. The early nights, where few bales are ever needed, are bigger from the start. */
export const hardLevel = (level: Level): Level => {
  const more = level.special || level.id > 6 ? 1 : level.id > 4 ? 1.1 : 1.6;
  return { ...level, ...spending(level, HARD), hard: true, swell: SWELL[level.id] ?? 1, challenge: undefined, from: level.from * more, to: level.to * more };
};

/** Which of the three a night can be played at. */
export const difficultiesOf = (level: Level): readonly Difficulty[] => (!hasDifficulty(level) ? [] : hasHard(level) ? DIFFICULTIES : ["easy", "normal"]);
/** The nearest to a difficulty that a night has. */
export const nearestTo = (level: Level, d: Difficulty): Difficulty => (!hasDifficulty(level) || (d === "hard" && !hasHard(level)) ? "normal" : d);

/** A night at a difficulty. One that has none, and any at Normal, is the night as it was. */
export function atDifficulty(level: Level, d: Difficulty): Level {
  const at = nearestTo(level, d);
  return at === "normal" ? level : at === "easy" ? easyLevel(level) : hardLevel(level);
}
