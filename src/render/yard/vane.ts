import type { Game } from "../../game/core/types";
import { COLS, HZ } from "../../game/core/grid";
import { isKeptDry } from "../../game/nights/flood";
import { isLost, whyNotTurn } from "../../game/nights/turning";
import { AIRS, AIR_ORDER, FOG_AT, airLeft, airOf, type AirId } from "../../game/nights/vane";
import { BARN, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { BAR_H, CELL, inRect, signsOf, standX, standY, type Layout, type Rect } from "../layout";
import { fontOf, text } from "../text";
import { fogLayer, type Layer } from "./field";
import { drawRain } from "./rain";
import { lively } from "./snow";
import { fillRound, oval } from "./things";
import { drawGust } from "./weather";

// The weathervane, and the weather out of it: the vane itself, the three boards to pick from, the sign for how long is
// left, and what the rain and the fog look like. The wind is drawn in weather.ts, as any other is.

type Ctx = CanvasRenderingContext2D;

const RAIN_BLUE = "#3a6c96";
const FOG_GREY = "#66708c";
export const AIR_COLOUR: Record<AirId, string> = { wind: "#2f7f78", rain: RAIN_BLUE, fog: FOG_GREY };

/** A cockerel on an arrow on a pole, in a box a hundred across. `turn` is how far round it has gone, in radians: at 0 its beak is to the right. */
export function drawVane(ctx: Ctx, turn = 0) {
  fillRound(ctx, 47, 58, 6, 38, 2, CREAM_DEEP);
  // Which way is which: a bar across, with a knob at either end.
  fillRound(ctx, 24, 74, 52, 5, 2.5, CREAM_DEEP);
  for (const x of [24, 76]) oval(ctx, x, 76.5, 6, 6, STRAW_DEEP);
  ctx.save();
  ctx.translate(50, 56);
  // Never quite edge on, or there would be nothing to see.
  const c = Math.cos(turn);
  ctx.scale(Math.abs(c) < 0.16 ? 0.16 * (c < 0 ? -1 : 1) : c, 1);
  fillRound(ctx, -38, -3, 70, 6, 3, STRAW_DEEP);
  ctx.fillStyle = STRAW_DEEP;
  ctx.beginPath();
  for (const [x, y] of [[30, -10], [46, 0], [30, 10]]) ctx.lineTo(x, y);
  ctx.fill();
  // The tail, the body and the neck in one go, then what he is proudest of.
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.quadraticCurveTo(-24, -8, -24, -24);
  ctx.quadraticCurveTo(-44, -22, -40, -2);
  ctx.quadraticCurveTo(-52, -34, -32, -44);
  ctx.quadraticCurveTo(-16, -46, -13, -26);
  ctx.quadraticCurveTo(2, -20, 6, -36);
  ctx.quadraticCurveTo(10, -50, 20, -46);
  ctx.quadraticCurveTo(28, -40, 24, -26);
  ctx.quadraticCurveTo(20, -6, 4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = BARN;
  ctx.beginPath();
  for (const [x, y] of [[8, -44], [8, -54], [13, -49], [17, -57], [20, -49], [26, -52], [23, -43]]) ctx.lineTo(x, y);
  ctx.fill();
  oval(ctx, 23, -31, 3, 5, BARN);
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  for (const [x, y] of [[24, -42], [33, -37], [24, -34]]) ctx.lineTo(x, y);
  ctx.fill();
  oval(ctx, 18, -40, 2, 2, INK);
  ctx.restore();
}

/** Where it points: into the wind, as they do, and with no wind to speak of, wherever it was left. */
const pointsTo = (air: AirId | "") => (air === "wind" ? Math.PI : air === "rain" ? Math.PI * 0.8 : 0);

/** One of the three, about `r` to either side of its middle. */
export function drawAir(ctx: Ctx, id: AirId, x: number, y: number, r: number, color: string) {
  if (id === "wind") return drawGust(ctx, x, y, r, 1, color);
  if (id === "fog") {
    for (const [dy, from, to] of [[-0.6, -0.5, 0.8], [-0.1, -0.95, 0.55], [0.4, -0.55, 0.95], [0.85, -0.85, 0.35]])
      fillRound(ctx, x + from * r, y + dy * r - r * 0.13, (to - from) * r, r * 0.27, r * 0.13, color);
    return;
  }
  for (const [dx, dy, z] of [[-0.45, -0.3, 0.55], [0.15, -0.5, 0.62], [0.55, -0.2, 0.42]]) oval(ctx, x + dx * r, y + dy * r, z * r, z * r * 0.8, color);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.2);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const dx of [-0.5, 0.05, 0.6]) {
    ctx.moveTo(x + dx * r, y + 0.45 * r);
    ctx.lineTo(x + (dx - 0.15) * r, y + 0.95 * r);
  }
  ctx.stroke();
}

