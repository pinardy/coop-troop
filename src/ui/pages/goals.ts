import {
  LEVELS, BASKET_NAME, DEN_NAME, LONG_NAME, BASKET_ID, DAILY_ID, DEN_ID, DEN_YARDS, DUO_NIGHTS, DRAFT_ID, DRAFT_NAME, EGG_YARDS, ENDLESS, LONG_ID, PAIR_SPECIALS, ROAD, ROUNDS, RUSH,
  RUSH_ID, SECOND_YEAR, SHOWDOWN, SHOWDOWN_ID, WAY_STEPS, WEEK_ID, WEEK_NAME, WEEK_NIGHTS, WINDING_ID, WINDING_NAME, aimGoal, challengeText, clockWords, handicapMost, nightLabel, wasNight, type Level,
} from "../../game";
import { DUO_AFTER, STARRED, hasDuo, held, isSecondOpen, secondStars, showdownWaits, streakOn, type Save } from "../save/save";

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
  id: "stars" | "feats" | "hard" | "together" | "eggs" | "den" | "handicaps" | "year2";
  name: string;
  have: number;
  want: number;
  goals: Goal[];
}

/** Something with no end to it, to do better at. */
export interface Run {
  id: "basket" | "den" | "endless" | "daily" | "long" | "draft" | "rush" | "way" | "week";
  name: string;
  /** How it stands. */
  line: string;
  /** What there is to do about it, as a goal would say it. */
  next: string;
  shut: string;
  start: Start;
  /** It has been had a go at, or for the daily yard, had one at today's. */
  tried: boolean;
}

/** One thing to do next, out of all of it. */
export interface Reach {
  /** What sort of thing it is. A night never held yet is a sort of its own. */
  kind: "showdown" | "night" | "run" | Exclude<GoalRow["id"], "together">;
  /** Which of the runs, if it is one. */
  run?: Run["id"];
  /** What to do, and how it stands. */
  line: string;
  stands: string;
  /** Stars so far, where it is stars that are wanted. */
  stars?: number;
  start: Start;
}

const lower = (s: string) => s[0].toLowerCase() + s.slice(1);
const count = (list: Goal[]) => list.filter((g) => g.done).length;

