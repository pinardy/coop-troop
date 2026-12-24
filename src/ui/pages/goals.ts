import {
  BASKET_NAME, DEN_NAME, LONG_NAME, BASKET_ID, DAILY_ID, DEN_ID, DEN_YARDS, DRAFT_ID, DRAFT_NAME, EGG_YARDS, ENDLESS, LONG_ID, ROAD, ROUNDS, RUSH,
  RUSH_ID, SHOWDOWN, SHOWDOWN_ID, WAY_STEPS, WINDING_ID, WINDING_NAME, challengeText, clockWords, handicapMost, nightLabel, type Level,
} from "../../game";
import { STARRED, showdownWaits, streakOn, type Save } from "../save/save";

// Everything there is to do, how much of it is done, and what to do next. All of it is worked out from the save.

/** What a goal opens: a yard, and at what difficulty, or the screen for two. */
export interface Start {
  /** The yard's number, or null for the screen where two get together. */
  level: number | null;
  /** On Hard, or if this is false on Normal. Left out where any will do, or there is none. */
  hard?: boolean;
}

export interface Goal {
  /** The night or yard it is about. */
  id: number;
  /** What to do, in one line. */
  line: string;
  done: boolean;
  /** Stars so far, for the goals that go by stars. */
  stars?: number;
  /** Handicap points so far and the most there are, for the goals that go by those. */
  points?: number;
  most?: number;
  /** Why it cannot be started yet, or "". */
  shut: string;
  start: Start;
}

export interface GoalRow {
  id: "stars" | "feats" | "hard" | "together" | "eggs" | "den" | "handicaps";
  name: string;
  have: number;
  want: number;
  goals: Goal[];
}

/** Something with no end to it, to do better at. */
export interface Run {
  id: "basket" | "den" | "endless" | "daily" | "long" | "draft" | "rush" | "way";
  name: string;
  /** How it stands. */
  line: string;
  /** What there is to do about it, as a goal would say it. */
  next: string;
  shut: string;
  start: Start;
}

const lower = (s: string) => s[0].toLowerCase() + s.slice(1);
const count = (list: Goal[]) => list.filter((g) => g.done).length;

export function goalRows(save: Save): GoalRow[] {
  const stars = STARRED.map((l): Goal => {
    const n = save.stars[l.id] ?? 0;
    return { id: l.id, line: n ? `Hold ${nightLabel(l)} with every bale` : `Hold ${nightLabel(l)}`, done: n === 3, stars: n, shut: "", start: n ? { level: l.id, hard: false } : { level: l.id } };
  });
  const feats = STARRED.filter((l) => l.challenge).map((l): Goal => ({
    id: l.id, line: `${nightLabel(l)}: ${lower(challengeText(l.challenge!))}`, done: !!save.feats[l.id], shut: "", start: { level: l.id, hard: false },
  }));
  const hard = STARRED.map((l): Goal => ({
    id: l.id, line: `Hold ${nightLabel(l)} on Hard`, done: !!save.hard[l.id], shut: "", start: { level: l.id, hard: true },
  }));
  const together = ROAD.map((l): Goal => {
    const n = save.together[l.id] ?? 0;
    return { id: l.id, line: `Hold ${nightLabel(l)} with someone`, done: n > 0, stars: n, shut: "", start: { level: null } };
  });
  const yards = (list: readonly Level[], name: string) => list.map((l): Goal => ({
    id: l.id, line: `${name}: ${l.name}`, done: save.puzzles.includes(l.id), shut: "", start: { level: l.id },
  }));
  // Done is every handicap the night takes, all at once. Anything short of that is so many points towards it.
  const handicaps = STARRED.map((l): Goal => {
    const n = save.handicaps[l.id] ?? 0, most = handicapMost(l);
    return { id: l.id, line: `Hold ${nightLabel(l)} with handicaps on`, done: n >= most, points: n, most, shut: "", start: { level: l.id, hard: false } };
  });
  const eggs = yards(EGG_YARDS, "Crack the eggs");
  const den = yards(DEN_YARDS, "The foxes' turn");
  return [
    { id: "stars", name: "Stars", have: stars.reduce((n, g) => n + g.stars!, 0), want: stars.length * 3, goals: stars },
    { id: "feats", name: "Challenges", have: count(feats), want: feats.length, goals: feats },
    { id: "hard", name: "On Hard", have: count(hard), want: hard.length, goals: hard },
    { id: "together", name: "Held by two", have: count(together), want: together.length, goals: together },
    { id: "eggs", name: "Crack the eggs", have: count(eggs), want: eggs.length, goals: eggs },
    { id: "den", name: "The foxes' turn", have: count(den), want: den.length, goals: den },
    // Last, so that the rows before it are where they were.
    { id: "handicaps", name: "Handicaps", have: handicaps.reduce((n, g) => n + g.points!, 0), want: handicaps.reduce((n, g) => n + g.most!, 0), goals: handicaps },
  ];
}

