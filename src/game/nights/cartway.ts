import type { Bird, FlockId, Game, Level, Raider } from "../core/types";
import { FLOCK } from "../birds/flock";
import { COLS, HZ, ROWS, sec } from "../core/grid";
import { flattenWall, isMud, isWet, wayThing } from "../core/ground";
import { spoil } from "../core/doings";
import { fork, next } from "../core/rng";
import { hurt } from "../core/yard";
import { RAIDERS } from "../raiders/raiders";
import { isBig, isStubborn, land } from "../raiders/basics";
import { feelsFlood, isKeptDry } from "./flood";
import { seedFor } from "./plan";

// The way the travelling coop goes. The henhouse is on a cart, and the chickens walk along beside it, so all of them stay
// where they are and it is the country that goes by: every so often everything on the ground moves one square towards the
// henhouse, all the lanes at once, and something new comes in by the hedge.
//
// Mud and tall corn are kept where they always are, in `Game.mud` and in the harvest, and only moved along. Water is what
// it is in a flood. What there is only on the road is here: walls, low boughs, and hedges right across the road with a gap or two.
//
// The way is written out by hand in cart.ts, a stretch at a time, and goes round again if the night outlasts it. All that
// comes out of the seed is whether a stretch is the right way up, and never out of the yard's own luck.

export interface CartRule {
  /** Seconds the ground stays put for. */
  every: number;
  /**
   * What comes down the road, first things first: stretches of five lanes, a letter to a square.
   *   .  grass     m  mud      c  tall corn    p  a pond
   *   w  a wall    b  a bough  h  a hedge      =  a gap in it
   */
  way: readonly (readonly string[])[];
}

export const CART_THINGS = ["pond", "wall", "bough", "hedge", "gap"] as const;
export type CartThingId = (typeof CART_THINGS)[number];
export interface CartThing {
  kind: CartThingId;
  row: number;
  col: number;
}

export interface Cart {
  seed: number;
  /** Squares gone by, and ticks to the next. */
  at: number;
  clock: number;
  things: CartThing[];
  /** Chickens a bough has sent home, and boughs that have been broken. */
  swept: number;
  snapped: number;
  /** How many times each of these has happened to a chicken, so that it is only told about to begin with. */
  told: Record<CartTold, number>;
}
export type CartTold = "afloat" | "bogged" | "up" | "duck" | "caught";

/** What there is to tell of it, for the drawing and the sounds. */
export type CartNews = "soon" | "on" | CartTold | "swept" | "snap" | "climb" | "over" | "flat" | "bonk" | "gap" | "thud";

/** Seconds before the ground moves that it can be seen to be about to. */
export const CART_WARNS = 2;
/** Seconds it takes a raider on foot to get over a wall. */
export const CLIMB = 4;
/** What a bough takes off Tom, who is the one to break it, and off a hawk, who was looking at the chickens. */
export const BOUGH = { tom: 250, hawk: 40 } as const;
/** Squares past the edge of the grass that can be told by the signs. */
export const FORESEEN = 6;
/** Which of the things worked out from a night's seed this is. */
const WAY = 0x776179;

const KINDS: Partial<Record<string, CartThingId>> = { p: "pond", w: "wall", b: "bough", h: "hedge", "=": "gap" };
/** A square of the road before it has been met with: what has a name of its own, or mud, corn or nothing. */
export type WayMark = CartThingId | "mud" | "corn" | "";

/** What is at a square of the road, counting from where the night began. */
export function markAt({ way }: CartRule, seed: number, row: number, at: number): WayMark {
  const long = way.reduce((n, s) => n + s[0].length, 0);
  let left = at % long, i = 0;
  while (left >= way[i][0].length) left -= way[i++][0].length;
  // Any stretch may as well be the other way up, which keeps it from being learnt by heart.
  const flips = next({ seed: fork(seed, Math.floor(at / long) * way.length + i) }) < 0.5;
  const c = way[i][flips ? ROWS - 1 - row : row][left];
  return c === "m" ? "mud" : c === "c" ? "corn" : KINDS[c] ?? "";
}

/** Whether there is any tall corn along the way. */
export const cornOnWay = (l: Level) => !!l.cart?.way.some((s) => s.some((row) => row.includes("c")));

