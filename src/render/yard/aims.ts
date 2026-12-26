import type { Game, Raider } from "../../game/core/types";
import { COLS, HZ, ROWS } from "../../game/core/grid";
import { ENTRY } from "../../game/core/numbers";
import { EGGS_KEEP, isThief, type Baskets } from "../../game/nights/basket";
import { CHICKS, CHICK_LASTS, CHICK_WAITS, type ChickLine } from "../../game/nights/chickline";
import { LAMP, LAMP_FULL, glow, oilPrice, whyNotFill, type Lamp } from "../../game/nights/lamp";
import { pocketLeft } from "../../game/nights/pocket";
import { BARN, CARROT, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { REST, drawChicken, type Pose } from "../figures/chicken";
import { drawnAt } from "../figures/chicks";
import { raiderHeight, raiderLength } from "../figures/critters";
import { CELL, standX, standY, type Layout } from "../layout";
import { text } from "../text";
import { lively } from "./snow";
import { drawBar, drawCorn, fillRound, oval } from "./things";

// What there is to see of the aim of a night: chicks and their signpost, a lantern, a basket of eggs. They stand on the
// grass among everybody else, so each is drawn with the lane it is in.

type Ctx = CanvasRenderingContext2D;

const WOOD = "#8a5a35";
const WOOD_DEEP = "#5f3a20";
/** How big a chick on her way home is drawn. */
const SMALL = 0.62;
/**
 * Where the signpost stands, at the very edge of the grass, and where in the last lane while there are golden cobs in hand:
 * they lie over the end of it, as what is in the pocket does over the lane before.
 */
const POST_X = COLS * CELL + 4;
const BY_THE_COBS = 78;
const postX = (g: Game, row: number) => POST_X - ((g.gold > 0 && row === ROWS - 1) || (row === ROWS - 2 && pocketLeft(g.pocket) > 0) ? BY_THE_COBS : 0);

/** On the grass, under everybody's feet. */
export function drawAimUnder(ctx: Ctx, g: Game, l: Layout, clock: number) {
  const a = g.aim!;
  if (a.kind === "lantern") return light(ctx, l, a, clock);
  if (a.kind === "chicks") wayHome(ctx, l, a, clock);
}

/** In a lane, behind the raiders there. */
export function drawAimLane(ctx: Ctx, g: Game, l: Layout, row: number, clock: number) {
  const a = g.aim!;
  if (a.kind === "lantern") {
    if (row === LAMP.row) lamp(ctx, g, l, a, clock);
  } else if (a.kind === "chicks") {
    if (row === a.post) post(ctx, l, a, l.fx + postX(g, row), clock);
    for (const c of a.out) if (c.row === row) walking(ctx, l, c, clock);
  } else if (a.at && !a.at.held && a.at.row === row) lying(ctx, l, a.at, clock);
}

/** Over the head of whoever has it. */
export function drawCarried(ctx: Ctx, g: Game, l: Layout, r: Raider, y: number, clock: number) {
  if (!isThief(g, r)) return;
  const x = l.fx + r.x * CELL - raiderLength(r.kind) / 2;
  const swing = lively() ? Math.sin(clock * 0.2) * 0.06 : 0;
  ctx.save();
  ctx.translate(x, y - raiderHeight(r.kind) - 2);
  ctx.rotate(swing);
  drawBasket(ctx, 0, 0, 1);
  ctx.restore();
  drawBar(ctx, x, y + 8, 54, r.hp / r.maxHp, "theirs");
}

// ---- Chicks ----

/** The lane the next of them will take, while one waits: arrows on the grass, the way she will go. */
function wayHome(ctx: Ctx, l: Layout, a: ChickLine, clock: number) {
  if (a.sent >= CHICKS) return;
  const y = l.fy + a.post * CELL + CELL / 2 + 8;
  const run = lively() ? (clock * 0.9) % 100 : 0;
  ctx.strokeStyle = a.wait >= 0 ? "rgba(255,246,227,0.55)" : "rgba(255,246,227,0.2)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = l.fx + COLS * CELL - 30 - i * CELL - run;
    if (x < l.fx + 10) continue;
    ctx.moveTo(x + 12, y - 14);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 12, y + 14);
  }
  ctx.stroke();
}

