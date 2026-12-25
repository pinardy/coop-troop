import type { Corn, Game, Level, Raider } from "../core/types";
import { COLS, HZ, isWater, lanesOf, sec } from "../core/grid";
import { flatten, isFlooded } from "../core/ground";
import { fork, next } from "../core/rng";
import { REYNARD, TOAD, isBig } from "../raiders/basics";
import { reel } from "../raiders/harvest";
import { FLANK, GATE_OUT, PONDERS, SPARE, COW_WARNING, STEP_OVER, cowLane, cowOut, type Cow } from "./cow";
import { seedFor } from "./plan";

// What Gladys does with herself. She comes in once or twice in a night, with a warning of which lane, and walks to where
// the grass is good. She never treads on a chicken, but stops short of her. Then she tries another lane, or goes home.
//
// She can be led: corn that is left lying near her she goes over and eats, and she stays longer for it. And Fern can have
// her out of the yard. When she comes and where she goes is drawn from a box of her own, never from the yard's luck.

/** The first wave she may come in. */
const FIRST = 2;
/** How often she comes a second time. */
const TWICE = 1 / 2;
/** Seconds into its wave she may turn up. */
const LATEST = 8;
/** Which of the things worked out from a night's seed this is. */
const HERD = 0x636f77;

/** Squares a second: at her ease, and with Fern behind her. */
const AMBLE = 0.55;
const TROT = 1.7;
/** Where along a lane she likes to stop. She has no business any nearer the henhouse than the last of these. */
const GRASS = { from: 5.6, to: 7.4, least: 2.3 };
/** Seconds she stands in the first lane she comes to, and in the next. */
const STAYS = { from: 13, to: 19, next: 11 };
/** Corn: how far she will go for it, how far her neck reaches, seconds she takes over a cob and stays longer for it, and the most of that in one visit. */
export const CUD = { far: 3.5, neck: 0.25, eats: 1, longer: 5, most: 25 };
/** The longest she is ever in one lane, in ticks. */
export const STAYS_MOST = sec(STAYS.to + CUD.most + 1);
/** How often she tries the lane beside before she goes home. */
const WANDERS = 0.6;

export function newCow(level: Level, seed: number): Cow {
  const c: Cow = {
    id: "cow", seed: fork(seedFor(level, seed), HERD), calls: 1, wave: 0, after: 0, at: "away", t: 0, row: 0, from: 0, x: GATE_OUT, to: GRASS.to, way: -1, goes: false,
    stay: 0, fill: 0, moves: 0, next: 0, bite: 0, quick: false,
  };
  if (next(c) < TWICE) c.calls = 2;
  comesNext(c, level, true);
  return c;
}

/** Works out when she comes next: once in each half of a night, and never with the last wave. */
function comesNext(c: Cow, { waves }: Level, first = false) {
  const half = Math.floor(waves / 2);
  const [from, to] = first ? [FIRST, half] : [half + 2, waves - 1];
  const [wave, late] = [next(c), next(c)];
  c.wave = c.calls > 0 && from <= to ? from + Math.floor(wave * (to - from + 1)) : 0;
  c.after = sec(late * LATEST);
}

const say = (g: Game, c: Cow, what: "coming" | "in" | "over" | "home" | "gone" | "munch") => g.events.push({ type: "cow", what, row: c.row, x: c.x });
/** On its feet, and so somebody she can be behind, or in front of. */
const afoot = (r: Raider) => !r.flying && !r.under && r.hp > 0 && r.kind !== "magpie";

/** The columns in a lane that have something on them she will not walk over. The rail is one, whoever is in the barrow. */
function blocked(g: Game, row: number): number[] {
  const at = [...g.birds, ...(g.kit?.out ?? []), ...(g.harvest?.fires ?? []), ...(g.trots ?? []).map((t) => t.bird)].filter((o) => o.row === row).map((o) => o.col);
  if (g.barrow) at.push(g.barrow.col);
  return at;
}

