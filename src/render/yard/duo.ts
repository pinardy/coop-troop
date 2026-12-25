import type { Bird, Game, Who } from "../../game/core/types";
import { COLS, ROWS, sec } from "../../game/core/grid";
import { BELL_REST, bellIn, leansOn, mayAt, ownerOf, passIn, ROPE } from "../../game/nights/duo";
import { whyNotLand, whyNotPass, whyNotPull } from "../../game/together/fence";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { CELL, rowsIn, standX, standY, type Layout, type Rect } from "../layout";
import { fontOf, text } from "../text";
import type { Ui } from "../scene";
import { cardKey } from "../hud/card";
import { lively } from "./snow";
import { fillRound, oval } from "./things";

// A yard with a fence across it. What is still is painted into the picture at the back: the fence, the mowing on the other
// player's side, and whose each side is, in chalk on the grass. The rest is drawn as it goes: the prints at the hedge that
// say which side the next raid is for, where a chicken could be sent over, and the bell with its two ropes.

type Ctx = CanvasRenderingContext2D;
type Cell = { row: number; col: number };

const WOOD = "#8b6239";
const WOOD_LIT = "#b98a52";
const POST = "#6f4c2b";
const CHALK = "rgba(255,246,227,0.5)";

const squares = Array.from({ length: ROWS * COLS }, (_, i): Cell => ({ row: Math.floor(i / COLS), col: i % COLS }));
/** Those of the end of the yard that is being drawn, or of all of it where it has only the one. */
const squaresIn = (l: Layout): readonly Cell[] => (l.mid ? rowsIn(l).flatMap((row) => Array.from({ length: l.cols }, (_, col) => ({ row, col }))) : squares);

// ---- What is painted once ----

/** Mown one way and then the other, which only the other player's side is. */
function mow(ctx: Ctx, l: Layout, theirs: readonly Cell[]) {
  ctx.save();
  ctx.beginPath();
  for (const { row, col } of theirs) ctx.rect(l.fx + col * CELL, l.fy + row * CELL, CELL, CELL);
  ctx.clip();
  ctx.fillStyle = "rgba(24,40,30,0.2)";
  ctx.fillRect(l.fx, l.fy, COLS * CELL, ROWS * CELL);
  ctx.strokeStyle = "rgba(255,246,227,0.13)";
  ctx.lineWidth = 11;
  ctx.beginPath();
  for (let x = -ROWS * CELL; x < COLS * CELL; x += 42) {
    ctx.moveTo(l.fx + x, l.fy + ROWS * CELL);
    ctx.lineTo(l.fx + x + ROWS * CELL, l.fy);
  }
  ctx.stroke();
  ctx.restore();
}

/** A length of fence along the top of some squares, low enough that nobody is hidden by it, with a post every so often. */
export function along(ctx: Ctx, x0: number, x1: number, y: number, every = CELL) {
  ctx.fillStyle = "rgba(20,8,2,0.22)";
  ctx.fillRect(x0, y + 6, x1 - x0, 4);
  for (const dy of [-12, -2]) {
    ctx.fillStyle = WOOD;
    ctx.fillRect(x0, y + dy, x1 - x0, 6);
    ctx.fillStyle = WOOD_LIT;
    ctx.fillRect(x0, y + dy, x1 - x0, 2.4);
  }
  for (let x = x0; x <= x1; x += every) post(ctx, x, y);
}
const post = (ctx: Ctx, x: number, y: number, tall = 27) => {
  fillRound(ctx, x - 5, y + 8 - tall, 10, tall, 3, POST);
  fillRound(ctx, x - 5, y + 8 - tall, 10, 5, 2, WOOD_LIT);
};

/** One that goes up the yard, seen from its end: post behind post. One that nobody can throw over is boarded, and stands half as high as a chicken. */
function across(ctx: Ctx, x: number, y0: number, y1: number, tall: boolean) {
  const h = tall ? 46 : 27;
  ctx.fillStyle = "rgba(20,8,2,0.22)";
  ctx.fillRect(x + 3, y0, 6, y1 - y0);
  for (let y = y0; y <= y1; y += tall ? 25 : 50) {
    if (y < y1) {
      ctx.fillStyle = WOOD;
      ctx.fillRect(x - 2.5, y - (tall ? 30 : 10), 5, (tall ? 25 : 50) + 6);
    }
    post(ctx, x, y, h);
  }
}

