import type { Game, GameEvent, RaiderId } from "../game/core/types";
import { FLOCK } from "../game/birds/flock";
import { POWERS } from "../game/birds/powers";
import { birdAt, toolAt } from "../game/core/ground";
import { bendAt } from "../game/nights/crossing";
import { runOf } from "../game/nights/earlyrun";
import { GOLDEN_NAME } from "../game/nights/golden";
import { ACROSS, COLS, HZ, ROWS, isFar } from "../game/core/grid";
import type { PocketId } from "../game/nights/pocket";
import type { AirId } from "../game/nights/vane";
import { ROUNDS } from "../game/nights/rush";
import { HEDGEHOG } from "../game/raiders/basics";
import type { RivalPlan } from "../game/raiders/rival";
import { inWater } from "../game/raiders/spring";
import type { Dropped } from "./yard/summer";
import { JOINTS } from "../game/together/team";
import { BARN, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../palette";
import { aimEffect } from "./aimeffects";
import { gangEffect } from "./gangeffects";
import { halfEffect } from "./halfeffects";
import { cartEffect } from "./carteffects";
import { feteEffect, treatTaken } from "./feteeffects";
import { cowEffect, owlEffect } from "./visitoreffects";
import type { Cue } from "./cues";
import { drawnIn } from "./figures/chicks";
import { raiderHeight, raiderLength } from "./figures/critters";
import { CELL, standX, standY, turnedTo, type Layout } from "./layout";
import { denX } from "./yard/dens";
import type { Particles } from "./yard/particles";

// What each thing that happens in the yard looks like, and the sounds that go with it. The engine only says that it
// happened, and where. There is an entry for every kind of event, so one that is added has to be thought of here too.

export interface Gone {
  kind: RaiderId;
  x: number;
  y: number;
  t: number;
}

export interface Flyer {
  x: number;
  y: number;
  t: number;
}

/** A bucket in the air: from where, to where, and how long it has been. */
export interface Pail {
  x: number;
  y: number;
  tx: number;
  ty: number;
  t: number;
}
/** How far in front of a Maggie the bucket she has pulled off stands. */
export const PAIL = 40;
export const SOIL = "#7a5233";
export const WATER = "#a9dcef";
const GOLD = "#ffd24a";
/** What is said of Slink as he comes. */
const COMES: Record<RivalPlan, string> = { bucket: "with a bucket", edge: "round by the edge", spade: "with a spade", sack: "with a sack", mask: "in a mask" };

/** What happens to a raider, and so where it is drawn, even half way over a crossing. The rest happens in the middle of a lane. */
const BENDS: ReadonlySet<GameEvent["type"]> = new Set<GameEvent["type"]>([
  "hit", "raiderDown", "bucketOff", "split", "leaves", "leaf", "howl", "hush", "lure", "unpad", "bounty", "charge", "crash", "madeOff", "splash", "hop", "plop", "riverCall", "halfway", "wonOver", "gang",
]);

/** What there is to show things with: the yard, its particles, whatever is on its way through the air, and the stage's voice. */
export interface Show {
  g: Game;
  l: Layout;
  P: Particles;
  gone: Gone[];
  runs: Flyer[];
  flyers: Flyer[];
  pails: Pail[];
  tails: Dropped[];
  /** Says something in large letters across the yard. */
  say(words: string): void;
  /** Shakes the yard. */
  jolt(size: number): void;
  /** The weathervane has come round to something. */
  turned(to: AirId): void;
  /** Calls out a boss's name, the first time he does something. */
  announce(kind: RaiderId): void;
  /** Something the two playing have done, which the plate at the foot of the yard has its own way of showing. */
  hear(e: Of<"give" | "call" | "joint">): Cue[];
  /** Where a square is, for whoever goes to it from the other end of a yard with two. */
  at(row: number): Pick<Show, "l" | "P">;
}
type Of<K extends GameEvent["type"]> = Extract<GameEvent, { type: K }>;
/** The same, and where it happened. */
type At = Show & { x: number; y: number };

/** A cheer that goes all along the yard, for whoever has won it. */
function cheer({ l: end, P }: At) {
  const l = end.whole ?? end;
  for (let i = 0; i < 8; i++) P.stars(l.fx + ((0.5 + i * 1.1) * l.cols * CELL) / COLS, l.fy + 120 + (i % 3) * 110, i % 2 ? STRAW : CREAM, 6);
}

const EFFECTS: { [K in GameEvent["type"]]: (e: Of<K>, at: At) => Cue | Cue[] | void } = {
  throw: (e) => e.kind === "boot" ? "throw" : e.kind === "nail" ? "nail" : e.kind === "olive" ? "olive" : "egg",
  hit: (e, { P, x, y }) => {
    if (e.kind === "honey") P.drops(x + 8, y - 44, "#f0b840", 6);
    else if (e.kind === "quill" || e.kind === "nail") P.spark(x + 8, y - 44, 9);
    else if (e.armor) {
      P.spark(x + 8, y - 52, 10);
      P.shards(x + 8, y - 52, [CREAM, CREAM_DEEP], 3);
    } else if (e.kind === "clod") P.shards(x + 8, y - 44, [SOIL, "#5a3b22"], 6);
    else if (e.kind === "olive") P.shards(x + 40, y - 44, ["#8fa445", "#5f7030", BARN], 6);
    else {
      P.splat(x + 14, y - 44, 7);
      P.shards(x + 8, y - 44, [CREAM, CREAM_DEEP], 3);
    }
    return e.armor ? "guard" : e.kind === "clod" ? "dirt" : "splat";
  },
  bite: (e, { g, P, x, y }) => {
    const b = birdAt(g, e.row, Math.floor(e.x));
    if (!b && toolAt(g, e.row, Math.floor(e.x))) {
      P.shards(x + 14, y - 34, [SOIL, CREAM_DEEP], 3);
      return "dirt";
    }
    P.feathers(x + 14, y - 40, b ? drawnIn(g, b.kind, b.by !== g.who).colors.body : CREAM, 2, 1.6);
    return "peck";
  },
  birdDown: (e, { g, P, x, y }) => {
    P.feathers(x, y - 40, drawnIn(g, e.kind).colors.body, 12);
    P.feathers(x, y - 40, drawnIn(g, e.kind).colors.wing, 5);
    P.dust(x, y, CREAM_DEEP, 6);
    return "down";
  },
  raiderDown: (e, { g, P, x, y, gone }) => {
    if (e.kind === "slink" && g.rival === "beaten") return;
    gone.push({ kind: e.kind, x, y: y - (e.flying ? 60 : 0), t: 0 });
    P.dust(x + 40, y, CREAM_DEEP, 5);
    P.stars(x + 40, y - 30, STRAW, 5);
    return "pop";
  },
  bucketOff: (_, { P, x, y }) => {
    P.shards(x + 20, y - 62, ["#9aa3ab", "#c3cad0", "#6d767e"], 8, 5);
    P.ring(x + 20, y - 62, 30, "#c3cad0");
    return "crack";
  },
  blast: (e, { P, x, y, jolt }) => {
    if (e.size === 0) {
      P.thump(x, y - 4, 46, SOIL);
      jolt(4);
      return "thump";
    }
    if (e.size === 1) {
      P.boom(x, y - 20, 84, SOIL, true);
      jolt(8);
      return "boom";
    }
    P.boom(x, y - 20, 150, "#dc5038", false);
    for (const [dx, dy] of [[-90, 60], [90, 60], [-90, -100], [90, -100]]) P.boom(x + dx, y + dy, 60, "#f2a03d", false);
    jolt(14);
    return "bigBoom";
  },
  crow: (_, { P, x, y }) => {
    for (let i = 0; i < 4; i++) P.ring(x + 30 + i * 26, y - 80, 50 + i * 34, i % 2 ? CREAM : STRAW, 5 + i * 1.5, 26 + i * 4);
    return "crow";
  },
  clear: (e, { l, P }) => {
    // Shreds of it, blown back the way the raiders came.
    for (const row of e.rows) for (let i = 0; i < 3; i++) P.ring(l.fx + (6.3 + i * 0.9) * CELL, standY(l, row) - 34, 34, "#cdd6ec", 5, 22);
  },
  lay: (_, { P, x, y }) => {
    P.stars(x, y, STRAW, 4);
    return "cheep";
  },
  collect: (e, { g, l, P, x, y, flyers }) => {
    // Picked up by whoever keeps the yard, on a night that is not the player: it only goes.
    if (g.lead) return P.stars(x, y - 6, CREAM, 2);
    if (e.treat) return treatTaken(e, { l, P, x, y });
    flyers.push(turnedTo(l, { x, y, t: 0 }));
    if (e.pop) {
      P.shards(x, y - 6, [CREAM, CREAM_DEEP], 9, 4);
      P.stars(x, y - 6, STRAW, 7);
      P.ring(x, y - 6, 46, CREAM);
      P.word(Math.max(l.fx + 40, x), y - 44, `+${e.value}`, STRAW, 28);
    }
    return e.pop ? "popcorn" : "crate";
  },
  stash: (e, { l, P, x, y, flyers }) => {
    flyers.push(turnedTo(l, { x, y, t: 0 }));
    P.word(x, y - 60, `+${e.value}`, STRAW, 28);
    return "crate";
  },
  place: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 7);
    return "land";
  },
  shoo: (e, { P, x, y }) => {
    P.feathers(x, y - 40, CREAM, 6);
    P.dust(x, y, CREAM_DEEP, 5);
    if (e.back > 0) P.word(x, y - 70, `+${e.back}`, STRAW, 24);
    return "flap";
  },
  undo: (e, { P, x, y }) => {
    // Off the way she came: up, and no harm done.
    P.dust(x, y, CREAM_DEEP, 7);
    if (e.back > 0) P.word(x, y - 70, `+${e.back}`, STRAW, 24);
    return "flap";
  },
  tool: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 7);
    return "land";
  },
  toolDown: (_, { P, x, y }) => {
    P.shards(x, y - 34, [SOIL, "#b98552", CREAM_DEEP], 12, 4);
    P.dust(x, y, CREAM_DEEP, 6);
    return "crack";
  },
  turn: (_, { P, x, y }) => {
    P.ring(x, y - 66, 34, STRAW, 0, 16);
    return "land";
  },
  turned: (_, { P, x, y }) => {
    P.dust(x + 30, y, CREAM_DEEP, 6);
    P.word(x + 30, y - 62, "This way?", CREAM, 18);
    return "squeak";
  },
  spook: (_, { P, x, y }) => {
    P.feathers(x + 10, y - 60, "#1d1b22", 5, 1.6);
    return "flap";
  },
  goldDrop: (_, { P, x, y }) => {
    P.stars(x, y, GOLD, 9);
    return "crate";
  },
  bounty: (_, { l, P, x, y }) => {
    P.stars(x + 30, y - 24, GOLD, 8);
    P.word(Math.max(l.fx + 60, x + 30), y - 66, "Bounty!", GOLD, 24);
    return "crate";
  },
  unpad: (_, { P, x, y }) => {
    P.feathers(x + 40, y - 40, CREAM, 14);
    P.shards(x + 40, y - 40, ["#3f7fc0", "#7fb0de"], 6, 4);
    return "flap";
  },
  sneak: (e, { l, P, x, y }) => {
    P.dust(x + 40, standY(l, e.from), CREAM_DEEP, 7);
    P.stars(x + 40, y - 40, "#c79be2", 4);
    return "swingHeavy";
  },
  popcorn: (e, { P, x, y }) => {
    // Down with a bounce to turn an eye that way, or gone off with nobody there to have it.
    P.ring(x, y - 4, e.gone ? 30 : 62, CREAM, 0, e.gone ? 14 : 24);
    P.shards(x, y - 8, [CREAM, CREAM_DEEP], e.gone ? 12 : 4, e.gone ? 5 : 3);
    return e.gone ? "pop" : "kernels";
  },
  golden: (e, { l, P, x, y }) => {
    P.ring(x, y - 40, 70, GOLD, 0, 26);
    P.ring(x, y - 40, 110, CREAM, 0, 32);
    P.stars(x, y - 40, GOLD, 14);
    P.word(Math.max(l.fx + 90, x), y - 102, GOLDEN_NAME[e.kind], GOLD, 26);
    return "super";
  },
  mend: (e, { P, x, y }) => {
    // A nurse's is all at once, and a mother hen's a little at a time.
    if (!e.big) return P.stars(x, y - 46, "#9ed58a", 1);
    P.mending(x, y - 34, 5);
    P.ring(x, y - 36, 40, "#cfe08a", 0, 18);
    return "mend";
  },
  pull: (e, { l, P, x, y, pails }) => {
    pails.push({ x: l.fx + e.x * CELL + 20, y: standY(l, e.from) - 34, tx: x + PAIL, ty: y + 2, t: 0 });
    P.ring(l.fx + e.x * CELL + 20, standY(l, e.from) - 56, 30, "#c3cad0");
    for (let i = 0; i < 3; i++) P.ring(x + 24, y - 62, 24 + i * 16, i % 2 ? "#c3cad0" : BARN, 3 + i, 16 + i * 3);
    return "clank";
  },
  lure: (e, { l, P, x }) => {
    P.stars(x + 46, standY(l, e.from) - 60, "#f0a3b8", 5);
    P.dust(x + 30, standY(l, e.from), CREAM_DEEP, 5);
    return "cooee";
  },
  power: (e, { g, l, P, x, y }) => {
    P.ring(x, y - 40, 62, STRAW, 0, 20);
    P.stars(x, y - 40, STRAW, 6);
    P.word(Math.max(l.fx + 70, x), y - 98, POWERS[e.kind]!.name, STRAW, 21);
    // His goes out over the whole yard, and hers over three lanes of it.
    if (e.kind === "rusty") for (let i = 0; i < 4; i++) P.ring(x + 40, y - 60, 170 + i * 130, i % 2 ? CREAM : STRAW, 2, 26 + i * 6);
    if (e.kind === "dot" || e.kind === "clover") for (const r of g.raiders) if (Math.abs(r.row - e.row) <= 1 && !r.under) {
      if (e.kind === "dot") P.dust(l.fx + r.x * CELL + 30, standY(l, r.row) - 14, SOIL, 6);
      else P.drops(l.fx + r.x * CELL + 24, standY(l, r.row) - 34, "#f0b840", 7);
    }
    return "power";
  },
  powerUp: (_, { P, x, y }) => {
    P.stars(x - 34, y - 64, GOLD, 4);
    return "ready";
  },
  pass: (e, { at, g, P, x, y }) => {
    const to = at(e.to[0]);
    P.feathers(x, y - 34, CREAM, 5);
    P.dust(x, y, CREAM_DEEP, 6);
    // Only for whoever she has come to: the other knows.
    if (e.who !== g.who) to.P.word(standX(to.l, e.to[1]), standY(to.l, e.to[0]) - 96, "Yours!", STRAW, 26);
    return "flap";
  },
  bell: (e, { g, say, jolt, P, l }) => {
    if (!e.rung) return e.who === g.who ? "bell3" : "call";
    const x = l.fx + (COLS * CELL) / 2, y = l.fy + (l.rows * CELL) / 2;
    for (let i = 0; i < 4; i++) P.ring(x, y, 170 + i * 150, i % 2 ? CREAM : GOLD, 2.4, 24 + i * 7);
    say("Dong!");
    jolt(5);
    return "joint";
  },
  give: (e, { hear }) => hear(e),
  call: (e, { hear }) => hear(e),
  joint: (e, { say, jolt, hear }) => {
    const cues = hear(e);
    say(`${JOINTS[e.joint].name}!`);
    if (e.joint === "volley" || e.joint === "chorus") jolt(6);
    return cues;
  },
  hatch: (e, { P, x, y }) => {
    P.shards(x, y - 30, [CREAM, CREAM_DEEP], 12, 4);
    P.stars(x, y - 30, e.bird ? STRAW : "#c9582c", 6);
    if (e.bird) P.word(x, y - 70, FLOCK[e.bird].name, STRAW, 22);
    return ["crack", e.bird ? "cheep" : "yip"];
  },
  send: (_, { P, x, y }) => {
    P.dust(x + 30, y, CREAM_DEEP, 8);
    return "yip";
  },
  wheel: () => "roll",
  parked: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 5);
    return "land";
  },
  nest: (_, { l, P, y }) => {
    P.stars(l.fx - 130, y - 20, STRAW, 10);
    P.word(l.fx - 60, y - 50, "Eggs!", STRAW, 26);
    return "round";
  },
  inside: (_, { l, P, y, jolt }) => {
    P.dust(l.fx - 120, y, CREAM_DEEP, 6);
    P.word(l.fx - 70, y - 50, "Got in!", CREAM, 24);
    jolt(5);
    return "dizzy";
  },
  armed: (_, { P, x, y }) => {
    P.spark(x + 22, y - 9, 9);
    return "tick";
  },
  land: (_, { P, x, y }) => {
    P.dust(x + 30, y, CREAM_DEEP, 5);
    return "flap";
  },
  bale: (_, { l, P, y, jolt }) => {
    P.dust(l.fx - 50, y, STRAW, 8);
    jolt(5);
    return "bale";
  },
  wave: (e, { g, say }) => {
    if (g.rush) say(`${ROUNDS[e.n - 1].name}!`);
    else if (e.last) say("The last of them!");
    else if (e.big) say("A big raid is coming!");
    else if (e.n === 1) say("Here they come!");
    return e.big || e.last ? "bell3" : e.n === 1 ? "bell" : "dig";
  },
  early: (e, { g, l, P }) => {
    const [x, y] = [l.early.x + l.early.w / 2, l.early.y + l.early.h + 84];
    if (e.bonus > 0) P.word(x, y, `+${e.bonus}`, STRAW, 24);
    const n = runOf(g)?.n ?? 0;
    if (n < 2) return "bell";
    P.word(x, y + 28, `${n} in a row`, CREAM, 21);
    return ["bell", "ready"];
  },
  runOver: (_, { l, P }) => {
    P.word(l.early.x + l.early.w / 2, l.early.y + l.early.h + 84, "Run over", CREAM, 24);
    return "dizzy";
  },
  // The other's belt is not heard, as it is not seen.
  deal: (e, { g }) => (e.who === undefined || e.who === g.who ? "tick" : undefined),
  mud: (_, { P, x, y }) => {
    P.drops(x, y - 30, "#80593a", 9);
    P.ring(x, y - 26, 40, "#946c47");
    return "dirt";
  },
  steal: (e, { P, x, y }) => {
    P.feathers(x, y - 50, "#1d1b22", 3, 1.4);
    P.word(x + 10, y - 60, e.fromStore ? "From the store!" : "Stolen!", CREAM, 18);
    return "dizzy";
  },
  surface: (_, { P, x, y }) => {
    P.thump(x + 20, y, 34, SOIL);
    return "dirt";
  },
  roar: (_, { g, P, x, y, jolt, announce }) => {
    // Only the bosses do, and there is never more than one of them.
    const fox = g.raiders.some((r) => r.kind === "reynard");
    for (let i = 0; i < (fox ? 3 : 4); i++) P.ring(x + 20 - i * 26, y - 80, 60 + i * 40, i % 2 ? CREAM : "#c9a27a", -5 - i * 1.5, 26 + i * 4);
    announce(fox ? "reynard" : "bruin");
    if (!fox) jolt(8);
    return fox ? "yip" : "wallop";
  },
  dash: (_, { P, x, y, announce }) => {
    P.dust(x + 110, y, CREAM_DEEP, 9);
    P.ring(x + 110, y - 30, 34, CREAM_DEEP, 3, 14);
    announce("reynard");
    return "swingHeavy";
  },
  swat: (_, { P, x, y, jolt }) => {
    P.spark(x, y - 40, 18);
    jolt(7);
    return "wallop";
  },
  promote: (e, { g, P, x, y }) => {
    P.ring(x, y - 40, 58, STRAW, 0, 22);
    P.stars(x, y - 40, STRAW, 9);
    P.stars(x, y - 40, CREAM, 5);
    P.feathers(x, y - 40, drawnIn(g, e.kind).colors.body, 5, 1.8);
    P.word(x, y - 96, "Promoted", STRAW, 22);
    return "round";
  },
  rebuild: (_, { l, P, y }) => {
    P.thump(l.fx - 62, y, 40, STRAW_DEEP);
    P.shards(l.fx - 62, y - 24, [STRAW, STRAW_DEEP], 9);
    return ["thump", "land"];
  },
  offer: () => "bell",
  getUp: (_, { P, x, y }) => {
    P.stars(x, y - 60, CREAM, 6);
    P.dust(x, y, CREAM_DEEP, 6);
    return "flap";
  },
  split: (e, { P, x, y }) => {
    // Whoever was in it, out all ways at once.
    P.ring(x + 40, y - 30, 40, CREAM_DEEP);
    if (e.kind === "coat") P.shards(x + 40, y - 50, [STRAW, STRAW_DEEP], 8);
    if (e.kind === "sledge") P.shards(x + 50, y - 30, [BARN, "#8a5a34", CREAM], 12, 4);
    return e.kind === "coat" ? "flap" : e.kind === "sledge" ? ["crack", "yip"] : "squeak";
  },
  howl: (e, { g, l, P, x, y, jolt, announce }) => {
    for (let i = 0; i < (e.short ? 2 : 5); i++) P.ring(x + 40, y - 120, (e.short ? 50 : 90) + i * 62, i % 2 ? "#cfe4f2" : CREAM, 2, 28 + i * 6);
    for (const r of g.raiders) if (r.keen) P.stars(l.fx + r.x * CELL + 30, standY(l, r.row) - 40, "#bfe3f5", 3);
    announce("boreas");
    if (e.short) P.word(x + 40, y - 150, "Cut short!", STRAW, 24);
    else jolt(6);
    return e.short ? "growl" : "howl";
  },
  hush: (_, { P, x, y }) => {
    P.word(x + 40, y - 150, "Spoilt!", STRAW, 26);
    P.stars(x + 40, y - 110, STRAW, 5);
    return "dizzy";
  },
  leaves: (_, { P, x, y }) => {
    P.ring(x + 40, y - 30, HEDGEHOG.reach * CELL, "#cfe08a", 0, 26);
    return "leaves";
  },
  leaf: (e, { P, x, y }) => {
    P.mending(x + raiderLength(e.kind) / 2, y - raiderHeight(e.kind) * 0.7, 3);
  },
  slide: (e, { P, x, y }) => {
    P.ring(x + 40, y - 4, 34, "#e6f7ff", e.back ? 4 : -4, 16);
    return "slide";
  },
  snap: (e, { say }) => {
    if (e.what === "over") say("Milder again");
    else if (e.what === "on") say("A cold snap!");
    return e.what === "over" ? "ready" : "wind";
  },
  aim: (e, at) => aimEffect(e.what, at),
  weather: (e, { say }) => {
    if (e.id === "wind") {
      say(e.what === "coming" ? "The wind is getting up" : e.what === "over" ? "The wind has dropped" : e.way > 0 ? "Wind at your back!" : "Wind in your face!");
      return e.what === "coming" ? "wind" : e.what === "on" ? "gust" : "ready";
    }
    say(e.what === "coming" ? "The clouds are parting" : e.what === "over" ? "Dark again" : "A clear moon!");
    return e.what === "over" ? "ready" : "moon";
  },
  flood: (e, { l, P, say }) => {
    if (e.what === "coming") say("The ditch is glugging");
    else if (e.what === "on") say(e.rows.length > 1 ? "The river is up in two lanes!" : "The river is up!");
    else say("The river has gone down");
    // Bubbles along the lane beforehand, and a splash the length of it when it comes.
    for (const row of e.rows) for (let i = 0; i < 6; i++) {
      const at = l.fx + (0.8 + i * 1.5) * CELL;
      if (e.what === "on") P.drops(at, standY(l, row) - 14, "#cfe9f2", 5);
      else P.ring(at, standY(l, row) - 6, e.what === "coming" ? 13 : 26, "#cfe9f2", 0, 22 + i * 3);
    }
    return e.what === "coming" ? "glug" : e.what === "on" ? "flood" : "drain";
  },
  brolly: (_, { P, x, y }) => {
    P.ring(x + 62, y - 40, 44, CREAM, 3, 14);
    P.drops(x + 66, y - 44, "#cfe9f2", 7);
    return "brolly";
  },
  wilt: (_, { P, x, y }) => {
    P.word(x + 40, y - 92, "Phew!", STRAW, 24);
    P.drops(x + 40, y - 74, "#bfe6f5", 3);
    return "phew";
  },
  pour: (_, { P, x, y }) => {
    P.drops(x + 20, y - 46, "#f6e27a", 6);
    return "pour";
  },
  cloudburst: (e, { l, P, jolt }) => {
    for (const row of e.rows) for (let i = 0; i < 9; i++) P.drops(l.fx + (0.5 + i) * CELL, standY(l, row) - 60, "#7cc4e6", 4);
    jolt(5);
    return ["rain", "flood"];
  },
  singe: (_, { P, x, y }) => {
    P.dust(x + 34, y - 30, "#5b4a45", 2);
    P.drops(x + 34, y - 24, "#ff9a4a", 3);
    return "singe";
  },
  dogOff: (_, { g, l, P, y }) => {
    P.dust(l.fx + (g.dog?.x ?? 0) * CELL, y + 4, CREAM_DEEP, 6);
    return "whistle";
  },
  bark: (_, { P, x, y }) => {
    for (let i = 0; i < 3; i++) P.ring(x + 44 + i * 20, y - 34, 26 + i * 24, i % 2 ? CREAM : STRAW, 5 + i, 18 + i * 4);
    P.word(x + 4, y - 74, "Woof!", STRAW, 24);
    return "bark";
  },
  dogUp: (_, { l, P, y }) => {
    P.stars(l.fx - 24, y - 44, STRAW, 4);
    return "ready";
  },
  friendGo: (e, { l, P, y }) => {
    P.dust(l.fx - 18, y + 4, CREAM_DEEP, 4);
    return e.id === "goose" ? "gooseHiss" : "mrrp";
  },
  friendUp: (e, { l, P, y }) => {
    // She is on guard whatever happens, and needs no more than a glint to say so.
    P.stars(l.fx - 24, y - 44, STRAW, e.id === "goose" ? 2 : 4);
    if (e.id === "cat") return "ready";
  },
  honk: (e, { l, P, x }) => {
    const from = l.fx - 4, y = standY(l, e.row) - 54, to = standY(l, e.to);
    for (let i = 0; i < 3; i++) P.ring(from + 30 + i * 24, y, 24 + i * 22, i % 2 ? CREAM : STRAW, 6 + i, 18 + i * 4);
    P.word(from + 40, y - 26, "Honk!", STRAW, 24);
    // And whoever it was has been seen.
    P.ring(x + 34, to - 40, 46, STRAW, 0, 22);
    P.word(x + 34, to - 84, "!", STRAW, 34);
    return "honk";
  },
  gooseHiss: (_, { l, P, x, y }) => {
    P.word(l.fx + 40, y - 70, "Hssss", CREAM, 20);
    P.dust(x + 30, y - 8, CREAM_DEEP, 5);
    return "gooseHiss";
  },
  pounce: (e, { P, x, y }) => {
    P.dust(x + 26, y, CREAM_DEEP, e.how === "feet" ? 4 : 9);
    P.word(x + 10, y - 74, e.how === "off" ? "Mine!" : e.how === "over" ? "Got you!" : "Mrow?", e.how === "feet" ? CREAM : STRAW, 22);
    if (e.how !== "feet") P.shards(x + 28, y - 30, ["#8b8791", "#a8683c", CREAM], 6);
    return e.how === "off" ? ["yowl", "thump"] : e.how === "over" ? "yowl" : "meow";
  },
  rustle: (_, { P, x, y }) => {
    // Bits of leaf off the tops, whoever it is.
    P.shards(x, y - 74, ["#98a53c", "#c9b24a"], 3, 3);
    return "rustle";
  },
  cut: (_, { P, x, y }) => {
    P.shards(x, y - 34, ["#98a53c", "#6f7d2a", STRAW], 9, 5);
    return "swish";
  },
  smoulder: (_, { P, x, y }) => {
    P.ring(x, y - 18, 58, "#8f8780", 0, 26);
    P.dust(x, y - 20, "#8f8780", 5);
    return "smoke";
  },
  alight: (_, { P, x, y }) => {
    P.ring(x, y - 24, 60, "#f58a2e", 0, 18);
    P.drops(x, y - 30, "#ffb347", 8);
    return "catch";
  },
  scorch: (e, { g, P, x, y }) => {
    P.drops(x + ("col" in e ? 0 : 6), y - 26, "#ff9a4a", 2);
    if (g.tick % HZ < HZ / 2) return "scorch";
  },
  fireOut: (e, { P, x, y }) => {
    if (e.doused) P.ring(x, y - 20, 50, "#dfe9ee", 0, 20);
    P.dust(x, y - 14, e.doused ? "#e6eef2" : "#5d5250", e.doused ? 9 : 4);
    if (e.doused) return "hiss";
  },
  lift: (_, { P, x, y }) => {
    P.dust(x + 20, y, CREAM_DEEP, 6);
    P.word(x + 20, y - 90, "Stolen!", CREAM, 22);
    return ["squeak", "flap"];
  },
  letGo: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 8);
    P.ring(x, y - 20, 40, STRAW, 0, 18);
    return "land";
  },
  trot: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 7);
    return "trot";
  },
  trotted: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 5);
    return "land";
  },
  madeOff: (_, { l, P, x, y }) => {
    P.word(Math.min(x - 60, l.fx + 8.4 * CELL), y - 70, "Made off with it!", CREAM, 22);
    return "dizzy";
  },
  charge: (_, { P, x, y, announce }) => {
    P.dust(x + 130, y, SOIL, 12);
    P.ring(x + 100, y - 40, 60, CREAM_DEEP, 3, 18);
    announce("tusker");
    return "gallop";
  },
  crash: (e, { P, x, y, jolt }) => {
    P.ring(x + 10, y - 60, 70, CREAM, 0, 22);
    P.stars(x + 30, y - 90, STRAW, 12);
    if (e.into === "mud") P.drops(x, y - 20, "#80593a", 14);
    if (e.into === "honey") P.drops(x + 30, y - 16, "#f0b840", 12);
    P.word(x + 60, y - 140, e.into === "honey" ? "Tripped!" : "Crash!", STRAW, 26);
    jolt(e.into === "honey" ? 5 : 9);
    return ["wallop", "dizzy"];
  },
  shove: (_, { P, x, y, jolt }) => {
    P.spark(x, y - 40, 14);
    P.dust(x + 20, y, CREAM_DEEP, 8);
    jolt(6);
    return "wallop";
  },
  splash: (_, { P, x, y }) => {
    P.drops(x + 40, y - 14, WATER, 14);
    P.ring(x + 40, y - 6, 52, "#e6f5fb", 0, 22);
    return "splash";
  },
  hop: (_, { P, x, y }) => {
    P.dust(x + 40, y, CREAM_DEEP, 4);
  },
  plop: (e, { g, P, x, y }) => {
    if (inWater(g, e.row)) P.drops(x + 40, y - 14, WATER, 10);
    else P.dust(x + 40, y, CREAM_DEEP, 5);
    return inWater(g, e.row) ? "splash" : "land";
  },
  stab: (e, { P, x, y, jolt }) => {
    P.spark(x, y - 30, 14);
    if (e.into === "bird") jolt(5);
    if (e.into === "bird" || e.into === "tool") return "wallop";
    P.stars(x, y - 40, STRAW, 10);
    P.shards(x, y - 8, [SOIL, "#5a3b22"], 8, 4);
    P.word(x, y - 104, e.into === "tom" ? "Clonk!" : "Missed! Stuck!", STRAW, 26);
    jolt(6);
    return e.into === "tom" ? ["clank", "dizzy"] : ["thump", "dizzy"];
  },
  wingbeat: (e, { l, P, x, y, jolt }) => {
    P.dust(x + 60, standY(l, e.from), CREAM_DEEP, 12);
    P.feathers(x + 70, standY(l, e.from) - 60, "#8399a8", 6);
    P.ring(x + 60, y - 6, 80, CREAM, 0, 22);
    jolt(5);
    return ["flap", "gust"];
  },
  riverCall: (_, { l, P, x, y, jolt }) => {
    for (let i = 0; i < 4; i++) P.ring(x + 60, y - 150, 80 + i * 60, i % 2 ? WATER : CREAM, 2, 26 + i * 6);
    P.word(x + 60, Math.max(l.fy + 40, y - 176), "Up it comes!", WATER, 24);
    jolt(6);
    return ["kraak", "splash"];
  },
  tailOff: (_, { P, x, y, tails }) => {
    tails.push({ x: x + 62, y, t: 0 });
    P.dust(x + 40, y, CREAM_DEEP, 9);
    P.word(x + 50, y - 58, "Only its tail!", CREAM, 22);
    return ["pop", "scuttle"];
  },
  butt: (e, { l, P, x, y, jolt }) => {
    P.spark(x + 14, y - 34, 14);
    P.dust(x + 30, y, CREAM_DEEP, 7);
    if (e.into === "back") for (const i of [0, 1, 2]) P.ring(standX(l, e.col - 1) + 34 - i * 14, y - 24, 18 + i * 5, CREAM, -2, 12 + i * 3);
    if (e.into === "tom") {
      P.stars(x + 40, y - 70, STRAW, 10);
      P.word(x + 40, y - 104, "Clonk!", STRAW, 26);
    }
    jolt(e.into === "tom" ? 6 : 4);
    return e.into === "tom" ? ["clank", "dizzy"] : "wallop";
  },
  tail: (e, { P, x, y, announce, jolt }) => {
    if (e.what === "open") {
      announce("percival");
      for (let i = 0; i < 4; i++) P.ring(x + 90, y - 60, 90 + i * 56, i % 2 ? "#27b0c4" : STRAW, -1, 24 + i * 6);
      P.stars(x + 60, y - 120, STRAW, 12);
      P.word(x + 60, y - 176, "Ta-da!", STRAW, 28);
      jolt(4);
      return ["tada", "gust"];
    }
    if (e.what === "wet") {
      P.drops(x + 110, y - 40, "#cfe9f2", 12);
      P.word(x + 60, y - 150, "Soggy!", CREAM, 24);
      return "splash";
    }
    P.dust(x + 120, y, CREAM_DEEP, 6);
    return "flap";
  },
  slink: (e, { g, P, x, y, say, runs }) => {
    if (e.what === "comes") say(`Slink, ${COMES[e.plan]}!`);
    else if (e.what === "beaten") {
      runs.push({ x, y, t: 0 });
      say(g.level.showdown && g.wave === g.plan.length ? "Slink has had enough!" : "Slink is off!");
      P.dust(x + 40, y, CREAM_DEEP, 9);
      P.stars(x + 40, y - 40, STRAW, 8);
    } else if (e.what === "away") say("Slink got away with it!");
    else if (e.what === "dig") P.dust(x + 30, y, SOIL, 12);
    return e.what === "dig" ? "dig" : e.what === "away" ? "dizzy" : "yip";
  },
  sally: (e, { g, P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 8);
    P.feathers(x, y - 40, drawnIn(g, e.kind).colors.body, 3, 1.6);
    return "swingHeavy";
  },
  turnBack: (_, { P, x, y }) => void P.dust(x, y, CREAM_DEEP, 5),
  backHome: (_, { P, x, y }) => {
    P.dust(x, y, CREAM_DEEP, 6);
    return "land";
  },
  jab: (e, { P, x, y }) => {
    if (e.den) P.shards(x + 4, y - 26, [SOIL, "#b98a5a", CREAM_DEEP], e.kind === "duke" ? 9 : 3);
    else P.stars(x + 12, y - 40, CREAM, e.kind === "duke" ? 6 : 2);
    return e.kind === "duke" ? "thump" : e.den ? "dirt" : "peck";
  },
  denPiece: (_, { l, P, y, jolt }) => {
    P.shards(denX(l), y - 50, ["#b98a5a", "#8a6238", SOIL], 14, 6);
    P.dust(denX(l), y - 20, CREAM_DEEP, 10);
    jolt(6);
    return ["crack", "thump"];
  },
  denDown: (e, { l, P, y, jolt, say }) => {
    P.boom(denX(l), y - 24, 90, SOIL, true);
    P.shards(denX(l), y - 50, ["#b98a5a", "#8a6238", SOIL], 20, 7);
    jolt(11);
    if (e.left) say(e.left === 1 ? "One den to go!" : "That den is down!");
    return ["boom", "round"];
  },
  gate: (e, { l, P, y, say, jolt }) => {
    const x = l.fx + 9.2 * CELL;
    if (e.what === "bar") {
      P.stars(x, y - 40, STRAW, 6);
      return "clank";
    }
    P.dust(x, y, CREAM_DEEP, e.what === "rattle" ? 4 : 9);
    say({ rattle: "Something is at the gate", open: "The gate is open!", shut: "The gate is shut", held: "The bar held!" }[e.what]);
    if (e.what === "open") jolt(6);
    return e.what === "open" ? ["crack", "thump"] : e.what === "held" ? ["thump", "ready"] : e.what === "shut" ? "clank" : ["bell3", "clank"];
  },
  bothEnds: (_, { say, jolt }) => {
    say("They have come round the back!");
    jolt(6);
    return ["bell3", "thump"];
  },
  goesRound: (_, { P, x, y }) => {
    P.dust(x + 20, y, SOIL, 8);
    P.word(x + 30, y - 84, "Round the back!", CREAM, 24);
    return ["growl", "dirt"];
  },
  halfway: (e, at) => halfEffect(e, at),
  gang: (e, at) => gangEffect(e, at),
  won: (_, at) => {
    if (!at.g.lead) cheer(at);
  },
  lost: (_, at) => {
    // It was the player who got in.
    if (at.g.lead) cheer(at);
    at.jolt(10);
  },
  // The sheet it was picked on has its own sound.
  boon: () => {},
  // Not a bell: that would be raiders.
  cow: (e, at) => cowEffect(e, at),
  owl: (e, at) => owlEffect(e, at),
  pedlar: () => "gift",
  bargain: (e, { l, P }) => {
    if (!e.id) return;
    // Whatever it was changes wings where he is standing.
    P.stars(l.fx + 2.1 * CELL, l.fy + ROWS * CELL - 30, STRAW, 6);
  },
  pocket: (e, at) => pocketEffect(e.id, at),
  vane: ({ what, to }, { say, turned }) => {
    if (what === "over") {
      say({ wind: "The wind has dropped", rain: "The rain has stopped", fog: "The fog has lifted" }[to]);
      return "ready";
    }
    turned(to);
    say({ wind: "Wind at your back!", rain: "Down comes the rain!", fog: "Down comes the fog!" }[to]);
    return ({ wind: "gust", rain: "rain", fog: "wind" } as const)[to];
  },
  wonOver: (e, at) => wonEffect(e, at),
  fete: (e, at) => feteEffect(e, at),
  cart: (e, at) => cartEffect(e, at),
  firework: (_, { P, x, y, jolt }) => {
    P.boom(x - 40, y - 40, 70, STRAW, false);
    for (const [i, c] of [STRAW, CREAM, "#ee8f3b", BARN].entries()) P.stars(x - 80 + i * 30, y - 70 + (i % 2) * 50, c, 7);
    jolt(6);
    return "bigBoom";
  },
};

