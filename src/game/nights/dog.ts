import type { Game, Level, Raider } from "../core/types";
import { ROWS, sec } from "./levels";
import { hasDifficulty } from "./difficulty";
import { USED_TO } from "../core/engine";
import { wake } from "../core/yard";
import { isBoss } from "../raiders/bosses";
import { RAIDERS } from "../raiders/raiders";
import { isStubborn } from "../raiders/marks";

// Fern, a sheepdog. She waits between the henhouse and the grass until she is sent down a lane. There she runs up to
// the nearest raider on foot and barks: it and those close behind it go back about a step, and it is kept standing
// there for a moment. Then she trots home and has to get her breath back. She hurts nobody, nobody can hurt her, she
// takes no square, and a raider minds her less each time, so a lane cannot be held with her for long.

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
}

/** Whether a night has her: those with a difficulty but the first, one long night, the endless night, the winding road and the sandbox, for one or for two. Not one with a belt, nor any yard that is dealt or timed. */
export const takesDog = (l: Level) =>
  !l.belt && (!l.given || !!l.way) && !l.versus && !l.own && !l.draft && !l.rush && l.id !== 1 && (hasDifficulty({ ...l, pair: undefined }) || !!l.leg || !!l.way || !!l.sandbox || (!!l.endless && l.id === 0));

export const newDog = (): Dog => ({ row: 2, at: 2, x: DOG.home, doing: "home", bark: 0, rest: 0, runs: 0 });

/** Whether a raider minds a dog at all: anything on foot but a boss, a stubborn one, or one that is going home already with nothing in its paws. */
export const mindsDog = (r: Raider) => r.hp > 0 && !r.flying && !r.under && !r.fled && r.kind !== "magpie" && !isBoss(r.kind) && !isStubborn(r) && !(r.fleeing && !r.haul);

/** Whoever she would go for in a lane: the nearest who minds her, if it is near enough. She has a nose, so neither fog nor snow hides anyone from her. */
export function quarry(g: Game, row: number): Raider | null {
  let best: Raider | null = null;
  for (const r of g.raiders) if (r.row === row && r.x <= DOG.reach && mindsDog(r) && (!best || r.x < best.x)) best = r;
  return best;
}

/** Why she cannot be sent down a lane, or "" when she can. */
export function whyNotDog(g: Game, row: number): "" | "over" | "off" | "out" | "rest" | "nobody" {
  const d = g.dog;
  if (!d || g.status !== "playing") return "over";
  if (!Number.isInteger(row) || row < 0 || row >= ROWS) return "off";
  if (d.doing !== "home") return "out";
  if (d.rest > 0) return "rest";
  return quarry(g, row) ? "" : "nobody";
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
  Object.assign(d, { doing: "bark", bark: DOG.barks, rest: sec(DOG.rest) });
  for (const r of g.raiders) {
    if (r.row !== d.row || !mindsDog(r) || r.x < first.x || r.x > first.x + DOG.near) continue;
    // She and a crow count as the same sort of noise: whoever is used to one is used to the other.
    wake(g, r, DOG.shove, r === first ? DOG.hold : 0, RAIDERS[r.kind].give * Math.pow(USED_TO, r.heard++));
  }
  g.events.push({ type: "bark", row: d.row, x: d.x });
}

/** One tick of her. Only called on a night that has her. */
export function dogStep(g: Game) {
  const d = g.dog!;
  if (d.doing === "home") {
    if (d.rest > 0 && --d.rest === 0) g.events.push({ type: "dogUp", row: d.row });
  } else if (d.doing === "bark") {
    if (--d.bark <= 0) d.doing = "back";
  } else if (d.doing === "back") {
    d.x = Math.max(DOG.home, d.x - DOG.trot / sec(1));
    if (d.x <= DOG.home) d.doing = "home";
  } else if (d.at !== d.row) {
    // Along the henhouse first, and then out.
    const left = d.row - d.at;
    const step = DOG.along / sec(1);
    d.at = Math.abs(left) <= step ? d.row : d.at + Math.sign(left) * step;
  } else {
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
