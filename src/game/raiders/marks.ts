import type { Game, Level, MarkId, Marks, Raider, RaiderId, Spawn, Wave } from "../core/types";
import { cobValue, dropCorn } from "../core/corn";
import { fork, next } from "../core/rng";
import { throwsAhead } from "../core/numbers";
import { goldAt, makeWave } from "../nights/plan";
import { HZ, ROWS, beside, colsOf, isWater } from "../core/grid";
import { isBoss } from "./basics";
import { RAIDERS } from "./raiders";

// Marked raiders: now and then an ordinary raider has something about it, and corn on it for whoever sees it off.
// Who is marked is worked out from the night's seed apart from everything else, once the raids are settled, so with
// the marks taken off them the raids are the ones they always were.

export interface MarkDef {
  id: MarkId;
  /** Goes in front of what it is: a padded fox. */
  name: string;
  /** What is different about it, and what to do about that. */
  line: string;
  answer: string;
  /** All that there is room for under the tray, the first time one comes. */
  short: string;
  /** Who can have it. */
  on: readonly RaiderId[];
}

export const PADDED = 0.5;
export const HASTY = 1.5;
export const ROWDY = {
  /** What is left of a blow to anyone near it, and how near that is, in squares and in lanes. */
  takes: 0.65,
  reach: 1.6,
  lanes: 1,
};
/** How far along a sneaky one looks for its chance to change lanes, and how far along it gives up. */
export const SNEAK = { from: 5.6, to: 3 };

export const MARKS: Record<MarkId, MarkDef> = {
  padded: {
    id: "padded", name: "Padded", line: "It has a cushion tied on, and what is thrown at it does half as much.",
    answer: "Quills go through, a boot knocks it off, and a blast flattens it all the same.",
    short: "quills and boots are best.", on: ["fox", "weasel", "hedgehog"],
  },
  quick: {
    id: "quick", name: "Quick", line: "Half as fast again as any other, on its feet and with its teeth.",
    answer: "Honey takes all of that off it. Tom holds it up.",
    short: "honey slows it right down.", on: ["fox", "bucket", "badger", "coat", "hedgehog", "newt"],
  },
  stubborn: {
    id: "stubborn", name: "Stubborn", line: "It comes straight on. No honey, crow, dog, heavy egg, fence or Dolly will slow it or turn it.",
    answer: "Mud still does. So does somebody to chew on, with more behind her to throw.",
    short: "nothing slows it or turns it.", on: ["fox", "bucket", "weasel", "badger", "goat"],
  },
  sneaky: {
    id: "sneaky", name: "Sneaky", line: "Half way along it slips into the lane beside, once: whichever has the least to throw.",
    answer: "Tap it to be told which. Have something there that throws.",
    short: "it changes lanes, once.", on: ["fox", "bucket", "weasel", "lizard"],
  },
  rowdy: {
    id: "rowdy", name: "Rowdy", line: "It eggs the rest on. Everyone near it but a boss takes a third less harm.",
    answer: "See it off first. Rusty's crow shuts it up for a moment, and a Pepper gets the lot of them.",
    short: "see it off first.", on: ["fox", "bucket", "badger", "goat"],
  },
};
/** In the order they are shown. */
export const MARK_ORDER: readonly MarkId[] = ["padded", "quick", "stubborn", "sneaky", "rowdy"];

/** What a raider is called, mark and all. */
export const markedName = (kind: RaiderId, mark?: MarkId) => (mark ? `${MARKS[mark].name} ${RAIDERS[kind].name.toLowerCase()}` : RAIDERS[kind].name);

/** The first day a daily yard has any, so that those before it are as they were. */
export const MARKS_FROM = "2027-01-01";
/** Whoever brings nobody but these is one of the first three nights, or made to be as easy. */
const FIRST_MET: readonly string[] = ["fox", "bucket", "weasel"];

/**
 * Whether raiders on a night may be marked. Every night from the fourth on has them, whichever way it is come to, and
 * the nights without are those that are the same for everyone or were made to be just as they are, and any where there
 * is no corn to be had.
 */