// ---- The boards to pick from ----

const GAP = 14;
const TALL = 226;
/** How wide one is, where there is the room. */
const WIDE = 290;

/** Where the three are, over the middle of the grass, on a layout whose squares are of any size. */
export function airBoards(l: Layout): Rect[] {
  const wide = l.cols * l.cell;
  const w = Math.min(WIDE, (wide - GAP * 4) / 3);
  const x = l.fx + (wide - w * 3 - GAP * 2) / 2;
  const y = l.fy + Math.max(10, (l.rows * l.cell - TALL) / 2);
  return AIR_ORDER.map((_, i) => ({ x: x + i * (w + GAP), y, w, h: TALL }));
}

/** The board under a point in the yard's own units, if there is one. */
export function airBoardAt(l: Layout, x: number, y: number): AirId | null {
  const { signs, z } = signsOf(l);
  return AIR_ORDER[airBoards(signs).findIndex((r) => inRect(r, x / z, y / z, 2))] ?? null;
}

/** What it would meet tonight that it would not on most, in as few words as will do. */
export function tonightLine({ level }: Game, id: AirId): string {
  switch (id) {
    case "wind": return level.terrain?.fog !== undefined ? "Takes the fog with it" : level.storm ? "Holds the rain off" : level.fires ? "Fires go with it" : "";
    case "rain": return level.cold ? "Thaws a cold snap" : level.heat ? "Nobody is too hot" : level.flood ? "River is up sooner" : "";
    case "fog": return level.heat ? "No sun gets through" : "";
  }
}

const HERE: Record<AirId, string> = { wind: "It is blowing that way already.", rain: "It is raining already.", fog: "It is foggy already." };
/** Why one of them is not to be had just now, or "". */
export function notThis(g: Game, id: AirId): string {
  const why = whyNotTurn(g, id);
  return why === "lit" ? "Every lane has one of Dot's lanterns, and raiders can see by those too." : why && HERE[id];
}

function wrap(ctx: Ctx, s: string, w: number): string[] {
  const out: string[] = [];
  for (const word of s.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= w) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** The three boards, with the one pointed at standing out. A plus and a minus say which line is which, as well as the colour. */
export function drawAirBoards(ctx: Ctx, g: Game, l: Layout, on: AirId | null, clock: number) {
  airBoards(l).forEach((r, i) => board(ctx, g, r, AIR_ORDER[i], AIR_ORDER[i] === on, clock));
}

function board(ctx: Ctx, g: Game, { x, y, w, h }: Rect, id: AirId, on: boolean, clock: number) {
  const no = notThis(g, id);
  const up = on && !no ? 5 : 0;
  const top = y - up;
  fillRound(ctx, x, y + 7, w, h, 18, "rgba(20,8,2,0.45)");
  if (on) fillRound(ctx, x - 5, top - 5, w + 10, h + 10, 22, STRAW);
  fillRound(ctx, x, top, w, h, 18, CREAM);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, top, w, 58);
  ctx.clip();
  fillRound(ctx, x, top, w, h, 18, no ? "#8d8378" : AIR_COLOUR[id]);
  ctx.restore();
  const sway = on && lively() ? Math.sin(clock * 0.12) * 2 : 0;
  drawAir(ctx, id, x + 38 + sway, top + 30, 19, CREAM);
  text(ctx, AIRS[id].name, x + 70, top + 40, 31, CREAM, "left", 700, 0);
  text(ctx, `${AIRS[id].lasts}s`, x + w - 16, top + 38, 22, CREAM, "right", 600, 0);
  let line = top + 84;
  const say = (sign: "+" | "-" | "", words: string, color: string) => {
    ctx.font = fontOf(600, 20);
    const at = x + (sign ? 40 : 14);
    const lines = wrap(ctx, words, x + w - 8 - at);
    if (sign) {
      oval(ctx, x + 22, line - 7, 12, 12, color);
      fillRound(ctx, x + 15, line - 9, 14, 4, 2, CREAM);
      if (sign === "+") fillRound(ctx, x + 20, line - 14, 4, 14, 2, CREAM);
    }
    for (const s of lines) {
      text(ctx, s, at, line, 20, INK, "left", 600, 0);
      line += 22;
    }
    line += 7;
  };
  if (no) return say("", no, INK);
  say("+", AIRS[id].good, "#2f7a4a");
  say("-", AIRS[id].bad, BARN);
  const more = tonightLine(g, id);
  if (!more) return;
  fillRound(ctx, x + 8, top + h - 34, w - 16, 27, 9, STRAW);
  ctx.font = fontOf(700, 20);
  text(ctx, more, x + w / 2, top + h - 14, Math.min(20, (20 * (w - 28)) / ctx.measureText(more).width), INK, "center", 700, 0);
}

