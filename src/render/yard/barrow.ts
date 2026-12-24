import { FLOCK } from "../../game/birds/flock";
import { ROWS } from "../../game/core/grid";
import { BARROW_REST, boundFor } from "../../game/nights/barrow";
import { inBarrow, rolling } from "../../game/core/ground";
import type { Bird, Game } from "../../game/core/types";
import { BARN, BARN_DEEP, CREAM, INK, STRAW } from "../../palette";
import { CELL, standX, standY, type Layout } from "../layout";
import { drawnIn } from "../figures/chicks";
import { reachOf, type Reached } from "./reach";
import { fillRound, oval } from "./things";

// The rail, which is painted into the backdrop, and the wheelbarrow that runs on it. The barrow is drawn in two
// goes, with whoever is in it between them, so that she sits in it and not on it.

type Ctx = CanvasRenderingContext2D;

const STEEL = "#8b949c";
const STEEL_LIT = "#c3cad0";
const WOOD = "#7a5233";
const WOOD_LIT = "#96703f";
/** Either side of the middle of the column. */
const GAUGE = 25;
/** How far off the grass she sits. The longer her legs, the further down in it, so that they do not show. Shelly's heap of earth has to clear the rim. */
export const liftOf = (g: Game, { kind }: Bird) => kind === "shelly" ? 28 : ({ chick: 17, hen: 10, rooster: 5 })[FLOCK[kind].breed] + 11 * (drawnIn(g, kind).young ?? 0);

/** The rail: sleepers bedded in the grass, two lines of steel, and a stop at either end. Painted once. */
export function paintRail(ctx: Ctx, l: Layout, col: number) {
  const x = standX(l, col);
  const top = l.fy + 6;
  const bottom = l.fy + ROWS * CELL - 6;
  // Worn earth under it, a little uneven.
  fillRound(ctx, x - GAUGE - 13, top, (GAUGE + 13) * 2, bottom - top, 12, "#a98a58");
  for (let y = top + 14, i = 0; y < bottom - 8; y += 24.6, i++) {
    fillRound(ctx, x - GAUGE - 11 - (i % 3), y - 5, (GAUGE + 11) * 2 + (i % 2) * 3, 11, 3, WOOD);
    ctx.fillStyle = WOOD_LIT;
    ctx.fillRect(x - GAUGE - 8, y - 4, (GAUGE + 8) * 2, 3);
  }
  for (const side of [-1, 1]) {
    ctx.fillStyle = "rgba(20,8,2,0.28)";
    ctx.fillRect(x + side * GAUGE - 1, top + 2, 7, bottom - top - 4);
    ctx.fillStyle = STEEL;
    ctx.fillRect(x + side * GAUGE - 3, top + 2, 6, bottom - top - 4);
    ctx.fillStyle = STEEL_LIT;
    ctx.fillRect(x + side * GAUGE - 3, top + 2, 2.4, bottom - top - 4);
  }
  for (const y of [top - 2, bottom - 8]) {
    fillRound(ctx, x - GAUGE - 12, y, (GAUGE + 12) * 2, 10, 4, BARN_DEEP);
    fillRound(ctx, x - GAUGE - 12, y, (GAUGE + 12) * 2, 6, 3, BARN);
  }
}

const barrowY = (l: Layout, at: number) => l.fy + at * CELL + 84;
/** Where a bird's feet would be on the grass: her square, or wherever the barrow has got to with her. */
export const feetY = (g: Game, l: Layout, b: Bird) => (g.barrow?.col === b.col ? barrowY(l, g.barrow.at) : standY(l, b.row));

/** The far side of it, the inside, and the handles. */
export function drawBarrowBack(ctx: Ctx, x: number, y: number) {
  oval(ctx, x + 2, y + 5, 44, 8, "rgba(20,8,2,0.25)");
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 14);
  ctx.lineTo(x - 49, y - 25);
  ctx.stroke();
  oval(ctx, x - 48, y - 25, 6, 4.4, INK, 0.45);
  fillRound(ctx, x - 38, y - 37, 78, 24, 8, BARN_DEEP);
  oval(ctx, x + 1, y - 22, 34, 8, "#5e1f19");
}

