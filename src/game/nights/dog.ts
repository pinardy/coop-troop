import type { Game, Level, Raider } from "../core/types";
import { HZ, isFar, isLane, isWater, otherEnd, sec } from "../core/grid";
import { hasDifficulty } from "./difficulty";
import { BACK_WALL, USED_TO, throwsAhead } from "../core/numbers";
import { dropCorn } from "../core/corn";
import { wake } from "../core/yard";
import { isBig, isPreening, isStubborn } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { FLANK, cowFor, moveCow, type Cow } from "./cow";

// Fern, a sheepdog. She waits between the henhouse and the grass until she is sent down a lane. There she runs up to
// the nearest raider on foot and barks: it and those close behind it go back about a step, and it is kept standing
// there for a moment. Then she trots home and has to get her breath back. She hurts nobody, nobody can hurt her, she
// takes no square, and a raider minds her less each time, so a lane cannot be held with her for long.
// She learns three tricks as nights are held, and does one of them, picked before the night, on top of all that.

export const DOG = {
  /** Where the middle of her is when she is home, in squares from the edge of the grass, and how far up a lane she will go for somebody. */
  home: -0.27,
  reach: 5,
  /** Lanes a second along the henhouse, squares a second out along the grass, and home again. */
  along: 7,
  run: 8,
  trot: 3.2,
  /** How far in front of a nose she pulls up, and how far behind the first of them the rest still mind her, in squares. */
  stop: 0.55,
  near: 1.6,
  /** Squares they go back, and seconds the nearest then stands there. */
  shove: 0.8,
  hold: 1.2,
  /** Ticks she barks for. */
  barks: 36,
  /** Seconds before she can be sent again: after barking at somebody, and after finding there was nobody left to bark at. */
  rest: 30,
  brief: 4,
};

/** What she can be taught. */
export type TrickId = "fetch" | "guard" | "herd";
export const TRICKS: Record<TrickId, { name: string; line: string; cost: string; after: number }> = {
  fetch: { name: "Fetch", line: "She comes home with a cob each time she has barked at somebody.", cost: "She rests ten seconds longer.", after: 4 },
  guard: {
    name: "Guard",
    line: "She sees to her own lane without being sent, once somebody is nearly at the bale. Send her to an empty lane and she moves there.",
    cost: "She rests five seconds longer.", after: 6,
  },
  herd: { name: "Herd", line: "The first in the lane is sent into the one beside it, whichever has more to throw. It works once on each raider.", cost: "She does not hold it still.", after: 8 },
};
export const TRICK_ORDER: readonly TrickId[] = ["fetch", "guard", "herd"];
/** Seconds more that she rests after barking, for the trick she is doing. */
const TIRED: Record<TrickId, number> = { fetch: 10, guard: 5, herd: 0 };
/** How near the henhouse somebody has to be before she goes for them by herself. */
export const GUARDS = 1.4;
/** How near a chicken in the next lane may be to where a raider would be herded. */
const CLEAR = 0.9;
export const readTrick = (x: unknown): TrickId | null => TRICK_ORDER.find((k) => k === x) ?? null;
/** The nights she may do one on. On the winding road everybody sets out level. */
export const takesTrick = (l: Level) => takesDog(l) && !l.way;
/** Has her do a trick tonight, or none. It is for before the night begins. */
export function teachDog(g: Game, trick: TrickId | null | undefined) {
  if (!g.dog || !takesTrick(g.level)) return;
  if (trick) g.dog.trick = trick;
  else delete g.dog.trick;
}
/** How long she rests after barking, in ticks. */
export const restOf = (d: Dog) => sec(DOG.rest + (d.trick ? TIRED[d.trick] : 0));
/** Whether she is on her way home with a cob: one she has barked for, since after finding nobody she hardly rests at all. */
export const hasCob = (d: Dog) => d.trick === "fetch" && d.doing === "back" && d.rest > sec(DOG.brief);

export interface Dog {
  /** The lane she lives in, which is the one she was last sent down. */
  row: number;
  /** Where she is down the henhouse, in lanes, and along her lane, in squares. */
  at: number;
  x: number;
  doing: "home" | "out" | "bark" | "back";
  /** Ticks left of barking, and of rest. She does not rest until she is home. */
  bark: number;
  rest: number;
  /** Times she has been sent tonight. */
  runs: number;
  /** The trick she is doing tonight, if any. */
  trick?: TrickId;
}

/**
 * Whether a night has her: those with a difficulty but the first, one long night, the endless night, the winding road
 * and the sandbox, for one or for two. Not one with a belt, nor any yard that is dealt or timed.
 */
export const takesDog = (l: Level) =>
  !l.belt && (!l.given || !!l.way) && !l.versus && !l.own && !l.draft && !l.rush && l.id !== 1
    && (hasDifficulty({ ...l, pair: undefined }) || !!l.leg || !!l.week || !!l.way || !!l.sandbox || (!!l.endless && l.id === 0));

export const newDog = (): Dog => ({ row: 2, at: 2, x: DOG.home, doing: "home", bark: 0, rest: 0, runs: 0 });

/** Whether a raider minds a dog at all: anything on foot but a boss, unless it is Percival with his tail up, a stubborn one, or one that is going home already with nothing in its paws. */
export const mindsDog = (r: Raider) => r.hp > 0 && !r.flying && !r.under && !r.fled && r.kind !== "magpie" && (!isBig(r) || isPreening(r)) && !isStubborn(r) && !(r.fleeing && !r.haul);

/** Whoever she would go for in a lane: the nearest who minds her, if it is near enough. She has a nose, so neither fog nor snow hides anyone from her. */
export function quarry(g: Game, row: number): Raider | null {
  let best: Raider | null = null;
  for (const r of g.raiders) if (r.row === row && r.x <= DOG.reach && mindsDog(r) && (!best || r.x < best.x)) best = r;
  return best;
}