/** As far as she can go along a lane from where she is, one way and the other: up to a chicken, or to the heels of a raider in front of her. */
function room(g: Game, row: number, x: number): { least: number; most: number } {
  let least = GRASS.least, most = GATE_OUT;
  for (const col of blocked(g, row)) {
    if (col + 0.5 < x) least = Math.max(least, col + 1 + FLANK + SPARE);
    else most = Math.min(most, col - FLANK - SPARE);
  }
  for (const r of g.raiders) if (r.row === row && afoot(r) && r.x <= x) least = Math.max(least, r.x + 0.9 + FLANK);
  return { least, most };
}

/** Whether she could step over into a lane where she is: it is not a pond, and there is nobody she would come down on. */
function clear(g: Game, row: number, x: number): boolean {
  if (!lanesOf(g.level).includes(row) || isWater(g.level, row)) return false;
  if (blocked(g, row).some((col) => col < x + FLANK + SPARE && col + 1 > x - FLANK - SPARE)) return false;
  return !g.raiders.some((r) => r.row === row && afoot(r) && r.x < x + FLANK && r.x > x - FLANK - 0.8);
}

/** Whether it is time for her. In the sandbox she comes with each wave that is sent. */
function isDue(g: Game, c: Cow): boolean {
  if (g.sand) return g.sand.on && g.waveClock === HZ;
  return c.wave > 0 && g.wave < g.level.waves && (g.wave > c.wave || (g.wave === c.wave && g.waveClock >= c.after));
}

/** The lanes she could get into from the hedge, all of her. */
const open = (g: Game) => lanesOf(g.level).filter((row) => !isWater(g.level, row) && !isFlooded(g, row) && !blocked(g, row).some((col) => col >= GRASS.to - FLANK - 1));

/** A cob she can get to, the nearest first: in her own lane, or in one beside it that she can step over into. */
function smells(g: Game, c: Cow): { d: Corn; row: number; to: number } | null {
  let best: { d: Corn; row: number; to: number } | null = null;
  let near = Infinity;
  if (c.fill <= 0) return null;
  for (const d of g.drops) {
    const row = Math.floor(d.y);
    // What is golden shines, and popcorn gets up her nose.
    if (!d.landed || d.gold || d.pop || Math.abs(row - c.row) > 1 || Math.abs(d.x - c.x) > CUD.far + FLANK) continue;
    if (row !== c.row && !clear(g, row, c.x)) continue;
    const { least, most } = room(g, row, c.x);
    const reach = FLANK + CUD.neck;
    // Under her nose, or under the rest of her: she need only turn round.
    const to = d.x < c.x - reach ? d.x + reach : d.x > c.x + reach ? d.x - reach : c.x;
    if (to < least || to > Math.min(most, COLS - FLANK)) continue;
    const far = Math.abs(to - c.x) + Math.abs(row - c.row) * 1.5;
    if (far < near) {
      near = far;
      best = { d, row, to };
    }
  }
  return best;
}

/** Walks towards a place, as far as there is room. Says whether she has got as far as she is going. */
function walk(g: Game, c: Cow, to: number, pace = AMBLE): boolean {
  const { least, most } = room(g, c.row, c.x);
  const step = pace / HZ;
  const goal = to < c.x ? Math.min(c.x, Math.max(to, least)) : Math.max(c.x, Math.min(to, most));
  if (Math.abs(goal - c.x) <= step) {
    c.x = goal;
    return true;
  }
  c.goes = true;
  c.way = goal < c.x ? -1 : 1;
  c.x += c.way * step;
  return false;
}

function stepOver(g: Game, c: Cow, row: number) {
  Object.assign(c, { at: "over", t: 0, from: c.row, row, bite: 0 });
  say(g, c, "over");
}

/** What she will do when she has had enough of this lane: try one beside it, or go home. */
function ponders(g: Game, c: Cow): 1 | -1 | 0 {
  if (c.moves <= 0) return 0;
  const up = next(c) < 0.5 ? -1 : 1;
  return [up, -up].find((by) => clear(g, c.row + by, c.x)) as 1 | -1 | undefined ?? 0;
}

