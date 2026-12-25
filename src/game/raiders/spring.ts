import type { Bird, Game, Raider } from "../core/types";
import { credit, spoil } from "../core/doings";
import { birdAt, isBurning, toolAt } from "../core/ground";
import { HZ, ROWS, isWater, sec } from "../core/grid";
import { CLOSE, THROWS } from "../core/numbers";
import { tinTakes } from "../birds/helpers";
import { slips } from "../nights/cold";
import { callFlood, isFlooded } from "../nights/flood";
import { OTTER, STILTS, TOAD, hush, isHopping, wadeFor, type Wade } from "./basics";
import { PAIR, isHalf } from "./halfway";

// Who comes up with the river in spring: the otter, who is quick in water, the toad, who goes by hops, and Stilts, a
// very tall heron. Their health, pace and bite are in raiders.ts with everyone else's, and their other numbers in basics.ts.

/** Water of either sort: a pond, or a lane the river is in. */
export const inWater = (g: Game, row: number) => isWater(g.level, row) || isFlooded(g, row);

/** How far in front of a raider's nose the middle of a square is. */
const nose = (r: Raider, col: number) => r.x - (col + 0.5);
/** Whether there is somebody in a lane too near for a raider to come down there. */
const crowded = (g: Game, r: Raider, row: number) => g.birds.some((b) => b.row === row && Math.abs(nose(r, b.col)) < 0.9);

/** One tick of what goes on whatever else is happening to them: whether an otter has its head under, and Stilts getting her beak out. */
export function springStep(g: Game, r: Raider) {
  if (r.kind === "stilts" && r.shift > 0) r.shift--;
  if (r.kind !== "otter") return;
  if (r.shift > 0) r.shift--;
  r.roar = !inWater(g, r.row) ? 0 : headUp(g, r) ? 1 : 2;
}

// ---- The otter ----

/** It has its head out of the water with somebody close in front of it, nearly home, with honey on it, or while it is getting over something. */
const headUp = (g: Game, r: Raider) =>
  r.shift > 0 || r.slow > 0 || r.eating || r.push > 0 || r.daze > 0 || r.x <= OTTER.shows
    || g.birds.some((b) => b.row === r.row && nose(r, b.col) > -0.35 && nose(r, b.col) <= CLOSE);

/** The lane beside it with water in it, when its own has none, or null. On a yard where paths cross it keeps to its own. */
export function wetter(g: Game, r: Raider): number | null {
  if (inWater(g, r.row) || r.x > OTTER.from || r.x < OTTER.to || g.level.terrain?.cross) return null;
  return [r.row - 1, r.row + 1].find((row) => row >= 0 && row < ROWS && inWater(g, row) && !crowded(g, r, row)) ?? null;
}

/** An otter's own business, each tick it is free to move: a look across at any water in the next lane, and then into it. Returns true while it looks. */
export function otter(g: Game, r: Raider): boolean {
  if (r.hp <= 0 || r.eating || r.slip) return false;
  const row = wetter(g, r);
  if (row === null) {
    r.windup = 0;
    return false;
  }
  if (++r.windup < OTTER.look) return true;
  r.windup = 0;
  r.row = row;
  g.events.push({ type: "splash", row, x: r.x });
  return true;
}

// ---- The toad ----

/** Where its next hop would bring it down. `over` is what it has to clear to get there, if there is anything. */
export function hopTo(g: Game, r: Raider): { x: number; over?: "bird" | "thing" } {
  const x = r.x - TOAD.hop;
  // The first thing it would come down against, or on top of.
  const near = [...g.birds, ...(g.kit?.out ?? [])].filter((o) => o.row === r.row && o.hp > 0 && nose(r, o.col) > -0.35 && o.col + 0.9 >= x);
  if (!near.length) return { x };
  const o = near.reduce((a, b) => (b.col > a.col ? b : a));
  // Clear past her heels, and clear of what sets a Shelly off.
  if ((o.kind === "shelly" && "armed" in o && o.armed) || o.kind === "fence") return { x: o.col - 0.12, over: "thing" };
  if ("armed" in o && o.kind !== "tom" && !r.leapt) return { x: o.col + 0.1, over: "bird" };
  return { x: Math.min(r.x, o.col + 0.9) };
}

