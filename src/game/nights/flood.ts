import type { Bird, FlockId, Game, Level, Raider, RaiderId } from "../core/types";
import type { Doer } from "../core/doings";
import { fork, next } from "../core/rng";
import { COLS, HZ, sec } from "../core/grid";
import { modsFor } from "../core/stats";
import { isFlooded, isWet } from "../core/ground";
import { surface } from "../raiders/basics";
import { feelsCold } from "./cold";
import { seedFor } from "./plan";
import { airOf } from "./vane";

// The river, which comes up into a lane for a while and goes down again. One rule for each side of it, as in the winter.
//
// The ditch glugs, and the lane shows damp for a few seconds. Then it is under water, and nobody can be put down in it
// but the two who can stand there: Puddles, and Brolly in her wellingtons. Whoever is there already sits it out afloat
// and throws or scratches at half pace, unless there is a Brolly near enough to keep the wet off. Raiders on foot
// wade at half speed. A Shelly dug in stays down until it drains, a mole has to come up for air, and nothing burns.
//
// It goes only into the lanes the level names. Which of them comes out of a box of its own, and never from the yard's
// own luck, so a night with a river has the same raids in it as it would without.

export { isFlooded };

export interface FloodRule {
  /** The lanes it may come up into, seconds from the end of one flood to the start of the next, and how long each lasts. */
  lanes: readonly number[];
  every: number;
  lasts: number;
  /** How many lanes it takes at a time, one next to another. One if it does not say. */
  wide?: number;
}

export interface Flood {
  /** The lanes under water now, and those it is about to come up into. */
  under: number[];
  coming: number[];
  /** The lanes it was in last time, which it leaves alone the next if there are others. */
  was: number[];
  /** Ticks to whatever happens next: the warning, the water, or its going down. */
  clock: number;
  /** The box the lanes are drawn from. */
  seed: number;
}

/** Seconds of warning: time to get one more down, and no more than that. */
export const FLOOD_WARNING = 6;
/** While she is afloat, every one of this many ticks does not count towards her next go. */
const BOBBING = 2;
/** What is left of a raider's pace, up to its middle in it. Mud under the water makes it no worse. */
export const WADING = 0.5;
/** Squares each way that Brolly keeps dry, before anything that adds to it. */
export const DRY_REACH = 1;
/** Which of the things worked out from a night's seed this is. */
const RIVER = 0x726976;

/** Seconds of quiet after a flood, before the warning of the next. */
const quiet = ({ every }: FloodRule) => sec(Math.max(1, every - FLOOD_WARNING));

export const newFlood = (level: Level, seed: number): Flood => ({ under: [], coming: [], was: [], clock: quiet(level.flood!), seed: fork(seedFor(level, seed), RIVER) });

/** Whether a lane is about to be under water. */
export const floodComing = (g: Game, row: number): boolean => !!g.flood?.coming.includes(row);
/** Seconds until the water comes up, or until it goes down, or 0 when there is no sign of any. */
export const floodIn = (g: Game): number => (g.flood?.coming.length ? g.flood.clock / HZ : 0);
export const floodLeft = (g: Game): number => (g.flood?.under.length ? g.flood.clock / HZ : 0);

/** Where it comes up next: a lane it was not in last time, if there is one, and the nearest to that if it takes more. */
function picks(f: Flood, { lanes, wide = 1 }: FloodRule): number[] {
  const fresh = lanes.filter((row) => !f.was.includes(row));
  const from = fresh.length ? fresh : lanes;
  const first = from[Math.floor(next(f) * from.length)];
  return [...lanes].sort((a, b) => Math.abs(a - first) - Math.abs(b - first) || a - b).slice(0, wide).sort((a, b) => a - b);
}