function grazes(g: Game, c: Cow) {
  const cob = smells(g, c);
  if (cob) {
    if (cob.row !== c.row) return stepOver(g, c, cob.row);
    if (!walk(g, c, cob.to)) return;
    c.way = cob.d.x < c.x ? -1 : 1;
    if (++c.bite < sec(CUD.eats)) return;
    g.drops.splice(g.drops.indexOf(cob.d), 1);
    const longer = Math.min(c.fill, sec(CUD.longer));
    c.fill -= longer;
    c.stay += longer;
    c.bite = 0;
    say(g, c, "munch");
    return;
  }
  c.bite = 0;
  c.stay--;
  if (c.stay === PONDERS) c.next = ponders(g, c);
  if (c.stay > 0) return;
  if (c.next && clear(g, c.row + c.next, c.x)) {
    c.moves--;
    return stepOver(g, c, c.row + c.next);
  }
  Object.assign(c, { at: "home", t: 0 });
  say(g, c, "home");
}

/** One tick of her. Only called on a night she comes to. */
export function cowStep(g: Game, c: Cow) {
  c.t = Math.min(c.t + 1, sec(999));
  c.goes = false;
  // Tall corn goes down under her, for as much of it as she has come to.
  if (g.harvest && c.at !== "away" && c.at !== "coming" && c.at !== "over") flatten(g, (row, col) => row === c.row && col < c.x + FLANK && col + 1 > c.x - FLANK);
  switch (c.at) {
    case "away": {
      if (!isDue(g, c)) return;
      const lanes = open(g);
      if (!lanes.length) return;
      Object.assign(c, { at: "coming", t: 0, row: lanes[Math.floor(next(c) * lanes.length)] });
      return say(g, c, "coming");
    }
    case "coming":
      if (c.t < sec(COW_WARNING)) return;
      Object.assign(c, {
        at: "in", t: 0, from: c.row, x: GATE_OUT, way: -1, quick: false, bite: 0, next: 0, moves: next(c) < WANDERS ? 1 : 0, fill: sec(CUD.most),
        to: GRASS.from + next(c) * (GRASS.to - GRASS.from), stay: sec(STAYS.from + next(c) * (STAYS.to - STAYS.from)),
      });
      return say(g, c, "in");
    case "in":
      if (walk(g, c, c.to) && c.x < COLS) Object.assign(c, { at: "grazing", t: 0 });
      return;
    case "grazing":
      return grazes(g, c);
    case "over":
      if (c.t < STEP_OVER) return;
      Object.assign(c, { at: "grazing", t: 0, from: c.row, stay: Math.max(c.stay, sec(STAYS.next)) });
      return;
    case "home":
      // Hemmed in, she waits for somebody to get out of her way.
      if (!walk(g, c, GATE_OUT, c.quick ? TROT : AMBLE) || c.x < GATE_OUT) return;
      Object.assign(c, { at: "away", t: 0, calls: Math.max(0, c.calls - 1) });
      comesNext(c, g.level);
      return say(g, c, "gone");
  }
}

/** One that was running, dashing or hopping has come up against her. It has the worst of it. */
function bump(g: Game, c: Cow, r: Raider) {
  r.landAt = null;
  if (r.kind === "tusker") reel(g, r, "cow");
  else if (r.kind === "toad") r.shift = sec(TOAD.rest);
  else r.daze = Math.max(r.daze, sec(REYNARD.bump));
  c.stay = Math.min(c.stay, PONDERS + 1);
  g.events.push({ type: "cow", what: "bump", row: r.row, x: r.x });
}

/** Whatever has moved a raider on foot from `was`, it has not moved it past her: not from behind, nor from in front. */
export function holdBack(g: Game, r: Raider, was: number) {
  const c = cowOut(g);
  if (!c || !afoot(r) || cowLane(c) !== r.row) return;
  const back = c.x + FLANK, front = c.x - FLANK - 0.6;
  if (was > c.x && r.x < was && r.x < back) {
    r.x = Math.min(was, back);
    if (r.landAt !== null) bump(g, c, r);
  } else if (was <= c.x && r.x > was && r.x > front) {
    r.x = Math.max(was, front);
    // She does not care to be leant on by anything that size.
    if (isBig(r)) c.stay = Math.min(c.stay, PONDERS + 1);
  }
}