/** Where one side ends and the other begins, each length of it once. */
function fences(ctx: Ctx, g: Game, l: Layout) {
  const tall = !!g.level.duo!.barren;
  const own = (row: number, col: number) => ownerOf(g, row, col);
  for (let row = 1; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (own(row, col) === own(row - 1, col)) continue;
      const from = col;
      while (col + 1 < COLS && own(row, col + 1) !== own(row - 1, col + 1)) col++;
      along(ctx, l.fx + from * CELL, l.fx + (col + 1) * CELL, l.fy + row * CELL);
    }
  }
  for (let col = 1; col < COLS; col++) for (let row = 0; row < ROWS; row++) {
    if (own(row, col) === own(row, col - 1)) continue;
    const from = row;
    while (row + 1 < ROWS && own(row + 1, col) !== own(row + 1, col - 1)) row++;
    across(ctx, l.fx + col * CELL, l.fy + from * CELL, l.fy + (row + 1) * CELL, tall);
  }
}

/** Whose a side is, in chalk along the grass, in the middle of it and as big as there is room for. */
function chalk(ctx: Ctx, l: Layout, of: readonly Cell[], word: string) {
  if (!of.length) return;
  const rows = of.map((c) => c.row);
  // In whichever of its lanes it has the most of, and of those the one in the middle.
  const lanes = [...new Set(rows)].map((row) => ({ row, cols: of.filter((c) => c.row === row).map((c) => c.col) }));
  const most = Math.max(...lanes.map((o) => o.cols.length));
  const wide = lanes.filter((o) => o.cols.length === most);
  const { row, cols } = wide[Math.floor((wide.length - 1) / 2)];
  const room = cols.length * CELL - 60;
  ctx.font = fontOf(700, 64);
  const size = Math.min(64, (64 * room) / ctx.measureText(word).width);
  // Clear of the fence above and below, on the line between two lanes where there are two.
  const mid = l.fy + (row + (wide.length > 1 ? 1 : 0.5)) * CELL;
  text(ctx, word, l.fx + ((cols[0] + cols[cols.length - 1] + 1) / 2) * CELL, mid + size * 0.34, size, CHALK, "center", 700, 0);
}

/** An end each: the other's is mown, and has their name on it. There is no fence, as the henhouse is there. */
function paintEnds(ctx: Ctx, g: Game, l: Layout, me: Who, pal: string) {
  // As it is on the screen, so that nothing has to be written backwards.
  const near = { ...l, far: undefined }, left = { ...near, fx: 2 * l.mid! - l.fx - l.cols * CELL };
  for (const [end, row] of [[near, l.first], [left, l.far!.first]] as const) {
    const all = Array.from({ length: l.rows * l.cols }, (_, i): Cell => ({ row: Math.floor(i / l.cols), col: i % l.cols }));
    const theirs = ownerOf(g, row, 0) !== me;
    if (theirs) mow(ctx, end, all);
    chalk(ctx, end, all, theirs ? `${pal}'s` : "Yours");
  }
}

/** All of it, over the grass and under everybody. `me` is the player whose screen it is. */
export function paintSides(ctx: Ctx, g: Game, l: Layout, me: Who, pal: string) {
  if (l.far) return paintEnds(ctx, g, l, me, pal);
  const of = (who: Who | null) => squares.filter((c) => ownerOf(g, c.row, c.col) === who);
  const theirs = of(me ? 0 : 1);
  mow(ctx, l, theirs);
  chalk(ctx, l, of(me), "Yours");
  chalk(ctx, l, theirs, `${pal}'s`);
  chalk(ctx, l, of(null), "Both of you");
  fences(ctx, g, l);
}

// ---- What moves ----

/** One paw mark, pointing at the henhouse. */
function paw(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x + r * 0.35, y, r * 0.62, r * 0.72, INK);
  for (const [dx, dy] of [[-0.62, -0.62], [-0.95, -0.05], [-0.62, 0.55]]) oval(ctx, x + dx * r, y + dy * r, r * 0.27, r * 0.22, INK);
}