/**
 * A toad's own business, each tick it is free to move: sitting, crouching, and hopping over whatever is in the way that it
 * can clear. Returns true while it is at any of it. With honey on its feet, or its nose at somebody it cannot clear, it
 * walks and bites like anyone else.
 */
export function toad(g: Game, r: Raider, stuck: number): boolean {
  if (r.hp <= 0) return false;
  if (isHopping(r)) {
    r.eating = false;
    const was = r.x;
    r.x = Math.max(r.landAt!, r.x - (TOAD.pace * Math.max(1, stuck)) / HZ);
    if (r.x > r.landAt!) return true;
    r.landAt = null;
    r.shift = sec(TOAD.rest);
    g.events.push({ type: "plop", row: r.row, x: r.x });
    slips(g, r, was);
    return true;
  }
  if (r.slow > 0 || r.slip) {
    r.windup = 0;
    return false;
  }
  if (r.shift > 0) {
    r.eating = false;
    r.shift = Math.max(0, r.shift - stuck);
    return true;
  }
  const { x, over } = hopTo(g, r);
  if (r.x - x < TOAD.least) return false;
  r.eating = false;
  if (++r.windup < TOAD.crouch) return true;
  r.windup = 0;
  r.roar = r.x;
  r.landAt = x;
  if (over === "bird") r.leapt = true;
  g.events.push({ type: "hop", row: r.row, x: r.x, big: !!over });
  return true;
}

// ---- Stilts ----

/** Who she has her eye on: of those far enough ahead and not too far, the nearest who throws, and failing that the nearest of anyone. Not one who is about to go off. */
function prey(g: Game, r: Raider, not = -1, far = STILTS.far): Bird | null {
  const asleep = (b: Bird) => b.kind === "shelly" && b.armed;
  const fits = g.birds.filter((b) => b.row === r.row && b.hp > 0 && b.kind !== "pepper" && !asleep(b) && b.col !== not && nose(r, b.col) >= STILTS.near && nose(r, b.col) <= far);
  const first = (of: Bird[]) => of.reduce<Bird | null>((a, b) => (!a || b.col > a.col ? b : a), null);
  return first(fits.filter((b) => THROWS[b.kind])) ?? first(fits);
}

/** Whether she could come down in a lane, where she is along it. There is no room for her on top of Tom. */
const landsIn = (g: Game, r: Raider, row: number) =>
  row >= 0 && row < ROWS && !g.birds.some((b) => b.row === row && b.kind === "tom" && Math.abs(nose(r, b.col)) < 1) && !isBurning(g, row, Math.floor(r.x));

/** The lane beside hers she would sooner be in: one with water in it, and then the one that throws less. */
function nextLane(g: Game, r: Raider): number | null {
  if (r.x < STILTS.last) return null;
  const worth = (row: number) => (inWater(g, row) ? 10 : 0) - g.birds.filter((b) => b.row === row && THROWS[b.kind]).length;
  const lanes = [r.row - 1, r.row + 1].filter((row) => landsIn(g, r, row));
  return lanes.length ? lanes.reduce((a, b) => (worth(b) > worth(a) ? b : a)) : null;
}