export const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** The best runs, and the daily yard as it stands on a date. */
export function runs(save: Save, today: string): Run[] {
  const best = (n: number, one: string) => (n ? `Best ${many(n, one)}` : "Not tried yet");
  const beat = (name: string, n: number, one: string) => (n ? `${name}: beat ${many(n, one)}` : `Try ${name}`);
  const streak = streakOn(save, today);
  const won = save.daily?.key === today && save.daily.won;
  const { draft, rush, way } = save;
  return [
    {
      id: "daily", name: "Daily yard", line: `${won ? "Held today" : "Not held today"}${streak ? `, ${many(streak, "day")} running` : ""}`,
      next: won ? "Beat today's score in the daily yard" : "Hold today's daily yard", shut: "", start: { level: DAILY_ID },
    },
    { id: "endless", name: ENDLESS.name, line: best(save.endless, "wave"), next: beat(ENDLESS.name, save.endless, "wave"), shut: "", start: { level: 0 } },
    { id: "basket", name: BASKET_NAME, line: best(save.basket, "yard"), next: beat(BASKET_NAME, save.basket, "yard"), shut: "", start: { level: BASKET_ID } },
    { id: "den", name: DEN_NAME, line: best(save.den, "yard"), next: beat(DEN_NAME, save.den, "yard"), shut: "", start: { level: DEN_ID } },
    { id: "long", name: LONG_NAME, line: best(save.long.nights, "night"), next: beat(LONG_NAME, save.long.nights, "night"), shut: "", start: { level: LONG_ID } },
    {
      id: "draft", name: DRAFT_NAME, shut: "", start: { level: DRAFT_ID },
      line: draft.score ? `Best ${draft.score.toLocaleString()}` : "Not tried yet",
      next: draft.score ? `${DRAFT_NAME}: beat ${draft.score.toLocaleString()}` : `Try a ${DRAFT_NAME.toLowerCase()}`,
    },
    {
      id: "rush", name: RUSH.name, shut: "", start: { level: RUSH_ID },
      line: rush.time ? `Best ${clockWords(rush.time, true)}` : rush.rounds ? `Best ${rush.rounds} of ${ROUNDS.length}` : "Not tried yet",
      next: rush.time ? `${RUSH.name}: beat ${clockWords(rush.time, true)}` : `Win a ${RUSH.name.toLowerCase()}`,
    },
    {
      id: "way", name: WINDING_NAME, shut: "", start: { level: WINDING_ID },
      line: way.steps === WAY_STEPS ? `Best ${way.score.toLocaleString()}` : way.steps ? `Best ${way.steps} of ${WAY_STEPS}` : "Not tried yet",
      next: way.steps === WAY_STEPS ? `${WINDING_NAME}: beat ${way.score.toLocaleString()}` : `Walk ${WINDING_NAME.toLowerCase()} to its end`,
    },
  ];
}

/**
 * The one thing to offer next. Slink comes before all of it, if he is waiting to settle things. The ten nights come
 * first, then winter's five and the harvest's, the four off the main road, stars, puzzles, challenges
 * and Hard, each from the easy end. After that there is today's yard, and then the longest night to beat. What takes
 * a second player is never offered: whether there is one about is not for the save to know.
 */
export function nextGoal(save: Save, today: string): { line: string; start: Start } {
  if (showdownWaits(save)) return { line: `${SHOWDOWN.name}: he wants to settle it`, start: { level: SHOWDOWN_ID } };
  const [stars, feats, hard, , eggs, den] = goalRows(save).map((r) => r.goals.filter((g) => !g.done && !g.shut));
  const goal = stars.find((g) => !g.stars) ?? stars[0] ?? eggs[0] ?? den[0] ?? feats[0] ?? hard[0];
  if (goal) return goal;
  const [daily, endless] = runs(save, today);
  const run = save.daily?.key === today && save.daily.won ? endless : daily;
  return { line: run.next, start: run.start };
}
