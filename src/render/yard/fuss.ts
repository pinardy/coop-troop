import type { Game, Raider } from "../../game/core/types";
import { gawpsAt } from "../../game/birds/helpers";
import { BARN, CREAM, CREAM_DEEP, INK } from "../../palette";
import { raiderHeight } from "../figures/critters";
import { lively } from "./snow";
import { drawHeart } from "./things";

// What shows of the two who win nothing by themselves: the plaster on whoever Flo has just seen to, and the heart over
// a raider who has eyes for nobody but Dolly. A shape each, with ink round it, so that neither goes by its colour.

type Ctx = CanvasRenderingContext2D;

/** Half of a strip's length, and of its width. */
const LONG = 14;
const WIDE = 5;

/** Two strips crossed, with the pad where they meet. It fades as it comes off: `left` is how much of its time there is to go. */
export function drawPlaster(ctx: Ctx, x: number, y: number, left = 1) {
  ctx.save();
  ctx.globalAlpha *= Math.min(1, left * 4);
  ctx.translate(x, y);
  for (const turn of [-0.7, 0.7]) {
    ctx.save();
    ctx.rotate(turn);
    ctx.lineCap = "round";
    for (const [color, more] of [[INK, 2.6], [CREAM, 0]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = (WIDE + more) * 2;
      ctx.beginPath();
      ctx.moveTo(-LONG + WIDE, 0);
      ctx.lineTo(LONG - WIDE, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = CREAM_DEEP;
  ctx.fillRect(-4.5, -4.5, 9, 9);
  ctx.fillStyle = INK;
  for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) ctx.fillRect(dx - 0.8, dy - 0.8, 1.6, 1.6);
  ctx.restore();
}

/** One heart, outlined to be seen on grass and at night alike. */
export function drawSmitten(ctx: Ctx, x: number, y: number, r: number) {
  drawHeart(ctx, x, y + r * 0.1, r * 1.5, INK);
  drawHeart(ctx, x, y + r * 0.05, r * 1.22, CREAM);
  drawHeart(ctx, x, y, r * 0.92, BARN);
}

/** The heart over the nose of a raider who is gawping at a Dolly, beating if things may move. `x` is where its nose is. */
export function drawGawping(ctx: Ctx, g: Game, r: Raider, x: number, y: number, tick: number) {
  if (!gawpsAt(g, r)) return;
  // Clear of a bucket, which sits higher than the ears do.
  drawSmitten(ctx, x + 4, y - raiderHeight(r.kind) - (r.armor > 0 ? 30 : 14), 9.5 + (lively() ? Math.max(0, Math.sin(tick * 0.16 + r.id)) * 1.8 : 0));
}
