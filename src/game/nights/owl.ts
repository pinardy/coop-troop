import type { Game, Level, Raider } from "../core/types";
import { isWater, lanesOf, sec } from "../core/grid";
import { fork, next } from "../core/rng";
import { RAIDERS } from "../raiders/raiders";
import { isBig, isStubborn } from "../raiders/basics";
import { seedFor } from "./plan";

// Mrs Tidmarsh, a barn owl. There is a post in the grass she has her eye on, and anyone can see which from the start. She will
// not sit where there are chickens: not with one on that square, nor on any of the four beside it. Left in peace she
// settles, and every so often she takes one raider off the grass, a small or a middling one. Nobody gets anything for
// it, since it was only her supper. A chicken put too near sends her off, and so does a boss, and later she tries again.
//
// Which post, and how long she sits between suppers, is drawn from a box of her own, never from the yard's luck.

export const OWL = "Mrs Tidmarsh";

/** The first wave she comes with. */
const FIRST = 2;
/** Where a post may be: lanes in from either edge, and well out along them, where room costs something. */
const POSTS = { rows: [1, 2, 3], from: 6, to: 7 };
/** Seconds it has to be quiet round the post before she comes, at first and once she has been put off, and that she takes to settle. */
const QUIET = { first: 3, again: 14 };
export const SETTLES = sec(1.4);
/** Seconds she sits between one supper and the next, and from settling to the first. */
const SITS = { from: 25, to: 33, first: 8 };
/** Ticks to get to a raider, and to be back on her post after. */
export const STOOPS = sec(0.8);
export const BACK = sec(1.4);
/** The heaviest she can carry, by what health its kind starts with, and how far on to the grass it must have come. */
const HEAVY = 330;
const SEEN = 8.6;
/** Which of the things worked out from a night's seed this is. */
const POST = 0x6f776c;

export type OwlNews = "in" | "near" | "big" | "stoop" | "take" | "miss";

export interface Owl {
  id: "owl";
  /** The box all of it is drawn from. */
  seed: number;
  /** The square her post is on. */
  row: number;
  col: number;
  /** Not here, on her way down on to the post, sitting on it, after somebody, or on her way back up. */
  at: "away" | "in" | "up" | "stoop" | "back";
  /** Ticks of that so far, or while she is away, ticks it has been quiet. */
  t: number;
  /** Ticks before she is hungry, and seconds of quiet she wants before she comes. */
  cd: number;
  wants: number;
  /** Whoever she is after, or 0, and where she came up to it. */
  prey: number;
  x: number;
  y: number;
  /** Raiders she has had tonight. */
  had: number;
}

/** The squares a post may be on: grass, and nothing that is there for something else. */
function posts(level: Level): [number, number][] {
  const { mud = [], barrow, stalks = [] } = level.terrain ?? {};
  const lanes = lanesOf(level).filter((row) => POSTS.rows.includes(row) && !isWater(level, row));
  const all = lanes.flatMap((row) => Array.from({ length: POSTS.to - POSTS.from + 1 }, (_, i): [number, number] => [row, POSTS.from + i]));
  return all.filter(([row, col]) => col !== barrow && ![...mud, ...stalks].some(([r, c]) => r === row && c === col));
}
/** Whether a night has a post at all. */
export const hasPost = (level: Level) => posts(level).length > 0;
/** Whether it may be on this square. */
export const hasPostOn = (level: Level, row: number, col: number) => posts(level).some(([r, c]) => r === row && c === col);

export function newOwl(level: Level, seed: number): Owl {
  const o: Owl = { id: "owl", seed: fork(seedFor(level, seed), POST), row: 0, col: 0, at: "away", t: 0, cd: 0, wants: QUIET.first, prey: 0, x: 0, y: 0, had: 0 };
  const all = posts(level);
  [o.row, o.col] = all[Math.floor(next(o) * all.length)];
  return o;
}

