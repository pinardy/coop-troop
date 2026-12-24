import type { Game } from "../../game/core/types";
import { EMBER_REACH, isCold, isSnap, snapComing, snapIn, snapLeft } from "../../game/nights/cold";
import { COLS } from "../../game/core/grid";
import { CREAM } from "../../palette";
import { BAR_H, CELL, type Layout } from "../layout";
import { fontOf, text } from "../text";
import { feetY } from "./barrow";
import { fillRound, oval } from "./things";

// Winter: ice and frozen ponds, which are painted with the ground, and then what moves over it: falling snow, the blue
// of a cold snap, the light round a brazier, and the mark on whoever is cold.

type Ctx = CanvasRenderingContext2D;

const ICE = "#9bdcf5";
const ICE_DEEP = "#4fa9d4";
const ICE_PALE = "#d9f5ff";
/** The blue of the cold, on whoever feels it and on the sign that says how long it has to go. */
export const FROST = "#2f7fb8";

const still = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
/** Whether things may move that need not. */
export const lively = () => !still?.matches;

/** Repeatable noise, as the rest of the ground has it. */
function scatter(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** The shine on ice: slanting bands across it, which neither mud nor water has. Clipped to what is being painted. */
function shine(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  for (let at = x + 18; at < x + w + h; at += 104) for (const [off, wide] of [[0, 15], [24, 6]]) {
    ctx.beginPath();
    ctx.moveTo(at + off, y);
    ctx.lineTo(at + off + wide, y);
    ctx.lineTo(at + off + wide - h * 0.6, y + h);
    ctx.lineTo(at + off - h * 0.6, y + h);
    ctx.closePath();
    ctx.fill();
  }
}

/** A crack or two, each a crooked line with a branch. */
function cracks(ctx: Ctx, rnd: () => number, x: number, y: number, w: number, h: number, n: number) {
  ctx.strokeStyle = "rgba(47,127,184,0.65)";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    let px = x + 14 + rnd() * (w - 50);
    let py = y + 16 + rnd() * (h - 32);
    ctx.moveTo(px, py);
    for (let j = 0; j < 3; j++) ctx.lineTo((px += 9 + rnd() * 9), (py += (rnd() - 0.5) * 18));
    ctx.moveTo(px - 12, py);
    ctx.lineTo(px - 4, py + 11);
  }
  ctx.stroke();
}

/** Squares of ice. Neighbours run together into one sheet, so where it begins and ends is plain. */
export function paintIce(ctx: Ctx, l: Pick<Layout, "fx" | "fy">, squares: readonly (readonly [number, number])[]) {
  const has = (row: number, col: number) => squares.some(([r, c]) => r === row && c === col);
  for (const [row, col] of squares) {
    const rnd = scatter(510 + row * 31 + col * 7);
    const x = l.fx + col * CELL;
    const y = l.fy + row * CELL;
    // The rim stands in from the edge of the square only where there is no more ice beyond it.
    const [left, right] = [has(row, col - 1) ? 0 : 4, has(row, col + 1) ? 0 : 4];
    const [top, under] = [has(row - 1, col) ? 0 : 5, has(row + 1, col) ? 0 : 5];
    const w = CELL - left - right;
    const h = CELL - top - under;
    ctx.save();
    corners(ctx, x + left, y + top, w, h, [left && top, right && top, right && under, left && under].map((r) => (r ? 20 : 0)));
    ctx.clip();
    ctx.fillStyle = ICE;
    ctx.fillRect(x, y, CELL, CELL);
    shine(ctx, x, y, CELL, CELL);
    cracks(ctx, rnd, x, y, CELL, CELL, 1);
    ctx.fillStyle = ICE_DEEP;
    if (left) ctx.fillRect(x + left, y, 4, CELL);
    if (right) ctx.fillRect(x + CELL - right - 4, y, 4, CELL);
    if (under) ctx.fillRect(x, y + CELL - under - 7, CELL, 7);
    ctx.fillStyle = ICE_PALE;
    if (top) ctx.fillRect(x, y + top, CELL, 6);
    if (left) ctx.fillRect(x + left + 4, y, 3, CELL);
    ctx.restore();
  }
}

/** A rectangle with some of its corners rounded, as a path: top left first, and round with the clock. */
function corners(ctx: Ctx, x: number, y: number, w: number, h: number, [a, b, c, d]: number[]) {
  ctx.beginPath();
  ctx.moveTo(x + a, y);
  ctx.arcTo(x + w, y, x + w, y + h, b);
  ctx.arcTo(x + w, y + h, x, y + h, c);
  ctx.arcTo(x, y + h, x, y, d);
  ctx.arcTo(x, y, x + w, y, a);
  ctx.closePath();
}

