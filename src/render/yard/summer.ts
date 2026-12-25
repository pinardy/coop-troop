import type { Bird, Game, Raider } from "../../game/core/types";
import { HZ, rowsOf } from "../../game/core/grid";
import { GOAT, PERCIVAL, hasTail, isShowing } from "../../game/raiders/basics";
import { buttsAt, dazzles, giving, isDazzled } from "../../game/raiders/summer";
import { CREAM, INK, STRAW } from "../../palette";
import type { Pose } from "../figures/chicken";
import type { RaiderPose } from "../figures/critters";
import { lizardTail } from "../figures/summer";
import { CELL, standX, standY, type Layout } from "../layout";
import { lively } from "./snow";
import { oval } from "./things";

// What the raiders of summer do to the look of the yard: the square a goat means to butt somebody back to, the lanes
// Percival's tail is dazzling and who in them has had to shut her eyes, and a lizard's tail left wriggling on the grass.
// All of it is told by shape as well as by colour.

type Ctx = CanvasRenderingContext2D;

/** How far open his tail is as he is drawn, from 0 to 1, from one frame to the next: it goes up as he shakes it, then all the way at once, and takes a moment to fold. */
function fanOf(r: Raider, was: number): number {
  const to = isShowing(r) ? 1 : (0.72 * r.windup) / PERCIVAL.shake;
  return to >= was ? Math.min(to, was + 0.05) : Math.max(to, was - 0.06);
}

/** What of it there is to see on the one itself. `fans` is how far open each tail there is was when it was last drawn. */
export function summerPose(r: Raider, fans: Map<number, number>): Partial<RaiderPose> {
  if (r.kind === "lizard") return { tailless: !hasTail(r) };
  if (r.kind === "goat") return { reel: r.daze > 0 && r.shift > (GOAT.rest - GOAT.stars - 0.2) * HZ };
  if (r.kind !== "percival") return {};
  const fan = fanOf(r, fans.get(r.id) ?? 0);
  fans.set(r.id, fan);
  return { fan };
}

/** A chicken who has him to look at: her eyes shut, her head turned and a wing up in front of it. */
export const winced = (pose: Readonly<Pose>, tick: number, n: number): Pose => ({
  ...pose, eye: "closed", hrot: -0.24, hx: pose.hx - 4, wing: 2 + (lively() ? Math.sin(tick * 0.13 + n) * 0.12 : 0), wingExt: 1.1, beak: 0,
});
export const winces = (g: Game, b: Bird) => b.hp > 0 && isDazzled(g, b);

// ---- On the grass ----

/** Two arrowheads one behind the other, pointing at the henhouse. */
function pushed(ctx: Ctx, x: number, y: number, t: number, clock: number) {
  const go = lively() ? ((clock * 0.05) % 1) * 8 : 0;
  for (const [stroke, w] of [[INK, 12], [STRAW, 6]] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 0.5 + t * 0.5;
    ctx.beginPath();
    for (const dx of [-14, 12]) {
      ctx.moveTo(x + dx + 10 - go, y - 18);
      ctx.lineTo(x + dx - 8 - go, y);
      ctx.lineTo(x + dx + 10 - go, y + 18);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** A bar at her back, where there is nowhere for her to go. */
function braced(ctx: Ctx, x: number, y: number, t: number) {
  ctx.globalAlpha = 0.5 + t * 0.5;
  for (const [stroke, w] of [[INK, 13], [CREAM, 7]] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y - 34);
    ctx.lineTo(x, y + 34);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** One of the eyes off his tail, lying on the grass. */
function eyespot(ctx: Ctx, x: number, y: number, r: number, a: number) {
  ctx.globalAlpha = a;
  oval(ctx, x, y, r * 1.5, r, "#f0c24f");
  oval(ctx, x - r * 0.1, y, r * 1.12, r * 0.74, "#27b0c4");
  oval(ctx, x - r * 0.24, y, r * 0.66, r * 0.46, "#143f86");
  ctx.globalAlpha = 1;
}

/** The lanes his tail is about to dazzle, or has: a row of eyes down each, from his feet to the henhouse, and a glare over it once it is open. */
function glare(ctx: Ctx, l: Layout, g: Game, r: Raider, clock: number) {
  const open = isShowing(r);
  const t = open ? 1 : r.windup / PERCIVAL.shake;
  const end = l.fx + r.x * CELL;
  for (let row = r.row - dazzles(r); row <= r.row + dazzles(r); row++) {
    if (row < 0 || row >= rowsOf(g.level)) continue;
    const top = l.fy + row * CELL;
    if (open) {
      ctx.fillStyle = `rgba(255,238,170,${0.2 + (lively() ? Math.sin(clock * 0.12) * 0.05 : 0)})`;
      ctx.fillRect(l.fx, top, end - l.fx, CELL);
    }
    // They come on one after another while he shakes it out.
    for (let col = Math.floor(r.x) - 1, i = 0; col >= 0; col--, i++) {
      const u = Math.max(0, Math.min(1, t * (r.x + 1) - i));
      if (u) eyespot(ctx, l.fx + col * CELL + 12, top + CELL * 0.5, 9 + u * 4, (open ? 0.75 : 0.6) * u);
    }
  }
}

/** What goes on the grass, under everybody's feet. */
export function markSummer(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const r of g.raiders) {
    if (r.hp <= 0) continue;
    if (r.kind === "percival" && (r.windup > 0 || isShowing(r))) glare(ctx, l, g, r, clock);
    if (r.kind !== "goat" || r.windup <= 0) continue;
    const b = buttsAt(g, r);
    if (!b) continue;
    const t = Math.min(1, r.windup / GOAT.down), y = standY(l, b.row) - 20;
    if (giving(g, b)) pushed(ctx, standX(l, b.col - 1), y, t, clock);
    else braced(ctx, l.fx + b.col * CELL + 8, y, t);
  }
}

// ---- A tail on its own ----

/** Ticks a tail that has been dropped goes on wriggling for. */
export const WRIGGLES = 170;
export interface Dropped {
  x: number;
  y: number;
  t: number;
}
export function drawDropped(ctx: Ctx, { x, y, t }: Dropped) {
  const hop = Math.max(0, 1 - t / 14);
  const wag = lively() ? Math.sin(t * 0.55) * Math.max(0.2, 1 - t / WRIGGLES) : 0.2;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (WRIGGLES - t) / 30);
  oval(ctx, x + 22, y + 1, 24, 4, "rgba(20,8,2,0.2)");
  ctx.translate(x + (1 - hop) * 16, y - 6 - Math.sin(hop * Math.PI) * 22);
  // Its thick end is towards the henhouse, as it was when there was a lizard on it.
  ctx.scale(-2.3, 2.3);
  ctx.rotate(wag * 0.3);
  lizardTail(ctx, wag * 1.6);
  ctx.restore();
}
