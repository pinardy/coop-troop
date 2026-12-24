import type { Game } from "../../game/core/types";
import { COLS, PADDOCK } from "../../game/core/grid";
import { barPrice, gateIn, nextOpening, whyNotBar } from "../../game/nights/gate";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW } from "../../palette";
import { CELL, type Layout } from "../layout";
import { text } from "../text";
import { lively } from "./snow";
import { drawCorn, fillRound } from "./things";

// The paddock past the last lane, and the gate at the end of it. The grass there is longer and the fence between is low.
// On the gate hangs a board that says when it opens, and under the board is the button that bars it, with the price.

type Ctx = CanvasRenderingContext2D;

const WOOD = "#8b6239";
const WOOD_LIT = "#b98a52";
const POST = "#6f4c2b";

const noise = (n: number) => {
  const s = Math.sin(n * 78.2 + 9) * 43758.5453;
  return s - Math.floor(s);
};

/** The paddock's own grass, rougher than the yard's: a duller green, with long tufts. Part of the picture at the back. */
export function paintPaddock(ctx: Ctx, l: Layout) {
  const y = l.fy + PADDOCK * CELL;
  ctx.fillStyle = "rgba(132,122,28,0.26)";
  ctx.fillRect(l.fx, y, COLS * CELL, CELL);
  ctx.strokeStyle = "rgba(48,84,34,0.55)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const x = l.fx + noise(i) * COLS * CELL;
    const foot = y + 22 + noise(i + 70) * 74;
    for (const [dx, tall] of [[-6, 11], [0, 16], [6, 10]]) {
      ctx.moveTo(x + dx * 0.4, foot);
      ctx.lineTo(x + dx, foot - tall);
    }
  }
  ctx.stroke();
}

/** The low fence between the paddock and the yard. It is under everybody's feet, so nobody is hidden by it. */
export function paintLowFence(ctx: Ctx, l: Layout) {
  const y = l.fy + PADDOCK * CELL;
  const from = l.fx - 100, to = l.fx + COLS * CELL + 4;
  ctx.fillStyle = "rgba(20,8,2,0.22)";
  ctx.fillRect(from, y + 6, to - from, 4);
  for (const [dy, fill] of [[-12, WOOD], [-2, WOOD]] as const) {
    ctx.fillStyle = fill;
    ctx.fillRect(from, y + dy, to - from, 6);
    ctx.fillStyle = WOOD_LIT;
    ctx.fillRect(from, y + dy, to - from, 2.4);
  }
  for (let x = from + 2; x <= to; x += CELL) {
    fillRound(ctx, x - 5, y - 19, 10, 27, 3, POST);
    fillRound(ctx, x - 5, y - 19, 10, 5, 2, WOOD_LIT);
  }
}

/** The way in through the hedge, dark under the leaves. It is painted with the hedge, so whoever comes by it comes out of the dark. */
export function paintGateway(ctx: Ctx, l: Layout) {
  const x = l.fx + COLS * CELL + 60;
  const y = l.fy + PADDOCK * CELL;
  fillRound(ctx, x + 14, y + 2, 124, 96, 34, "#1f1c12");
  fillRound(ctx, x + 4, y + 70, 122, 28, 14, "#5b4a2a");
}

/** Bars and a brace between two posts, each given by its foot. */
function bars(ctx: Ctx, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]) {
  const up = [8, 21, 34, 47];
  for (const [color, wide, dy] of [[POST, 5.5, 1.6], [WOOD_LIT, 4, 0]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    for (const h of up) {
      ctx.moveTo(ax, ay - h + dy);
      ctx.lineTo(bx, by - h + dy);
    }
    ctx.moveTo(ax, ay - up[0] + dy);
    ctx.lineTo(bx, by - up[3] + dy);
    ctx.stroke();
  }
}

/** One shut, seen from in front, for How to play. `x` is the middle of its foot. */
export function drawShutGate(ctx: Ctx, x: number, y: number, z: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  bars(ctx, [-20, 0], [20, 0]);
  post(ctx, -22, 0);
  post(ctx, 22, 0);
  ctx.restore();
}

const post = (ctx: Ctx, x: number, y: number) => {
  fillRound(ctx, x - 6, y - 52, 12, 56, 4, POST);
  fillRound(ctx, x - 6, y - 52, 12, 8, 4, WOOD_LIT);
};

/** Where the two posts stand in a square of a hundred, the far one first, and where the end of it is once it has swung open. */
const FAR = [62, 42] as const;
const NEAR = [6, 98] as const;
const SWUNG = [140, 42] as const;

/** What the board on it says. */
export function boardWords(g: Game): string {
  const now = nextOpening(g);
  if (g.gate!.open) return "Open";
  if (g.gate!.barred) return "Barred";
  if (!now) return "Shut";
  return g.gate!.t ? `In ${gateIn(g)}` : `Wave ${now[0]}`;
}

/** The gate, its board and its button. `l` is the stage as the signs have it, so that the words are as big as any others. */
export function drawGate(ctx: Ctx, g: Game, l: Layout, clock: number, hud: boolean) {
  const gate = g.gate!;
  const r = l.gate!;
  const coming = gate.t > 0;
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.scale(r.h / CELL, r.h / CELL);
  const jog = coming && lively() ? Math.sin(clock * 1.3) * 2.6 : 0;
  post(ctx, ...FAR);
  if (gate.open) bars(ctx, FAR, SWUNG);
  else {
    bars(ctx, [FAR[0] + jog * 0.4, FAR[1]], [NEAR[0] + jog, NEAR[1]]);
    if (gate.barred) {
      // A stout pole right across, pegged to both posts.
      for (const [color, wide] of [[INK, 14], [STRAW, 9]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.beginPath();
        ctx.moveTo(FAR[0] + 6, FAR[1] - 30);
        ctx.lineTo(NEAR[0] - 6, NEAR[1] - 20);
        ctx.stroke();
      }
    }
  }
  post(ctx, ...NEAR);
  ctx.restore();
  if (!hud) return;
  const lit = gate.open || (coming && (!lively() || clock % 30 < 18));
  const bx = r.x + r.w - 80;
  // Up out of the way of whoever is coming through.
  const by = r.y + (gate.open ? -12 : 6);
  fillRound(ctx, bx - 2, by, 82, 32, 8, INK);
  fillRound(ctx, bx, by + 2, 78, 28, 6, lit ? BARN : CREAM);
  text(ctx, boardWords(g), bx + 39, by + 23, 20, lit ? CREAM : INK, "center", 700, 0);
  const why = whyNotBar(g);
  if (why && why !== "corn") return;
  const y = r.y + 43;
  fillRound(ctx, bx - 2, y + 3, 82, 36, 13, why ? "#6d5642" : BARN_DEEP);
  fillRound(ctx, bx - 2, y, 82, 36, 13, why ? CREAM_DEEP : STRAW);
  ctx.globalAlpha = why ? 0.75 : 1;
  drawCorn(ctx, bx + 15, y + 18, 11);
  text(ctx, String(barPrice(g)), bx + 53, y + 26, 22, why ? BARN_DEEP : INK, "center", 700, 0);
  ctx.globalAlpha = 1;
}