/** At the hedge, down each lane of the side the next raid is for: a round plate with a paw on it. */
export function drawLean(ctx: Ctx, g: Game, l: Layout, clock: number) {
  if (g.status !== "playing" || g.wave >= g.plan.length) return;
  const who = leansOn(g, g.wave + 1);
  if (who === null) return;
  const x = l.fx + COLS * CELL + 14 + (lively() ? Math.sin(clock * 0.09) * 5 : 0);
  for (let row = 0; row < ROWS; row++) {
    if (ownerOf(g, row, COLS - 1) !== who) continue;
    const y = l.fy + (row + 0.5) * CELL;
    oval(ctx, x, y, 24, 24, INK);
    oval(ctx, x, y, 20.5, 20.5, who === g.who ? STRAW : CREAM_DEEP);
    paw(ctx, x, y, 14);
  }
}

/** Under everybody: with the button down, whoever could go over; and with one of them in hand, wherever she could go. */
export function markPass(ctx: Ctx, g: Game, l: Layout, passing: number, over: Cell | null, clock: number) {
  const beat = lively() ? Math.sin(clock * 0.1) * 0.06 : 0;
  const held = inPass(g, passing);
  if (!held) {
    if (passing !== ANYONE) return;
    ctx.fillStyle = `rgba(240,194,79,${0.38 + beat})`;
    for (const b of g.birds) if (!whyNotPass(g, b)) ctx.fillRect(l.fx + b.col * CELL + 3, l.fy + b.row * CELL + 3, CELL - 6, CELL - 6);
    return;
  }
  const can = squaresIn(l).filter((c) => !whyNotLand(g, held, c.row, c.col));
  ctx.fillStyle = `rgba(255,246,227,${0.24 + beat})`;
  for (const { row, col } of can) ctx.fillRect(l.fx + col * CELL + 3, l.fy + row * CELL + 3, CELL - 6, CELL - 6);
  for (const { row, col } of can) oval(ctx, standX(l, col), l.fy + (row + 0.5) * CELL, 5, 5, "rgba(255,246,227,0.85)");
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 4;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.ellipse(standX(l, held.col), standY(l, held.row), 40, 14, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!over) return;
  const fits = can.some((c) => c.row === over.row && c.col === over.col);
  if (over.row !== held.row || over.col !== held.col) {
    ctx.fillStyle = fits ? "rgba(255,246,227,0.45)" : "rgba(181,57,44,0.38)";
    ctx.fillRect(l.fx + over.col * CELL, l.fy + over.row * CELL, CELL, CELL);
  }
}

/** In place of her number, while nobody has been picked to go over yet. */
export const ANYONE = -1;
/** The one being handed over, if she is still there and could still go. */
export const inPass = (g: Game, id: number | null | undefined): Bird | null => {
  const b = id ? g.birds.find((o) => o.id === id) : undefined;
  return b && !whyNotPass(g, b) ? b : null;
};

// ---- The button and the bell ----

/** The button to hand a chicken over with: in the tray, past the flag. */
export const passRect = (look: Rect): Rect => ({ ...look, x: look.x + look.w + 8 });
export const passShows = (g: Game, ui: Ui) => `${!!ui.passing} ${passIn(g)} ${ui.keys}`;

/** An arrow over a fence, or over the henhouse where that is what is between them. While it rests the seconds are on it instead. */
export function drawPassButton(ctx: Ctx, r: Rect, on: boolean, rest: number, keys: boolean, house = false) {
  const ink = on ? INK : CREAM;
  fillRound(ctx, r.x, r.y, r.w, r.h, 14, on ? STRAW : "#3f2316");
  const mid = r.x + r.w / 2;
  ctx.globalAlpha = rest ? 0.4 : 1;
  ctx.fillStyle = ink;
  if (house) {
    ctx.fillRect(mid - 10, r.y + 37, 20, 14);
    ctx.beginPath();
    ctx.moveTo(mid - 16, r.y + 39);
    ctx.lineTo(mid, r.y + 26);
    ctx.lineTo(mid + 16, r.y + 39);
    ctx.fill();
  } else {
    for (const x of [-15, -2, 11]) ctx.fillRect(mid + x, r.y + 34, 5, 17);
    ctx.fillRect(mid - 20, r.y + 39, 41, 4);
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mid - 20, r.y + 30);
  ctx.quadraticCurveTo(mid, r.y + 2, mid + 17, r.y + 24);
  ctx.moveTo(mid + 19, r.y + 13);
  ctx.lineTo(mid + 18, r.y + 26);
  ctx.lineTo(mid + 5, r.y + 24);
  ctx.stroke();
  text(ctx, "Pass", mid, r.y + r.h - 6, 18, ink, "center", 600, 0);
  ctx.globalAlpha = 1;
  if (rest) text(ctx, String(rest), mid, r.y + 42, 30, STRAW, "center", 700, 3);
  else if (keys) cardKey(ctx, r.x + 4, r.y + 3, "H");
}