function post(ctx: Ctx, l: Layout, a: ChickLine, x: number, clock: number) {
  const y = standY(l, a.post);
  drawPost(ctx, x, y, a.sent < CHICKS ? 1 : 0.6);
  if (a.wait < 0) return;
  // She stands in front of the board, and the ring round her fills until she sets out.
  const cx = x - 34, cy = y - 16;
  oval(ctx, cx, cy, 32, 32, "rgba(43,26,18,0.35)");
  ctx.lineWidth = 7;
  for (const [color, part] of [["rgba(43,26,18,0.6)", 1], [STRAW, 1 - a.wait / CHICK_WAITS]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part);
    ctx.stroke();
  }
  chick(ctx, cx, y + 6, idle(clock));
}

/** A signpost with a board that points at the henhouse, and its foot at (x, y). */
export function drawPost(ctx: Ctx, x: number, y: number, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  oval(ctx, x, y + 1, 17, 5, "rgba(20,8,2,0.25)");
  fillRound(ctx, x - 5, y - 80, 10, 82, 4, WOOD_DEEP);
  const board = (dy: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - 44, y - 56 + dy);
    ctx.lineTo(x - 26, y - 74 + dy);
    ctx.lineTo(x + 20, y - 74 + dy);
    ctx.lineTo(x + 20, y - 38 + dy);
    ctx.lineTo(x - 26, y - 38 + dy);
    ctx.closePath();
    ctx.fill();
  };
  board(3, INK);
  board(0, STRAW);
  // A henhouse, in the plainest lines there are for one.
  ctx.fillStyle = BARN;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 57);
  ctx.lineTo(x - 4, y - 70);
  ctx.lineTo(x + 10, y - 57);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 14, y - 57, 20, 14);
  oval(ctx, x - 4, y - 48, 4, 5.5, INK);
  ctx.restore();
}

const idle = (clock: number): Pose => ({ ...REST, by: lively() ? Math.abs(Math.sin(clock * 0.12)) * 3 : 0, eye: clock % 190 < 6 ? "closed" : "open" });

