import type { Game, Raider } from "../core/types";
import { next } from "../core/rng";
import { CLOSE, ENTRY } from "../core/numbers";
import { lantern } from "../core/sight";
import { makeRaider, OTTER, STOAT, SLEDGE, BOREAS, PERCIVAL, hush, isDucked, isShowing, isSwimming } from "./basics";
import { spawn } from "../core/yard";
import { follow } from "../nights/crossing";
import { ROWS, beside, sec } from "../core/grid";
import { MOONLIT, isMoonlit } from "../nights/weather";
import { hurry } from "./marks";
import { spurred } from "./acts";
import { basking } from "./summer";
import { isHalf, CHILL } from "./halfway";
import { letOut, toughOf } from "./tricks";

// Who comes when it snows: the stoat nobody can pick out, a sledge with three foxes on it, and Boreas, the white wolf.
// Their health, pace and bite are in raiders.ts with everyone else's.

/** Whether a stoat is lost against the snow just now. Any chicken it comes near sees it, and then they all do, and so does everybody by the light of a lantern. */
export function isHidden(g: Game, r: Raider): boolean {
  if (r.kind !== "stoat" || !g.level.cold || r.hp <= 0 || r.shift > 0 || r.x <= STOAT.shows) return false;
  return !lantern(g, r.row) && !g.birds.some((b) => b.row === r.row && Math.abs(r.x - (b.col + 0.5)) <= CLOSE);
}

/** One tick of what wears off: a stoat that has been hit is lost sight of again, a howl is forgotten, and a sledge gets up speed, or loses it all when it is stopped. */
export function winterStep(r: Raider) {
  if (r.keen) r.keen--;
  if (r.kind === "stoat" && r.shift > 0) r.shift--;
  if (r.kind !== "sledge") return;
  if (r.eating || r.push > 0 || r.daze > 0) r.shift = sec(SLEDGE.run);
  else if (r.shift > 0) r.shift--;
}

/**
 * How much of its pace, or more than all of it, a raider has from getting going, from ice under its runners, from a howl, from being a quick one, from the light of a clear moon,
 * from water, if it is an otter, and from the sun, if it is a lizard.
 */
export function quickness(g: Game, r: Raider): number {
  let q = (r.keen ? BOREAS.hurry : 1) * hurry(r) * (isMoonlit(g) ? MOONLIT : 1);
  if (r.with) q *= spurred(r);
  if (isSwimming(r) && !r.eating) q *= isDucked(r) ? OTTER.swim : OTTER.up;
  if (r.kind === "lizard" && !r.eating) q *= basking(g, r);
  if (isShowing(r)) q *= PERCIVAL.strut;
  if (r.kind === "sledge" && !r.eating) {
    q *= 1 - ((1 - SLEDGE.from) * r.shift) / sec(SLEDGE.run);
    if (g.level.terrain?.ice?.some(([row, col]) => row === r.row && col === Math.floor(r.x))) q *= SLEDGE.ice;
  }
  return q;
}

/**
 * A sledge has come to bits, and off it come three foxes: one straight on, and one into the lane either side, near
 * enough for one Pepper. Where that would be behind a chicken's back, or off the grass, it lands behind the first
 * instead. As with the rats, what was left of the blow goes on to each of them. The honey was on the runners.
 */
export function tumble(g: Game, r: Raider) {
  if (r.kind !== "sledge") return;
  g.events.push({ type: "split", row: r.row, x: r.x, kind: r.kind });
  const x = Math.max(0.1, r.x);
  let behind = 0;
  for (const side of [0, -1, 1]) {
    const row = r.row + side;
    const wide = side !== 0 && beside(r.row).includes(row) && !g.birds.some((b) => b.row === row && b.col + 1 > x);
    const at = Math.min(ENTRY, x + (wide ? 1 : behind++) * SLEDGE.apart);
    const o = makeRaider(g, "fox", wide ? row : r.row, at);
    o.maxHp = Math.round(o.hp * toughOf(r));
    o.hp = o.maxHp + Math.min(0, r.hp);
    Object.assign(o, { daze: sec(SLEDGE.tumble), hurt: 8 });
    if (!wide) follow(g, o, r.x);
    letOut(g, o);
  }
}

/** Whether there is a Tom right in front of Boreas. */
const faced = (g: Game, r: Raider) => g.birds.some((b) => b.kind === "tom" && b.row === r.row && r.x > b.col && r.x - (b.col + 0.5) <= BOREAS.front);

/**
 * Boreas's own business, each tick he is free to move: stopping, putting his head back, and howling. Returns true while
 * he is at it, when he neither walks nor bites. It is over the moment he is crowed at or has been hurt enough, and a Tom
 * in front of him by the time it comes makes it a short one that nobody answers.
 */
export function boreas(g: Game, r: Raider): boolean {
  if (r.hp <= 0) return false;
  if (r.windup === 0) {
    if (r.x > BOREAS.out || --r.roar > 0) return false;
    r.roar = sec(BOREAS.every);
    r.shift = r.hp;
  } else if (r.hp <= r.shift - BOREAS.spoil) {
    hush(g, r);
    return false;
  }
  r.eating = false;
  if (++r.windup < BOREAS.windup) return true;
  r.windup = 0;
  const short = faced(g, r);
  g.events.push({ type: "howl", row: r.row, x: r.x, short });
  for (const o of g.raiders) if (Math.abs(o.row - r.row) <= BOREAS.lanes && Math.abs(o.x - r.x) <= BOREAS.reach) o.keen = sec(BOREAS.lasts / (short ? 2 : 1));
  // Half beaten, it is the winter he calls for, where there is any.
  if (!short && isHalf(r) && g.level.cold) {
    r.half.on = sec(CHILL.lasts);
    g.events.push({ type: "halfway", what: "does", kind: r.kind, row: r.row, x: r.x });
  } else if (!short) for (let i = 0; i < BOREAS.calls; i++) spawn(g, next(g) < 0.6 ? "fox" : "weasel", Math.floor(next(g) * ROWS));
  return true;
}
