import type { ActId, Bird, Game, MarkId, RaiderId, Wave } from "./types";
import { isBoss } from "../raiders/basics";
import { NOWHERE, colsOf, fogFrom, rowsOf } from "./grid";
import { MARK_ORDER } from "../raiders/marks";
import { ACT_ORDER } from "../raiders/acts";
import { RAIDER_ORDER } from "../raiders/raiders";
import { lampLight } from "../nights/lamp";
import { CARRY, isMoonlit, windOf } from "../nights/weather";
import { fogOf } from "../nights/vane";
import { hedgeFrom } from "./ground";
import { overWall } from "../nights/duo";
import { CLOSE, CLEAR_TICKS } from "./numbers";

// What the throwers can see, and what lifts the fog: a crow, for a few seconds, and Dot's lantern
// for as long as she stands there.

/** The furthest a chicken will throw at a raider, which is a little way past the grass. */
const THROW_TO = 9.45;
const throwTo = (g: Game) => (g.level.ends ? colsOf(g.level) + 0.45 : THROW_TO);

/** How far into the fog Rusty can hear a raider, in squares. */
const EARSHOT = 1.5;
/** A crow that carries this far into the fog does enough by itself. */
const FAR_ENOUGH = 1;

/** Whether there is the light of a lantern down a lane, or of a clear moon down all of them. */
export const lantern = (g: Game, row: number) => isMoonlit(g) || dotLights(g, row);
/** Whether a Dot has the light down a lane. */
export const dotLights = (g: Game, row: number) => g.birds.some((b) => b.kind === "dot" && Math.abs(b.row - row) <= (b.rank === 2 ? 1 : 0));

/** The first column lost in the fog in this lane just now, or a number past the end of it when the lane is clear. */
export function fogAt(g: Game, row: number): number {
  const from = fogOf(g);
  if (from >= NOWHERE || g.clear[row] > 0) return NOWHERE;
  if (lantern(g, row)) return NOWHERE;
  return g.aim?.kind === "lantern" ? lampLight(g.aim, row, from) : from;
}

/**
 * How far along lane `row` a bird in column `col` can throw at anything, which is not as far against the wind, or over a tall fence.
 * `lit` is for asking about a lane as if it had a lantern, and `over` for what goes over a hedge.
 */
export const seesTo = (g: Game, row: number, col: number, lit = false, over = false): number =>
  Math.min(throwTo(g), g.cart && !over ? hedgeFrom(g, row, col) + 0.4 : THROW_TO,
    windOf(g) < 0 ? col + 0.5 + CARRY : THROW_TO, g.duo ? overWall(g, row, col) : THROW_TO, Math.max(lit ? NOWHERE : fogAt(g, row), col + 0.5 + CLOSE));

/** Whether a bird in column `col` who throws behind her sees that far back. The wind that is against her is the one the rest have at their backs. */
export const seesBehind = (g: Game, row: number, col: number, x: number): boolean =>
  (windOf(g) <= 0 || x >= col + 0.5 - CARRY) && (x <= fogAt(g, row) || x >= col + 0.5 - CLOSE);

/**
 * Whether Rusty should crow at the fog, with nobody in his reach. Out in front his crow carries into it, and it is
 * better kept for shoving. From further back it does not, so there he crows when someone is just inside it.
 */
export function hearsFog(g: Game, b: Bird, reachesTo: number): boolean {
  const from = fogFrom(g.level);
  if (from >= NOWHERE || reachesTo >= from + FAR_ENOUGH) return false;
  return g.raiders.some((r) => !r.under && r.kind !== "magpie" && Math.abs(r.row - b.row) <= 1 && r.x > fogAt(g, r.row) && r.x <= from + EARSHOT);
}

/** Blows the fog off the lanes a crow covers. Nothing happens on a night without any. */
export function blowClear(g: Game, row: number) {
  if (fogOf(g) >= NOWHERE) return;
  const rows = [row - 1, row, row + 1].filter((r) => r >= 0 && r < rowsOf(g.level));
  for (const r of rows) g.clear[r] = CLEAR_TICKS;
  g.events.push({ type: "clear", rows });
}

/** One tick of fog drifting back. */
export function sightStep(g: Game) {
  for (let row = 0; row < g.clear.length; row++) if (g.clear[row] > 0) g.clear[row]--;
}

/**
 * Who is in a wave, and how many of each: a boss first, then the rest in the order they are met. One with a mark is apart
 * from the others of its kind, and comes after them, and so is one of a pair, who is there for both.
 */
export function whoComes(w: Wave): { kind: RaiderId; n: number; mark?: MarkId; act?: ActId }[] {
  const of = (kind: RaiderId, mark?: MarkId, act?: ActId) =>
    ({ kind, n: w.spawns.filter((s) => s.kind === kind && s.mark === mark && s.act === act).length, ...(mark && { mark }), ...(act && { act }) });
  const out = RAIDER_ORDER.flatMap((kind) => [of(kind), ...MARK_ORDER.map((mark) => of(kind, mark)), ...ACT_ORDER.map((act) => of(kind, undefined, act))]).filter((o) => o.n > 0);
  return [...out.filter((o) => isBoss(o.kind)), ...out.filter((o) => !isBoss(o.kind))];
}
