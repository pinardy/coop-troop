import type { Bird, Daylight, Game, Level, Raider } from "../../game/core/types";
import { COLS, HZ, ROWS, sec } from "../../game/core/grid";
import { wayThing } from "../../game/core/ground";
import { CART_WARNS, CLIMB, ahead, comingDown, irks, markAt, type CartThing, type WayMark } from "../../game/nights/cartway";
import { BARN, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { CELL, standX, standY, type Layout } from "../layout";
import type { Subject } from "../pictures";
import { text } from "../text";
import { fence, hedgeOf, mud, plainOf, scatter } from "./field";
import { lively } from "./snow";
import { fillRound, oval, roundRect } from "./things";

// The road, on the nights the henhouse is on a cart. The henhouse and everybody by it stay where they are, and the grass,
// the fence and all there is on the ground slide by underneath: a square at a time, in the last moment before the yard
// says they have moved. The grass is one long picture that goes round and round, and whatever is on it is a picture too.

type Ctx = CanvasRenderingContext2D;
/** Copies something on to the yard: a kept picture, or a canvas of the country's own. */
type Still = (x: number, y: number, what: Subject) => boolean;
type Copy = (x: number, y: number, show: (px: number, py: number) => boolean) => boolean;

/** Ticks it takes to slide by one square. */
const SLIDE = 42;
/** Squares before the grass comes round again. It has to be even, for the two greens. */
const LONG = 8;
/** How high a wall is, and so whoever is up on one. */
const WALL = 34;

/** How much of a square the ground has slid by since it last moved, from 0 to 1. */
export function slid(g: Game): number {
  const left = g.cart?.clock ?? SLIDE;
  if (left >= SLIDE || !lively() || g.status !== "playing") return 0;
  const u = 1 - left / SLIDE;
  return u * u * (3 - 2 * u);
}

/** How far off the ground a chicken is: on a wall, or stepping along as the grass goes by. */
export function upBy(g: Game, b: Bird): number {
  const s = slid(g);
  const step = s > 0 && s < 1 ? Math.abs(Math.sin(s * Math.PI * 3 + b.id)) * 4 : 0;
  return step + (wayThing(g, b.row, b.col)?.kind === "wall" ? WALL : 0);
}
/** And a raider getting over one. */
export function overBy(g: Game, r: Raider): number {
  if (r.climb) return Math.min(1, (r.climb / sec(CLIMB)) * 1.6) * WALL;
  if (r.flying || r.under || r.stile === undefined) return 0;
  const t = g.cart!.things.find((o) => o.kind === "wall" && o.row === r.row && g.cart!.at + o.col === r.stile);
  // Down the other side, a little at a time.
  return t ? Math.max(0, Math.min(1, (r.x - t.col + 0.1) / 0.5)) * WALL : 0;
}

/** The tall corn as it is seen, with what is still coming in. */
export function cornOf(g: Game): Game {
  const h = g.harvest!;
  const next: [number, number][] = [];
  for (let row = 0; row < ROWS; row++) if (ahead(g, row, COLS, 0) === "corn") next.push([row, COLS]);
  return next.length ? { ...g, harvest: { ...h, stalks: [...h.stalks, ...next] } } : g;
}

// ---- What the country is painted in ----

/** Multiplies a colour by the wash over the rest of the ground. */
function washed(hex: string, wash: string | null): string {
  if (!wash) return hex;
  const at = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round((at(hex, i) * at(wash, i)) / 255)).join(",")})`;
}

/** The boards of the cart, where there is bare earth on any other night, and a strip of the hill for the fence to go by in front of. */
export function dressCart(ctx: Ctx, l: Layout, level: Level) {
  const { near, wash, grass } = plainOf(level.time);
  const paint = (fill: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = washed(fill, wash);
    ctx.fillRect(x, y, w, h);
  };
  ctx.fillStyle = near;
  ctx.fillRect(l.fx - 100, l.fy - 34, l.sw, 12);
  paint(grass.rough, l.fx - 100, l.fy - 24, l.sw, 24);
  const top = l.fy - 14, bottom = l.fy + ROWS * CELL + 10, left = l.fx - 100;
  paint("#c29a68", left, top, 96, bottom - top);
  const rnd = scatter(41);
  for (let y = top, i = 0; y < bottom; y += 25, i++) {
    paint(i % 2 ? "#b88f5e" : "#cba473", left, y, 96, 23);
    paint("#7f5c38", left, y + 23, 96, 2);
    // A nail at either end, and the grain.
    for (const x of [left + 7, left + 87]) oval(ctx, x, y + 12, 1.8, 1.8, washed("#6b4a2c", wash));
    paint("#a67f50", left + 16 + rnd() * 20, y + 6 + rnd() * 10, 24 + rnd() * 26, 1.6);
  }
  // The edge of it, which is what the grass goes by under.
  paint("#6b4a2c", l.fx - 6, top, 7, bottom - top);
  paint("#6b4a2c", left, bottom, 101, 7);
}

/** The long strip: the fence behind, the lanes, and the track the wheels go along. */
function strip(ctx: Ctx, l: Layout, time: Daylight) {
  const { grass } = plainOf(time);
  const wide = LONG * CELL, bottom = l.fy + ROWS * CELL;
  const rnd = scatter(77);
  ctx.fillStyle = grass.rough;
  ctx.fillRect(0, l.fy - 6, wide, 8);
  // A post every thirty units, and twenty-odd of them, so that the ends meet.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, l.fy - 40, wide, 40);
  ctx.clip();
  ctx.scale(wide / 810, 1);
  fence(ctx, 0, 810, l.fy - 34, CREAM, CREAM_DEEP);
  ctx.restore();
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < LONG; col++) {
    ctx.fillStyle = (row + col) % 2 ? grass.odd : grass.even;
    ctx.fillRect(col * CELL, l.fy + row * CELL, CELL, CELL);
  }
  ctx.fillStyle = grass.edge;
  ctx.fillRect(0, l.fy - 3, wide, 3);
  ctx.fillRect(0, bottom, wide, 4);
  // The track: bare earth, ruts and stones.
  ctx.fillStyle = "#c9a06c";
  ctx.fillRect(0, bottom + 4, wide, l.sh);
  for (const [y, fill] of [[13, "#b98a5a"], [28, "#b98a5a"], [17, "#d8b582"]] as const) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, bottom + y, wide, 4);
  }
  for (let i = 0; i < 46; i++) oval(ctx, 8 + rnd() * (wide - 16), bottom + 10 + rnd() * Math.max(20, l.sh - bottom - 14), 2 + rnd() * 5, 1.4 + rnd() * 2.4, i % 3 ? "#b98a5a" : "#e2c698");
  for (let i = 0; i < 64; i++) {
    const x = 8 + rnd() * (wide - 16), y = l.fy + 8 + rnd() * (ROWS * CELL - 10);
    if (rnd() < 0.22) {
      oval(ctx, x, y, 2.6, 2.6, CREAM);
      oval(ctx, x, y, 1.1, 1.1, STRAW);
      continue;
    }
    ctx.strokeStyle = grass.tuft;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 5);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 3, y - 6);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 7);
    ctx.stroke();
  }
}

/** A square of pond. An end of it with more to come is left open. */
function pond(ctx: Ctx, more: { left: boolean; right: boolean }) {
  const x0 = more.left ? -20 : 6, x1 = more.right ? CELL + 20 : CELL - 6;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CELL, CELL);
  ctx.clip();
  for (const [fill, by] of [["#3f7f5a", 0], ["#3f86a6", 4], ["#4f9cbd", 9]] as const) fillRound(ctx, x0 + by, 7 + by * 0.7, x1 - x0 - by * 2, 87 - by * 1.4, 34, fill);
  ctx.strokeStyle = "rgba(230,245,251,0.7)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [x, y] of [[30, 32], [58, 50], [24, 68], [66, 76]]) {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 9, y - 5, x + 18, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** The gap in a hedge, where it has been trodden bare. */
function trodden(ctx: Ctx) {
  oval(ctx, 50, 54, 47, 32, "#b98a5a");
  oval(ctx, 50, 53, 42, 27, "#c9a06c");
  for (const [x, y] of [[28, 46], [44, 64], [58, 42], [74, 60]]) {
    oval(ctx, x, y, 5, 3.4, "#a87a4b");
    for (const s of [-1, 0, 1]) oval(ctx, x - 6, y + s * 3.4, 2, 1.5, "#a87a4b");
  }
}

// ---- What stands on it ----

const post = (ctx: Ctx, y: number) => {
  oval(ctx, 0, y, 11, 4, "rgba(20,8,2,0.25)");
  fillRound(ctx, -7, y - 50, 14, 51, 3, "#8a6238");
  fillRound(ctx, -7, y - 50, 5, 51, 2, "#a87a4b");
  fillRound(ctx, -9, y - 54, 18, 7, 3, CREAM);
};

/** A dry stone wall, from one side of a lane to the other. */
function wall(ctx: Ctx) {
  ctx.fillStyle = "rgba(20,8,2,0.24)";
  ctx.fillRect(-34, -90, 26, 92);
  fillRound(ctx, -23, -WALL - 92, 46, 96, 5, "#6f675d");
  // Along the top.
  for (let i = 0; i < 5; i++) for (const s of [0, 1]) fillRound(ctx, -21 + s * 21, -WALL - 90 + i * 18 + s * 3, 20, 15, 5, (i + s) % 2 ? "#d3cabb" : "#c0b6a6");
  // And the end of it, in three courses.
  ctx.fillStyle = "#6f675d";
  ctx.fillRect(-23, -WALL, 46, WALL);
  for (let i = 0; i < 3; i++) for (const s of [0, 1])
    fillRound(ctx, i % 2 ? -21 + s * 27 : -21 + s * 17, -WALL + 1 + i * 11, i % 2 ? (s ? 15 : 25) : s ? 25 : 15, 9.5, 3, (i + s) % 2 ? "#a89e8f" : "#978d7f");
}

function bush(ctx: Ctx, time: Daylight, front: boolean) {
  const [dark, light, tip] = hedgeOf(time, false, false);
  const rows = front ? [-10] : [-104, -78, -52, -28];
  if (!front) fillRound(ctx, -30, -112, 60, 112, 16, dark);
  for (const y of rows) {
    oval(ctx, -14, y - 14, 23, 19, dark);
    oval(ctx, 13, y - 12, 24, 20, light);
    oval(ctx, -12, y - 20, 18, 13, light);
    oval(ctx, 4, y - 25, 8, 4.4, tip, -0.5);
    oval(ctx, -20, y - 14, 6, 3.4, tip, 0.5);
    oval(ctx, 20, y - 9, 6, 3.4, tip, -0.3);
  }
}

/** Red and cream, on the slant: what is hung on anything low. */
function stripes(ctx: Ctx, x: number, y: number, w: number, h: number) {
  fillRound(ctx, x - 2, y - 2, w + 4, h + 4, 3, INK);
  ctx.save();
  roundRect(ctx, x, y, w, h, 2);
  ctx.clip();
  ctx.fillStyle = CREAM;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = BARN;
  for (let i = -h; i < w; i += 13) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h, y);
    ctx.lineTo(x + i + h + 6.5, y);
    ctx.lineTo(x + i + 6.5, y + h);
    ctx.fill();
  }
  ctx.restore();
}

/** A branch hanging over a lane at about the height of a hen's head. */
function bough(ctx: Ctx) {
  ctx.lineCap = "round";
  for (const [color, wide] of [["#5a3b22", 15], ["#80593a", 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(18, -138);
    ctx.quadraticCurveTo(10, -92, -8, -52);
    ctx.moveTo(10, -98);
    ctx.lineTo(27, -76);
    ctx.stroke();
  }
  for (const [x, y, r] of [[22, -136, 17], [6, -122, 13], [29, -78, 13], [-10, -50, 15], [6, -56, 11], [-6, -84, 10]]) {
    oval(ctx, x, y, r, r * 0.74, "#3f7d43");
    oval(ctx, x - r * 0.2, y - r * 0.22, r * 0.72, r * 0.46, "#5fa24f");
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -56);
  ctx.lineTo(-14, -40);
  ctx.moveTo(14, -78);
  ctx.lineTo(14, -40);
  ctx.stroke();
  stripes(ctx, -22, -42, 44, 13);
}

const LANE: Subject["room"] = { left: 44, right: 44, up: 160, down: 8 };

// ---- Little pictures of each, for the boards and the warnings ----

/** One of the things the road brings, in a circle `r` across. */
function icon(ctx: Ctx, what: WayMark, r: number) {
  ctx.save();
  ctx.scale(r / 16, r / 16);
  ctx.lineCap = "round";
  switch (what) {
    case "pond":
      ctx.strokeStyle = "#2f7890";
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (const y of [-6, 1, 8]) {
        ctx.moveTo(-13, y);
        ctx.quadraticCurveTo(-7, y - 6, 0, y);
        ctx.quadraticCurveTo(7, y + 6, 13, y);
      }
      ctx.stroke();
      break;
    case "mud":
      oval(ctx, 0, 3, 14, 9, "#5f4228");
      oval(ctx, 0, 1, 13, 8, "#80593a");
      oval(ctx, -4, -2, 4, 1.6, "#e2c698", -0.2);
      break;
    case "wall":
      for (const [x, y, w] of [[-14, -9, 12], [0, -9, 14], [-14, -1, 17], [5, -1, 9], [-14, 7, 10], [-2, 7, 16]]) fillRound(ctx, x, y, w, 6.6, 2, "#7d7468");
      break;
    case "corn":
      ctx.strokeStyle = "#6f7d2a";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      for (const x of [-8, 0, 8]) {
        ctx.moveTo(x, 13);
        ctx.lineTo(x, -8);
        ctx.moveTo(x, 4);
        ctx.lineTo(x + 5, -2);
      }
      ctx.stroke();
      for (const x of [-8, 0, 8]) oval(ctx, x, -9, 2.8, 5.4, STRAW_DEEP);
      break;
    case "hedge":
      for (const [x, y] of [[-8, 4], [8, 4], [0, -5], [0, 6]]) oval(ctx, x, y, 8.6, 8, "#2f7a4a");
      for (const [x, y] of [[-6, 1], [6, 0], [0, -7]]) oval(ctx, x, y, 3.4, 1.9, "#7fc27a", -0.4);
      break;
    case "gap":
      // The way through, with an arrow in it.
      for (const x of [-13, 13]) oval(ctx, x, 0, 4, 12, "#2f7a4a");
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(1, -7);
      ctx.lineTo(1, -2.4);
      ctx.lineTo(7, -2.4);
      ctx.lineTo(7, 2.4);
      ctx.lineTo(1, 2.4);
      ctx.lineTo(1, 7);
      ctx.fill();
      break;
    case "bough":
      ctx.strokeStyle = "#5a3b22";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-14, -9);
      ctx.quadraticCurveTo(0, -11, 13, -4);
      ctx.stroke();
      oval(ctx, -8, -8, 6, 4.4, "#3f7d43");
      oval(ctx, 11, -5, 5, 4, "#3f7d43");
      stripes(ctx, -11, 2, 22, 8);
      break;
    case "": break;
  }
  ctx.restore();
}

/** Where one lane's board hangs, on the hedge or as near as there is room for. */
const boardX = (l: Layout) => Math.min(l.sw - 34, l.fx + COLS * CELL + 158);
const BOARD = { left: 32, right: 32, up: 25, down: 25 };

/** On the hedge, a board to a lane: the next thing down it, and how many times the ground has to move before it is on the grass. */
export function drawBoards(ctx: Ctx, g: Game, l: Layout, still: Still) {
  for (let row = 0; row < ROWS; row++) {
    const next = comingDown(g, row);
    if (!next) continue;
    // The golden cobs in hand are in front of the last lane's.
    const x = row === ROWS - 1 && g.gold > 0 ? Math.min(boardX(l), l.gold.x - 36) : boardX(l), y = l.fy + row * CELL + 24;
    const draw = (pen: Ctx) => {
      fillRound(pen, -31, -22, 62, 44, 7, "#5a3b22");
      fillRound(pen, -28, -19, 56, 38, 5, CREAM);
      pen.save();
      pen.translate(-9, 0);
      icon(pen, next.what, 15);
      pen.restore();
    };
    if (!still(x, y, { key: `board ${next.what}`, room: BOARD, draw })) {
      ctx.save();
      ctx.translate(x, y);
      draw(ctx);
      ctx.restore();
    }
    text(ctx, String(next.moves), x + 17, y + 8, 24, INK, "center", 700);
  }
}

/** How wide the plate that says when the ground moves is, and how far along under the grass there is room again. */
const PILL = 196;
export const AFTER_MOVES = 12 + PILL + 14;

/** Under the grass: how long until the ground moves, with arrows for which way. */
export function drawMoves(ctx: Ctx, g: Game, l: Layout) {
  const { clock } = g.cart!;
  const x = l.fx + 12, y = l.fy + ROWS * CELL + 6;
  const soon = clock <= sec(CART_WARNS);
  fillRound(ctx, x, y, PILL, 27, 13, INK);
  for (let i = 0; i < 3; i++) {
    const at = x + 18 + i * 13;
    // They light up from the right as it gets nearer.
    ctx.strokeStyle = clock < sec(g.level.cart!.every) * ((i + 1) / 4) || soon ? STRAW : "rgba(255,246,227,0.3)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(at + 5, y + 7);
    ctx.lineTo(at - 2, y + 13.5);
    ctx.lineTo(at + 5, y + 20);
    ctx.stroke();
  }
  text(ctx, `Moves on in ${Math.ceil(clock / HZ)}`, x + 60, y + 20.5, 21, soon ? STRAW : CREAM, "left", 600);
}

/** Over whoever is about to have something come to her that she will not like, what it is. */
export function drawWarnings(ctx: Ctx, g: Game, l: Layout, clock: number) {
  if (g.status !== "playing") return;
  for (const b of g.birds) {
    const near = irks(g, b, 1), what = near || (irks(g, b, 2) === "bough" ? "bough" : "");
    // More of what she is in already is no news.
    if (!what || ahead(g, b.row, b.col, 0) === what) continue;
    const bad = what === "bough";
    const x = standX(l, b.col) + 26, y = standY(l, b.row) - upBy(g, b) - 84 + (bad && near && lively() ? Math.sin(clock * 0.2) * 4 : 0);
    ctx.save();
    ctx.translate(x, y);
    oval(ctx, 0, 0, 20, 20, bad ? BARN : INK);
    oval(ctx, 0, 0, 16.5, 16.5, CREAM);
    icon(ctx, what, 11);
    ctx.restore();
  }
}

export class Country {
  private k = 0;
  private of = "";
  private kept = new Map<string, HTMLCanvasElement>();
  /** Everything on the ground there is to be seen, with what is coming in by the hedge. */
  private seen: CartThing[] = [];

  /** A bit of ground, painted once and washed with the light there is. */
  private bit(key: string, w: number, h: number, top: number, wash: string | null, paint: (ctx: Ctx) => void): HTMLCanvasElement {
    const old = this.kept.get(key);
    if (old) return old;
    const blank = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * this.k));
      canvas.height = Math.max(1, Math.ceil(h * this.k));
      return canvas.getContext("2d")!;
    };
    const pen = blank();
    pen.setTransform(this.k, 0, 0, this.k, 0, -top * this.k);
    paint(pen);
    if (wash) {
      // Off to one side, or the wash would go over what is meant to be seen through.
      const wet = blank();
      wet.drawImage(pen.canvas, 0, 0);
      wet.globalCompositeOperation = "multiply";
      wet.fillStyle = wash;
      wet.fillRect(0, 0, wet.canvas.width, wet.canvas.height);
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.globalCompositeOperation = "source-atop";
      pen.drawImage(wet.canvas, 0, 0);
    }
    this.kept.set(key, pen.canvas);
    return pen.canvas;
  }

  /** The grass going by, and what lies flat on it. `k` is how many pixels there are to a unit. */
  ground(ctx: Ctx, g: Game, l: Layout, k: number, copy: Copy) {
    const { time } = g.level, { wash } = plainOf(time);
    const of = `${k} ${l.fy} ${l.sh} ${time}`;
    if (of !== this.of) {
      this.kept.clear();
      this.of = of;
      this.k = k;
    }
    const c = g.cart!, s = slid(g), top = l.fy - 40;
    const long = this.bit("strip", LONG * CELL, l.sh - top, top, wash, (pen) => strip(pen, l, time));
    const right = Math.ceil((COLS * CELL + 124) * k);
    copy(l.fx, top, (px, py) => {
      let from = Math.round((((c.at + s) % LONG) * CELL) * k) % long.width;
      for (let x = 0; x < right; from = 0) {
        const w = Math.min(long.width - from, right - x);
        ctx.drawImage(long, from, 0, w, long.height, px + x, py, w, long.height);
        x += w;
      }
      return true;
    });

    this.seen = [...c.things];
    const lies: { what: WayMark; row: number; col: number }[] = [...g.mud.map(([row, col]) => ({ what: "mud" as const, row, col }))];
    for (let row = 0; row < ROWS; row++) {
      const what = markAt(g.level.cart!, c.seed, row, c.at + COLS);
      if (what === "mud") lies.push({ what, row, col: COLS });
      else if (what && what !== "corn") this.seen.push({ kind: what, row, col: COLS });
    }
    for (const t of this.seen) if (t.kind === "pond" || t.kind === "gap") lies.push({ what: t.kind, row: t.row, col: t.col });
    this.slipping(ctx, l, s, () => {
      for (const { what, row, col } of lies) {
        const x = l.fx + (col - s) * CELL, y = l.fy + row * CELL;
        copy(x - 25, y - 25, (px, py) => {
          ctx.drawImage(this.lying(g, what, row, col, wash), px, py);
          return true;
        });
      }
      for (const t of this.seen) if (t.kind === "bough") oval(ctx, l.fx + (t.col + 0.5 - s) * CELL, l.fy + (t.row + 0.6) * CELL, 30, 38, "rgba(20,8,2,0.22)", 0.2);
    });
  }

  /** One square of what lies flat, with a quarter of a square to spare all round. */
  private lying(g: Game, what: WayMark, row: number, col: number, wash: string | null): HTMLCanvasElement {
    const side = CELL * 1.5;
    const spare = (paint: (pen: Ctx) => void) => (pen: Ctx) => {
      pen.translate(25, 25);
      paint(pen);
    };
    if (what === "mud") {
      // Three sorts will do, and which it is goes along with it.
      const n = (row + g.cart!.at + col) % 3;
      return this.bit(`mud ${n}`, side, side, 0, wash, spare((pen) => mud(pen, { fx: -n * CELL, fy: 0 } as Layout, 0, n)));
    }
    if (what === "gap") return this.bit("gap", side, side, 0, wash, spare(trodden));
    const left = col > 0 && ahead(g, row, col - 1, 0) === "pond", right = ahead(g, row, col + 1, 0) === "pond";
    return this.bit(`pond ${left} ${right}`, side, side, 0, wash, spare((pen) => pond(pen, { left, right })));
  }

  /** While the ground is on the move, whatever is going under the cart goes under it, and not over the boards. */
  private slipping(ctx: Ctx, l: Layout, s: number, draw: () => void) {
    if (!s) return draw();
    ctx.save();
    ctx.beginPath();
    ctx.rect(l.fx, 0, l.sw, l.sh);
    ctx.clip();
    draw();
    ctx.restore();
  }

  /** What stands in a lane: behind whoever is in it, and then in front of them. */
  lane(ctx: Ctx, g: Game, l: Layout, row: number, front: boolean, still: Still) {
    const s = slid(g), { time } = g.level;
    const here = this.seen.filter((t) => t.row === row && t.kind !== "pond" && (front ? t.kind !== "wall" && t.kind !== "gap" : t.kind !== "bough"));
    if (!here.length) return;
    this.slipping(ctx, l, s, () => {
      for (const { kind, col } of here) {
        const x = l.fx + (col + 0.5 - s) * CELL, y = l.fy + (row + 1) * CELL - 2;
        const draw = (pen: Ctx) => (kind === "wall" ? wall(pen) : kind === "bough" ? bough(pen) : kind === "hedge" ? bush(pen, time, front) : post(pen, -86));
        if (still(x, y, { key: `way ${kind} ${front} ${time}`, room: LANE, draw })) continue;
        ctx.save();
        ctx.translate(x, y);
        draw(ctx);
        ctx.restore();
      }
    });
  }

  /** The wheels, which go round as the ground goes by. */
  wheels(ctx: Ctx, g: Game, l: Layout) {
    const r = Math.min(34, (l.sh - l.fy - ROWS * CELL) * 0.7);
    const turn = ((g.cart!.at + slid(g)) * CELL) / r;
    // The pair on this side, and the top of the pair on the other, which nothing is ever in front of.
    const near = l.fy + ROWS * CELL + 34 - r, far = l.fy - 14;
    this.pair(ctx, l, near, r, turn);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, far - 40, l.fx, 40);
    ctx.clip();
    this.pair(ctx, l, far, 25, (turn * r) / 25);
    ctx.restore();
  }
  private pair(ctx: Ctx, l: Layout, y: number, r: number, turn: number) {
    for (const x of [l.fx - 30, l.fx - 30 - r * 1.75]) {
      if (y > l.fy) oval(ctx, x, y + r - 1, r * 0.9, 4, "rgba(20,8,2,0.3)");
      oval(ctx, x, y, r, r, "#4a3220");
      oval(ctx, x, y, r - 5, r - 5, "#c29a68");
      ctx.strokeStyle = "#7a5233";
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = turn + (i * Math.PI) / 4;
        ctx.moveTo(x - Math.cos(a) * (r - 4), y - Math.sin(a) * (r - 4));
        ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
      }
      ctx.stroke();
      oval(ctx, x, y, r * 0.24, r * 0.24, STRAW);
    }
  }
}