/** A hatchling, facing the henhouse, with her feet at (x, y). A red kerchief tells her from anybody who has come to throw. */
export function chick(ctx: Ctx, x: number, y: number, pose: Pose, size = SMALL) {
  oval(ctx, x, y + 1, 17 * size / SMALL, 5, "rgba(20,8,2,0.22)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-size, size);
  drawChicken(ctx, drawnAt("goldie", 0), pose, undefined, 0, null);
  const y0 = -36 - pose.by;
  ctx.fillStyle = BARN;
  ctx.beginPath();
  ctx.moveTo(-9, y0);
  ctx.quadraticCurveTo(5, y0 + 9, 18, y0);
  ctx.lineTo(6, y0 + 19);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function walking(ctx: Ctx, l: Layout, c: ChickLine["out"][number], clock: number) {
  const x = l.fx + c.x * CELL;
  const y = standY(l, c.row) + 6;
  const scared = c.caught > 0;
  const step = c.x * 26;
  const shake = scared && lively() ? Math.sin(clock * 1.6) * 1.6 : 0;
  chick(ctx, x + shake, y, scared
    ? { ...REST, by: -5, rot: -0.1, wing: 1.1, wingExt: 1.1, beak: 0.9, eye: "hurt", hy: -3 }
    : { ...REST, by: Math.abs(Math.sin(step)) * 3, f1x: Math.sin(step) * 6, f1y: Math.max(0, Math.cos(step)) * 5, f2x: -Math.sin(step) * 6, f2y: Math.max(0, -Math.cos(step)) * 5,
      wing: 0.1, eye: "open" });
  if (scared) {
    // Nothing else out there says "help".
    fillRound(ctx, x - 13, y - 88, 26, 30, 9, CREAM);
    text(ctx, "!", x, y - 65, 26, BARN, "center", 700, 0);
  }
  if (c.pluck < CHICK_LASTS) drawBar(ctx, x, y + 8, 40, c.pluck / CHICK_LASTS, "ours");
}

// ---- The lantern ----

/** What it lights, on the grass. It gutters when there is little left in it. */
function light(ctx: Ctx, l: Layout, a: Lamp, clock: number) {
  if (a.oil <= 0) return;
  const x = standX(l, LAMP.col);
  const y = l.fy + (LAMP.row + 0.5) * CELL;
  const flicker = lively() ? Math.sin(clock * 0.31) * Math.sin(clock * 0.13) * (a.oil < 30 ? 9 : 3) : 0;
  const r = glow(a.oil) * CELL + flicker;
  const shine = ctx.createRadialGradient(x, y, 20, x, y, r);
  shine.addColorStop(0, "rgba(255,222,130,0.5)");
  shine.addColorStop(0.6, "rgba(255,214,110,0.22)");
  shine.addColorStop(1, "rgba(255,214,110,0)");
  ctx.save();
  ctx.beginPath();
  ctx.rect(l.fx, l.fy, COLS * CELL + 60, ROWS * CELL);
  ctx.clip();
  ctx.fillStyle = shine;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function lamp(ctx: Ctx, g: Game, l: Layout, a: Lamp, clock: number) {
  const x = standX(l, LAMP.col) + (a.hurt > 0 && lively() ? Math.sin(clock * 2.1) * 2.4 : 0);
  const y = standY(l, LAMP.row) + 2;
  drawLamp(ctx, x, y, a.oil / LAMP_FULL, clock);
  const why = whyNotFill(g);
  if (why === "none" || why === "full") return;
  // What a can of oil costs, for as long as there is room for one.
  const poor = why === "corn";
  const price = String(oilPrice(a));
  const w = 58 + price.length * 11;
  fillRound(ctx, x - w / 2, y - 25, w, 30, 10, poor ? "rgba(43,26,18,0.7)" : a.oil < 50 ? STRAW : INK);
  const ink = !poor && a.oil < 50 ? INK : CREAM;
  ctx.globalAlpha = poor ? 0.75 : 1;
  can(ctx, x - w / 2 + 17, y - 10, ink);
  drawCorn(ctx, x - w / 2 + 39, y - 10, 9);
  text(ctx, price, x - w / 2 + 50, y - 3, 20, ink, "left", 700, 0);
  ctx.globalAlpha = 1;
}

/** An oil can, no bigger than a letter. */
function can(ctx: Ctx, x: number, y: number, color: string) {
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 8);
  ctx.lineTo(x - 5, y - 3);
  ctx.lineTo(x + 4, y - 3);
  ctx.lineTo(x + 7, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 3);
  ctx.lineTo(x + 11, y - 7);
  ctx.moveTo(x - 1, y - 3);
  ctx.lineTo(x - 1, y - 8);
  ctx.stroke();
}

/** A storm lantern on a stump, with its foot at (x, y): what is in it can be seen through the glass, and the flame is as big as that lets it be. */
export function drawLamp(ctx: Ctx, x: number, y: number, full: number, clock: number) {
  oval(ctx, x, y + 1, 32, 8, "rgba(20,8,2,0.28)");
  fillRound(ctx, x - 24, y - 20, 48, 22, 7, WOOD);
  oval(ctx, x, y - 20, 24, 7, "#c79a68");
  oval(ctx, x, y - 20, 14, 4, WOOD);
  const iron = "#39424c";
  ctx.strokeStyle = iron;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y - 72, 15, Math.PI, 0);
  ctx.stroke();
  // The glass, and the oil in it.
  const top = y - 72, h = 44;
  fillRound(ctx, x - 17, top, 34, h, 9, "rgba(255,246,227,0.35)");
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 17, top + 5 + (h - 10) * (1 - full), 34, h);
  ctx.clip();
  fillRound(ctx, x - 14, top + 3, 28, h - 6, 7, STRAW_DEEP);
  ctx.restore();
  if (full > 0) {
    const lick = lively() ? Math.sin(clock * 0.4) * 1.4 : 0;
    const f = 7 + full * 8;
    oval(ctx, x, top + h / 2 - 2, f, f * 1.35 + lick, CARROT);
    oval(ctx, x, top + h / 2 + 1, f * 0.58, f * 0.85 + lick * 0.6, "#ffe9a0");
  }
  fillRound(ctx, x - 20, top - 6, 40, 10, 4, iron);
  fillRound(ctx, x - 20, top + h - 3, 40, 11, 4, iron);
  ctx.strokeStyle = iron;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(x + s * 17, top + 2);
    ctx.lineTo(x + s * 17, top + h);
  }
  ctx.stroke();
}

