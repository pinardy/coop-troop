import type { Bird, Game, Raider } from "../core/types";
import { credit, spoil } from "../core/doings";
import { groundFor, isFlooded, isMud, tread } from "../core/ground";
import { HZ, isWater, sec } from "../core/grid";
import { PAST } from "../core/numbers";
import { DOLLY_REACH, tinTakes } from "../birds/helpers";
import { isShaded } from "../nights/heat";
import { GOAT, LIZARD, PERCIVAL, hasTail, hush, isShowing } from "./basics";
import { isHalf } from "./halfway";

// Who comes in the heat of the summer: the lizard, who runs on sunshine, the goat, who goes at things head first, and
// Percival, a peacock. Their health, pace and bite are in raiders.ts with everyone else's, and their other numbers in basics.ts.

/** How far in front of a raider's nose the middle of a square is. */
const nose = (r: Raider, col: number) => r.x - (col + 0.5);

/** One tick of what goes on whatever else is happening to them: a lizard's dart comes to an end, a goat gets its breath back, and Percival shuts his tail if a bale has hit him. */
export function summerStep(g: Game, r: Raider) {
  if (r.kind === "lizard" && r.roar > 0) r.roar--;
  if (r.kind === "goat" && r.shift > 0) r.shift--;
  if (r.kind === "percival" && r.push > 0) hush(g, r);
}

// ---- The lizard ----

/** How much of its pace the sun gives a lizard, or the shade leaves it. With no sun to speak of it goes as it always does. */
export const basking = (g: Game, r: Raider): number =>
  (!g.heat ? 1 : isShaded(g, r.row, Math.floor(r.x)) ? LIZARD.shade : LIZARD.sun) * (r.roar > 0 ? LIZARD.dart : 1);

/** Something thrown would have finished a lizard, and has only got its tail. */
export function dropTail(g: Game, r: Raider) {
  if (!hasTail(r)) return;
  Object.assign(r, { hp: LIZARD.left, shift: 1, roar: sec(LIZARD.darts) });
  g.events.push({ type: "tailOff", row: r.row, x: r.x });
}

// ---- The goat ----

/** The first chicken in front of it, if she is near enough to go for. A dug-in Shelly is not there to be butted, and nobody has time to butt a Pepper. */
export function buttsAt(g: Game, r: Raider): Bird | null {
  let best: Bird | null = null;
  for (const b of g.birds)
    if (b.row === r.row && b.hp > 0 && nose(r, b.col) > -0.35 && nose(r, b.col) <= GOAT.near && b.kind !== "pepper" && !(b.kind === "shelly" && b.armed) && (!best || b.col > best.col)) best = b;
  return best;
}

/** Whether she would stand there and take it: Tom, and anyone nothing can hurt. */
const unmoved = (b: Bird) => b.kind === "tom" || b.proof > 0;
/** Whether there is room for her behind where she stands. Whoever is in the wheelbarrow stays in it. */
export const giving = (g: Game, b: Bird): boolean => !unmoved(b) && b.col > 0 && g.barrow?.col !== b.col && !groundFor(g, b.kind, b.row, b.col - 1);

/**
 * A goat's own business, each tick it is free to move: stopping in front of somebody, putting its head down, and going for
 * her. Returns true while it is at it, when it neither walks nor bites.
 */
export function goat(g: Game, r: Raider): boolean {
  if (r.hp <= 0) return false;
  // Not in the middle of a meal, nor before it has got over the last time.
  const b = r.shift > 0 || r.eating || r.slip ? null : buttsAt(g, r);
  if (!b) {
    r.windup = 0;
    return false;
  }
  if (r.windup < GOAT.down) {
    r.windup++;
    return true;
  }
  const to = b.col + 0.9;
  if (r.x > to) {
    r.x = Math.max(to, r.x - GOAT.pace / HZ);
    r.stride += 0.6;
    if (r.x > to) return true;
  }
  butt(g, r, b);
  return true;
}

function butt(g: Game, r: Raider, b: Bird) {
  const { row, col } = b;
  const into = unmoved(b) ? "tom" : giving(g, b) ? "back" : "stay";
  Object.assign(r, { windup: 0, shift: sec(GOAT.rest) });
  if (into === "back") {
    b.col--;
    tread(g, row, b.col);
  } else if (!b.proof) b.hp -= tinTakes(b, GOAT.knock);
  if (into === "tom") {
    r.daze = sec(GOAT.stars);
    if (b.kind === "tom") credit(g, b, "helped");
  }
  b.hurt = 8;
  spoil(g, b.id);
  g.events.push({ type: "butt", row, col, into });
}

// ---- Percival ----

/** Whether the ground under him is no place to let a tail like that down. */
const wetUnder = (g: Game, r: Raider) => isWater(g.level, r.row) || isFlooded(g, r.row) || isMud(g, r.row, Math.floor(r.x));

/** A Dolly near enough for everybody to be looking at her instead, in his lane or one beside. */
export const upstaged = (g: Game, r: Raider): Bird | undefined =>
  g.birds.find((b) => b.kind === "dolly" && b.hp > 0 && Math.abs(b.row - r.row) <= 1 && Math.abs(nose(r, b.col)) <= DOLLY_REACH);

/** How many lanes either side of his own his tail reaches. */
export const dazzles = (r: Raider) => (isHalf(r) ? 1 : 0);

/** Whether a chicken has him in front of her with his tail open, and cannot look to throw. What throws itself, or is behind him, is another matter. */
export const isDazzled = (g: Game, b: Pick<Bird, "row" | "col">): boolean =>
  g.raiders.some((r) => isShowing(r) && r.hp > 0 && Math.abs(r.row - b.row) <= dazzles(r) && r.x >= b.col + PAST);

function shut(g: Game, r: Raider, what: "shut" | "wet") {
  Object.assign(r, { shift: 0, roar: sec(PERCIVAL.every) });
  g.events.push({ type: "tail", what, row: r.row, x: r.x });
}

/**
 * Percival's own business, each tick he is free to move: stopping to shake out his tail, and then coming on behind it for
 * as long as it is open. Returns true while he stands there shaking it, when he neither walks nor bites. A crow or a bark
 * shuts it, and so does enough of a fright while it is on its way up.
 */
export function percival(g: Game, r: Raider): boolean {
  if (r.hp <= 0) return false;
  if (isShowing(r)) {
    if (wetUnder(g, r)) shut(g, r, "wet");
    else if (--r.shift === 0) shut(g, r, "shut");
    return false;
  }
  if (r.windup === 0) {
    if (r.x > PERCIVAL.out) return false;
    if (r.roar > 0) r.roar--;
    if (r.roar > 0 || r.slip || wetUnder(g, r)) return false;
    // Kept below nothing, where it cannot be taken for time he has it open.
    r.shift = -r.hp;
  } else if (r.hp <= -r.shift - PERCIVAL.spoil) {
    hush(g, r);
    return false;
  }
  r.eating = false;
  if (++r.windup < PERCIVAL.shake) return true;
  Object.assign(r, { windup: 0, shift: sec(PERCIVAL.open * (upstaged(g, r) ? PERCIVAL.upstaged : 1)) });
  g.events.push({ type: "tail", what: "open", row: r.row, x: r.x });
  return true;
}