export const owlOf = (g: Game): Owl | undefined => (g.visitor?.id === "owl" ? g.visitor : undefined);
/** Whether she is about the place, and not only her post. */
export const owlHere = (o: Owl) => o.at !== "away";

/** The squares that have to be free for her: her post's, and the four beside it. */
export const owlRoom = (o: { row: number; col: number }): [number, number][] => [[o.row, o.col], [o.row - 1, o.col], [o.row + 1, o.col], [o.row, o.col - 1], [o.row, o.col + 1]];

/** Whatever is standing too near her post: chickens, and tools as well. */
export const tooNear = (g: Game, o: Owl): { row: number; col: number }[] =>
  [...g.birds, ...(g.kit?.out ?? [])].filter((b) => Math.abs(b.row - o.row) + Math.abs(b.col - o.col) <= 1);

/** Somebody on the grass who is too big for her to sit through. */
export const bigOne = (g: Game) => g.raiders.some((r) => isBig(r) && r.hp > 0 && r.x < 9);

/** Whether she could carry a raider off, and would: on foot, small or middling, and nothing about it that is somebody else's business. */
export const isSupper = (r: Raider) =>
  r.hp > 0 && !r.fled && !r.flying && !r.under && !r.fleeing && r.landAt === null && r.x < SEEN && r.x > 0 && !isBig(r) && !isStubborn(r) && !r.gold && !r.mark && !r.haul && !r.armor
    && r.kind !== "magpie" && r.kind !== "slink" && RAIDERS[r.kind].hp <= HEAVY;

/** The one furthest along, which is the easiest to see from up there. */
function supper(g: Game): Raider | null {
  let best: Raider | null = null;
  for (const r of g.raiders) if (isSupper(r) && (!best || r.x < best.x)) best = r;
  return best;
}

const say = (g: Game, o: Owl, what: OwlNews, at?: Raider) => g.events.push({ type: "owl", what, row: at?.row ?? o.row, x: at?.x ?? o.col + 0.5 });

/** One tick of her. Only called on a night she has a post. */
export function owlStep(g: Game, o: Owl) {
  if (o.at === "away") {
    // In the sandbox there is no wave to wait for.
    if ((!g.sand && g.wave < FIRST) || bigOne(g) || tooNear(g, o).length) {
      o.t = 0;
      return;
    }
    if (++o.t < sec(o.wants)) return;
    Object.assign(o, { at: "in", t: 0 });
    return say(g, o, "in");
  }
  o.t = Math.min(o.t + 1, sec(999));
  if (o.at === "in" || o.at === "up") {
    const near = tooNear(g, o).length > 0;
    if (near || bigOne(g)) {
      Object.assign(o, { at: "away", t: 0, wants: QUIET.again, prey: 0 });
      return say(g, o, near ? "near" : "big");
    }
  }
  if (o.at === "in") {
    if (o.t >= SETTLES) Object.assign(o, { at: "up", t: 0, cd: sec(SITS.first) });
  } else if (o.at === "up") {
    if (o.cd > 0) o.cd--;
    const r = o.cd > 0 ? null : supper(g);
    if (!r) return;
    Object.assign(o, { at: "stoop", t: 0, prey: r.id, x: r.x, y: r.row });
    say(g, o, "stoop", r);
  } else if (o.at === "stoop") {
    const r = g.raiders.find((r) => r.id === o.prey);
    if (r) Object.assign(o, { x: r.x, y: r.row });
    if (o.t < STOOPS) return;
    const got = !!r && isSupper(r);
    if (got) {
      // Gone, and seen off by nobody: see `sweep` in engine.ts.
      r.fled = true;
      o.had++;
      say(g, o, "take", r);
    } else say(g, o, "miss");
    // With nothing to show for it she is still hungry.
    Object.assign(o, { at: "back", t: 0, prey: got ? o.prey : 0, cd: got ? sec(SITS.from + next(o) * (SITS.to - SITS.from)) : sec(3) });
  } else if (o.t >= BACK) Object.assign(o, { at: "up", t: 0, prey: 0 });
}