/** Puts down what there is at one column, as it comes in. */
function bringIn(g: Game, c: Cart, col: number) {
  for (let row = 0; row < ROWS; row++) {
    const what = markAt(g.level.cart!, c.seed, row, c.at + col);
    if (what === "mud") g.mud.push([row, col]);
    else if (what === "corn") g.harvest?.stalks.push([row, col]);
    else if (what) c.things.push({ kind: what, row, col });
  }
}

export const newCart = (level: Level, seed: number): Cart => ({
  seed: fork(seedFor(level, seed), WAY), at: 0, clock: sec(level.cart!.every), things: [], swept: 0, snapped: 0, told: { afloat: 0, bogged: 0, up: 0, duck: 0, caught: 0 },
});
/** Gives a new yard its road, as far as the hedge. */
export function openWay(g: Game) {
  const c = (g.cart = newCart(g.level, g.seed));
  for (let col = 0; col < COLS; col++) bringIn(g, c, col);
}

// ---- What the rest of the game asks ----

/** The next thing down a lane that is not to be seen yet, and how many moves it is off the grass, if it is near enough to be told. The very next is there to be seen by the hedge. */
export function comingDown(g: Game, row: number): { what: WayMark; moves: number } | null {
  for (let i = 1; i < FORESEEN; i++) {
    const what = markAt(g.level.cart!, g.cart!.seed, row, g.cart!.at + COLS + i);
    if (what) return { what, moves: i + 1 };
  }
  return null;
}
/** What will be on a square once the ground has moved so many times, or is now. */
export function ahead(g: Game, row: number, col: number, moves: number): WayMark {
  const from = col + moves;
  if (from >= COLS) return markAt(g.level.cart!, g.cart!.seed, row, g.cart!.at + from);
  return wayThing(g, row, from)?.kind ?? (isMud(g, row, from) ? "mud" : g.harvest?.stalks.some(([r, c]) => r === row && c === from) ? "corn" : "");
}

/** The little ones, who go under a bough. */
export const ducks = (kind: FlockId) => FLOCK[kind].breed === "chick";
/** Whether a bough would send one of a kind home. Tom breaks it, and so does anybody with a golden cob in her. */
export const sweeps = (b: Pick<Bird, "kind" | "proof" | "fury">) => !ducks(b.kind) && b.kind !== "tom" && !b.proof && !b.fury;

/** Whether water has come to where a chicken stands who throws or scratches, and she has to swim until it has gone by. Puddles and Brolly are at home in it, and so is anybody beside a Brolly. */
export const isAfloat = (g: Game, b: Bird) => feelsFlood(b) && isWet(g, b.row, b.col) && !isKeptDry(g, b.row, b.col);
/** Whether a hedge has, and she can do nothing in there but wait. */
export const isCaught = (g: Game, b: Bird) => feelsFlood(b) && wayThing(g, b.row, b.col)?.kind === "hedge";
/** Whether mud has come to where a chicken stands, who throws or scratches at half pace until it has gone by. */
export const isBogged = (g: Game, b: Bird) => !!g.cart && feelsFlood(b) && isMud(g, b.row, b.col);
/** Whether this is a tick that does not count for her. */
export const bogs = (g: Game, b: Bird) => g.tick % 2 === 0 && isBogged(g, b);
/** Whether it is one that counts twice, for a Puddles in a pond of her own. */
export const paddles = (g: Game, b: Bird) => b.kind === "puddles" && g.tick % 2 === 0 && isWet(g, b.row, b.col);

/** What will be on a chicken's square after so many moves that she would sooner was not, or "". */
export function irks(g: Game, b: Bird, moves: number): WayMark {
  const what = ahead(g, b.row, b.col, moves);
  const minds = what === "bough" ? sweeps(b)
    : what === "pond" ? feelsFlood(b) && !isKeptDry(g, b.row, b.col)
    : (what === "mud" || what === "hedge") && feelsFlood(b);
  return minds ? what : "";
}

// ---- The ground goes by ----

const tell = (g: Game, what: CartNews, row: number, x: number, n?: number) => void g.events.push({ type: "cart", what, row, x, ...(n !== undefined && { n }) });
const nose = (r: Raider, col: number) => r.x - (col + 0.5);
/** How far along the road a square is, whenever it is asked. */
const mile = (c: Cart, col: number) => c.at + col;
/** On foot, and so with the ground to think of. */
const walks = (r: Raider) => r.hp > 0 && !r.flying && !r.under && r.kind !== "magpie";

