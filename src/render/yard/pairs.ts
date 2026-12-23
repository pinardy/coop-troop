import type { FlockId, Game } from "../../game/core/types";
import { COLS, ROWS } from "../../game/nights/levels";
import { groundFor } from "../../game/core/engine";
import { givesTo, linksAt } from "../../game/birds/neighbours";
import { INK, STRAW } from "../../palette";
import { CELL, type Layout } from "../layout";

// What the yard shows of neighbours (see game/birds/neighbours.ts): with a bird in hand, the squares where she would
// do something for a neighbour or have something done for her, and on a bird already out, a mark that she is getting it.
// The reach is cream, so all of this is straw.

type Ctx = CanvasRenderingContext2D;

const LINE = "rgba(240,194,79,";

/** Four corners round a square: somewhere worth standing. */
function corners(ctx: Ctx, x: number, y: number, a: number) {
  const inset = 8, len = 17;
  ctx.strokeStyle = `${LINE}${a})`;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (const [cx, sx] of [[x + inset, 1], [x + CELL - inset, -1]]) for (const [cy, sy] of [[y + inset, 1], [y + CELL - inset, -1]]) {
    ctx.moveTo(cx + sx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * len);
  }
  ctx.stroke();
}

/**
 * With `kind` in hand: corners on every free square where she would pair with somebody. Over a free square, a line
 * round each neighbour she would pair with from there and a peg joining the two squares, and a dotted line round
 * the squares she gives to that nobody is making use of.
 */
export function markPairs(ctx: Ctx, g: Game, l: Layout, kind: FlockId, hover: { row: number; col: number } | null, clock: number) {
  const pulse = 0.62 + Math.sin(clock * 0.1) * 0.14;
  const at = hover && !groundFor(g, kind, hover.row, hover.col) ? hover : null;
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    if ((at?.row === row && at.col === col) || groundFor(g, kind, row, col) || !linksAt(g, kind, row, col).length) continue;
    corners(ctx, l.fx + col * CELL, l.fy + row * CELL, pulse);
  }
  if (!at) return;
  const links = linksAt(g, kind, at.row, at.col);
  const x = l.fx + at.col * CELL, y = l.fy + at.row * CELL;
  ctx.lineWidth = 4;
  ctx.setLineDash([7, 9]);
  ctx.strokeStyle = `${LINE}0.5)`;
  for (const [row, col] of givesTo(kind, at.row, at.col)) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS || links.some((o) => o.row === row && o.col === col)) continue;
    ctx.strokeRect(l.fx + col * CELL + 6, l.fy + row * CELL + 6, CELL - 12, CELL - 12);
  }
  ctx.setLineDash([]);
  if (!links.length) return;
  corners(ctx, x, y, 0.95);
  ctx.strokeStyle = `${LINE}0.95)`;
  for (const o of links) {
    const ox = l.fx + o.col * CELL, oy = l.fy + o.row * CELL;
    ctx.strokeRect(ox + 6, oy + 6, CELL - 12, CELL - 12);
    // The peg sits across the edge the two squares share.
    const mx = (x + ox + CELL) / 2, my = (y + oy + CELL) / 2;
    const [w, h] = o.row === at.row ? [26, 12] : [12, 26];
    ctx.fillStyle = INK;
    ctx.fillRect(mx - w / 2 - 2, my - h / 2 - 2, w + 4, h + 4);
    ctx.fillStyle = STRAW;
    ctx.fillRect(mx - w / 2, my - h / 2, w, h);
  }
}

/** On a bird a neighbour is doing something for: a chevron by her feet for each pairing, up to three. */
export function drawBoosted(ctx: Ctx, x: number, y: number, n: number, tick: number) {
  const lift = Math.sin(tick * 0.1) * 1.5;
  for (const [color, width] of [[INK, 8], [STRAW, 4.2]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i < Math.min(3, n); i++) {
      const cy = y - 5 - i * 11 + lift;
      ctx.moveTo(x - 9, cy);
      ctx.lineTo(x, cy - 8);
      ctx.lineTo(x + 9, cy);
    }
    ctx.stroke();
  }
}
