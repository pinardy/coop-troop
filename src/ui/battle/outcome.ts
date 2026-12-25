import {
  challengeMet, countsAs, handicapPoints, intoBarn, intoPurse, keptBales, nightWork, gotIn, leadStars, rivalNight, roundsDown, rushTime, scoreOf, spentBales, stars,
  type Difficulty, type FlockId, type Game, type Level, type MarkId, type NightWork, type RaiderId, type RivalNight,
} from "../../game";
import type { Before } from "./Sheets";

// How a night went, for the sheet that comes up after it and for the save.

export interface Outcome {
  won: boolean;
  stars: number;
  bales: number;
  waves: number;
  met: RaiderId[];
  /** And the marks some of them had. */
  marks?: MarkId[];
  /** The night's challenge was met. */
  feat: boolean;
  /** The night was played on Hard, or on Easy. */
  hard: boolean;
  easy?: boolean;
  /** What the handicaps it was held with are worth, if it was held with any. */
  handicaps?: number;
  /** Corn left, which a run of the foxes' yards carries on with. */
  corn: number;
  /** It was held or lost after another go from a flag, and this is the wave: see again.ts. */
  again?: number;
  /** For the daily yard. */
  score: number;
  /** The cards that were taken, to offer again next time. */
  loadout: FlockId[];
  /** The lanes left with no bale, which a scratch flock goes on without. */
  spent?: number[];
  /** Corn a yard on the winding road puts in the purse, before what a hard one has on top. */
  purse?: number;
  /** In a boss rush: the time on its clock, in ticks, and the rounds seen off. */
  time?: number;
  rounds?: number;
  /** Corn for the barn. */
  barn?: number;
  /** What the chickens the player called out will remember it by, if it was held. */
  work?: NightWork;
  /** And what Slink will, whether he was there or not. */
  rival?: RivalNight;
}

/** Whether the player brings cards of their own. */
export const takesCards = (level: Level) => !level.given && !level.belt && !level.den && !level.lead;

/** How a night that is over went. `met` is everybody who came, and `loadout` the cards that were taken. */
export function outcomeOf(g: Game, { hard, loadout, met, fillsBarn }: { hard: boolean; loadout: FlockId[]; met: Iterable<RaiderId>; fillsBarn: boolean }): Outcome {
  const { level } = g;
  // Where the player leads the raid, it is getting in that counts.
  const won = g.lead ? gotIn(g) : g.status === "won";
  return {
    won, stars: !won ? 0 : g.lead ? leadStars(g) : stars(g), bales: keptBales(g), waves: Math.max(0, g.wave - 1), met: [...met], marks: g.marks?.met,
    feat: challengeMet(g), hard, easy: level.easy, handicaps: won && !g.again ? handicapPoints(level.handicaps) : 0,
    corn: g.corn, score: scoreOf(g), // Who was fit to work on some night of a busy week is nothing to go by on any other.
    loadout: takesCards(level) && !level.week ? loadout : [],
    spent: spentBales(g), barn: fillsBarn ? intoBarn(g) : 0, work: nightWork(g),
    // Slink made what he could of it when it was lost, and does not learn from the same night twice, or lose to the player in it twice.
    rival: g.again ? undefined : rivalNight(g), again: g.again,
    ...(level.way && { purse: intoPurse(g) }),
    ...(g.rush && { time: rushTime(g), rounds: roundsDown(g) }),
  };
}

/** What there is to beat when the same night is gone at again, after one that went so. */
export const bettered = (b: Before, result: Outcome, level: Level, diff: Difficulty): Before => ({
  ...b,
  best: !level.rush ? Math.max(b.best, level.endless ? result.waves : result.score) : result.won && !(b.best && b.best < result.time!) ? result.time! : b.best,
  far: Math.max(b.far ?? 0, result.rounds ?? 0),
  featDone: b.featDone || result.feat, medals: b.medals && result.won ? { ...b.medals, [countsAs(diff, result.again)]: true } : b.medals, prize: result.won ? null : b.prize,
  newTools: b.newTools && !result.won, newTrick: result.won ? null : b.newTrick,
  handicapBest: Math.max(b.handicapBest ?? 0, result.handicaps ?? 0),
});
