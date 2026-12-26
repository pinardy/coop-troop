import type { Game, Bird, Tool, FlockId, Who } from "./types";
import { FLOCK } from "../birds/flock";
import { colsOf, isLane, isWater, sec } from "./grid";
import { isBarren, mayAt, wantsCorn } from "../nights/duo";
import type { Fire } from "../nights/harvest";
import { isLamp } from "../nights/lamp";
import { cowOn } from "../nights/cow";
import type { CartThing } from "../nights/cartway";

// What is standing or lying on a square, and whether there is room there for anyone else.

/** Whether a square is mud just now. In a storm this grows through the night. */
export const isMud = (g: Game, row: number, col: number) => g.mud.some(([r, c]) => r === row && c === col);

/** Whether a lane is under flood water just now. A pond is another thing, and always there: see `isWater`. */
export const isFlooded = (g: Game, row: number): boolean => !!g.flood?.under.includes(row);

export const birdAt = (g: Game, row: number, col: number): Bird | undefined => g.birds.find((b) => b.row === row && b.col === col);
/** Whether something of the day's is on a square that nobody can stand there with, which is a snowman. A star's mark is no such thing. See nights/fete.ts. */
export const stoodOn = (g: Game, row: number, col: number): boolean => !!g.fete?.things.some((t) => t.hp > 0 && t.row === row && t.col === col);
/** What the road has brought to a square, on the nights the henhouse is on a cart: see nights/cartway.ts. Mud and corn are kept with the rest of theirs. */
export const wayThing = (g: Game, row: number, col: number): CartThing | undefined => g.cart?.things.find((t) => t.row === row && t.col === col);
/** Whether a square is under water that has come down the road. */
export const isWet = (g: Game, row: number, col: number): boolean => wayThing(g, row, col)?.kind === "pond";
/** The first hedge down a lane from where somebody stands, which is as far as she can see. */
export const hedgeFrom = (g: Game, row: number, col: number): number => (g.cart?.things ?? []).reduce((m, t) => (t.kind === "hedge" && t.row === row && t.col >= col ? Math.min(m, t.col) : m), 99);
/** Takes a wall down, or makes a hole in a hedge, for somebody who does not go round things. */
export function flattenWall(g: Game, t: CartThing) {
  const hedge = t.kind === "hedge";
  if (hedge) t.kind = "gap";
  else g.cart!.things.splice(g.cart!.things.indexOf(t), 1);
  g.events.push({ type: "cart", what: "flat", row: t.row, x: t.col + 0.5, ...(hedge && { n: 1 }) });
}
export const toolAt = (g: Game, row: number, col: number): Tool | undefined => g.kit?.out.find((t) => t.row === row && t.col === col);

/** Why somebody cannot stand on a square, or "" if she can. */
export type Barred = "" | "off" | "mud" | "water" | "rail" | "fire" | "taken" | "cow" | "fence" | "barren" | "wall" | "hedge" | "bough";
/**
 * Why no bird, or not this one, can stand on a square: off the grass, in mud, in water, in a fire, under a cow, on the rail and not in a barrow that stands still, or someone
 * is there or on her way. With a fence across the yard, `who` may only have her on their own side, and a Goldie only where there is corn.
 */
export function groundFor(g: Game, kind: FlockId, row: number, col: number, who: Who = g.who): Barred {
  const { barrow } = g;
  if (g.eggs?.some((e) => e.row === row && e.col === col)) return "taken";
  if (!isLane(g.level, row) || col < 0 || col >= colsOf(g.level)) return "off";
  if (g.duo && !mayAt(g, row, col, who)) return "fence";
  if (g.duo && wantsCorn(kind) && isBarren(g, row, col)) return "barren";
  if (isMud(g, row, col)) return "mud";
  if (isWater(g.level, row) && kind !== "puddles") return "water";
  if ((isFlooded(g, row) || isWet(g, row, col)) && kind !== "puddles" && kind !== "brolly") return "water";
  if (birdAt(g, row, col) || toolAt(g, row, col) || (g.aim && isLamp(g, row, col)) || stoodOn(g, row, col) || g.trots?.some((t) => t.bird.row === row && t.bird.col === col)) return "taken";
  if (g.visitor && cowOn(g, row, col)) return "cow";
  const way = wayThing(g, row, col)?.kind;
  // Tom can go and break a bough, and the little ones fit under it.
  if (way === "wall" || way === "hedge" || (way === "bough" && kind !== "tom" && FLOCK[kind].breed !== "chick")) return way;
  if (g.harvest && kind !== "ember" && isBurning(g, row, col)) return "fire";
  if (barrow?.col === col && (barrow.at !== barrow.to || barrow.row !== row)) return "rail";
  return "";
}

export const rolling = (g: Game) => !!g.barrow && g.barrow.at !== g.barrow.to;
/** The chicken in it. Nothing else can stand in that column. */
export const inBarrow = (g: Game): Bird | undefined => (g.barrow ? g.birds.find((b) => b.col === g.barrow!.col) : undefined);

/** Seconds a square smoulders before it burns: the warning. */
export const SMOULDER = 5;

export const isStalk = (g: Game, row: number, col: number): boolean => !!g.harvest?.stalks.some(([r, c]) => r === row && c === col);

/** Lays the tall corn flat wherever `where` says. Says whether there was any. */
export function flatten(g: Game, where: (row: number, col: number) => boolean): boolean {
  const h = g.harvest;
  if (!h?.stalks.length) return false;
  const down = h.stalks.filter(([r, c]) => where(r, c));
  if (!down.length) return false;
  h.stalks = h.stalks.filter(([r, c]) => !where(r, c));
  for (const [row, col] of down) g.events.push({ type: "cut", row, col });
  return true;
}
export const tread = (g: Game, row: number, col: number) => flatten(g, (r, c) => r === row && c === col);

export const fireAt = (g: Game, row: number, col: number): Fire | undefined => g.harvest?.fires.find((f) => f.row === row && f.col === col);
export const isBurning = (g: Game, row: number, col: number): boolean => (fireAt(g, row, col)?.t ?? -1) >= sec(SMOULDER);
