import type { FlockId, Game, Level, Raider } from "../core/types";
import { birdAt, groundFor, toolAt } from "../core/ground";
import { COLS } from "../core/grid";
import { place } from "../core/engine";
import { ahead, crowding, laneBy, sweeps } from "./cartway";

// What the stand-in player makes of the road: Tom under the boughs, and more to throw in the lanes with a gap in them.

const has = (l: Level, c: string) => !!l.cart?.way.some((s) => s.some((row) => row.includes(c)));
/** Whom it would sooner have along for what is on the way. */
export const forTheRoad = (l: Level): FlockId[] => [...(has(l, "b") ? ["tom" as const] : []), ...(has(l, "p") ? ["puddles" as const] : [])];

/** How near a bough is to somebody it would sweep off, in squares, when it is time to see to it. */
const SOON = 4;

/** Sends Tom out to break the bough that is nearest to doing any harm. Says whether he went. */
export function cartBot(g: Game, can: (k: FlockId) => boolean): boolean {
  if (!can("tom")) return false;
  const due = g.cart!.things.filter((t) => t.kind === "bough").map((t) => {
    // Whoever is first in its way, unless that is somebody who will stop it.
    const first = g.birds.filter((b) => b.row === t.row && b.col < t.col && (sweeps(b) || b.kind === "tom")).sort((a, b) => b.col - a.col)[0];
    return { t, gap: first && sweeps(first) ? t.col - first.col : 99 };
  }).filter(({ gap }) => gap <= SOON).sort((a, b) => a.gap - b.gap);
  for (const { t, gap } of due) for (let col = t.col; col > t.col - gap; col--) {
    // Right under it, if nobody is there already.
    if (!birdAt(g, t.row, col) && !toolAt(g, t.row, col) && place(g, "tom", t.row, col)) return true;
  }
  return false;
}

/** How many moves ahead it looks before it sets anybody down. */
const LOOKS = 4;
/** How much of the next few moves somebody would spend swimming or stuck in a square, or be swept off it. */
const bother = (g: Game, k: FlockId, row: number, col: number) => {
  let n = 0;
  for (let i = 0; i <= LOOKS; i++) {
    const what = ahead(g, row, col, i);
    if ((what === "pond" && k !== "puddles") || what === "hedge") n += 2;
    if (what === "mud") n += 1.5;
  }
  return n;
};
/** The best square in a lane for somebody who throws, from one column to another, going by what the road will bring to it, or -1. */
export function spotOnWay(g: Game, k: FlockId, row: number, from: number, to: number): number {
  let best = -1, least = Infinity;
  for (let col = from; col <= to; col++) {
    const n = groundFor(g, k, row, col) ? Infinity : bother(g, k, row, col) + (col - from) * 1.5;
    if (n < least) [best, least] = [col, n];
  }
  return best;
}
/** Whether there is enough water on its way down a lane to want a Puddles in it. */
export const soaking = (g: Game, row: number) => Array.from({ length: 11 }, (_, i) => ahead(g, row, 3, i)).filter((what) => what === "pond").length >= 3;

/** The lane a raider counts as being in: where it will be once it has been round by whatever gaps there are. */
export const bound = (g: Game, r: Raider) => (g.cart ? laneBy(g, r) : r.row);
/** What a lane is as good as dealing, when it is to be asked who wants more: next to nothing, if everybody is about to come through a gap into it, and more with a wall or two to hold them up. */
export const asks = (g: Game, row: number, power: number) => {
  const walls = Array.from({ length: COLS }, (_, i) => ahead(g, row, 2 + i, 0)).filter((what) => what === "wall").length;
  const mud = Array.from({ length: LOOKS }, (_, i) => ahead(g, row, 2, i)).filter((what) => what === "mud").length;
  return (power * (1 + walls / 3 - mud / 10)) / (0.1 + (crowding(g)[row] + crowding(g, LOOKS)[row]) / 2);
};
/** The lanes nobody on foot will be in for a while, there being no gap in them. */
export const quietLanes = (g: Game) => crowding(g).flatMap((share, row) => (share ? [] : [row]));
