import type { Bird, Game, Level, Raider } from "../core/types";
import type { Doer } from "../core/doings";
import { COLS, HZ, isPond } from "../core/grid";
import { RAIDERS } from "../raiders/raiders";
import { THROWS } from "../core/numbers";
import { airOf } from "./vane";

// Winter nights: ice on the grass, ponds that have frozen over, and cold snaps. One rule for each, so that a
// player can learn it by watching it happen once.
//
// Ice: a raider on foot that steps on to it from firm ground slides one square, faster than it walks and past anyone
// standing there. One that is shoved back over it slides a square further, though it finds its feet: half as far each time. A frozen pond is ice from end to end.
// Cold: while a snap is on, a chicken who throws or scratches does it a third less often, unless she is warm.

const givenBy = (of: Game | Level): Level => ("level" in of ? of.level : of);

/** Whether a square is ice: one of the level's own, or any of a lane whose pond has frozen. Mud is wet, and never ice. */
export function isIce(of: Game | Level, row: number, col: number): boolean {
  const { terrain } = givenBy(of);
  if (!terrain || col < 0 || col >= COLS) return false;
  return (!!terrain.frozen && isPond(givenBy(of), row)) || !!terrain.ice?.some(([r, c]) => r === row && c === col);
}

// ---- Sliding ----

/** Squares a raider slides, one way or the other, before how much of it that raider lets through. */
export const SLIDE = 1;
/** Squares a second it slides forward at, and how much quicker than its walk that has to be, for the few who are quick already. */
export const SLIDE_PACE = 1.5;
const QUICKER = 2;
/** What is left of a slide backwards each time the same raider has one. Without this a crow or two, or heavy eggs, would hold a frozen lane for ever. */
export const FOOTING = 0.5;
/** Any less than this is not worth calling a slide. */
const LEAST = 0.05;

/** Whether it has its feet on the ground: neither in the air nor under the grass, nor a bird at all. */
const onFoot = (r: Raider) => !r.flying && !r.under && r.kind !== "magpie";

/** Called when a raider has walked from `was`: if that took it on to ice it starts to slide. */
export function slips(g: Game, r: Raider, was: number) {
  const col = Math.floor(r.x);
  if (col === Math.floor(was) || !onFoot(r) || !isIce(g, r.row, col) || isIce(g, r.row, Math.floor(was))) return;
  r.slip = SLIDE * RAIDERS[r.kind].give;
  g.events.push({ type: "slide", row: r.row, x: r.x, back: false });
}

/** One tick of a raider sliding towards the henhouse. Until it is done it neither walks nor bites. Returns whether it was. `stuck` is as for walking: honey holds even here. */
export function slides(r: Raider, stuck: number): boolean {
  if (!r.slip) return false;
  const d = Math.min(r.slip, (Math.max(SLIDE_PACE, RAIDERS[r.kind].speed * QUICKER) * stuck) / HZ);
  r.slip -= d;
  r.x -= d;
  r.eating = false;
  r.windup = 0;
  if (r.slip < 1e-6) delete r.slip;
  return true;
}

/** Called on each tick of a raider being shoved, and when a heavy egg knocks one: whatever slide it was in comes to nothing, and the first ice under it sends it on back, once for each shove. */
export function skids(g: Game, r: Raider) {
  delete r.slip;
  if (r.skid || !onFoot(r) || !isIce(g, r.row, Math.floor(r.x))) return;
  const far = SLIDE * RAIDERS[r.kind].give * Math.pow(FOOTING, r.slid ?? 0);
  if (far < LEAST) return;
  r.skid = true;
  r.slid = (r.slid ?? 0) + 1;
  r.push += far;
  g.events.push({ type: "slide", row: r.row, x: r.x, back: true });
}

// ---- Cold snaps ----

/** Seconds of warning before one. */
export const SNAP_WARNING = 5;
/** While it is cold, every one of this many ticks does not count towards her next go. */
const NUMB = 3;

/** How far into the turn of a mild spell and a snap it is, in ticks, and how long the mild part is. It goes by the clock alone, so there is nothing about it to keep. */
function turn(g: Game) {
  const { every, lasts } = g.level.cold!;
  const mild = every * HZ;
  return { at: g.tick % (mild + lasts * HZ), mild, lasts: lasts * HZ };
}

/** Ticks left of any cold that Boreas has called for himself, which is counted on him: see raiders/halfway.ts. */
const calledFor = (g: Game) => (g.level.halfway ? g.raiders.find((r) => r.kind === "boreas" && r.half)?.half!.on ?? 0 : 0);

/** Whether a cold snap is on. Rain is a thaw. */
export function isSnap(g: Game): boolean {
  if (!g.level.cold || airOf(g) === "rain") return false;
  if (calledFor(g) > 0) return true;
  const { at, mild } = turn(g);
  return at >= mild;
}

/** Seconds to the next cold snap, 0 while one is on, or Infinity on a night with none. */
export function snapIn(g: Game): number {
  if (!g.level.cold) return Infinity;
  const { at, mild } = turn(g);
  return Math.max(0, mild - at) / HZ;
}

/** Seconds left of the snap that is on, or 0. */
export function snapLeft(g: Game): number {
  if (!isSnap(g)) return 0;
  const { at, mild, lasts } = turn(g);
  return Math.max(calledFor(g), at >= mild ? mild + lasts - at : 0) / HZ;
}

/** Whether the next one is near enough to be told of. */
export const snapComing = (g: Game) => {
  const left = snapIn(g);
  return left > 0 && left <= SNAP_WARNING;
};

/** Whether the night is a cold one at all. */
export const isCold = (level: Level) => !!level.cold;

/** Says when one is on its way, begins and is over. */
export function coldStep(g: Game) {
  if (airOf(g) === "rain") return;
  const { at, mild } = turn(g);
  if (at === mild - SNAP_WARNING * HZ) g.events.push({ type: "snap", what: "coming" });
  else if (at === mild) g.events.push({ type: "snap", what: "on" });
  else if (at === 0) g.events.push({ type: "snap", what: "over" });
}

// ---- Keeping warm ----

/** Squares each way that Ember's brazier warms and singes, before a bigger fire. */
export const EMBER_REACH = 1;
/** How far that is for this one. */
const warmthOf = (b: Pick<Bird, "rank">) => EMBER_REACH + (b.rank === 1 ? 1 : 0);

/** The Ember keeping whoever stands on a square warm, if there is one. */
const warmer = (g: Game, row: number, col: number): Bird | undefined =>
  g.birds.find((b) => b.kind === "ember" && b.hp > 0 && (!!b.blaze || Math.max(Math.abs(b.row - row), Math.abs(b.col - col)) <= warmthOf(b)));

/** Whether a square is near enough to a fire that the cold does nothing there. */
export const isWarm = (g: Game, row: number, col: number): boolean => !!warmer(g, row, col);

/** Whether the cold does anything to a kind of bird at all: those who throw, and Goldie. */
export const feelsCold = (b: Pick<Bird, "kind">) => !!THROWS[b.kind] || b.kind === "goldie";

/** Whether a bird is cold just now, and so slower. */
export const isShivering = (g: Game, b: Bird): boolean => feelsCold(b) && isSnap(g) && !isWarm(g, b.row, b.col);

/** Whether this is a tick that does not count for her. */
export const numb = (g: Game, b: Bird) => !!g.level.cold && g.tick % NUMB === 0 && isShivering(g, b);

/** The Ember to thank for a throw made in a snap. */
export const warmedBy = (g: Game, b: Bird): Doer | undefined => (isSnap(g) ? warmer(g, b.row, b.col) : undefined);