// ---- How long is left ----

/** The sign in the strip under the tray, with a line along the foot of it that runs out. Returns where it ends. */
export function drawAirSign(ctx: Ctx, g: Game, l: Layout, from: number): number {
  const air = airOf(g);
  if (!air || g.status !== "playing") return from;
  const left = airLeft(g);
  const y = Math.min(BAR_H + 30, l.fy - 6);
  const x = Math.max(6, l.fx - 140, from && from + 8);
  const words = `${AIRS[air].name}, ${Math.ceil(left / HZ)}`;
  ctx.font = fontOf(600, 22);
  const w = ctx.measureText(`${AIRS[air].name}, 20`).width + 50;
  fillRound(ctx, x, y - 23, w, 32, 16, AIR_COLOUR[air]);
  fillRound(ctx, x + 14, y + 3, (w - 28) * (left / (AIRS[air].lasts * HZ)), 4, 2, STRAW);
  drawAir(ctx, air, x + 21, y - 8, 10, CREAM);
  text(ctx, words, x + 38, y - 1, 22, CREAM, "left", 600, 0);
  return x + w;
}

// ---- What it looks like ----

/** Ticks the vane is up in the middle of the yard for, once it has been turned, and how many of those it swings for. */
const UP_FOR = 100;
const SWINGS = 60;
/** How much rain or fog there is to see comes on over so many ticks. */
const EASE = 45;

/** What there is to see of it, which takes a moment to come and go. There is one for a yard, and it does nothing where there is no vane. */
export class Airs {
  private wet = 0;
  /** How thick the fog is in each lane, from 0 to 1. */
  private thick: number[] = [];
  private bank: Layer | null = null;
  private of: { l: Layout; k: number } | null = null;
  private up = 0;
  private to: AirId = "wind";

  step(g: Game, clear: (row: number) => boolean) {
    const air = airOf(g);
    const near = (is: number, to: number) => (is < to ? Math.min(to, is + 1 / EASE) : Math.max(to, is - 1 / EASE));
    this.wet = near(this.wet, air === "rain" ? 1 : 0);
    if (air === "fog" || this.thick.some((n) => n > 0)) g.bales.forEach((_, row) => (this.thick[row] = near(this.thick[row] ?? 0, air === "fog" && !clear(row) ? 1 : 0)));
    if (this.up) this.up--;
  }

  /** It has just been turned. */
  turned(to: AirId) {
    this.to = to;
    this.up = UP_FOR;
  }

  get foggy() {
    return this.thick.some((n) => n > 0);
  }