/** Once a tick, before anybody moves. Nothing comes up before the first wave has set out. */
export function floodStep(g: Game) {
  const f = g.flood!, rule = g.level.flood!;
  // A mole cannot stay down in a lane that is under water, once it is clear of the hedge.
  if (f.under.length) for (const r of g.raiders) if (r.kind === "mole" && r.under && r.x < COLS && isFlooded(g, r.row)) surface(g, r);
  // Rain up the valley has it up in half the time.
  if (airOf(g) === "rain" && !f.under.length && !f.coming.length && f.clock > 1) f.clock--;
  if ((!g.wave && !g.sand) || --f.clock > 0) return;
  if (f.under.length) {
    g.events.push({ type: "flood", what: "over", rows: f.under });
    Object.assign(f, { was: f.under, under: [], clock: quiet(rule) });
  } else if (f.coming.length) {
    g.events.push({ type: "flood", what: "on", rows: f.coming });
    Object.assign(f, { under: f.coming, coming: [], clock: sec(rule.lasts) });
  } else {
    f.coming = picks(f, rule);
    f.clock = sec(FLOOD_WARNING);
    g.events.push({ type: "flood", what: "coming", rows: f.coming });
  }
}

/** Has the river come into a lane, whatever it was going to do next. Out of wherever it is now, and with the same warning as ever. */
export function callFlood(g: Game, row: number) {
  const f = g.flood!;
  if (isFlooded(g, row)) return;
  if (f.under.length) {
    g.events.push({ type: "flood", what: "over", rows: f.under });
    Object.assign(f, { was: f.under, under: [] });
  }
  if (f.coming.includes(row)) return;
  if (!f.coming.length) f.clock = sec(FLOOD_WARNING);
  f.coming = [...f.coming, row].sort((a, b) => a - b);
  g.events.push({ type: "flood", what: "coming", rows: f.coming });
}

/** Lets the water out before its time: what a golden cob has Brolly do. */
export function drain(g: Game) {
  const f = g.flood;
  if (f && (f.under.length || f.coming.length)) Object.assign(f, { was: f.under.length ? f.under : f.coming, under: [], coming: [], clock: quiet(g.level.flood!) });
}

// ---- Who minds ----

/** Whether a kind of chicken can stand in it. */
export const standsInFlood = (kind: FlockId) => kind === "puddles" || kind === "brolly";
/** Whether it slows her down: those the cold does, but for the two who are at home in it. */
export const feelsFlood = (b: Pick<Bird, "kind">) => feelsCold(b) && !standsInFlood(b.kind);

/** How many squares each way a Brolly keeps dry. */
export const dryReach = (g: Game, b: Pick<Bird, "rank">) => DRY_REACH + Math.floor(modsFor(g, "brolly", b).reach);
/** The Brolly keeping whoever stands on a square dry, if there is one. */
const shelter = (g: Game, row: number, col: number): Bird | undefined => g.birds.find((b) => {
  const off = Math.max(Math.abs(b.row - row), Math.abs(b.col - col));
  return b.kind === "brolly" && b.hp > 0 && off <= dryReach(g, b);
});
export const isKeptDry = (g: Game, row: number, col: number): boolean => !!shelter(g, row, col);

/** Whether a bird is wet through just now, and so slower. */
export const isSodden = (g: Game, b: Bird): boolean => isFlooded(g, b.row) && feelsFlood(b) && !isKeptDry(g, b.row, b.col);
/** Whether this is a tick that does not count for her. */
export const bobbing = (g: Game, b: Bird) => !!g.flood?.under.length && g.tick % BOBBING === 0 && isSodden(g, b);
/** The Brolly to thank for a throw made in a flood. */
export const driedBy = (g: Game, b: Bird): Doer | undefined => (feelsFlood(b) && isFlooded(g, b.row) ? shelter(g, b.row, b.col) : undefined);

/** Those who are no slower in it: an otter and a toad swim, and Stilts has the legs for it. */
const AT_HOME: readonly RaiderId[] = ["otter", "toad", "stilts"];
/** Whether a raider is up to its middle in it, and slower: one on the wing is over it. */
export const isWading = (g: Game, r: Raider) => (isFlooded(g, r.row) || isWet(g, r.row, Math.floor(r.x))) && !r.flying && !r.under && r.x < COLS && !AT_HOME.includes(r.kind);