/** What somebody who has been won over is about. What it is doing can be seen, so there is not much said. */
function wonEffect(e: Of<"wonOver">, { P, x, y, jolt }: At): Cue | Cue[] | void {
  const over = y - raiderHeight(e.kind);
  switch (e.what) {
    case "over":
      P.stars(x + 40, over - 10, STRAW, 8);
      P.word(x + 40, over - 44, "All yours", CREAM, 26);
      return ["munch", "gift"];
    case "bite": return void P.spark(x + 8, y - 34, 12);
    case "beaten":
    case "tired":
      P.dust(x - 30, y, CREAM_DEEP, 7);
      P.word(x - 20, over - 20, e.what === "tired" ? "Done its bit" : "Had enough", CREAM, 24);
      return "yip";
    case "corn":
      if (e.kind !== "mole") return "kernels";
      P.dust(x - 6, y - 4, SOIL, 8);
      return "dig";
    case "leaf":
      P.mending(x, y - 60, 5);
      return "mend";
    case "swoop":
      P.feathers(x, y - 50, "#a5703f", 6);
      P.spark(x + 14, y - 40, 20);
      return "flap";
    case "bowled":
      P.dust(x - 30, y, CREAM_DEEP, 9);
      jolt(4);
      return "thump";
  }
}

/** Something out of a pocket. A firework is seen going by, so there is only the sound of it. */
function pocketEffect(id: PocketId, { g, l, P, say }: At): Cue | void {
  switch (id) {
    case "firework": return "fizz";
    case "bell":
      say("Supper time!");
      for (let row = 0; row < l.rows; row++) P.ring(l.fx + COLS * CELL - 20, l.fy + (row + 0.5) * CELL, 30, STRAW);
      return "supper";
    case "lolly":
      say("Lollies!");
      for (const b of g.birds) P.stars(standX(l, b.col), standY(l, b.row) - 60, STRAW, 4);
      return "power";
    // There is more to say of whoever had it: see above.
    case "treats": return;
    case "flour":
      say("Atishoo!");
      for (let row = 0; row < l.rows; row++) for (let col = 1; col < COLS; col += 2) P.dust(standX(l, col), standY(l, row) - 40, CREAM, 5);
      for (const r of g.raiders) P.dust(l.fx + r.x * CELL + 30, standY(l, r.row) - 40, CREAM, 6);
      return "sneeze";
    // What it brings has its own say.
    case "vane": return "squeak";
  }
}

/** Whether it was at the far end of a yard with a hedge at either end. */
export const isAway = (e: GameEvent): boolean => ("row" in e ? isFar(e.row) : "y" in e && e.y > ACROSS - 2);

/** Shows something that has happened, and returns the sounds for it. */
export function effectOf(e: GameEvent, show: Show): Cue[] {
  const { g, l } = show;
  // On a square, somewhere along a lane, or, for corn, anywhere on the grass.
  const x = "col" in e ? standX(l, e.col) : "x" in e ? l.fx + e.x * CELL : 0;
  const y = "row" in e ? standY(l, e.row) + (BENDS.has(e.type) && "x" in e ? bendAt(g.level.terrain, e.row, e.x) * CELL : 0) : "y" in e ? l.fy + e.y * CELL : 0;
  const cues = (EFFECTS[e.type] as (e: GameEvent, at: At) => Cue | Cue[] | void)(e, { ...show, x, y });
  return Array.isArray(cues) ? cues : cues ? [cues] : [];
}