/** A pond that has frozen over: ice from end to end, with snow lying along its banks. */
export function paintFrozen(ctx: Ctx, l: Layout, row: number) {
  const rnd = scatter(940 + row);
  const y = l.fy + row * CELL;
  const w = l.sw - l.fx;
  ctx.save();
  ctx.beginPath();
  ctx.rect(l.fx, y + 3, w, CELL - 6);
  ctx.clip();
  ctx.fillStyle = ICE;
  ctx.fillRect(l.fx, y, w, CELL);
  ctx.fillStyle = "#8bd0ec";
  for (let col = 1; col < COLS; col += 2) ctx.fillRect(l.fx + col * CELL, y, CELL, CELL);
  shine(ctx, l.fx, y, w, CELL);
  cracks(ctx, rnd, l.fx, y, COLS * CELL, CELL, 9);
  ctx.fillStyle = ICE_DEEP;
  ctx.fillRect(l.fx, y + CELL - 11, w, 8);
  ctx.restore();
  for (let x = l.fx + 10; x < l.sw; x += 34 + rnd() * 30) {
    oval(ctx, x, y + 4, 22 + rnd() * 16, 4 + rnd() * 3, "#f4fbff");
    oval(ctx, x + 14, y + CELL - 3, 22 + rnd() * 16, 4 + rnd() * 3, "#f4fbff");
  }
  // Reeds, stiff with frost.
  for (let i = 0; i < 7; i++) {
    const x = l.fx + COLS * CELL + 30 + rnd() * 50;
    const h = 30 + rnd() * 26;
    ctx.strokeStyle = "#8fae9c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + CELL - 10);
    ctx.lineTo(x + 3, y + CELL - 10 - h);
    ctx.stroke();
    oval(ctx, x + 4, y + CELL - 14 - h, 3, 7, "#8a6a4c", 0.1);
    oval(ctx, x + 4, y + CELL - 20 - h, 4, 3, "#f4fbff");
  }
}

/** Snow lying about: drifts against the edges, and what has settled on the grass between. */
export function paintDrifts(ctx: Ctx, l: Layout, terrain: Game["level"]["terrain"]) {
  const rnd = scatter(2024);
  const icy = (row: number, col: number) => !!terrain && (!!terrain.pond?.includes(row) || !!terrain.ice?.some(([r, c]) => r === row && c === col)
    || !!terrain.mud?.some(([r, c]) => r === row && c === col));
  for (let i = 0; i < 120; i++) {
    const x = l.fx + rnd() * (l.sw - l.fx);
    const y = l.fy + rnd() * l.rows * CELL;
    const r = 8 + rnd() * 20;
    if (icy(Math.floor((y - l.fy) / CELL), Math.floor((x - l.fx) / CELL))) continue;
    oval(ctx, x, y, r, r * 0.34, "rgba(255,255,255,0.5)");
  }
  for (let x = 0; x < l.sw; x += 40 + rnd() * 30) oval(ctx, x, l.fy + l.rows * CELL + 14 + rnd() * 6, 44, 9, "#ffffff");
  for (let y = l.fy; y < l.fy + l.rows * CELL; y += 26) oval(ctx, l.fx - 96 + rnd() * 6, y + rnd() * 20, 13, 9, "#f4fbff");
}

// ---- What moves ----

