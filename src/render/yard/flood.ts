import type { Bird, Daylight, Game } from "../../game/core/types";
import { COLS, ROWS } from "../../game/core/grid";
import { dryReach, floodComing, floodIn, floodLeft, isFlooded, standsInFlood } from "../../game/nights/flood";
import { CREAM, STRAW, STRAW_DEEP } from "../../palette";
import { BAR_H, CELL, type Layout } from "../layout";
import { fontOf, text } from "../text";
import { lively } from "./snow";
import { fillRound, oval, roundRect } from "./things";

// The river in the lanes. It shows damp first: dark wet grass, a trickle along the foot of the lane and bubbles coming
// up. Then it rises from there to the top of the lane, with foam along its edge, and goes down the same way. It is
// browner than a pond and has no lilies in it, and whoever is caught by it is up out of the wet in a tub or a nest box,
// so none of it has to be told by its colour.

type Ctx = CanvasRenderingContext2D;

/** How far up a lane looks when it is only damp, out of 1, and how near full before anybody is drawn as being in it. */
const DAMP = 0.16;
const DEEP = 0.45;
/** How much of the way it goes in a tick. */
const RISES = 0.017;

/** River water by the light there is: its body, a paler run through it, and its shade. */
const RIVER: Record<Daylight, readonly [string, string, string]> = {
  day: ["#5a9fae", "#6bafbb", "#417f8e"],
  dusk: ["#527c85", "#628d92", "#3b616b"],
  night: ["#33608f", "#3e6e9f", "#264a74"],
};
const SIGN = "#2f7890";
const FOAM = "rgba(240,250,252,0.85)";

/** How far up the water is in each lane, from 0 to 1, as it is seen: it takes a second or so over what the yard says of it. */
export class River {
  private up = Array.from({ length: ROWS }, () => 0);

  step(g: Game) {
    if (!g.flood) return;
    for (let row = 0; row < ROWS; row++) {
      const to = isFlooded(g, row) ? 1 : floodComing(g, row) ? DAMP : 0;
      this.up[row] += Math.max(-RISES, Math.min(RISES, to - this.up[row]));
    }
  }

  /** Whether whoever stands in a lane is to be drawn afloat. */
  deep = (row: number) => this.up[row] > DEEP;

  /** The water in every lane, under everybody. */
  draw(ctx: Ctx, g: Game, l: Layout, clock: number) {
    if (!g.flood) return;
    for (const b of g.birds) if (b.kind === "brolly") dryGround(ctx, g, l, b);
    this.up.forEach((up, row) => {
      if (up <= 0) return;
      if (up <= DAMP + 0.01) damp(ctx, l, row, up / DAMP, clock);
      else water(ctx, l, row, (up - DAMP) / (1 - DAMP), clock, RIVER[g.level.time]);
    });
    // And over it, or nobody would see how far the dry goes when it matters.
    for (const b of g.birds) if (b.kind === "brolly" && this.up.some((up, row) => up > DAMP && Math.abs(row - b.row) <= dryReach(g, b))) dryLine(ctx, g, l, b);
  }
}

/** Repeatable noise, as the rest of the ground has it. */
const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 9) * 43758.5453;
  return s - Math.floor(s);
};

