import { bendAt } from "../../game/nights/crossing";
import {
  CAT, GOOSE, carriesNext, friendReady, friendRest, hissesAt, honksAt, trips, whyNotFriend, type Friend, type FriendId,
} from "../../game/nights/friend";
import { isWater } from "../../game/core/grid";
import { isFlooded } from "../../game/core/ground";
import type { Game, Raider } from "../../game/core/types";
import { BARN, CARROT, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { CELL, type Layout } from "../layout";
import { ROOM, dogInHand, drawDog, markDog, onDog, paw } from "./dog";
import { lively } from "./snow";
import { drawRipple, fillRound, oval } from "./things";

// Whoever comes along in Fern's place: Mildred the goose and Tibbs the barn cat, how they look at whatever they are up
// to, and what is shown of what they would do. Both face the hedge, and he only turns round to go home.

type Ctx = CanvasRenderingContext2D;

const FUR = "#8b8791";
const FUR_LIT = "#aaa6af";
const FUR_DEEP = "#5d5964";
const PINK = "#e58a8a";

// ---- Mildred ----

export interface GoosePose {
  how: "stand" | "walk" | "honk" | "hiss" | "puffed";
  /** Ticks, or how far she has walked. */
  t: number;
}

/** A line as thick as a neck, from her shoulders to her head and through whatever is between. */
function neck(ctx: Ctx, from: readonly [number, number], by: readonly [number, number], to: readonly [number, number], w: number, fill: string) {
  ctx.strokeStyle = fill;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.quadraticCurveTo(...by, ...to);
  ctx.stroke();
}

/** Her head, with the middle of it at the origin. `open` is how wide her beak is. */
function gooseHead(ctx: Ctx, open: number, shut: boolean) {
  for (const s of open > 0 ? [1, -1] : [0]) {
    ctx.save();
    ctx.rotate(s * open * 0.34);
    ctx.fillStyle = s > 0 ? "#c9702a" : CARROT;
    ctx.beginPath();
    ctx.moveTo(3, -5);
    ctx.quadraticCurveTo(14, -4, 21, 1);
    ctx.quadraticCurveTo(13, 5, 3, 5);
    ctx.fill();
    ctx.restore();
  }
  oval(ctx, 0, 0, 9, 8, CREAM);
  if (shut) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(2, -2, 2.6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else oval(ctx, 2.6, -2, 2, 2.4, INK);
}

/** Mildred at the origin, feet on the ground and facing right. */
export function drawGoose(ctx: Ctx, { how, t }: GoosePose) {
  const moves = lively();
  const loud = how === "honk" || how === "hiss";
  ctx.save();
  ctx.lineCap = "round";
  const step = how === "walk" ? Math.sin(t) : 0;
  const breath = moves && !loud ? Math.sin(t * (how === "puffed" ? 0.14 : 0.05)) * (how === "puffed" ? 1.6 : 0.7) : 0;
  // Two flat feet, a leg to each.
  for (const [x, s] of [[-4, step], [5, -step]] as const) {
    const up = Math.max(0, s) * 4;
    ctx.strokeStyle = CARROT;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(x, -12);
    ctx.lineTo(x + s * 3, -2 - up);
    ctx.stroke();
    oval(ctx, x + 3 + s * 3, -1.6 - up, 6.4, 2.6, CARROT);
  }
  ctx.rotate(step * 0.07);
  // Tail, body, and a wing: up and out when she means it.
  ctx.fillStyle = CREAM_DEEP;
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  ctx.lineTo(-33, -35 - (loud ? 5 : 0));
  ctx.lineTo(-19, -14);
  ctx.fill();
  oval(ctx, -2, -21 - breath * 0.4, 22, 13.5 + breath, CREAM);
  oval(ctx, -2, -13, 17, 5, CREAM_DEEP);
  if (loud) {
    const beat = moves ? Math.sin(t * 0.55) * 0.16 : 0;
    ctx.save();
    ctx.translate(2, -28);
    ctx.rotate(-2.2 + beat);
    for (const [y, r] of [[6, 21], [0, 25], [-6, 22]] as const) oval(ctx, r * 0.72, y, r * 0.72, 5, y ? CREAM_DEEP : CREAM);
    ctx.restore();
  } else {
    oval(ctx, -6, -23 - breath * 0.4, 14, 8, CREAM_DEEP, -0.12);
    oval(ctx, -7, -25 - breath * 0.4, 13, 6.4, CREAM, -0.12);
  }
  // Up and round for a look about, straight out in front to say something, and down between her shoulders to get over it.
  const nod = how === "walk" ? step * 2 : 0;
  const [by, to]: [[number, number], [number, number]] = how === "honk"
    ? [[20, -36], [32, -54]]
    : how === "hiss" ? [[22, -30], [42, -23]] : how === "puffed" ? [[24, -36], [15, -42]] : [[23, -40], [15 + nod, -62 - breath]];
  neck(ctx, [12, -24], by, to, 10, CREAM);
  // Her neckerchief is green, and tied at the back.
  ctx.save();
  ctx.translate(16, how === "puffed" ? -30 : how === "hiss" ? -28 : -34);
  ctx.rotate(how === "hiss" ? 1.3 : 0.2);
  fillRound(ctx, -7.5, -3, 15, 6, 3, LEAF);
  oval(ctx, -9, 2, 4, 2.6, LEAF, 0.6);
  ctx.restore();
  ctx.translate(...to);
  ctx.rotate(how === "honk" ? -0.35 : how === "hiss" ? 0.05 : how === "puffed" ? 0.22 : 0);
  gooseHead(ctx, how === "honk" ? 1 : how === "hiss" ? 0.6 : 0, how === "puffed");
  ctx.restore();
}

// ---- Tibbs ----

export interface CatPose {
  how: "sit" | "alert" | "stalk" | "run" | "pounce" | "sleep";
  t: number;
  /** He has somebody by the scruff. */
  caught?: boolean;
}

/** His tail, from where it joins him, by where it bends to its tip, which is pale. */
function catTail(ctx: Ctx, x: number, y: number, bx: number, by: number, tx: number, ty: number) {
  for (const [w, fill, dash] of [[7, FUR, []], [3, FUR_DEEP, [2.5, 7]]] as const) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.setLineDash([...dash]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(bx, by, tx, ty);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  oval(ctx, tx, ty, 3.8, 3.8, CREAM);
}

/** His head, with the middle of it at the origin. */
function catHead(ctx: Ctx, eyes: "open" | "narrow" | "shut", ears = 0) {
  for (const [x, fill] of [[5, FUR_LIT], [-6, FUR]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - 6, -5);
    ctx.lineTo(x - 2 - ears * 4, -19 + ears * 6);
    ctx.lineTo(x + 6, -7);
    ctx.fill();
  }
  oval(ctx, 0, 0, 12.5, 10.5, FUR);
  // Stripes over his brow, and a white muzzle.
  for (const x of [-5, -1, 3]) fillRound(ctx, x, -10, 2, 5, 1, FUR_DEEP);
  oval(ctx, 8, 3.4, 6.6, 5, CREAM);
  oval(ctx, 12.4, 0.8, 2.2, 1.6, PINK);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const y of [1, 5]) {
    ctx.moveTo(8, 3 + (y - 3) * 0.3);
    ctx.lineTo(23, y);
  }
  ctx.stroke();
  if (eyes === "shut") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(3, -3, 2.8, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    oval(ctx, 4, -2.4, 3.4, eyes === "narrow" ? 2.2 : 3.4, "#dfe27a");
    oval(ctx, 5, -2.4, 1.2, eyes === "narrow" ? 1.9 : 3, INK);
  }
}

const collar = (ctx: Ctx, x: number, y: number, a: number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  fillRound(ctx, -8, -2.2, 16, 4.4, 2.2, BARN);
  oval(ctx, 5, 4, 3.2, 3.4, STRAW);
  oval(ctx, 5, 5, 1, 1.2, STRAW_DEEP);
  ctx.restore();
};

const catLeg = (ctx: Ctx, x: number, y: number, tx: number, ty: number, fill: string) => {
  ctx.strokeStyle = fill;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  oval(ctx, tx + 1, ty - 1, 4, 2.8, CREAM);
};

/** Whoever it was, by the scruff and thinking better of it: a long brown somebody with its paws hanging. */
function scruffed(ctx: Ctx, x: number, y: number) {
  ctx.strokeStyle = "#a8683c";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 10, y + 8, x + 6, y + 20);
  ctx.stroke();
  oval(ctx, x - 1, y - 1, 6.5, 5.4, "#a8683c", 0.5);
  oval(ctx, x + 4, y + 10, 3, 8, CREAM_DEEP, -0.2);
  oval(ctx, x - 5, y + 1, 1.5, 1.5, INK);
}

/** His back and what is under it, along the ground. */
function catBody(ctx: Ctx, y: number, rx: number, tilt: number) {
  ctx.save();
  ctx.translate(0, y);
  ctx.rotate(tilt);
  oval(ctx, 0, 0, rx, 10, FUR);
  oval(ctx, 3, 5, rx * 0.7, 4, CREAM_DEEP);
  for (const x of [-13, -5, 3, 11]) fillRound(ctx, x, -9.4, 3, 8, 1.5, FUR_DEEP);
  ctx.restore();
}

/** Tibbs at the origin, feet on the ground and facing right. */
export function drawCat(ctx: Ctx, { how, t, caught }: CatPose) {
  const moves = lively();
  ctx.save();
  ctx.lineCap = "round";
  if (how === "sit" || how === "alert") {
    const up = how === "alert";
    const swish = moves ? Math.sin(t * (up ? 0.22 : 0.05)) * 5 : 2;
    const breath = moves ? Math.sin(t * 0.05) * 0.7 : 0;
    catTail(ctx, -13, -5, -30, -2, -33, -17 - swish);
    ctx.fillStyle = FUR;
    ctx.beginPath();
    ctx.moveTo(-17, -1);
    ctx.quadraticCurveTo(-21, -23, -3, -34 - breath);
    ctx.quadraticCurveTo(9, -38 - breath, 11, -24);
    ctx.lineTo(9, -1);
    ctx.fill();
    for (const [x, y] of [[-15, -20], [-12, -25], [-17, -14]]) fillRound(ctx, x, y, 9, 2.8, 1.4, FUR_DEEP);
    oval(ctx, 7, -20, 5.6, 11, CREAM, 0.08);
    catLeg(ctx, 5, -15, 5, 0, FUR_LIT);
    catLeg(ctx, 9, -15, 10, 0, FUR);
    oval(ctx, -8, -8, 10, 8, FUR_LIT);
    oval(ctx, -3, -2, 7, 2.8, CREAM);
    collar(ctx, 5, -33 - breath, 0.15);
    ctx.translate(5, -44 - breath - (up ? 2 : 0));
    catHead(ctx, up ? "open" : "narrow");
  } else if (how === "sleep") {
    // A ring of cat, with his tail over his nose.
    const breath = moves ? Math.sin(t * 0.07) * 1.1 : 0;
    oval(ctx, -2, -10 - breath * 0.4, 23, 11 + breath, FUR);
    for (const x of [-15, -8, -1]) fillRound(ctx, x, -20 - breath, 3, 8, 1.5, FUR_DEEP);
    oval(ctx, -3, -4, 18, 4, CREAM_DEEP);
    ctx.save();
    ctx.translate(13, -10);
    ctx.rotate(0.35);
    catHead(ctx, "shut", 0.3);
    ctx.restore();
    catTail(ctx, -20, -5, 0, 5, 20, -3);
  } else if (how === "stalk") {
    // Flat to the ground, and his behind has a life of its own.
    const wag = moves ? Math.sin(t * 0.9) * 2.2 : 0;
    catTail(ctx, -22, -13, -36, -12, -42, -20 - wag * 2);
    catLeg(ctx, -14, -8, -18, 0, FUR_LIT);
    catLeg(ctx, 15, -6, 24, 0, FUR);
    catBody(ctx, -12, 24, 0.16);
    oval(ctx, -14, -13 + wag * 0.5, 11, 9.6, FUR);
    collar(ctx, 20, -13, 0.7);
    ctx.translate(27, -17);
    catHead(ctx, "open", 0.4);
  } else {
    const hit = how === "pounce";
    // Up in the air with both front paws out, and down again. Running, all four go by how far he has gone.
    const over = hit ? Math.min(1, t / CAT.pounce) : 0;
    const up = hit ? Math.sin(Math.min(1, over * 2.2) * Math.PI) * 24 : Math.abs(Math.sin(t * 0.5)) * 6;
    const reach = hit ? 0 : Math.sin(t * 0.5) * 12;
    ctx.translate(hit ? Math.min(1, over * 2) * 12 : 0, -up);
    ctx.rotate(hit ? 0.3 * Math.cos(Math.min(1, over * 2.2) * Math.PI) * -1 : 0);
    catTail(ctx, -20, -20, -34, -24, -38, hit ? -44 : -34 - reach * 0.4);
    for (const [r, fill] of [[-reach, FUR_LIT], [reach, FUR]] as const) {
      catLeg(ctx, -14, -14, -16 + (hit ? -6 : r), 0, fill);
      catLeg(ctx, 13, -14, 14 + (hit ? 12 : -r), hit ? -6 : 0, fill);
    }
    catBody(ctx, -18, 23, hit ? -0.08 : reach * 0.006);
    collar(ctx, 20, -23, 0.6);
    ctx.translate(26, -29);
    catHead(ctx, hit ? "open" : "narrow", hit ? 0.8 : 0.2);
    if (caught) scruffed(ctx, 16, 5);
  }
  ctx.restore();
}

/** Any of the three on a picture a hundred across. */
export function drawFriend(ctx: Ctx, id: FriendId) {
  ctx.save();
  ctx.translate(id === "goose" ? 46 : 51, 94);
  ctx.scale(id === "goose" ? 1.26 : 1.3, id === "goose" ? 1.26 : 1.3);
  if (id === "fern") {
    ctx.scale(0.92, 0.92);
    drawDog(ctx, { how: "sit", t: 0 });
  } else if (id === "goose") drawGoose(ctx, { how: "stand", t: 0 });
  else drawCat(ctx, { how: "alert", t: 0 });
  ctx.restore();
}

// ---- In the yard ----

const isOut = (f: Friend) => f.doing === "out" || f.doing === "act" || f.doing === "back";

/** Where one is on the stage: the feet, in the lane it is in or between two of them. */
export function friendSpot(l: Layout, g: Game, f: Friend): { x: number; y: number } {
  const bend = f.x > 0 ? bendAt(g.level.terrain, f.to, f.x) : 0;
  return { x: l.fx + f.x * CELL, y: l.fy + (f.at + bend) * CELL + 90 };
}

const gooseHow = (f: Friend): GoosePose["how"] => (f.t > 0 ? (f.did === "hiss" ? "hiss" : "honk") : f.at !== f.row ? "walk" : f.rest > 0 ? "puffed" : "stand");
function catHow(f: Friend, wanted: boolean): CatPose["how"] {
  if (f.doing === "stalk") return "stalk";
  if (f.doing === "act") return "pounce";
  if (isOut(f) || f.at !== f.row) return "run";
  return f.rest > 0 ? "sleep" : wanted ? "alert" : "sit";
}

/** Two small dots and a star over his head: how many he has bowled over, and that the next he has he keeps. */
function catches(ctx: Ctx, f: Friend, x: number, y: number) {
  const had = f.n % CAT.every;
  fillRound(ctx, x - 21, y - 8, 42, 16, 8, "rgba(43,26,18,0.65)");
  for (let i = 0; i < CAT.every; i++) {
    const at = x + (i - 1) * 12.5;
    if (i === CAT.every - 1) paw(ctx, at, y + 0.4, 0.66, carriesNext(f) ? STRAW : "rgba(255,246,227,0.4)");
    else oval(ctx, at, y, 4, 4, i < had ? STRAW : "rgba(255,246,227,0.4)");
  }
}

/** Whoever is along in Fern's place, with a clock while it rests. `held` is when the player has it in hand. */
export function yardFriend(ctx: Ctx, g: Game, l: Layout, held: boolean, hud: boolean, clock: number) {
  const f = g.friend!;
  const { x, y } = friendSpot(l, g, f);
  const wet = f.x > 0 && (isWater(g.level, f.to) || isFlooded(g, f.to));
  if (hud && held) oval(ctx, x, y - 2, 42, 13, `rgba(255,210,74,${0.6 + (lively() ? Math.sin(clock * 0.12) * 0.2 : 0)})`);
  else if (!wet) oval(ctx, x, y, 25, 6, "rgba(20,8,2,0.24)");
  ctx.save();
  if (wet) {
    ctx.beginPath();
    ctx.rect(x - 80, y - 120, 160, 112);
    ctx.clip();
    ctx.translate(x, y + 6);
  } else ctx.translate(x, y);
  if (f.id === "goose") {
    const how = gooseHow(f);
    drawGoose(ctx, { how, t: how === "walk" ? f.at * 14 : how === "honk" || how === "hiss" ? GOOSE.shows - f.t : clock });
  } else {
    if (f.doing === "back") ctx.scale(-1, 1);
    const how = catHow(f, held || (friendReady(g) && !!trips(g, f.row)));
    drawCat(ctx, { how, t: how === "pounce" ? CAT.pounce - f.t : how === "run" ? Math.abs(f.x + f.at) * 26 : clock, caught: f.did === "off" && f.doing === "back" });
  }
  ctx.restore();
  if (wet) drawRipple(ctx, x, y - 9, 56, clock);
  if (!hud || isOut(f)) return;
  if (f.id === "cat") catches(ctx, f, x + 4, y - (f.rest > 0 ? 80 : 76));
  if (f.rest > 0 && f.t <= 0) {
    // The same clock as Fern has.
    const cx = x + (f.id === "goose" ? 6 : 2), cy = y - (f.id === "goose" ? 72 : 50);
    oval(ctx, cx, cy, 13, 13, "rgba(43,26,18,0.65)");
    ctx.fillStyle = STRAW;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 9.5, -Math.PI / 2, -Math.PI / 2 + (1 - Math.min(1, f.rest / friendRest(f))) * Math.PI * 2);
    ctx.fill();
  }
}