const FLAKES = 70;
const spot = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Falling snow, thicker and more slanted the colder it is: `chill` goes from 0 to 1. Not drawn for anyone who has asked for less motion. */
export function drawSnow(ctx: Ctx, l: Layout, clock: number, chill: number) {
  if (!lively()) return;
  const tall = l.sh + 40;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  const n = Math.round(FLAKES * (1 + chill * 0.8));
  for (let i = 0; i < n; i++) {
    const far = spot(i) * tall + clock * (1.1 + (i % 5) * 0.35);
    const fall = far % tall;
    const drift = Math.sin(clock * 0.02 + i) * 14 - clock * (0.3 + (i % 3) * 0.25);
    const wide = l.sw + 40;
    const x = ((((spot(i + 300) * wide + drift) % wide) + wide) % wide) - 20;
    const r = 1.6 + (i % 4) * 0.8;
    ctx.moveTo(x + r, fall - 20);
    ctx.arc(x, fall - 20, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** The blue of a cold snap over everything, and frost thickening towards the edges, as on a window. */
export function drawChill(ctx: Ctx, l: Layout, chill: number) {
  if (chill <= 0) return;
  const x = l.fx + (COLS * CELL) / 2;
  const y = l.fy + (l.rows * CELL) / 2;
  const g = ctx.createRadialGradient(x, y, 330, x, y, Math.hypot(l.sw, l.sh) * 0.56);
  g.addColorStop(0, `rgba(110,170,235,${0.14 * chill})`);
  g.addColorStop(0.55, `rgba(140,195,240,${0.26 * chill})`);
  g.addColorStop(1, `rgba(236,248,255,${0.7 * chill})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, BAR_H, l.sw, l.sh - BAR_H);
}

/** The light of a brazier on the ground: over the squares it keeps warm on a cold night, and a small pool of it on any other. */
export function drawWarmth(ctx: Ctx, g: Game, l: Layout, clock: number) {
  // Stronger in a snap, when it matters most and there is blue over it.
  const heat = isSnap(g) ? 0.42 : g.level.time === "night" ? 0.36 : 0.26;
  const flicker = lively() ? Math.sin(clock * 0.13) * 0.03 : 0;
  for (const b of g.birds) {
    if (b.kind !== "ember") continue;
    const x = l.fx + (b.col + 0.5) * CELL;
    if (!isCold(g.level)) {
      if (g.level.time !== "day") oval(ctx, x + 30, feetY(g, l, b) - 4, 96, 24, `rgba(255,150,70,${0.28 + flicker})`);
      continue;
    }
    const reach = EMBER_REACH + (b.rank === 1 ? 1 : 0);
    const [r0, r1] = b.blaze ? [0, l.rows] : [Math.max(0, b.row - reach), Math.min(l.rows, b.row + reach + 1)];
    const [c0, c1] = b.blaze ? [0, COLS] : [Math.max(0, b.col - reach), Math.min(COLS, b.col + reach + 1)];
    fillRound(ctx, l.fx + c0 * CELL + 4, l.fy + r0 * CELL + 4, (c1 - c0) * CELL - 8, (r1 - r0) * CELL - 8, 26, `rgba(255,140,60,${heat + flicker})`);
  }
}

/** A flake of snow, six arms and all, for the sign and for whoever is cold. */
export function drawFlake(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.6, r * 0.24);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    ctx.moveTo(x, y);
    ctx.lineTo(x + cx * r, y + cy * r);
    for (const s of [-1, 1]) {
      ctx.moveTo(x + cx * r * 0.55, y + cy * r * 0.55);
      ctx.lineTo(x + Math.cos(a + s * 0.5) * r * 0.9, y + Math.sin(a + s * 0.5) * r * 0.9);
    }
  }
  ctx.stroke();
}

/** The mark over a chicken who is cold, or, fainter, who is going to be. */
export function drawCold(ctx: Ctx, x: number, y: number, now: boolean) {
  ctx.globalAlpha = now ? 1 : 0.6;
  oval(ctx, x, y, 13, 13, FROST);
  drawFlake(ctx, x, y, 8.5, "#ffffff");
  ctx.globalAlpha = 1;
}

/** The sign that says when the next snap is or how much is left of this one, at the left of the strip under the tray. Returns where it ends. */
export function drawColdSign(ctx: Ctx, g: Game, l: Layout, clock: number): number {
  if (!isCold(g.level) || g.status !== "playing") return 0;
  const on = isSnap(g);
  const near = snapComing(g);
  const words = on ? `Cold, ${Math.ceil(snapLeft(g))}` : `Cold in ${Math.ceil(snapIn(g))}`;
  const y = Math.min(BAR_H + 30, l.fy - 6);
  const x = Math.max(6, l.fx - 140);
  ctx.font = fontOf(600, 22);
  // As wide as the longest it says, so that it does not jump about.
  const w = ctx.measureText("Cold in 88").width + 48;
  const lit = on || (near && (!lively() || clock % 40 < 24));
  fillRound(ctx, x, y - 23, w, 32, 16, lit ? FROST : "rgba(43,26,18,0.82)");
  drawFlake(ctx, x + 20, y - 7, 9, lit ? "#ffffff" : ICE);
  text(ctx, words, x + 37, y, 22, CREAM, "left", 600, 0);
  return x + w;
}
