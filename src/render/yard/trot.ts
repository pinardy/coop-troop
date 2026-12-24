import type { Bird, Game } from "../../game/core/types";
import { HZ, COLS, rowsOf } from "../../game/core/grid";
import { trotAt, trotRest, whyNotGo, whyNotStop, type Trot } from "../../game/birds/fidget";
import { CREAM, INK, STRAW } from "../../palette";
import { drawChicken } from "../figures/chicken";
import { drawnIn } from "../figures/chicks";
import { wornBy } from "../figures/hats";
import { trotPose } from "../figures/pose";
import { CELL, standX, standY, type Layout } from "../layout";
import { reachOf, type Reached } from "./reach";
import { lively } from "./snow";
import { oval } from "./things";

// Fidget on the move: the squares she could go to while she is in hand, the one she is bound for, and her on her way there.

type Ctx = CanvasRenderingContext2D;
type Cell = { row: number; col: number };

/** The Fidget in hand, if she is still there and could still go. */
export function inHand(g: Game, id: number | null | undefined): Bird | null {
  const b = id ? g.birds.find((o) => o.id === id) : undefined;
  return b && !whyNotGo(g, b) ? b : null;
}

/** On the grass, under everybody: where any are bound, and with one in hand everywhere she could go. Returns what she would reach from the square pointed at. */
export function markTrots(ctx: Ctx, g: Game, l: Layout, held: Bird | null, over: Cell | null, clock: number): Reached[] {
  for (const { bird } of g.trots ?? []) {
    ctx.fillStyle = "rgba(240,194,79,0.3)";
    ctx.fillRect(l.fx + bird.col * CELL, l.fy + bird.row * CELL, CELL, CELL);
    ring(ctx, l, bird, STRAW, 24);
  }
  if (!held) return [];
  ctx.fillStyle = `rgba(255,246,227,${0.2 + (lively() ? Math.sin(clock * 0.1) * 0.05 : 0)})`;
  const can: Cell[] = [];
  for (let row = 0; row < rowsOf(g.level); row++) for (let col = 0; col < COLS; col++) if (!whyNotStop(g, row, col)) can.push({ row, col });
  for (const { row, col } of can) ctx.fillRect(l.fx + col * CELL + 3, l.fy + row * CELL + 3, CELL - 6, CELL - 6);
  // A dot in each as well, which is what tells them from the squares that are only pale.
  ctx.fillStyle = "rgba(255,246,227,0.8)";
  ctx.beginPath();
  for (const { row, col } of can) {
    const x = standX(l, col), y = l.fy + (row + 0.5) * CELL;
    ctx.moveTo(x + 5, y);
    ctx.arc(x, y, 5, 0, Math.PI * 2);
  }
  ctx.fill();
  ring(ctx, l, held, CREAM, 40);
  return over && can.some((c) => c.row === over.row && c.col === over.col) ? reachOf(g, "fidget", over.row, over.col, held.rank) : [];
}

/** A dashed ring on a square, at the feet of whoever stands there or is going to. */
function ring(ctx: Ctx, l: Layout, { row, col }: Cell, ink: string, r: number) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.ellipse(standX(l, col), standY(l, row), r, r * 0.36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Which lane she is to be drawn in just now, so that she goes behind and in front of whom she should. */
export const laneOf = (t: Trot) => Math.round(trotAt(t).row);

/** Draws one on her way, at `size` to a unit of the rig, facing where she is going. */
export function drawTrot(ctx: Ctx, g: Game, l: Layout, t: Trot, size: number, tick: number) {
  const { row, col } = trotAt(t);
  const x = standX(l, col), y = standY(l, 0) + row * CELL;
  const def = drawnIn(g, t.bird.kind);
  const s = size * def.size;
  oval(ctx, x, y + 2, 27 * def.size, 7, "rgba(20,8,2,0.22)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(t.bird.col < t.col ? -s : s, s);
  drawChicken(ctx, def, trotPose(tick, lively()), undefined, t.bird.rank, wornBy(t.bird.kind, t.bird.by !== g.who));
  ctx.restore();
}

/** By her feet while she rests: a little clock that fills up, and is gone when she can go again. */
export function drawRest(ctx: Ctx, g: Game, l: Layout, b: Bird) {
  if (!b.legs) return;
  const x = standX(l, b.col) + 36, y = standY(l, b.row) - 6;
  oval(ctx, x, y, 11, 11, INK);
  oval(ctx, x, y, 8.5, 8.5, "#6d5642");
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 8.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, b.legs / trotRest(g, b))));
  ctx.closePath();
  ctx.fill();
}

/** Seconds until she can be sent again. */
export const restLeft = (b: Bird) => Math.ceil((b.legs ?? 0) / HZ);