export function cartStep(g: Game) {
  const c = g.cart!;
  for (const r of g.raiders) if (r.kind === "hawk" && r.flying && r.hp > 0 && c.things.some((t) => t.kind === "bough" && t.row === r.row && Math.abs(nose(r, t.col) + 0.2) < 0.3)) bonk(g, r);
  if (--c.clock === sec(CART_WARNS)) tell(g, "soon", -1, 0);
  if (c.clock > 0) return;
  c.clock = sec(g.level.cart!.every);
  // What comes up behind somebody is not in its way.
  for (const t of c.things) for (const r of g.raiders) {
    const by = t.kind === "wall" ? r.row === t.row && nose(r, t.col) <= -0.35 : t.kind === "hedge" && r.x < t.col;
    if (by && !isPast(c, r, t.col)) r.stile = mile(c, t.col);
  }
  c.at++;
  c.things = c.things.filter((t) => --t.col >= 0);
  g.mud = along(g.mud);
  if (g.harvest) g.harvest.stalks = along(g.harvest.stalks);
  bringIn(g, c, COLS - 1);
  // The corn that was under the last chicken put down has gone on without her.
  for (const p of g.put) if (p) delete p.corn;
  tell(g, "on", -1, 0);
  for (const b of [...g.birds]) meets(g, c, b);
}
const along = (list: [number, number][]) => list.map(([r, col]): [number, number] => [r, col - 1]).filter(([, col]) => col >= 0);

/** What has just come to a chicken's square, and what she does about it. */
function meets(g: Game, c: Cart, b: Bird) {
  const x = b.col + 0.5;
  const t = wayThing(g, b.row, b.col);
  const first = (what: CartTold) => tell(g, what, b.row, x, ++c.told[what]);
  // She treads down any corn, as she would if she had only now been set down in it.
  if (g.harvest?.stalks.some(([r, col]) => r === b.row && col === b.col)) {
    g.harvest.stalks = g.harvest.stalks.filter(([r, col]) => r !== b.row || col !== b.col);
    g.events.push({ type: "cut", row: b.row, col: b.col });
  }
  if (isBogged(g, b)) first("bogged");
  if (t?.kind === "wall") first("up");
  if (isAfloat(g, b)) first("afloat");
  if (isCaught(g, b)) first("caught");
  if (t?.kind === "bough") underBough(g, c, b, t);
}

/** A chicken with a bough over her: it goes over her head, or it breaks, or she is off home without her corn. */
export function underBough(g: Game, c: Cart, b: Bird, t: CartThing) {
  const x = b.col + 0.5;
  if (ducks(b.kind)) return tell(g, "duck", b.row, x, ++c.told.duck);
  if (!sweeps(b)) {
    c.things.splice(c.things.indexOf(t), 1);
    c.snapped++;
    if (b.kind === "tom" && !b.proof) {
      // He would never let on.
      b.hp = Math.max(1, b.hp - BOUGH.tom);
      b.hurt = 8;
    }
    // Nor can he be taken back, having been some use.
    spoil(g, b.id);
    return tell(g, "snap", b.row, x);
  }
  // Her corn goes with her, or there would be no call to shoo anybody out of its way while there is time.
  g.birds.splice(g.birds.indexOf(b), 1);
  c.swept++;
  tell(g, "swept", b.row, x);
}

/** A hawk who had been looking down. */
function bonk(g: Game, r: Raider) {
  hurt(g, r, BOUGH.hawk, true);
  land(g, r);
  tell(g, "bonk", r.row, r.x);
}

// ---- Raiders and the road ----

/** Whether a raider has a wall or a hedge behind it. They go by in order, so the last one it got past says it for them all. */
const isPast = (c: Cart, r: Raider, col: number) => r.stile !== undefined && mile(c, col) >= r.stile;
const wallAt = (g: Game, r: Raider) => g.cart!.things.find((t) => t.kind === "wall" && t.row === r.row && nose(r, t.col) < 0.42 && nose(r, t.col) > -0.35 && !isPast(g.cart!, r, t.col));

/** Whether a chicken is out of a raider's reach, on top of a wall it has not got over yet. */
export const isUpOn = (g: Game, r: Raider, b: Bird) => {
  const t = wayThing(g, b.row, b.col);
  return t?.kind === "wall" && !isBig(r) && !isPast(g.cart!, r, t.col);
};