export const takesMarks = (l: Level): boolean =>
  !l.belt && !l.eggs && !l.den && !l.stand && !l.versus && !l.lead && !l.own && !l.draft && !l.rush && !l.showdown && l.set !== "hers" && !l.gang && !(l.daily && l.daily < MARKS_FROM)
    && Object.keys(l.pool).some((k) => !FIRST_MET.includes(k));

export const newMarks = (): Marks => ({ met: [], down: 0 });

// ---- Who is marked ----

/** Nobody is in the first waves, by when there is hardly a yard to meet them. */
const NOT_BEFORE = 2;
/** The fewest there are in a night, and how many more there may be. */
const LEAST = 2;
const MORE = 2;
/** In the night with no end: how likely a wave is to have one, how much likelier with each wave, and the most that comes to. */
const ENDLESS_ODDS = { from: 0.3, by: 0.012, most: 0.75 };
/** From this wave on, a big raid there may have two. */
const TWO_FROM = 15;
/** Nobody is rowdy without this many to be rowdy with. */
const COMPANY = 3;
/** Which of the things worked out from a night's seed this is. */
const LOT = 0x4d41;

type Box = { seed: number };
const pick = <T>(box: Box, from: readonly T[]) => from[Math.floor(next(box) * from.length)];

/** Marks one of a wave's raiders with the first of `want` that anybody there can have. `i` is the wave, from 0. Returns the mark, or null if there is nobody. */
function markOne(level: Level, i: number, spawns: Spawn[], want: readonly MarkId[], box: Box): MarkId | null {
  const gold = goldAt(level, i + 1, spawns);
  for (const mark of want) {
    if (mark === "rowdy" && spawns.length <= COMPANY) continue;
    // Where the paths cross, one that changed lanes as well would be past following.
    if (mark === "sneaky" && level.terrain?.cross) continue;
    const who = spawns.flatMap((s, n) => (n !== gold && !s.mark && MARKS[mark].on.includes(s.kind) ? [n] : []));
    if (!who.length) continue;
    const n = pick(box, who);
    spawns[n] = { ...spawns[n], mark };
    return mark;
  }
  return null;
}

/** The marks, shuffled. */
function shuffled(box: Box): MarkId[] {
  const from = [...MARK_ORDER];
  return MARK_ORDER.map(() => from.splice(Math.floor(next(box) * from.length), 1)[0]);
}

/** A whole night's raids with their marks on: a few of them, each in a wave of its own, and no mark twice while a wave has anybody for another. `seed` is what the raids were worked out from. */
export function markPlan(level: Level, plan: Wave[], seed: number): Wave[] {
  if (level.endless || !takesMarks(level)) return plan;
  const box = { seed: fork(seed, LOT) };
  const out = [...plan];
  const waves = plan.map((_, i) => i).slice(NOT_BEFORE);
  const marks = shuffled(box);
  for (let left = LEAST + Math.floor(next(box) * (MORE + 1)); left > 0 && waves.length; ) {
    const [i] = waves.splice(Math.floor(next(box) * waves.length), 1);
    const spawns = [...plan[i].spawns];
    const mark = markOne(level, i, spawns, marks, box);
    if (!mark) continue;
    out[i] = { ...plan[i], spawns };
    marks.push(...marks.splice(marks.indexOf(mark), 1));
    left--;
  }
  return out;
}

/** The same wave with one raider more, of a kind that is in it already and with a mark on: for a bargain with the pedlar. One with nobody who could have a mark is left as it is. */
export function markAnother(level: Level, { big, spawns }: Wave, box: Box): Wave {
  const able = (mark: MarkId) => spawns.filter((s) => MARKS[mark].on.includes(s.kind));
  // Where the paths cross nobody is sneaky: see markOne.
  const mark = shuffled(box).find((m) => able(m).length && !(m === "sneaky" && level.terrain?.cross));
  if (!mark) return { big, spawns };
  const who = able(mark);
  const { at, kind } = pick(box, who);
  const one: Spawn = { at: at + HZ, kind, row: Math.floor(next(box) * ROWS), mark };
  return { big, spawns: [...spawns, one].sort((a, b) => a.at - b.at) };
}