/** Where the bell hangs, all of which can be tapped: at the foot of the yard, before the plate with the other's corn on it. */
export const bellRect = (give: Rect): Rect => ({ ...give, x: give.x - 220, w: 180 });

/** The bell itself, `full` of the way to being ready again: dull while it rests, and it brightens from the bottom as it comes round. */
function bellShape(ctx: Ctx, x: number, y: number, turn: number, full: number) {
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.quadraticCurveTo(-15, 10, -16, 25);
    ctx.lineTo(-23, 33);
    ctx.lineTo(23, 33);
    ctx.lineTo(16, 25);
    ctx.quadraticCurveTo(15, 10, 8, 0);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  oval(ctx, 0, 35, 6, 6, INK);
  shape();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#8d7a58";
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = "#ffd766";
  ctx.fillRect(-26, 34 - 36 * full, 52, 40);
  ctx.restore();
}

/** One player's rope, with a ring on the end if it is the host's and a wooden block if it is the guest's. A pulled one hangs lower, and has round it how long there is to answer it. */
function rope(ctx: Ctx, x: number, y: number, who: Who, left: number) {
  const end = y + (left > 0 ? 33 : 18);
  for (const [w, ink] of [[6, INK], [3, CREAM_DEEP]] as const) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, end);
    ctx.stroke();
  }
  if (who) {
    fillRound(ctx, x - 9, end - 7, 18, 18, 5, INK);
    fillRound(ctx, x - 6.5, end - 4.5, 13, 13, 3, BARN);
  } else {
    oval(ctx, x, end + 2, 10, 10, INK);
    oval(ctx, x, end + 2, 7.5, 7.5, STRAW);
    oval(ctx, x, end + 2, 3, 3, INK);
  }
  if (left <= 0) return;
  ctx.strokeStyle = BARN;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, end + 2, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / sec(ROPE)));
  ctx.stroke();
}

/** The bell on its plate, a rope either side of it, and what can be done about it: loud when the other's rope is down and it is only this one it waits for. */
export function drawYardBell(ctx: Ctx, g: Game, l: Layout, me: Who, clock: number, keys: boolean) {
  const bell = g.duo?.bell;
  if (!bell || !l.bell) return;
  const why = whyNotPull(g);
  const hot = !why && bell.down[me ? 0 : 1] > 0;
  const beat = hot && lively() ? Math.sin(clock * 0.35) * 3 : 0;
  const { x, w } = l.bell, y = l.bell.y + 5 + beat, h = l.bell.h - 8;
  fillRound(ctx, x, y + 3, w, h - 3, 14, why ? "#5a3a26" : hot ? "#fff6e3" : STRAW_DEEP);
  fillRound(ctx, x + (hot ? 4 : 0), y + (hot ? 4 : 0), w - (hot ? 8 : 0), h - (hot ? 8 : 5), 13, why ? "#7a563c" : hot ? BARN_DEEP : STRAW);
  const mid = x + 50, top = y + Math.max(2, (h - 54) / 2);
  const swing = bell.rest > sec(BELL_REST - 2) && lively() ? Math.sin(clock * 0.5) * 0.35 : 0;
  fillRound(ctx, mid - 42, top - 1, 84, 6, 3, POST);
  bellShape(ctx, mid, top + 4, swing, 1 - bell.rest / sec(BELL_REST));
  for (const who of [0, 1] as const) rope(ctx, mid + (who ? 37 : -37), top + 3, who, bell.down[who]);
  const word = why === "rest" ? String(bellIn(g)) : why === "down" ? "Wait" : hot ? "Pull!" : "Pull";
  text(ctx, word, x + 135, y + h / 2 + 7, hot ? 30 : 26, why || hot ? CREAM : INK, "center", 700, 0);
  if (keys && !why) cardKey(ctx, x + 12, y + 12, "B");
}

/** Every square this player may put somebody on, in whatever colour is on the pen. */
export function lightMine(ctx: Ctx, g: Game, l: Layout) {
  for (const { row, col } of squaresIn(l)) if (mayAt(g, row, col)) ctx.fillRect(l.fx + col * CELL, l.fy + row * CELL, CELL, CELL);
}
