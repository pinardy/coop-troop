import type { Bird, Game, Who } from "../core/types";
import { mayAt } from "../nights/duo";
import { colsOf, isFar, lanesOf, sec } from "../core/grid";
import { BACK_WALL } from "../core/numbers";
import { credit, spoil } from "../core/doings";
import { birdAt, groundFor, tread } from "../core/ground";
import { refundOf } from "../core/stats";
import { isStill } from "../puzzles/stand";
import { hasSecond } from "./upgrades";

// Fidget is the one who can be moved. She trots to any empty square, and wants a rest before she goes again.
//
// While she is on her way she is in no square at all: she is taken out of `Game.birds` and kept in `Game.trots`, as a
// raccoon keeps what it has hold of. Nothing can bite her, mend her or roll over her, and nothing need be told so. The
// square she is bound for is kept for her (see `groundFor`), and if it is no longer fit to stand on when she gets
// there she takes the nearest that is.

/** A Fidget on her way. She has the square she is bound for on her already; this is the one she left, and how far along she is. */
export interface Trot {
  bird: Bird;
  row: number;
  col: number;
  t: number;
  dur: number;
}

/** Seconds she rests before she can be sent again, and with good shoes. */
export const TROT_REST = 12;
export const GOOD_SHOES = 8;
/** What is left of that with the second promotion. */
const HOT_FOOT = 0.5;
/** Seconds it takes her to get up, and squares she covers in one after that. */
const UP = 0.3;
const PACE = 3.5;
/** Seconds after she gets there before she throws. */
const BREATH = 0.3;

/** How long she rests, in ticks. */
export const trotRest = (g: Game, b: Bird) => sec((hasSecond(g, "fidget") ? GOOD_SHOES : TROT_REST) * (b.rank === 2 ? HOT_FOOT : 1));
/** How long it takes from one square to another, in ticks. */
export const trotTime = (row: number, col: number, toRow: number, toCol: number) =>
  sec(UP + (isFar(row) === isFar(toRow) ? Math.hypot(toRow - row, toCol - col) : inside(col) + inside(toCol)) / PACE);
/** Squares from one to the middle of the henhouse, which is how she gets from one end of the yard to the other: see ends.ts. */
const inside = (col: number) => col + 0.5 - BACK_WALL;

/** Why she cannot be sent anywhere just now, or "" when she can. */
export function whyNotGo(g: Game, b: Bird): "" | "over" | "none" | "still" | "rail" | "busy" | "wait" {
  if (g.status !== "playing" || b.hp <= 0 || g.nests) return "over";
  if (b.kind !== "fidget" || !mayAt(g, b.row, b.col)) return "none";
  // Nothing moves in a last stand until Go is pressed.
  if (isStill(g)) return "still";
  // Out of the wheelbarrow she would leave nobody for the rail.
  if (g.barrow?.col === b.col) return "rail";
  if (b.fury > 0 || b.proof > 0) return "busy";
  return b.legs ? "wait" : "";
}

/** Why she cannot stop on a square, or "" when she can. She keeps off the rail altogether, and on `who`'s side of any fence. */
export const whyNotStop = (g: Game, row: number, col: number, who?: Who) => (g.barrow?.col === col ? "rail" : groundFor(g, "fidget", row, col, who));

/** Sends the Fidget on one square to another. */
export function trot(g: Game, row: number, col: number, toRow: number, toCol: number): boolean {
  const b = birdAt(g, row, col);
  if (!b || whyNotGo(g, b) || whyNotStop(g, toRow, toCol)) return false;
  // She could be put down, sent about all night for nothing and taken back.
  spoil(g, b.id);
  g.birds.splice(g.birds.indexOf(b), 1);
  b.row = toRow;
  b.col = toCol;
  (g.trots ??= []).push({ bird: b, row, col, t: 0, dur: trotTime(row, col, toRow, toCol) });
  g.events.push({ type: "trot", row, col });
  return true;
}

/** The free square nearest to one that is no good any more. */
function nearest(g: Game, row: number, col: number, who?: Who): [row: number, col: number] | null {
  let best: [number, number] | null = null;
  const far = ([r, c]: [number, number]) => Math.hypot(r - row, c - col);
  for (const r of lanesOf(g.level)) for (let c = 0; c < colsOf(g.level); c++) if (!whyNotStop(g, r, c, who) && (!best || far([r, c]) < far(best))) best = [r, c];
  return best;
}

/** She is there. */
function stop(g: Game, b: Bird) {
  const who = g.duo ? b.by : undefined;
  const to = whyNotStop(g, b.row, b.col, who) ? nearest(g, b.row, b.col, who) : [b.row, b.col];
  if (!to) {
    // There is not a square left in the yard for her, so she goes home, as she would if she had been sent.
    const back = refundOf(b, g);
    if (g.mate && b.by !== g.who) g.mate.corn += back;
    else g.corn += back;
    g.tally.refund += back;
    g.events.push({ type: "shoo", row: b.row, col: b.col, back });
    return;
  }
  [b.row, b.col] = to;
  b.cd = sec(BREATH);
  b.act = 999;
  // On a night with a fence anybody may be in the air, having been handed over it: see together/fence.ts.
  if (b.kind === "fidget") b.legs = trotRest(g, b);
  g.birds.push(b);
  tread(g, b.row, b.col);
  if (b.kind === "fidget") credit(g, b, "helped");
  g.events.push({ type: "trotted", row: b.row, col: b.col });
}

/** One tick of everybody who is on her way somewhere. */
export function trotStep(g: Game) {
  for (const t of [...g.trots!]) {
    t.bird.age++;
    if (++t.t < t.dur) continue;
    // Her claim to the square goes first, or she would find it taken.
    g.trots!.splice(g.trots!.indexOf(t), 1);
    stop(g, t.bird);
  }
}

/** Where she is on the way, in squares, and how far along that is, for whoever draws her. */
export function trotAt({ bird, row, col, t, dur }: Trot): { row: number; col: number; k: number } {
  const k = Math.min(1, t / dur);
  // She gets going and pulls up again.
  const s = k * k * (3 - 2 * k);
  if (isFar(row) !== isFar(bird.row)) {
    // In at the pop-hole of the lane she was in, and out at that of the one she wants.
    const gone = s * (inside(col) + inside(bird.col)) - inside(col);
    return gone < 0 ? { row, col: -gone + BACK_WALL - 0.5, k } : { row: bird.row, col: gone + BACK_WALL - 0.5, k };
  }
  return { row: row + (bird.row - row) * s, col: col + (bird.col - col) * s, k };
}
