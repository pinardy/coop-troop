import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../../palette";
import { CELL, type Layout } from "../layout";
import { fillRound, oval } from "./things";

// The henhouse: the pop-holes in it, which are the same wherever it stands, and all of it, on a night when it stands in the
// middle of the yard with a hedge at either end. Where it is the wall down the left, field.ts has it.

type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

/** A pop-hole, dark inside, with a cream frame, a nest in it, and what the raiders have come for. */
export function popHole(ctx: Ctx, x: number, y: number) {
  for (const [r, fill] of [[23, CREAM_DEEP], [18, "#3f2316"]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - r, y + 2);
    ctx.lineTo(x - r, y - 36);
    ctx.arc(x, y - 36, r, Math.PI, 0);
    ctx.lineTo(x + r, y + 2);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, x, y - 2, 19, 7, STRAW_DEEP);
  for (const [dx, dy] of [[-8, -9], [1, -12], [9, -8]]) {
    oval(ctx, x + dx, y + dy, 5.4, 7, CREAM, dx * 0.03);
    oval(ctx, x + dx + 1, y + dy + 2.6, 3.4, 2.6, CREAM_DEEP);
  }
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 20, 7, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = STRAW_DEEP;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = -14; i <= 14; i += 7) {
    ctx.moveTo(x + i - 2, y - 1);
    ctx.lineTo(x + i + 3, y + 5);
  }
  ctx.stroke();
}

/** Half as wide as it is, and as its roof is, which hangs over a little at either side. */
const HALF = 30;
const EAVES = 62;

/** The henhouse with a yard at either side of it, long and thin, with a hole in it for each lane that both ends of the lane can see. */
export function paintCoop(ctx: Ctx, l: Layout) {
  const mid = l.mid!;
  const top = l.fy - 22, bottom = l.fy + l.rows * CELL + 14;
  oval(ctx, mid, bottom, HALF + 16, 8, "rgba(20,8,2,0.25)");
  rect(ctx, mid - HALF, top, HALF * 2, bottom - top, BARN);
  ctx.fillStyle = BARN_DEEP;
  for (let y = top + 20; y < bottom; y += 20) ctx.fillRect(mid - HALF, y, HALF * 2, 1.6);
  for (const x of [mid - HALF, mid + HALF - 5]) rect(ctx, x, top, 5, bottom - top, CREAM_DEEP);
  for (let row = 0; row < l.rows; row++) popHole(ctx, mid, l.fy + row * CELL + 84);
  // The gable end, with a roof to either side, and a round window for whoever is on watch.
  ctx.beginPath();
  ctx.moveTo(mid - EAVES, top + 6);
  ctx.lineTo(mid, top - 36);
  ctx.lineTo(mid + EAVES, top + 6);
  ctx.closePath();
  ctx.fillStyle = BARN;
  ctx.fill();
  ctx.lineWidth = 11;
  ctx.lineJoin = ctx.lineCap = "round";
  for (const [drop, color] of [[3, "#5e1f19"], [0, BARN_DEEP]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(mid - EAVES, top + 6 + drop);
    ctx.lineTo(mid, top - 36 + drop);
    ctx.lineTo(mid + EAVES, top + 6 + drop);
    ctx.stroke();
  }
  fillRound(ctx, mid - 11, top - 20, 22, 22, 11, CREAM_DEEP);
  fillRound(ctx, mid - 8, top - 17, 16, 16, 8, "#3f2316");
}