/** The near side, the leg and the wheel. `turn` is how far the wheel has gone round, and `rested` how much of its rest it has had, from 0 to 1. */
export function drawBarrowFront(ctx: Ctx, x: number, y: number, turn: number, rested: number) {
  ctx.strokeStyle = "#4a2a1a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 8);
  ctx.lineTo(x - 26, y + 5);
  ctx.stroke();
  // The wheel, low at the front.
  oval(ctx, x + 27, y - 5, 12.5, 12.5, INK);
  oval(ctx, x + 27, y - 5, 8.6, 8.6, STEEL_LIT);
  ctx.strokeStyle = "#4b545c";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = turn + (i * Math.PI) / 3;
    ctx.moveTo(x + 27 - Math.cos(a) * 8, y - 5 - Math.sin(a) * 8);
    ctx.lineTo(x + 27 + Math.cos(a) * 8, y - 5 + Math.sin(a) * 8);
  }
  ctx.stroke();
  oval(ctx, x + 27, y - 5, 2.8, 2.8, INK);
  // The tray, wider at the top, with a pale rim.
  ctx.fillStyle = BARN;
  ctx.beginPath();
  ctx.moveTo(x - 41, y - 27);
  ctx.lineTo(x + 43, y - 27);
  ctx.lineTo(x + 27, y - 5);
  ctx.quadraticCurveTo(x + 25, y - 3, x + 21, y - 3);
  ctx.lineTo(x - 22, y - 3);
  ctx.quadraticCurveTo(x - 27, y - 3, x - 29, y - 6);
  ctx.closePath();
  ctx.fill();
  fillRound(ctx, x - 43, y - 30, 88, 6.5, 3, "#d25a49");
  if (rested >= 1) return;
  // Getting its breath back: a gauge on the side that fills.
  fillRound(ctx, x - 25, y - 18, 48, 8, 4, BARN_DEEP);
  fillRound(ctx, x - 24, y - 17, Math.max(6, 46 * rested), 6, 3, STRAW);
}

/** Where on the stage the barrow is, how far round its wheel, and how rested. */
export function barrowNow(g: Game, l: Layout) {
  const b = g.barrow!;
  const jolt = rolling(g) ? Math.abs(Math.sin(b.at * 22)) * 2.4 : 0;
  return { x: standX(l, b.col), y: barrowY(l, b.at) - jolt, turn: b.at * 7, rested: rolling(g) ? 0 : 1 - b.rest / BARROW_REST };
}

/** On the grass, under everybody: where the barrow is bound, and, with it in hand, where it could go. Returns what she would reach from the lane pointed at. */
export function markBarrow(ctx: Ctx, g: Game, l: Layout, inHand: boolean, over: { row: number; col: number } | null, clock: number): Reached[] {
  const b = g.barrow!;
  const x = l.fx + b.col * CELL;
  const bound = boundFor(b);
  if (bound !== b.row) {
    ctx.fillStyle = "rgba(240,194,79,0.4)";
    ctx.fillRect(x, l.fy + bound * CELL, CELL, CELL);
    // Chevrons along the way there, running.
    const way = Math.sign(bound - b.at);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const cy = l.fy + (bound + 0.5) * CELL + way * (i * 20 - 16 + ((clock * 0.6) % 20));
      ctx.moveTo(x + 36, cy - way * 7);
      ctx.lineTo(x + 50, cy + way * 5);
      ctx.lineTo(x + 64, cy - way * 7);
    }
    ctx.stroke();
  }
  if (!inHand) return [];
  ctx.fillStyle = `rgba(255,246,227,${0.26 + Math.sin(clock * 0.1) * 0.06})`;
  ctx.fillRect(x, l.fy, CELL, ROWS * CELL);
  if (!over) return [];
  ctx.fillStyle = "rgba(255,246,227,0.4)";
  ctx.fillRect(x, l.fy + over.row * CELL, CELL, CELL);
  const rider = inBarrow(g);
  return rider ? reachOf(g, rider.kind, over.row, b.col, rider.rank) : [];
}