// ---- The basket ----

/** A wicker basket of eggs, with its foot at (x, y). `size` is 1 for the one in the yard. */
export function drawBasket(ctx: Ctx, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.strokeStyle = WOOD_DEEP;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -22, 23, Math.PI, 0);
  ctx.stroke();
  for (const [dx, dy, tilt] of [[-13, -27, -0.3], [13, -27, 0.3], [0, -31, 0]]) {
    oval(ctx, dx, dy, 8.5, 11, CREAM_DEEP, tilt);
    oval(ctx, dx - 1, dy - 1, 7, 9.5, CREAM, tilt);
  }
  ctx.fillStyle = "#a9713f";
  ctx.beginPath();
  ctx.moveTo(-29, -24);
  ctx.lineTo(29, -24);
  ctx.lineTo(21, 0);
  ctx.lineTo(-21, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = WOOD_DEEP;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(i * 11, -23);
    ctx.lineTo(i * 8.5, -1);
  }
  ctx.moveTo(-26, -13);
  ctx.lineTo(26, -13);
  ctx.stroke();
  fillRound(ctx, -31, -28, 62, 8, 4, "#c78d55");
  ctx.restore();
}

/** Put down in a hurry: there to be tapped, and a ring round it that runs out as the eggs go cold. */
function lying(ctx: Ctx, l: Layout, at: NonNullable<Baskets["at"]>, clock: number) {
  const x = l.fx + at.x * CELL;
  const y = standY(l, at.row) + 4;
  const left = 1 - at.lain / EGGS_KEEP;
  const hop = lively() ? Math.abs(Math.sin(clock * 0.1)) * 5 : 0;
  oval(ctx, x, y + 1, 30, 8, "rgba(20,8,2,0.28)");
  ctx.lineWidth = 8;
  for (const [color, part] of [["rgba(43,26,18,0.5)", 1], [left < 0.35 ? BARN : STRAW, left]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(x, y - 24, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part);
    ctx.stroke();
  }
  drawBasket(ctx, x, y - hop, 1.05);
  // The seconds left, for those the ring says too little to.
  if (left < 0.6) text(ctx, String(Math.ceil((EGGS_KEEP - at.lain) / HZ)), x, y - 76, 24, CREAM, "center", 700, 3);
}

/** Where the signpost can be moved to by a tap, as the lane that is meant, or -1: anywhere along the hedge, and a little on to the grass unless there is a card in hand for it. */
export function postAt(l: Layout, x: number, y: number, held: boolean): number {
  const row = Math.floor((y - l.fy) / CELL);
  return row >= 0 && row < ROWS && x > l.fx + COLS * CELL - (held ? 0 : 40) && x < l.fx + ENTRY * CELL + 80 ? row : -1;
}