export function goalRows(save: Save): GoalRow[] {
  const stars = STARRED.map((l): Goal => {
    const n = save.stars[l.id] ?? 0;
    return { id: l.id, line: n ? `Hold ${nightLabel(l)} ${l.aim ? aimGoal(l.aim.kind) : "with every bale"}` : `Hold ${nightLabel(l)}`, done: n === 3, stars: n, shut: "", start: n ? { level: l.id, hard: false } : { level: l.id } };
  });
  const feats = STARRED.filter((l) => l.challenge).map((l): Goal => ({
    id: l.id, line: `${nightLabel(l)}: ${lower(challengeText(l.challenge!))}`, done: !!save.feats[l.id], shut: "", start: { level: l.id, hard: false },
  }));
  const hard = STARRED.map((l): Goal => ({
    id: l.id, line: `Hold ${nightLabel(l)} on Hard`, done: !!save.hard[l.id], shut: "", start: { level: l.id, hard: true },
  }));
  const together = [...ROAD, ...PAIR_SPECIALS, ...DUO_NIGHTS].map((l): Goal => {
    const n = save.together[l.id] ?? 0;
    const shut = l.duo && !hasDuo(save) ? `Hold ${DUO_AFTER} other nights with someone first` : "";
    return { id: l.id, line: `Hold ${nightLabel(l)} with someone`, done: n > 0, stars: n, shut, start: { level: null } };
  });
  const yards = (list: readonly Level[], name: string) => list.map((l): Goal => ({
    id: l.id, line: `${name}: ${l.name}`, done: save.puzzles.includes(l.id), shut: "", start: { level: l.id },
  }));
  // Done is every handicap the night takes, all at once. Anything short of that is so many points towards it. A night that takes none has no line here.
  const handicaps = STARRED.filter((l) => handicapMost(l) > 0).map((l): Goal => {
    const n = save.handicaps[l.id] ?? 0, most = handicapMost(l);
    return { id: l.id, line: `Hold ${nightLabel(l)} with handicaps on`, done: n >= most, points: n, most, shut: "", start: { level: l.id, hard: false } };
  });
  const year2 = SECOND_YEAR.map((l): Goal => {
    const n = secondStars(save, l.id), shut = isSecondOpen(save, l.id) ? "" : `Hold ${nightLabel(ROAD[wasNight(l.id) - 1])} first`;
    return {
      id: l.id, line: `Hold night ${wasNight(l.id)} of the second year${n ? " with every bale" : ""}`, done: n === 3, stars: n, shut,
      start: n ? { level: l.id, hard: false } : { level: l.id },
    };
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
    // After those there were before it, and the second year after that, so that they are where they were.
    { id: "handicaps", name: "Handicaps", have: handicaps.reduce((n, g) => n + g.points!, 0), want: handicaps.reduce((n, g) => n + g.most!, 0), goals: handicaps },
    { id: "year2", name: "The second year", have: year2.reduce((n, g) => n + g.stars!, 0), want: year2.length * 3, goals: year2 },
  ];
}

export const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** The best runs, and the daily yard as it stands on a date. */
export function runs(save: Save, today: string): Run[] {
  const best = (n: number, one: string) => (n ? `Best ${many(n, one)}` : "Not tried yet");
  const beat = (name: string, n: number, one: string) => (n ? `${name}: beat ${many(n, one)}` : `Try ${name}`);
  const streak = streakOn(save, today);
  const won = save.daily?.key === today && save.daily.won;
  const { draft, rush, way, week } = save;
  return [
    {
      id: "daily", name: "Daily yard", tried: save.daily?.key === today, line: `${won ? "Held today" : "Not held today"}${streak ? `, ${many(streak, "day")} running` : ""}`,
      next: won ? "Beat today's score in the daily yard" : "Hold today's daily yard", shut: "", start: { level: DAILY_ID },
    },
    { id: "endless", tried: save.endless > 0, name: ENDLESS.name, line: best(save.endless, "wave"), next: beat(ENDLESS.name, save.endless, "wave"), shut: "", start: { level: 0 } },
    { id: "basket", tried: save.basket > 0, name: BASKET_NAME, line: best(save.basket, "yard"), next: beat(BASKET_NAME, save.basket, "yard"), shut: "", start: { level: BASKET_ID } },
    { id: "den", tried: save.den > 0, name: DEN_NAME, line: best(save.den, "yard"), next: beat(DEN_NAME, save.den, "yard"), shut: "", start: { level: DEN_ID } },
    { id: "long", tried: save.long.nights > 0, name: LONG_NAME, line: best(save.long.nights, "night"), next: beat(LONG_NAME, save.long.nights, "night"), shut: "", start: { level: LONG_ID } },
    {
      id: "draft", tried: draft.score > 0, name: DRAFT_NAME, shut: "", start: { level: DRAFT_ID },
      line: draft.score ? `Best ${draft.score.toLocaleString()}` : "Not tried yet",
      next: draft.score ? `${DRAFT_NAME}: beat ${draft.score.toLocaleString()}` : `Try a ${DRAFT_NAME.toLowerCase()}`,
    },
    {
      id: "rush", tried: rush.time + rush.rounds > 0, name: RUSH.name, shut: "", start: { level: RUSH_ID },
      line: rush.time ? `Best ${clockWords(rush.time, true)}` : rush.rounds ? `Best ${rush.rounds} of ${ROUNDS.length}` : "Not tried yet",
      next: rush.time ? `${RUSH.name}: beat ${clockWords(rush.time, true)}` : `Win a ${RUSH.name.toLowerCase()}`,
    },
    {
      id: "way", tried: way.steps > 0, name: WINDING_NAME, shut: "", start: { level: WINDING_ID },
      line: way.steps === WAY_STEPS ? `Best ${way.score.toLocaleString()}` : way.steps ? `Best ${way.steps} of ${WAY_STEPS}` : "Not tried yet",
      next: way.steps === WAY_STEPS ? `${WINDING_NAME}: beat ${way.score.toLocaleString()}` : `Walk ${WINDING_NAME.toLowerCase()} to its end`,
    },
    {
      id: "week", tried: week.nights > 0, name: WEEK_NAME, shut: "", start: { level: WEEK_ID },
      line: best(week.nights, "night"),
      next: week.nights === WEEK_NIGHTS ? `${WEEK_NAME}: keep more than ${many(week.bales, "bale")}` : `Hold every night of ${WEEK_NAME.toLowerCase()}`,
    },
  ];
}

const HOW: Record<Exclude<Reach["kind"], "run" | "showdown">, (g: Goal, row: Goal[]) => string> = {
  night: (g) => `${STARRED.find((l) => l.id === g.id)!.name}, not held yet`,
  stars: (g) => `${g.stars} of 3 stars`,
  feats: () => "Challenge not met yet",
  hard: () => "No gold medal yet",
  eggs: (_, row) => `${count(row)} of ${row.length} done`,
  den: (_, row) => `${count(row)} of ${row.length} done`,
  handicaps: (g) => `${g.points} of ${g.most} points`,
  year2: (g) => (g.stars ? `${g.stars} of 3 stars` : SECOND_YEAR.find((l) => l.id === g.id)!.line),
};
const ofRun = (r: Run): Reach => ({ kind: "run", run: r.id, line: r.next, stands: r.line, start: r.start });

/** The rows as they are to be picked from: what is still to do in each, as something to offer. */
function open(save: Save) {
  const rows = Object.fromEntries(goalRows(save).map((r) => [r.id, r.goals])) as Record<GoalRow["id"], Goal[]>;
  const todo = (id: GoalRow["id"], fits: (g: Goal) => boolean = () => true) => rows[id].filter((g) => !g.done && !g.shut && fits(g));
  const offer = (kind: keyof typeof HOW, list: Goal[]) =>
    list.map((g): Reach => ({ kind, line: g.line, stands: HOW[kind](g, kind === "night" ? list : rows[kind]), ...(g.stars && { stars: g.stars }), start: g.start }));
  return { todo, offer };
}

/**
 * The one thing to offer next. Slink comes before all of it, if he is waiting to settle things. The ten nights come
 * first, then winter's five, the harvest's, the spring's and the summer's, the four off the main road, stars, puzzles, challenges
 * and Hard, each from the easy end, and the second year. After that there is today's yard, and then the longest night to beat. What takes
 * a second player is never offered: whether there is one about is not for the save to know.
 */
function firstOf(save: Save, today: string): Reach {
  if (showdownWaits(save)) return { kind: "showdown", line: `${SHOWDOWN.name}: he wants to settle it`, stands: "One night, and then no more tricks", start: { level: SHOWDOWN_ID } };
  const { todo, offer } = open(save);
  const best = [
    ...offer("night", todo("stars", (g) => !g.stars)), ...offer("stars", todo("stars")), ...offer("eggs", todo("eggs")), ...offer("den", todo("den")),
    ...offer("feats", todo("feats")), ...offer("hard", todo("hard")), ...offer("year2", todo("year2")),
  ][0];
  if (best) return best;
  const [daily, endless] = runs(save, today);
  return ofRun(save.daily?.key === today && save.daily.won ? endless : daily);
}

export function nextGoal(save: Save, today: string): { line: string; start: Start } {
  const { line, start } = firstOf(save, today);
  return { line, start };
}

/** The runs in the order they are worth a first go in, and how many nights somebody ought to have held before each. */
const FIRST_GO: readonly [Run["id"], number][] = [["daily", 0], ["basket", 3], ["den", 4], ["draft", 5], ["endless", 6], ["way", 8], ["week", 10], ["rush", 10], ["long", 10]];
/** And in the order they are worth going back to. */
const GO_BACK: readonly Run["id"][] = ["daily", "endless", "draft", "way", "week", "rush", "basket", "den", "long"];

/**
 * Three things within reach: what is next, as the title has it, and two more, each of another sort and about another night.
 * They go from the nearest: one star short, a challenge on a night that is well in hand, something not tried yet, and so on
 * down to runs to do better at, of which there are always enough.
 */
export function withinReach(save: Save, today: string): Reach[] {
  const { todo, offer } = open(save);
  const all = runs(save, today).filter((r) => !r.shut);
  const run = (id: Run["id"]) => all.filter((r) => r.id === id);
  const nights = Object.keys(save.stars).length;
  /** Held with every bale, so that there is something in hand for a harder go at it. */
  const well = (g: Goal) => save.stars[g.id] === 3;
  const share = (g: Goal) => g.points! / g.most!;
  /** Once the whole of the first year is behind somebody, there is nothing nearer than the second. */
  const round = held(save) === ROAD.length ? offer("year2", todo("year2", (g) => !g.stars)) : [];
  const nearest = [
    ...round,
    ...offer("stars", todo("stars", (g) => g.stars === 2)),
    ...offer("feats", todo("feats", well)),
    ...FIRST_GO.flatMap(([id, after]) => (nights >= after ? run(id).filter((r) => !r.tried).map(ofRun) : [])),
    ...offer("hard", todo("hard", well)),
    ...offer("eggs", todo("eggs")),
    ...offer("den", todo("den")),
    ...offer("stars", todo("stars", (g) => !!g.stars)),
    ...offer("handicaps", todo("handicaps", well).sort((a, b) => share(b) - share(a))),
    ...offer("year2", todo("year2")),
  ];
  // There are only ten nights to the long one.
  const again = GO_BACK.flatMap(run).filter((r) => r.id !== "long" || save.long.nights < LEVELS.length).map(ofRun);
  const picked = [firstOf(save, today)];
  const taken = (r: Reach) => picked.some((p) => p.start.level === r.start.level);
  for (const r of nearest) if (picked.length < 3 && !taken(r) && !picked.some((p) => p.kind === r.kind)) picked.push(r);
  for (const r of again) if (picked.length < 3 && !taken(r)) picked.push(r);
  return picked;
}

/** How much of it is behind them: every goal there is, or every one that can be done alone, or neither yet. */
export function allDone(save: Save): "all" | "alone" | "" {
  const left = goalRows(save).filter((r) => r.goals.some((g) => !g.done)).map((r) => r.id);
  return !left.length ? "all" : left.every((id) => id === "together") ? "alone" : "";
}
