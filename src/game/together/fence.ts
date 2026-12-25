import type { Bird, Game, Level, Who } from "../core/types";
import { COLS, sec } from "../core/grid";
import { spoil } from "../core/doings";
import { birdAt, groundFor } from "../core/ground";
import { wake } from "../core/yard";
import { BELL_REST, mayAt, ownerOf, ropeTicks } from "../nights/duo";
import { trotTime } from "../birds/fidget";
import { calledBy } from "./shares";

// What goes over the fence on a night made for two, besides corn. A chicken who stands near it can be handed to the
// other player: she flutters over to whichever free square of theirs she is sent to, and is theirs from then on. With a
// new audience she is as good as new herself, and shows off for a while. Where it is the henhouse that is between them
// she goes through that instead, from anywhere to anywhere, and it is longer before the next can. And on a night with a
// bell there are two ropes to it. One does nothing. Both at once and every raider in the yard sits down.

/** How near the other side she has to be to get over, in squares, along the fence or across it. */
export const FLUTTER = 2;
/** Seconds before the same player can hand over another. */
export const PASS_REST = 5;
/** And through the henhouse, which anybody can go by and not only those who stand near it. */
export const HOUSE_REST = 10;
export const passRest = (level: Level) => (level.duo?.house ? HOUSE_REST : PASS_REST);
/** How long somebody new shows off for, in seconds: she throws half as fast again. */
export const SHOWS_OFF = 20;
/** How long the bell has them sitting, in seconds, and how far it sets them back. */
export const STUNS = 5;
const SHOVE = 0.8;

const other = (who: Who): Who => (who ? 0 : 1);

/** Whether the other side is near enough for a chicken on this square to get over. */
function nearFence(g: Game, b: Pick<Bird, "row" | "col">): boolean {
  // Every lane has a pop-hole at the end of it, and she can walk to that from anywhere.
  if (g.level.duo!.house) return true;
  for (let row = b.row - FLUTTER; row <= b.row + FLUTTER; row++) for (let col = b.col - FLUTTER; col <= b.col + FLUTTER; col++) if (ownerOf(g, row, col) === other(g.who)) return true;
  return false;
}

/**
 * Whether there is nobody at the other end of the henhouse to show her round. The other player has to have called out more
 * of their own than have gone through it, which anyone who is minding their end has many times over. It is so that one of
 * the two cannot keep both ends, with the other doing nothing.
 */
const unmet = (g: Game) => !!g.level.duo!.house && calledBy(g)[other(g.who)] <= g.duo!.passed;

/**
 * Why this player cannot hand a chicken over, or "" when they can: it is no such night, she is not theirs, it is too
 * soon, nobody there would meet her, she is busy, or she is too far from the fence.
 */
export function whyNotPass(g: Game, b: Bird): "" | "over" | "theirs" | "wait" | "alone" | "busy" | "far" {
  if (!g.duo || g.status !== "playing" || b.hp <= 0) return "over";
  if (!mayAt(g, b.row, b.col)) return "theirs";
  if (g.duo.rest[g.who] > 0) return "wait";
  if (unmet(g)) return "alone";
  // Pepper is about to go off, and the others have something in hand that has to be seen through.
  if (b.kind === "pepper" || b.fury > 0 || b.proof > 0) return "busy";
  return nearFence(g, b) ? "" : "far";
}

/** Why she cannot be sent to a square, or "" when she can. It has to be one of theirs, and not one that is anybody's. */
export const whyNotLand = (g: Game, b: Bird, row: number, col: number) =>
  (!Number.isInteger(row) || !Number.isInteger(col) ? "off" : ownerOf(g, row, col) !== other(g.who) ? "ours" : groundFor(g, b.kind, row, col, other(g.who)));

/** Hands the chicken on a square over the fence. She is nobody's to take back after that: see undo.ts. */
export function pass(g: Game, row: number, col: number, toRow: number, toCol: number): boolean {
  const b = birdAt(g, row, col);
  if (!b || whyNotPass(g, b) || whyNotLand(g, b, toRow, toCol)) return false;
  const { duo, who } = g;
  spoil(g, b.id);
  g.birds.splice(g.birds.indexOf(b), 1);
  Object.assign(b, { row: toRow, col: toCol, by: other(who), hp: b.maxHp, rally: Math.max(b.rally, sec(SHOWS_OFF)) });
  (g.trots ??= []).push({ bird: b, row, col, t: 0, dur: trotTime(row, col, toRow, toCol) });
  duo!.rest[who] = sec(passRest(g.level));
  duo!.passed++;
  g.events.push({ type: "pass", who, row, col, to: [toRow, toCol], kind: b.kind });
  return true;
}

/** Why a player's rope will not do anything, or "" when it will. */
export function whyNotPull(g: Game): "" | "over" | "rest" | "down" {
  const bell = g.duo?.bell;
  if (!bell || g.status !== "playing") return "over";
  if (bell.rest > 0) return "rest";
  return bell.down[g.who] > 0 ? "down" : "";
}

/** Pulls this player's rope. If the other's is still down the bell rings. */
export function pull(g: Game): boolean {
  if (whyNotPull(g)) return false;
  const bell = g.duo!.bell!;
  if (bell.down[other(g.who)] <= 0) {
    bell.down[g.who] = ropeTicks();
    g.events.push({ type: "bell", who: g.who, rung: false });
    return true;
  }
  bell.down = [0, 0];
  bell.rest = sec(BELL_REST);
  bell.rung++;
  g.events.push({ type: "bell", who: g.who, rung: true });
  // It gets through to every one of them alike, the biggest too. Those with a stubborn streak hear it as they hear a crow, which is not at all.
  for (const r of g.raiders) if (r.hp > 0 && r.x < COLS + 0.4 && r.kind !== "magpie") wake(g, r, SHOVE, STUNS, 1);
  return true;
}