/** A raider on foot at a wall, which it has to climb. Says whether it is still at it. A boss walks through it. */
export function atWall(g: Game, r: Raider, stuck: number): boolean {
  const t = wallAt(g, r);
  if (!t) return false;
  if (isBig(r)) {
    flattenWall(g, t);
    return false;
  }
  r.eating = true;
  if (!r.climb) tell(g, "climb", r.row, r.x);
  r.climb = (r.climb ?? 0) + 1;
  if (r.climb < sec(CLIMB) / stuck) return true;
  delete r.climb;
  r.eating = false;
  r.stile = mile(g.cart!, t.col);
  tell(g, "over", r.row, r.x);
  return false;
}

const gapsAt = (g: Game, col: number) => g.cart!.things.filter((t) => t.kind === "gap" && t.col === col).map((t) => t.row);
/** The gap a raider makes for. With one as near either way, half of them go up and half down. */
function nearest(to: number[], from: number, id: number): number {
  const far = (row: number) => Math.abs(row - from) * 2 + ((row < from) === (id % 2 === 0) ? 0 : 1);
  return to.reduce((a, b) => (far(b) < far(a) ? b : a));
}

/** Whoever comes to a hedge goes round by the nearest gap. A boss makes one of his own, and so do those who will not be told. */
export function byTheGap(g: Game, r: Raider) {
  const col = Math.floor(r.x);
  const t = walks(r) && r.push <= 0 ? wayThing(g, r.row, col) : undefined;
  if (t?.kind !== "hedge" || isPast(g.cart!, r, col)) return;
  if (isBig(r) || isStubborn(r)) return flattenWall(g, t);
  const to = gapsAt(g, col);
  if (!to.length) return;
  r.row = nearest(to, r.row, r.id);
  r.eating = false;
  r.stride += (RAIDERS[r.kind].speed * 14) / HZ;
  tell(g, "gap", r.row, r.x);
}

/** Something thrown has come to a hedge, and that is as far as it goes. */
export function hedgeStops(g: Game, row: number, x: number): boolean {
  const col = Math.floor(x);
  if (x - col < 0.4 || wayThing(g, row, col)?.kind !== "hedge") return false;
  tell(g, "thud", row, x);
  return true;
}

/** The lane a raider will be in by the time it gets to the henhouse, going by the hedges on the grass that it will have caught up with before they are gone. */
export function laneBy(g: Game, r: Raider): number {
  return !walks(r) || isBig(r) || isStubborn(r) ? r.row : wayRound(g, r.row, r.x, RAIDERS[r.kind].speed, r.id);
}
function wayRound(g: Game, from: number, x: number, speed: number, id: number, moves = 0): number {
  let row = from;
  const { every } = g.level.cart!;
  const gains = speed - 1 / every;
  for (let col = Math.min(COLS, Math.ceil(x)) - 1; col >= 0; col--) {
    // Too slow to come up with this one, or any further along.
    if (gains <= 0 || Math.max(0, x - col - 1) / gains >= col * every) break;
    const gaps = [0, 1, 2, 3, 4].filter((lane) => ahead(g, lane, col, moves) === "gap");
    if (gaps.length) row = nearest(gaps, row, id);
  }
  return row;
}
/** What share of the foxes who came out of the hedge now, one to a lane, would end up in each lane, or of those who will once the ground has moved a few times. */
export function crowding(g: Game, moves = 0): number[] {
  const share = Array.from({ length: ROWS }, () => 0);
  for (let row = 0; row < ROWS; row++) for (const id of [0, 1]) share[wayRound(g, row, COLS, RAIDERS.fox.speed, id, moves)] += 0.5 / ROWS;
  return share;
}

/** Boiled down to numbers, to tell one yard from another by. */
export const cartSum = (g: Game): number[] => {
  const c = g.cart!;
  return [c.seed / 64, c.at, c.clock, c.swept, c.snapped, ...c.things.map((t) => t.row * 9 + t.col + CART_THINGS.indexOf(t.kind) * 99),
    ...g.mud.map(([r, col]) => r * 9 + col), ...g.raiders.flatMap((r) => [r.stile ?? -1, r.climb ?? 0])];
};