/** A paw print over whoever he has his eye on, from when he has picked it until he gets there. */
export function markPrey(ctx: Ctx, g: Game, l: Layout, clock: number) {
  const f = g.friend;
  const r = f?.id === "cat" && (f.doing === "stalk" || f.doing === "out") ? g.raiders.find((o) => o.id === f.prey) : undefined;
  if (!r) return;
  const x = l.fx + r.x * CELL + 34;
  const y = l.fy + (r.row + bendAt(g.level.terrain, r.row, r.x)) * CELL - 4 - (lively() ? Math.abs(Math.sin(clock * 0.12)) * 5 : 0);
  oval(ctx, x, y, 15, 15, INK);
  oval(ctx, x, y, 12.4, 12.4, STRAW);
  paw(ctx, x, y, 0.95, INK);
}

/** Whether a point is on whoever is helping, while it is at home. */
export function onHelper(g: Game, l: Layout, x: number, y: number): boolean {
  const f = g.friend;
  if (!f) return onDog(g, l, x, y);
  if (isOut(f)) return false;
  const top = l.fy + f.at * CELL;
  return x >= l.fx + ROOM.left && x <= l.fx + ROOM.right && y >= top && y < top + CELL;
}

/** With one in hand: the lanes it could go to, the one pointed at more so, how far it reaches from there, and a ring round whoever it would see to. */
export function markHelper(ctx: Ctx, g: Game, l: Layout, over: number, clock: number) {
  const f = g.friend;
  if (!f) return markDog(ctx, g, l, over, clock);
  const from = l.fx - 106;
  const reach = f.id === "goose" ? GOOSE.reach : CAT.reach;
  for (let row = 0; row < l.rows; row++) {
    const why = whyNotFriend(g, row);
    const y = l.fy + row * CELL;
    const here = row === over || (over < 0 && row === f.row);
    // Either has an eye on the lanes beside the one it is in.
    const beside = over >= 0 && Math.abs(row - over) === 1;
    const to = here || beside ? l.fx + reach * CELL : l.fx;
    const glow = here ? 0.42 : beside ? 0.2 : 0.18 + (lively() ? Math.sin(clock * 0.1) * 0.05 : 0);
    ctx.fillStyle = why && why !== "there" ? "rgba(181,57,44,0.32)" : `rgba(255,232,150,${glow})`;
    ctx.fillRect(from, y, to - from, CELL);
    const r: Raider | null = f.id === "cat" ? trips(g, row) : here ? honksAt(g, row) ?? hissesAt(g, row) : null;
    if (!r) continue;
    ctx.strokeStyle = here ? STRAW : "rgba(255,246,227,0.75)";
    ctx.lineWidth = here ? 6 : 4;
    ctx.beginPath();
    ctx.ellipse(l.fx + r.x * CELL + 40, l.fy + (r.row + bendAt(g.level.terrain, r.row, r.x)) * CELL + 86, 50, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Dragged, it is under the finger. */
export function helperInHand(ctx: Ctx, g: Game, at: { x: number; y: number }, clock: number) {
  if (!g.friend) return dogInHand(ctx, at, clock);
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.translate(at.x, at.y + 34);
  if (g.friend.id === "goose") drawGoose(ctx, { how: "stand", t: clock });
  else drawCat(ctx, { how: "alert", t: clock });
  ctx.restore();
}