/** What she is about to do, if it is time for any of it. */
function decide(g: Game, r: Raider, w: Wade): boolean {
  const about = (does: Wade["does"], row: number, col: number) => !!Object.assign(w, { does, row, col });
  if (r.hp <= r.maxHp / 2) {
    if (!w.called) {
      w.called = true;
      // With no river to call she has no use for it.
      if (g.flood) return about("call", r.row, Math.floor(r.x));
    }
    if (w.wings > 0) w.wings--;
    const row = w.wings > 0 ? null : nextLane(g, r);
    if (row !== null) {
      w.wings = sec(STILTS.wings);
      return about("fly", row, Math.floor(r.x));
    }
  }
  if (r.roar > 0) r.roar--;
  const b = r.roar > 0 ? null : prey(g, r);
  if (!b) return false;
  r.roar = sec(STILTS.every);
  // Half beaten, she keeps an eye on somebody else as well, a little further off if need be.
  if (isHalf(r)) r.half.to = prey(g, r, b.col, STILTS.far + PAIR.further)?.col ?? -1;
  if ((r.half?.to ?? -1) >= 0) g.events.push({ type: "halfway", what: "sign", kind: r.kind, row: r.row, x: r.x });
  return about("stab", b.row, b.col);
}

/** Down it comes, on whoever is there by now. If that is nobody, or Tom, or somebody nothing can hurt, her beak is stuck. */
function stab(g: Game, r: Raider, w: Wade) {
  const { row } = w;
  const second = r.half?.to ?? -1;
  // Nobody at home on the first: the second, then.
  if (second >= 0 && !birdAt(g, row, w.col) && !toolAt(g, row, w.col)) w.col = second;
  if (r.half) r.half.to = -1;
  const { col } = w;
  const b = birdAt(g, row, col);
  const t = toolAt(g, row, col);
  const into = b ? (b.kind === "tom" || b.proof ? "tom" : "bird") : t ? "tool" : "ground";
  if (t) t.hp = 0;
  if (b) {
    if (!b.proof) b.hp -= tinTakes(b, STILTS.peck);
    b.hurt = 8;
    spoil(g, b.id);
    if (into === "tom") credit(g, b, "helped");
  }
  if (into === "tom" || into === "ground") r.shift = sec(into === "ground" && second >= 0 ? PAIR.stuck : STILTS.stuck);
  g.events.push({ type: "stab", row, col, into });
}

/** The next chicken she comes to goes in between her legs, if she has not had her two, and is not Tom. */
function strides(g: Game, r: Raider, w: Wade) {
  if (w.over.length >= STILTS.over) return;
  const b = g.birds.find((o) => o.row === r.row && o.kind !== "tom" && !(o.kind === "shelly" && o.armed) && nose(r, o.col) < 0.42 && nose(r, o.col) > -0.35 && !w.over.includes(o.id));
  if (b) w.over.push(b.id);
}

/**
 * Stilts's own business, each tick she is free to move: stepping over the first two chickens she comes to, and stopping
 * dead to stab at a square, to call the river, or to go over to the next lane on one beat of her wings. Returns true
 * while she is at it, when she neither walks nor bites. A crow while she gets ready spoils any of them.
 */
export function stilts(g: Game, r: Raider): boolean {
  const w = r.wade!;
  if (r.hp <= 0) return false;
  if (r.shift > 0) {
    r.eating = false;
    return true;
  }
  if (r.windup === 0 && (r.x > STILTS.out || r.slip || !decide(g, r, w))) {
    strides(g, r, w);
    return false;
  }
  r.eating = false;
  if (++r.windup < wadeFor(r)) return true;
  if (w.does === "fly" && !landsIn(g, r, w.row)) {
    // Somebody has stood a Tom there.
    hush(g, r);
    return true;
  }
  r.windup = 0;
  if (w.does === "stab") stab(g, r, w);
  else if (w.does === "call") {
    // Somebody may have had it out again since she began.
    if (g.flood) callFlood(g, r.row);
    g.events.push({ type: "riverCall", row: r.row, x: r.x });
  } else {
    g.events.push({ type: "wingbeat", row: w.row, x: r.x, from: r.row });
    r.row = w.row;
    w.over = [];
  }
  return true;
}