  /** Wet grass, under everybody. */
  under(ctx: Ctx, l: Layout, clock: number) {
    if (!this.wet) return;
    ctx.fillStyle = `rgba(28,52,84,${0.2 * this.wet})`;
    ctx.fillRect(0, l.fy - 34, l.sw, l.sh);
    ctx.globalAlpha = this.wet;
    for (let i = 0; i < 12; i++) {
      const x = l.fx + (((i * 137) % 90) / 10) * CELL + 20, y = l.fy + (i % l.rows) * CELL + 78 + (i % 3) * 5;
      const r = 20 + (i % 4) * 7;
      oval(ctx, x, y, r, r * 0.27, "rgba(150,186,212,0.5)");
      const u = lively() ? ((clock + i * 13) % 40) / 40 : 0.5;
      ctx.strokeStyle = `rgba(236,246,252,${0.7 * (1 - u)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(x, y, r * u * 0.8 + 2, (r * u * 0.8 + 2) * 0.27, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** The fog, over whoever is in it, a lane at a time, and a question mark over each of them who is lost. */
  fog(ctx: Ctx, g: Game, l: Layout, k: number, clock: number) {
    if (!this.foggy) return;
    if (!this.bank || this.of?.l !== l || this.of.k !== k) {
      this.bank = fogLayer(l, k, FOG_AT);
      this.of = { l, k };
    }
    const { canvas, x, y } = this.bank;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const drift = lively() ? Math.round(Math.sin(clock * 0.012) * 6 * k) : 0;
    let from = 0;
    for (let row = 0; row < l.rows; row++) {
      // Those as thick as each other go in one piece. A little above the line between two, as heads stick up over it.
      if (row + 1 < l.rows && this.thick[row] === this.thick[row + 1]) continue;
      const to = row + 1 === l.rows ? canvas.height : Math.max(from, Math.round((l.fy + (row + 1) * CELL - 14) * k) - y);
      ctx.globalAlpha = this.thick[row] ?? 0;
      if (to > from && ctx.globalAlpha) ctx.drawImage(canvas, 0, from, canvas.width, to - from, x + drift, y + from, canvas.width, to - from);
      from = to;
    }
    ctx.restore();
    for (const r of g.raiders) if (isLost(g, r) && r.x < COLS + 0.1) {
      const bob = lively() ? Math.sin(clock * 0.09 + r.id) * 4 : 0;
      text(ctx, "?", l.fx + r.x * CELL + 34, standY(l, r.row) - 62 + bob, 34, CREAM, "center", 700, 2.5);
    }
  }

  /** The rain, over everything, and drips off any Goldie who is out in it. */
  over(ctx: Ctx, g: Game, l: Layout, clock: number) {
    if (!this.wet) return;
    ctx.save();
    ctx.globalAlpha = this.wet;
    if (lively()) drawRain(ctx, l, clock);
    else stillRain(ctx, l);
    for (const b of g.birds) if (b.kind === "goldie" && !isKeptDry(g, b.row, b.col)) {
      const x = standX(l, b.col), y = standY(l, b.row) - 84;
      ctx.fillStyle = "#9cc8e6";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.quadraticCurveTo(x + 9, y + 2, x, y + 5);
      ctx.quadraticCurveTo(x - 9, y + 2, x, y - 11);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The vane itself, up in the middle of the yard for a moment as it comes round. */
  flourish(ctx: Ctx, l: Layout) {
    if (!this.up) return;
    const t = UP_FOR - this.up;
    const u = Math.min(1, t / SWINGS);
    // Round it goes, over the mark and back.
    const swing = lively() ? (1 - u) * (1 - u) * Math.cos(u * 9) * 5 : 0;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 8, this.up / 18);
    ctx.translate(l.fx + (l.cols * l.cell) / 2 - 65, l.fy + l.rows * l.cell * 0.42 - 196);
    ctx.scale(1.3, 1.3);
    oval(ctx, 50, 52, 54, 54, "rgba(43,26,18,0.55)");
    drawVane(ctx, pointsTo(this.to) + swing);
    ctx.restore();
  }
}

/** For anyone who has asked for less motion: the same streaks, standing still. */
function stillRain(ctx: Ctx, l: Layout) {
  ctx.strokeStyle = "rgba(226,238,246,0.34)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const x = ((i * 197) % 1000) / 1000 * l.sw, y = l.fy + (((i * 613) % 1000) / 1000) * l.rows * CELL;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 24);
  }
  ctx.stroke();
}
