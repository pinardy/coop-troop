import type { Game, Level, Raider, RaiderId, Shot, Spawn, Wave } from "../core/types";
import { dropCorn } from "../core/corn";
import { HZ, ROWS, colsOf, isFar, otherEnd } from "../core/grid";
import { BACK_WALL, entryOf } from "../core/numbers";
import { between, fork, next } from "../core/rng";
import { isBig } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { seedFor } from "./plan";

// Nights with a hedge at either end and the henhouse in the middle, so that they come from both sides.
//
// To the rules there is no left or right. Every lane has two ends, and each end is a lane with a number of its own (see
// `otherEnd`), where a place is measured from the henhouse out to that end's hedge, as it is on any other night. So
// whoever stands there faces the hedge, and all she can do she does there as she would anywhere. Only what draws the yard,
// and what a finger points at, turns the far end round. What is here is what goes on between the two: who comes by which,
// what goes over the roof, and who goes round.

export interface EndsRule {
  /** The wave the first of them come round the back with. All of that one do. */
  from: number;
  /** After that a raid is by one end or the other, and a big one by both. This is how likely any of the rest is to be by both as well. */
  mix?: number;
  /** Those who have had enough of one end when half their health is gone, and go round to try the other. */
  turns?: readonly RaiderId[];
  /**
   * With two holding it, an end each, nobody is to be left standing about: every raid is by both ends. This is the share
   * of one, by weight, that comes by whichever end has had the less of them so far. A big one is shared evenly.
   */
  leans?: number;
  /** What an olive has left once it has been over the roof, where that is not `OVER_ROOF`. With somebody at the other end it is to help them, and not to do without them. */
  over?: number;
}

export interface Ends {
  /** Whether anybody has come round the back yet. */
  round: boolean;
}

/** Where they come by both from the first there is nothing to be surprised at later, nor in a last stand, where the boards have said so. */
export const newEnds = (level: Level, _seed: number): Ends => ({ round: !!level.ends?.leans || !!level.stand });

// ---- Which end ----

/** Which of the things worked out from a night's seed this is. */
const SIDES = 4096;
/** Never more raids than this one after another by the same end. */
const IN_A_ROW = 2;

/** The night's raids, with everybody in them at one end or the other. Any other night's are as they were. */
export function fromBothEnds(level: Level, plan: Wave[], seed: number): Wave[] {
  const rule = level.ends;
  // A last stand has said which end everybody comes by already.
  if (!rule || level.stand) return plan;
  const box = { seed: fork(seedFor(level, seed), SIDES) };
  if (rule.leans) return leaning(plan, rule.leans, box);
  let far = true, same = 0;
  return plan.map((w, i) => {
    const n = i + 1;
    if (n < rule.from) return w;
    if (n === rule.from) return { ...w, spawns: w.spawns.map(farOff) };
    if (w.big || next(box) < (rule.mix ?? 0)) return { ...w, spawns: shared(w.spawns, box) };
    const again = same < IN_A_ROW - 1 && next(box) < 0.4;
    same = again ? same + 1 : 0;
    if (!again) far = !far;
    return far ? { ...w, spawns: w.spawns.map(farOff) } : w;
  });
}

const farOff = (s: Spawn): Spawn => ({ ...s, row: otherEnd(s.row) });
/** One by this end and one by that, so that neither is ever let off, though which goes first is anybody's guess. */
function shared(spawns: readonly Spawn[], box: { seed: number }): Spawn[] {
  const odd = next(box) < 0.5 ? 0 : 1;
  return spawns.map((s, i) => (i % 2 === odd ? s : farOff(s)));
}

const weightOf = (spawns: readonly Spawn[]) => spawns.reduce((n, s) => n + RAIDERS[s.kind].weight, 0);
/** Every raid by both ends, and more of it by the one that has got off lighter until then: so they take it by turns, and come out about even. */
function leaning(plan: readonly Wave[], leans: number, box: { seed: number }): Wave[] {
  // Which has the first of it is anybody's guess.
  const had = next(box) < 0.5 ? [0, 0.01] : [0.01, 0];
  return plan.map((w) => {
    const more = had[1] < had[0], all = weightOf(w.spawns) * (w.big ? 0.5 : leans);
    let given = 0, seen = 0;
    const spawns = w.spawns.map((s) => {
      const { weight } = RAIDERS[s.kind];
      seen += weight;
      // Whoever is next goes where that end's share has fallen behind, so that both have somebody early on and somebody late.
      const there = given + weight / 2 <= (seen / weightOf(w.spawns)) * all;
      if (there) given += weight;
      const far = there === more;
      had[far ? 1 : 0] += weight;
      return far ? farOff(s) : s;
    });
    return { ...w, spawns };
  });
}

/** How many of a raid come by each end: ours is the one the night begins with, on the right. */
export function byEnd(w: Pick<Wave, "spawns">): { near: number; far: number } {
  const far = w.spawns.filter((s) => isFar(s.row)).length;
  return { near: w.spawns.length - far, far };
}

// ---- Once a tick ----

/** After the waves have been seen to: the first time anybody has come round the back. */
export function endsStep(g: Game) {
  if (g.ends!.round || g.wave < g.level.ends!.from) return;
  g.ends!.round = true;
  g.events.push({ type: "bothEnds" });
}

/** Corn falls at either end, as much at one as at the other. */
export function skyHere(g: Game) {
  const top = next(g) < 0.5 ? 0 : otherEnd(0);
  dropCorn(g, between(g, 0.7, colsOf(g.level) - 0.7), top - 1.1, top + between(g, 0.7, ROWS - 0.5), 0, 1.25 / HZ);
}

// ---- Over the roof ----

/** What an olive has left once it has been over the roof. */
export const OVER_ROOF = 0.4;

/** Something thrown back over the henhouse comes down at the other end of the lane, going the other way. Says whether it did. */
export function overRoof(g: Game, s: Shot): boolean {
  if (!g.ends || !s.back) return false;
  s.row = otherEnd(s.row);
  s.x = 2 * BACK_WALL - s.x;
  s.dmg *= g.level.ends!.over ?? OVER_ROOF;
  delete s.back;
  s.over = true;
  return true;
}

// ---- Round the outside ----

/** Squares a second, and how far past the hedge they have gone by the time they are half way. */
const ROUND = { run: 1.7, out: 2.6 };

/** Whoever has had enough of one end goes round to the other, once. Says whether it is on its way, when it does nothing else. */
export function goesRound(g: Game, r: Raider): boolean {
  if (!r.round) {
    if (!g.ends!.round || !g.level.ends!.turns?.includes(r.kind) || r.hp <= 0 || r.hp > r.maxHp / 2 || r.x < 0 || r.under || r.flying || isBig(r)) return false;
    // It gives up whatever it was at, and nothing that was on its feet stays there.
    Object.assign(r, { round: "going", fleeing: true, eating: false, slow: 0, thick: 0, push: 0, daze: 0 });
    g.events.push({ type: "goesRound", row: r.row, x: r.x, kind: r.kind });
  }
  if (r.round !== "going") return false;
  const step = ROUND.run / HZ;
  r.stride += step * 14;
  const hedge = entryOf(g.level);
  if (r.fleeing) {
    r.x += step;
    if (r.x < hedge + ROUND.out) return true;
    r.row = otherEnd(r.row);
    r.fleeing = false;
    return true;
  }
  r.x -= step;
  if (r.x <= hedge) Object.assign(r, { round: "been", push: 0, daze: 0 });
  return true;
}