/** Wet grass, a trickle along the foot of the lane, and bubbles. */
function damp(ctx: Ctx, l: Layout, row: number, much: number, clock: number) {
  const y = l.fy + row * CELL;
  ctx.globalAlpha = much;
  ctx.fillStyle = "rgba(24,62,58,0.3)";
  ctx.beginPath();
  for (let i = 0; i < 15; i++) {
    const x = l.fx + (i + 0.3 + noise(i + row * 40) * 0.5) * (COLS * CELL / 15), rx = 26 + noise(i + row * 7) * 22;
    ctx.moveTo(x + rx, y + 62 + noise(i * 3 + row) * 20);
    ctx.ellipse(x, y + 62 + noise(i * 3 + row) * 20, rx, 9 + noise(i + 70) * 7, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  const go = lively() ? clock * 0.05 : 0;
  for (const [color, wide, lift] of [["#6bafbb", 9, 0], [FOAM, 2.4, -4]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    for (let x = l.fx; x <= l.sw; x += 22) ctx.lineTo(x, y + CELL - 9 + lift + Math.sin(x * 0.04 + go) * 2.5);
    ctx.stroke();
  }
  // Up they come, and burst.
  ctx.strokeStyle = FOAM;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const t = lively() ? ((clock + noise(i + row * 9) * 80) % 80) / 80 : 0.6;
    const x = l.fx + noise(i * 5 + row * 3) * COLS * CELL, at = y + CELL - 12 - t * 16, r = 2.5 + t * 5;
    ctx.moveTo(x + r, at);
    ctx.arc(x, at, r, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Water, so far up the lane, with foam along the edge of it for as long as it is on the move. */
function water(ctx: Ctx, l: Layout, row: number, up: number, clock: number, [body, run, shade]: readonly [string, string, string]) {
  const foot = l.fy + (row + 1) * CELL - 4;
  const top = foot - up * (CELL - 8);
  const go = lively() ? clock * 0.045 : 0;
  const rough = 1.6 + (1 - up) * 5;
  const edge = (x: number) => top + Math.sin(x * 0.031 + go * 1.3) * rough + Math.sin(x * 0.083 - go) * rough * 0.4;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(l.fx - 6, foot);
  for (let x = l.fx - 6; x <= l.sw + 20; x += 20) ctx.lineTo(x, edge(x));
  ctx.lineTo(l.sw + 20, foot);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();
  // It runs down towards the henhouse, in long pale streaks.
  ctx.lineCap = "round";
  for (const [color, wide, n] of [[run, 11, 0], [shade, 3, 40], ["rgba(240,250,252,0.6)", 2.2, 80]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    const width = COLS * CELL + 220;
    for (let i = 0; i < 9; i++) {
      const x = l.fx - 40 + ((((noise(i + n + row * 13) * width - go * 14) % width) + width) % width);
      const y = foot - 8 - noise(i * 7 + n + row) * (CELL - 26), long = 26 + noise(i + n + 3) * 50;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + long / 2, y - 4, x + long, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = shade;
  ctx.fillRect(l.fx - 6, foot - 4, l.sw, 4);
  ctx.restore();
  ctx.strokeStyle = FOAM;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = l.fx - 6; x <= l.sw + 20; x += 20) ctx.lineTo(x, edge(x));
  ctx.stroke();
}

/** The squares a Brolly keeps dry. */
function dryBox(g: Game, l: Layout, b: Bird) {
  const far = dryReach(g, b);
  const [r0, r1, c0, c1] = [Math.max(0, b.row - far), Math.min(ROWS, b.row + far + 1), Math.max(0, b.col - far), Math.min(COLS, b.col + far + 1)];
  return [l.fx + c0 * CELL + 5, l.fy + r0 * CELL + 5, (c1 - c0) * CELL - 10, (r1 - r0) * CELL - 10] as const;
}
const dryGround = (ctx: Ctx, g: Game, l: Layout, b: Bird) => fillRound(ctx, ...dryBox(g, l, b), 26, "rgba(255,246,227,0.16)");
function dryLine(ctx: Ctx, g: Game, l: Layout, b: Bird) {
  const [x, y, w, h] = dryBox(g, l, b);
  ctx.strokeStyle = "rgba(255,246,227,0.8)";
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 11]);
  roundRect(ctx, x, y, w, h, 26);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---- Whoever is in it ----

/** Whether a chicken sits it out in something. The two who can stand in it do, and a Shelly who is dug in is under it. */
export const sitsItOut = (b: Bird) => !standsInFlood(b.kind) && !(b.kind === "shelly" && b.armed);
/** How far up and down she goes with the water. */
export const bobOf = (b: Bird, tick: number) => (lively() ? Math.round(Math.sin(tick * 0.06 + b.id * 1.7) * 2.4) : 0);

/** What she sits in, drawn in two halves with her between them: a tin tub, or for Goldie her nest box. */
export function drawTub(ctx: Ctx, x: number, y: number, b: Pick<Bird, "kind">, front: boolean) {
  const box = b.kind === "goldie";
  if (!front) {
    oval(ctx, x, y + 9, 46, 9, "rgba(18,52,66,0.35)");
    oval(ctx, x, y - 15, 39, 10, box ? "#5a3b22" : "#59636b");
    return;
  }
  const [wall, line, rim] = box ? ["#b98552", "#8a6238", "#d6a470"] : ["#9aa3ab", "#6d767e", "#c9d0d5"];
  ctx.fillStyle = wall;
  ctx.beginPath();
  ctx.moveTo(x - 39, y - 15);
  ctx.quadraticCurveTo(x, y + 2, x + 39, y - 15);
  ctx.lineTo(x + 31, y + 7);
  ctx.quadraticCurveTo(x, y + 17, x - 31, y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (box) for (const dx of [-22, 0, 22]) {
    ctx.moveTo(x + dx, y - 8 + Math.abs(dx) * -0.12);
    ctx.lineTo(x + dx * 0.86, y + 11);
  } else {
    ctx.moveTo(x - 35, y - 4);
    ctx.quadraticCurveTo(x, y + 12, x + 35, y - 4);
  }
  ctx.stroke();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 39, y - 15);
  ctx.quadraticCurveTo(x, y + 2, x + 39, y - 15);
  ctx.stroke();
  if (box) {
    // Straw, over the edge of it.
    for (const [color, off] of [[STRAW_DEEP, 0], [STRAW, 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) {
        ctx.moveTo(x + i * 10 + off, y - 12 + (3 - Math.abs(i)) * 1.8);
        ctx.lineTo(x + i * 11 + off + (i % 2 ? 4 : -3), y - 3 + (3 - Math.abs(i)) * 1.8);
      }
      ctx.stroke();
    }
  }
}

/** The water round the foot of something in it: a line of foam that comes and goes. */
export function drawLapping(ctx: Ctx, x: number, y: number, w: number, tick: number) {
  const k = lively() ? (Math.sin(tick * 0.09 + x) + 1) / 2 : 0.5;
  ctx.strokeStyle = FOAM;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, y, w * (0.5 + k * 0.07), 7 + k * 2, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
}

/** Where a Shelly is, under the water: her breath coming up. */
export function drawBreath(ctx: Ctx, x: number, y: number, tick: number) {
  ctx.strokeStyle = FOAM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const t = lively() ? ((tick + i * 27) % 80) / 80 : 0.3 + i * 0.25, r = 2 + t * 4;
    ctx.moveTo(x - 10 + i * 9 + r, y - 4 - t * 22);
    ctx.arc(x - 10 + i * 9, y - 4 - t * 22, r, 0, Math.PI * 2);
  }
  ctx.stroke();
}

/** A drop of water, for the sign, for whoever is wet and for the card in How to play. */
export function drawDrop(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.15);
  ctx.bezierCurveTo(x + r * 0.35, y - r * 0.45, x + r * 0.8, y, x + r * 0.8, y + r * 0.3);
  ctx.arc(x, y + r * 0.3, r * 0.8, 0, Math.PI);
  ctx.bezierCurveTo(x - r * 0.8, y, x - r * 0.35, y - r * 0.45, x, y - r * 1.15);
  ctx.fill();
}

/** The mark over a chicken who is wet through, or, fainter, who is going to be. */
export function drawSodden(ctx: Ctx, x: number, y: number, now: boolean) {
  ctx.globalAlpha = now ? 1 : 0.6;
  oval(ctx, x, y, 13, 13, SIGN);
  drawDrop(ctx, x, y, 8, "#ffffff");
  ctx.globalAlpha = 1;
}

/** Two waves, one over the other. */
function drawWaves(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.27);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const dy of [-0.4, 0.4]) {
    ctx.moveTo(x - r, y + dy * r + r * 0.16);
    ctx.quadraticCurveTo(x - r * 0.5, y + (dy - 0.62) * r, x, y + dy * r + r * 0.05);
    ctx.quadraticCurveTo(x + r * 0.5, y + (dy + 0.62) * r, x + r, y + dy * r - r * 0.1);
  }
  ctx.stroke();
}

/** The sign that says when the water is due, or how much longer there is of it, in the strip under the tray after whatever else is there. Returns where it ends. */
export function drawFloodSign(ctx: Ctx, g: Game, l: Layout, clock: number, from: number): number {
  const left = Math.ceil(floodLeft(g)), due = Math.ceil(floodIn(g));
  if (g.status !== "playing" || (!left && !due)) return from;
  const y = Math.min(BAR_H + 30, l.fy - 6);
  const x = Math.max(6, l.fx - 140, from && from + 8);
  ctx.font = fontOf(600, 22);
  const w = ctx.measureText("Flood in 8").width + 50;
  const lit = !!left || !lively() || clock % 40 < 24;
  fillRound(ctx, x, y - 23, w, 32, 16, lit ? SIGN : "rgba(43,26,18,0.82)");
  drawWaves(ctx, x + 20, y - 7, 9.5, CREAM);
  text(ctx, left ? `Flood, ${left}` : `Flood in ${due}`, x + 38, y, 22, CREAM, "left", 600, 0);
  return x + w;
}
