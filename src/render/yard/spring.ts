import type { Game, Raider } from "../../game/core/types";
import { HZ } from "../../game/core/grid";
import { STILTS, isReeling, wadeFor } from "../../game/raiders/basics";
import { hopTo } from "../../game/raiders/spring";
import { BARN, CREAM, INK, STRAW } from "../../palette";
import { SIZE } from "../figures/critters";
import { CELL, standX, standY, type Layout } from "../layout";
import { lively } from "./snow";
import { oval } from "./things";

// What the raiders of spring leave on the ground: an otter's wake, where a toad means to come down, and the square that
// Stilts has her eye on. That one is marked on the grass and over whoever stands there, and by its shape as well as its colour.

type Ctx = CanvasRenderingContext2D;

/** An otter from above: two lines spreading back from its nose, and with its head under, the shape of it in the water. */
export function drawWake(ctx: Ctx, x: number, y: number, len: number, tick: number, ducked: boolean) {
  const top = y - 6;
  if (!lively()) tick = 25;
  if (ducked) {
    oval(ctx, x + len * 0.42, top + 6, len * 0.4, 9, "rgba(28,54,66,0.42)");
    oval(ctx, x + len * 0.88, top + 6 + Math.sin(tick * 0.12) * 3, len * 0.2, 4.5, "rgba(28,54,66,0.36)", Math.sin(tick * 0.12) * 0.12);
  }
  ctx.lineCap = "round";
  for (const [i, s] of [[0, 1], [1, 1], [0, -1], [1, -1]]) {
    const u = ((tick * 0.012 + i * 0.5) % 1);
    // Fainter as it falls behind. The nearer side of it is under the bank before it is wide.
    ctx.strokeStyle = `rgba(236,248,253,${0.8 * (1 - u) + 0.1})`;
    ctx.lineWidth = 3.2 - u * 1.4;
    const out = s * (s > 0 ? 0.6 : 1);
    ctx.beginPath();
    ctx.moveTo(x - 8 + u * 46, top + out * (2 + u * 12));
    ctx.quadraticCurveTo(x + 16 + u * 50, top + out * (13 + u * 10), x + 62 + u * 54, top + out * (15 + u * 13));
    ctx.stroke();
  }
  // Bubbles, coming up behind.
  if (ducked) for (let i = 0; i < 3; i++) {
    const u = (tick * 0.02 + i * 0.34) % 1;
    ctx.globalAlpha = 1 - u;
    oval(ctx, x + 34 + i * 24 + Math.sin(i * 5) * 4, top - 2 - u * 9, 2.2 + u * 2, 2 + u * 1.8, "#e6f5fb");
    ctx.globalAlpha = 1;
  }
}

/** How far in front of her nose the square Stilts has her eye on is, in the measure she is drawn in. */
export const stabAt = (r: Raider) => ((r.x - r.wade!.col - 0.5) * CELL) / SIZE.stilts.z;

/** Ticks her neck takes to come home. */
const HOME = 16;
/** How much of it is out: all, while her beak is stuck, and less and less after. It can be told from how long she has waited for the next stab. */
export function neckOut(r: Raider): number {
  const w = r.wade!;
  if (w.does !== "stab" || r.windup > 0 || r.eating) return 0;
  if (isReeling(r)) return 1;
  return Math.max(0, 1 - (STILTS.every * HZ - r.roar) / HOME);
}

/** Four corners round a square, drawn in as the time runs out. */
function corners(ctx: Ctx, l: Layout, row: number, col: number, t: number, color: string) {
  const x = l.fx + (col + 0.5) * CELL, y = l.fy + (row + 0.5) * CELL;
  const half = CELL * (0.62 - 0.16 * t);
  const arm = 22;
  for (const [stroke, w] of [[INK, 9], [color, 5]] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.moveTo(x + sx * half, y + sy * (half - arm));
      ctx.lineTo(x + sx * half, y + sy * half);
      ctx.lineTo(x + sx * (half - arm), y + sy * half);
    }
    ctx.stroke();
  }
}

/** A heron's footprint: three long toes and a short one, pointing the way she goes. */
function footprint(ctx: Ctx, x: number, y: number) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const [dx, dy] of [[-30, 0], [-24, -13], [-24, 13], [12, 0]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
  }
  ctx.stroke();
}

/** What goes on the grass, under everybody's feet. */
export function markSpring(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const r of g.raiders) {
    if (r.hp <= 0 || r.windup <= 0) continue;
    if (r.kind === "toad") {
      // Where it means to come down, if there is something for it to go over.
      const { x, over } = hopTo(g, r);
      if (!over) continue;
      ctx.strokeStyle = "rgba(43,26,18,0.5)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.ellipse(l.fx + x * CELL + 36, standY(l, r.row), 40, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const w = r.wade;
    if (!w || w.does === "call") continue;
    const t = r.windup / wadeFor(r);
    const beat = lively() ? 0.5 + Math.sin(clock * 0.3) * 0.5 : 0.5;
    if (w.does === "stab") {
      ctx.fillStyle = `rgba(181,57,44,${0.2 + t * 0.2 + beat * 0.12})`;
      ctx.fillRect(l.fx + w.col * CELL, l.fy + w.row * CELL, CELL, CELL);
      corners(ctx, l, w.row, w.col, t, STRAW);
    } else {
      ctx.fillStyle = `rgba(39,49,60,${0.16 + t * 0.14 + beat * 0.08})`;
      ctx.beginPath();
      ctx.ellipse(l.fx + r.x * CELL + 70, standY(l, w.row) - 8, 86, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      footprint(ctx, l.fx + r.x * CELL + 46, standY(l, w.row) - 16);
      footprint(ctx, l.fx + r.x * CELL + 100, standY(l, w.row) + 2);
    }
  }
}

/** And over the head of whoever is on the square: a beak, coming down. */
export function overHead(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const r of g.raiders) {
    const w = r.wade;
    if (!w || w.does !== "stab" || r.windup <= 0 || r.hp <= 0) continue;
    const t = r.windup / wadeFor(r);
    const x = standX(l, w.col);
    const y = standY(l, w.row) - 92 - (1 - t) * 16 + (lively() ? Math.sin(clock * 0.3) * 4 : 0);
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 34);
    ctx.lineTo(x + 15, y - 34);
    ctx.lineTo(x, y + 4);
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = BARN;
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.fillRect(x - 2.5, y - 30, 5, 13);
    oval(ctx, x, y - 12, 2.8, 2.8, CREAM);
  }
}
