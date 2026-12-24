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
export const HARD = { corn: 0.75, price: 1.1, belt: 1.1 };

/** The ten nights, winter's and those off the main road have a difficulty, played alone: the ones that take handicaps. So have Slink's own and those with rules all of their own, and nothing else. */
export const hasDifficulty = (level: Level) => takesHandicaps({ ...level, easy: undefined, siege: undefined }) || ((!!level.showdown || !!level.aim || !!level.gate) && !level.pair);

const spending = (level: Level, by: typeof EASY): Partial<Level> =>
  level.belt ? { belt: { ...level.belt, every: level.belt.every * by.belt } } : { startCorn: fives(level.startCorn * by.corn), price: (level.price ?? 1) * by.price };

/** More corn, cheaper cards, and the first bale each lane spends is put back. Its challenge is for the other two: one star is all it is worth. */
export const easyLevel = (level: Level): Level => ({ ...level, ...spending(level, EASY), easy: true, challenge: undefined });

/** Less corn, dearer cards and no bales. The early nights, where few bales are ever needed, are bigger too. */
export const hardLevel = (level: Level): Level => {
  const more = level.special || level.id > 6 ? 1 : level.id > 4 ? 1.25 : 1.6;
  return { ...level, ...spending(level, HARD), hard: true, challenge: undefined, from: level.from * more, to: level.to * more };
};

/** A night at a difficulty. One that has none, and any at Normal, is the night as it was. */
export const atDifficulty = (level: Level, d: Difficulty): Level => (d === "normal" || !hasDifficulty(level) ? level : d === "easy" ? easyLevel(level) : hardLevel(level));