/** The cow, if she is who Fern would come to first in a lane. She has her out of the yard, and has no eyes for anyone behind her. */
export function cowFirst(g: Game, row: number): Cow | undefined {
  const cow = g.visitor && cowFor(g, row);
  return cow && (quarry(g, row)?.x ?? 99) > cow.x ? cow : undefined;
}

/** Why she cannot be sent down a lane, or "" when she can. */
export function whyNotDog(g: Game, row: number): "" | "over" | "off" | "out" | "rest" | "nobody" {
  const d = g.dog;
  if (!d || g.status !== "playing") return "over";
  if (!Number.isInteger(row) || !isLane(g.level, row)) return "off";
  if (d.doing !== "home") return "out";
  if (d.rest > 0) return "rest";
  // On guard she can be moved to any lane, to wait there.
  return quarry(g, row) || cowFirst(g, row) || (d.trick === "guard" && row !== d.row) ? "" : "nobody";
}

/**
 * The lane she would herd a raider into: of those beside it, the one with more to throw, and failing that one that
 * still has its bale. Null if there is none it could go to, or it has been herded before.
 */
export function herdsTo(g: Game, r: Raider): number | null {
  if (r.herded || r.haul || isBig(r)) return null;
  const good = (row: number) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length * 2 + (g.bales[row].state === "ready" ? 1 : 0);
  const lanes = [r.row - 1, r.row + 1].filter((row) => isLane(g.level, row) && !isWater(g.level, row) && !g.birds.some((b) => b.row === row && Math.abs(r.x - (b.col + 0.5)) < CLEAR));
  return lanes.length ? lanes.reduce((a, b) => (good(b) > good(a) ? b : a)) : null;
}

/** Whether she is home and has her breath back. */
export const dogReady = (g: Game) => !!g.dog && g.status === "playing" && g.dog.doing === "home" && g.dog.rest <= 0;

export function sendDog(g: Game, row: number): boolean {
  if (whyNotDog(g, row)) return false;
  Object.assign(g.dog!, { row, doing: "out", runs: g.dog!.runs + 1 });
  g.events.push({ type: "dogOff", row });
  return true;
}

function barkAt(g: Game, first: Raider) {
  const d = g.dog!;
  Object.assign(d, { doing: "bark", bark: DOG.barks, rest: restOf(d) });
  const to = d.trick === "herd" ? herdsTo(g, first) : null;
  for (const r of g.raiders) {
    if (r.row !== d.row || !mindsDog(r) || r.x < first.x || r.x > first.x + DOG.near) continue;
    // She and a crow count as the same sort of noise: whoever is used to one is used to the other.
    wake(g, r, DOG.shove, r === first && d.trick !== "herd" ? DOG.hold : 0, RAIDERS[r.kind].give * Math.pow(USED_TO, r.heard++));
  }
  g.events.push({ type: "bark", row: d.row, x: d.x });
  if (to === null) return;
  g.events.push({ type: "sneak", row: to, x: first.x, from: first.row });
  first.row = to;
  first.herded = true;
  first.eating = false;
  // Whatever slide it was in was along the other lane.
  delete first.slip;
}

/** One tick of her. Only called on a night that has her. */
export function dogStep(g: Game) {
  const d = g.dog!;
  if (d.doing === "home") {
    if (d.rest > 0 && --d.rest === 0) g.events.push({ type: "dogUp", row: d.row });
    if (d.trick === "guard" && dogReady(g) && (quarry(g, d.row)?.x ?? 99) < GUARDS) sendDog(g, d.row);
  } else if (d.doing === "bark") {
    if (--d.bark <= 0) d.doing = "back";
  } else if (d.doing === "back") {
    const cob = hasCob(d);
    d.x = Math.max(DOG.home, d.x - DOG.trot / sec(1));
    if (d.x > DOG.home) return;
    d.doing = "home";
    // She puts it down where it can be picked up like any other.
    if (cob) dropCorn(g, 0.35, d.row + 0.5, d.row + 0.78, 0.4 / HZ, -1 / HZ);
  } else if (isFar(d.row) !== isFar(d.at)) {
    // In at one pop-hole and out at the one behind it: see ends.ts.
    d.x -= DOG.run / sec(1);
    if (d.x <= BACK_WALL) Object.assign(d, { at: otherEnd(d.at), x: BACK_WALL });
  } else if (d.x < DOG.home) {
    d.x = Math.min(DOG.home, d.x + DOG.run / sec(1));
  } else if (d.at !== d.row) {
    // Along the henhouse first, and then out.
    const left = d.row - d.at;
    const step = DOG.along / sec(1);
    d.at = Math.abs(left) <= step ? d.row : d.at + Math.sign(left) * step;
  } else {
    const cow = cowFirst(g, d.row);
    if (cow) {
      const by = cow.x - FLANK - DOG.stop / 2;
      d.x = Math.max(d.x, Math.min(by, d.x + DOG.run / sec(1)));
      if (d.x < by) return;
      Object.assign(d, { doing: "bark", bark: DOG.barks, rest: restOf(d) });
      moveCow(g);
      return void g.events.push({ type: "bark", row: d.row, x: d.x });
    }
    const r = quarry(g, d.row);
    if (!r) {
      // Seen off, or gone from the lane, before she got there.
      d.doing = "back";
      d.rest = sec(DOG.brief);
      return;
    }
    d.x = Math.max(d.x, Math.min(r.x - DOG.stop, d.x + DOG.run / sec(1)));
    if (d.x >= r.x - DOG.stop) barkAt(g, r);
  }
}
