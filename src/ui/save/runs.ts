import {
  BASKET_ID, DEN_ID, DRAFT_ID, DRAFT_YARDS, LEVELS, LONG_ID, ROWS, WAY_STEPS, WINDING_ID, basketYard, denRun, draftAfter, draftPicking, draftYard,
  WEEK_ID, WEEK_NIGHTS, afterWeekNight, newWeek, readWeek, weekYard, type Week,
  levelById, longNight, newDraft, newWay, readDraft, readWay, wayMove, wayYard, type Draft, type Level, type Way,
} from "../../game";
import type { Outcome } from "../battle/outcome";
import { whole, type Loose } from "./fits";

// The runs: yards that come one after another until one is lost. All that is different about each of them is here, by the
// number of its level, and nothing else has to ask which of them it has.

/** A yard to play: which, and for one of the runs, how far along it is and the corn or the count of bales brought to it. */
export interface Yard {
  level: number;
  go: number;
  streak?: number;
  corn?: number;
  bales?: number;
  /** Opens on Hard, or if this is false on Normal. Not given, it is whichever was played last. */
  hard?: boolean;
  /** A run with a scratch flock, as it stands. One that has only just begun has yet to be given this. */
  draft?: Draft;
  /** A run along the winding road, as it stands. One that has only just been opened has yet to be given this. */
  way?: Way;
  /** A busy week, as it stands, with tonight's hand in it once that has been picked. One that has only just been opened has yet to be given this. */
  week?: Week;
}

interface Run {
  /** The yard it has come to. */
  yard(at: Yard): Level;
  /** Whether there is another after that one. */
  more(at: Yard): boolean;
  /** How many yards of it could have been held, going by what was kept. */
  most: number;
  /** Where the run is to be left between two yards: where it goes on from once one has been held. Without, the next yard simply follows. */
  next?(at: Yard, o: Outcome): Yard;
  /** Whether two are at the same place in the same run, where there can be more than one. */
  same?(a: Yard, b: Yard): boolean;
  /** What it brings to a yard besides, and that read back from what was kept: null if it could not be. */
  brings?: "bales" | "draft" | "way" | "week";
  read?(kept: Loose, streak: number, between: boolean): Partial<Yard> | null;
}

/** Corn a run of the foxes' yards starts with. */
const RUN_CORN = 250;

/** The run a yard with a scratch flock is part of. A new one takes its seed from when it was begun. */
export const draftIn = ({ go, draft }: Yard): Draft => draft ?? newDraft(go & 0x7fffffff);
export const wayIn = ({ go, way }: Yard): Way => way ?? newWay(go & 0x7fffffff);
export const weekIn = ({ go, week }: Yard): Week => week ?? newWeek(go & 0x7fffffff);

const heldIn = ({ streak = 0 }: Yard) => streak;
const sameYard = (a: Yard, b: Yard) => a.streak === b.streak;

export const RUNS: Readonly<Record<number, Run>> = {
  [BASKET_ID]: { yard: (at) => basketYard(heldIn(at)), more: () => true, most: 1e5 },
  [DEN_ID]: { yard: (at) => denRun(heldIn(at), at.go & 0x7fffffff, at.corn ?? RUN_CORN), more: () => true, most: 1e5 },
  [LONG_ID]: {
    yard: (at) => longNight(heldIn(at)),
    more: (at) => heldIn(at) + 1 < LEVELS.length,
    most: LEVELS.length - 1,
    next: (at, o) => ({ level: LONG_ID, go: Date.now(), streak: heldIn(at) + 1, bales: (at.bales ?? 0) + o.bales }),
    same: sameYard,
    brings: "bales",
    read: ({ bales }, streak) => (whole(bales, 0, streak * ROWS) ? { bales: bales as number } : null),
  },
  [DRAFT_ID]: {
    yard: (at) => draftYard(draftIn(at)),
    more: (at) => heldIn(at) + 1 < DRAFT_YARDS,
    most: DRAFT_YARDS - 1,
    next: (at, o) => ({ level: DRAFT_ID, go: Date.now(), streak: heldIn(at) + 1, draft: draftAfter(draftIn(at), { spent: o.spent ?? [], score: o.score }) }),
    same: sameYard,
    brings: "draft",
    // It is as far along as its yard says. Only the first yard can be without one, and only between two can there be a pick to make.
    read({ draft: kept }, streak, between) {
      if (kept === undefined) return streak ? null : {};
      const draft = readDraft(kept);
      return draft?.held === streak && (between || !draftPicking(draft)) ? { draft } : null;
    },
  },
  [WINDING_ID]: {
    yard: (at) => wayYard(wayIn(at)),
    more: (at) => wayIn(at).path.length < WAY_STEPS,
    most: 1e5,
    next(at, o) {
      const way = wayIn(at);
      return { level: WINDING_ID, go: at.go, streak: way.held + 1, way: wayMove(way, { k: "held", gone: o.spent ?? [], corn: o.purse ?? 0, score: o.score }) };
    },
    same: (a, b) => a.way?.seed === wayIn(b).seed,
    brings: "way",
    // It is always written with its moves, has held as many yards as it says, and is not over. In play, it has come to a yard.
    read({ way: moves }, streak, between) {
      const way = moves === undefined ? null : readWay(moves);
      return way?.path.length && way.held === streak && way.at !== "end" && (way.at === "yard" || between) ? { way } : null;
    },
  },
  [WEEK_ID]: {
    yard: (at) => weekYard(weekIn(at)),
    more: (at) => weekIn(at).held + 1 < WEEK_NIGHTS,
    most: WEEK_NIGHTS - 1,
    next(at, o) {
      const week = afterWeekNight(weekIn(at), o.bales);
      return { level: WEEK_ID, go: at.go, streak: week.held, week };
    },
    same: (a, b) => a.week?.seed === weekIn(b).seed,
    brings: "week",
    // Every night of it is written with who worked those before. In play somebody has been picked for tonight, and between two nights nobody has.
    read({ week: kept }, streak, between) {
      const week = readWeek(kept);
      return week?.held === streak && !week.tonight === between ? { week } : null;
    },
  },
};

export const yardFor = (at: Yard): Level => RUNS[at.level]?.yard(at) ?? levelById(at.level);
