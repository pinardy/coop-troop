import type { Bird, Game, Level } from "../core/types";
import type { Doer } from "../core/doings";
import { COLS, HZ, isWater, sec } from "../core/grid";
import { isFlooded } from "../core/ground";
import { modsFor } from "../core/stats";
import { feelsCold } from "./cold";
import { isOvercast } from "./vane";

// The heat of the summer, and the shade there is from it. One rule for each side of it, as in the winter and the spring.
//
// The barn is behind the henhouse, and its shade lies over the squares nearest to that. It creeps as the night goes on:
// so far at the first wave, so far at the last, and a square at a time in between. A tree gives a square or two of its own.
// A chicken who throws or scratches can stand the sun for a while. Then she wilts, and is at half pace until she has been
// out of it for a few seconds. Shade does that, and so does water, a sprinkler, and Minty's lemonade. Brolly's umbrella
// keeps the sun off the square in front of her.
//
// Nobody sees any less far, nothing is hurt by it and nothing in it is down to luck, so what a square will do to somebody
// can be said before she is put there.

export interface HeatRule {
  /** How far out from the henhouse there is shade to begin with, in whole squares, and how far by the last wave. */
  from: number;
  to: number;
  /** Squares under a tree, as [row, column], which are in the shade all night. */
  trees?: readonly (readonly [number, number])[];
}

export interface Heat {
  /** How far out the barn's shade reaches now, in squares. It is a whole number but for the few seconds it takes to move. */
  shade: number;
}

/** Seconds in the sun before she wilts, and seconds out of it before somebody who has had all she can take is herself again. */
export const WILTS_AFTER = 18;
export const COOLS_IN = 4;
/** The most sun there can be in anybody, in ticks, and how much of it goes in one tick out of it. */
export const SUN_MOST = sec(WILTS_AFTER) + sec(COOLS_IN) * 2;
const COOLING = 2;
/** While she is wilting, every one of this many ticks does not count towards her next go. */
const DROOPING = 2;
/** Seconds the edge of the shade takes over a square. */
export const CREEP = 6;
/** Squares each way that Minty keeps cool, before anything that adds to it, and how far off a sprinkler can still be felt. */
export const COOL_REACH = 1;
const SPLASHES = 1;

/** How far out the shade is, or is on its way to, in wave `n` of a night, counting from 1. It is as it was at the first until that sets out. */
export function shadeIn(level: Level, n: number): number {
  const { from, to } = level.heat!;
  const k = Number.isFinite(level.waves) && level.waves > 1 ? Math.max(0, Math.min(1, (n - 1) / (level.waves - 1))) : 0;
  return Math.max(0, Math.min(COLS, Math.round(from + (to - from) * k)));
}

export const newHeat = (level: Level, _seed: number): Heat => ({ shade: shadeIn(level, 1) });

/** Which way the shade goes when the next wave sets out: 1 further out, -1 back towards the henhouse, or 0. */
export const shadeNext = (g: Game): number => (g.heat && g.wave < g.level.waves ? Math.sign(shadeIn(g.level, g.wave + 1) - shadeIn(g.level, g.wave)) : 0);

const underTree = (g: Game, row: number, col: number) => !!g.level.heat?.trees?.some(([r, c]) => r === row && c === col);

/** Whether a square is out of the sun, as every one is on a night without any. It goes by the middle of the square. `col` may be how far along somebody is. */
export const isShaded = (g: Game, row: number, col: number): boolean => !g.heat || isOvercast(g) || Math.floor(col) + 0.5 < g.heat.shade || underTree(g, row, Math.floor(col));

// ---- What keeps it off ----

/** How many squares each way a Minty keeps cool. */
export const coolReach = (g: Game, b: Pick<Bird, "rank">) => COOL_REACH + Math.floor(modsFor(g, "minty", b).reach);
/** The Minty keeping whoever stands on a square cool, if there is one. */
const pourer = (g: Game, row: number, col: number): Bird | undefined =>
  g.birds.find((b) => b.kind === "minty" && b.hp > 0 && Math.max(Math.abs(b.row - row), Math.abs(b.col - col)) <= coolReach(g, b));

/** How many squares in front of her a Brolly's umbrella throws its shade: one, and two for the big kind. */
export const brollyShade = (g: Game, b: Pick<Bird, "rank">) => 1 + Math.floor(modsFor(g, "brolly", b).reach);
const underBrolly = (g: Game, row: number, col: number) =>
  g.birds.some((b) => b.kind === "brolly" && b.hp > 0 && b.row === row && col >= b.col && col <= b.col + brollyShade(g, b));
const bySprinkler = (g: Game, row: number, col: number) =>
  !!g.kit?.out.some((t) => t.kind === "sprinkler" && t.hp > 0 && Math.max(Math.abs(t.row - row), Math.abs(t.col - col)) <= SPLASHES);

/** What keeps somebody on a square out of the heat, if anything does: the shade, an umbrella, water, a sprinkler or a glass of something. */
export function keptCool(g: Game, row: number, col: number): "shade" | "brolly" | "water" | "sprinkler" | "minty" | "" {
  if (isShaded(g, row, col)) return "shade";
  if (isWater(g.level, row) || isFlooded(g, row)) return "water";
  if (underBrolly(g, row, col)) return "brolly";
  if (bySprinkler(g, row, col)) return "sprinkler";
  return pourer(g, row, col) ? "minty" : "";
}

// ---- Who minds ----

/** Whether it slows a kind of bird down: those the cold does. Ember is used to it, and nobody else has anything to be slow at. */
export const feelsHeat = (b: Pick<Bird, "kind">) => feelsCold(b);

/** How much sun there is in her, from 0 to 1, which is when she wilts. */
export const sunIn = (b: Pick<Bird, "sun">) => Math.min(1, (b.sun ?? 0) / sec(WILTS_AFTER));
/** Whether the sun has got to somebody, who is at half pace for it. */
export const isHot = (g: Game, b: Pick<Bird, "row" | "col" | "sun">): boolean => !!g.heat && (b.sun ?? 0) >= sec(WILTS_AFTER);
/** Whether this is a tick that does not count for her. */
export const drooping = (g: Game, b: Bird) => !!g.heat && g.tick % DROOPING === 0 && isHot(g, b);
/** The Minty to thank for a throw made in the sun. */
export const cooledBy = (g: Game, b: Bird): Doer | undefined => (keptCool(g, b.row, b.col) === "minty" ? pourer(g, b.row, b.col) : undefined);

/** Once a tick, before anybody moves: the shade goes where it is going, and everybody in the sun has a little more of it in her. */
export function heatStep(g: Game) {
  const h = g.heat!;
  const to = shadeIn(g.level, Math.max(1, g.wave));
  if (h.shade !== to) {
    const by = 1 / (CREEP * HZ);
    h.shade = Math.abs(to - h.shade) <= by ? to : h.shade + Math.sign(to - h.shade) * by;
  }
  for (const b of g.birds) {
    if (!feelsHeat(b)) continue;
    const was = b.sun ?? 0;
    const now = keptCool(g, b.row, b.col) ? Math.max(0, was - COOLING) : Math.min(SUN_MOST, was + 1);
    if (now) b.sun = now;
    else delete b.sun;
    if (now === sec(WILTS_AFTER) && now > was) g.events.push({ type: "wilt", row: b.row, col: b.col });
  }
}

/** Everybody has a cold drink, and has had no sun at all: what a golden cob has Minty do. */
export function coolAll(g: Game) {
  for (const b of g.birds) delete b.sun;
}