/** Wave `i` (from 0) of the night with no end, marks and all. They are forked off what the raid is about to be worked out from, and take nothing out of it. */
export function endlessWave(level: Level, i: number, box: Box): Wave {
  const own = { seed: fork(box.seed, LOT) };
  const wave = makeWave(level, i, box);
  if (i < NOT_BEFORE || !takesMarks(level)) return wave;
  const odds = Math.min(ENDLESS_ODDS.most, ENDLESS_ODDS.from + i * ENDLESS_ODDS.by);
  const spawns = [...wave.spawns];
  for (let n = wave.big && i + 1 >= TWO_FROM ? 2 : 1; n > 0; n--) if (next(own) < odds) markOne(level, i, spawns, shuffled(own), own);
  return { ...wave, spawns };
}

// ---- What each does ----

/** A marked raider has come out of the hedge. */
export function comeMarked(g: Game, r: Raider, mark: MarkId) {
  r.mark = mark;
  g.marks ??= newMarks();
  if (!g.marks.met.includes(mark)) g.marks.met.push(mark);
}

/** How much faster than others of its kind it goes. */
export const hurry = (r: Raider) => (r.mark === "quick" && r.slow <= 0 ? HASTY : 1);

/** Whether a rowdy one is near enough to a raider to be egging it on. One that has just been crowed at has other things on its mind. */
export const isEgged = (g: Game, r: Raider) =>
  !!g.marks?.met.includes("rowdy") && !isBoss(r.kind)
    && g.raiders.some((o) => o !== r && o.mark === "rowdy" && o.hp > 0 && o.daze <= 0 && Math.abs(o.row - r.row) <= ROWDY.lanes && Math.abs(o.x - r.x) <= ROWDY.reach);

/** What is left of a blow once a cushion, or being egged on, has had its share. `through` is what goes straight through a bucket, and goes through a cushion too. */
export const softened = (g: Game, r: Raider, dmg: number, through: boolean) => dmg * (r.mark === "padded" && !r.spent && !through ? PADDED : 1) * (isEgged(g, r) ? ROWDY.takes : 1);

/** A boot has landed on it or by it, and off comes the cushion. */
export function unpad(g: Game, r: Raider) {
  if (r.mark !== "padded" || r.spent || r.hp <= 0) return;
  r.spent = true;
  g.events.push({ type: "unpad", row: r.row, x: r.x });
}

/** The lane a sneaky one would slip into if it went now, or null when there is none it could: of those beside it, the one with fewer to throw. It is asked by the panel about it too. */
export function sneaksTo(g: Game, r: Raider): number | null {
  if (r.mark !== "sneaky" || r.spent) return null;
  const throwers = (row: number) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length;
  const lanes = beside(r.row).filter((row) => !isWater(g.level, row));
  return lanes.length ? lanes.reduce((a, b) => (throwers(b) < throwers(a) ? b : a)) : null;
}

/** One tick of a sneaky one, on its feet: once it is far enough along it goes, unless that would be on top of somebody. */
export function sneak(g: Game, r: Raider) {
  if (r.mark !== "sneaky" || r.spent || r.eating || r.x > SNEAK.from || r.x < SNEAK.to) return;
  const row = sneaksTo(g, r);
  if (row === null || g.birds.some((b) => b.row === row && Math.abs(r.x - (b.col + 0.5)) < 0.9)) return;
  g.events.push({ type: "sneak", row, x: r.x, from: r.row });
  r.row = row;
  r.spent = true;
}

// ---- The bounty ----

const COBS = 2;
/** What a marked raider is worth, in corn. */
export const bountyOf = (g: Game) => COBS * cobValue(g);

/** It has been seen off, and the corn falls where it was. It is corn like any other from there on, to be picked up or taken by a magpie. */
export function dropBounty(g: Game, r: Raider) {
  const x = Math.max(0.6, Math.min(colsOf(g.level) - 0.6, r.x + 0.3));
  for (let i = 0; i < COBS; i++) dropCorn(g, x + (i - (COBS - 1) / 2) * 0.42, r.row + 0.3, r.row + 0.78, 0, 1.6 / HZ);
  g.marks ??= newMarks();
  g.marks.down++;
  g.events.push({ type: "bounty", row: r.row, x: r.x });
}
