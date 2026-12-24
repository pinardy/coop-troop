import type { Level } from "../core/types";
import { acted } from "../raiders/showdown";
import { rivalled } from "../raiders/rival";
import { atDifficulty, type Difficulty } from "./difficulty";
import { farmed, type Farm } from "./farm";
import { handicapped, type HandicapId } from "./handicaps";
import { weathered, type WeatherId } from "./weather";

// Everything that can be done to a night before it starts, and the one order it is done in. Each of these leaves
// alone a night it is not for, and each goes by what those before it have made of the night.

export interface Tonight {
  diff: Difficulty;
  handicaps?: readonly HandicapId[];
  /** What has been built on the farm. */
  farm?: Farm;
  weather?: WeatherId;
  /** Slink, where he is coming, and on his own night the order he does his tricks in. */
  rival?: Level["rival"];
  acts?: Level["showdown"];
}

/** The night as it is to be played, from the night as it is written down. */
export const tonight = (plain: Level, { diff, handicaps, farm, weather, rival, acts }: Tonight): Level =>
  acted(rivalled(weathered(farmed(handicapped(atDifficulty(plain, diff), handicaps), farm), weather), rival), acts);
