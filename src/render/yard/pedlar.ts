import type { Game } from "../../game/core/types";
import { ROWS } from "../../game/core/grid";
import { COMING, GOING } from "../../game/nights/pedlar";
import { drawPedlar, PEDLAR_LONG } from "../figures/pedlar";
import { CELL, type Layout } from "../layout";
import { lively } from "./snow";

// Where Mr Pye is: along the foot of the yard, in from behind the henhouse, a stop for as long as he is wanted, and out by
// the hedge. Where nothing is to move that need not, he is there while he is there, and then he is not.

type Ctx = CanvasRenderingContext2D;

/** How big he is drawn, and how far along the grass he stops. */
const BIG = 0.92;
const STOP = 2.1;
/** Ticks he is seen for on his way out where nothing is to move. */
const LINGERS = 50;
/** From one step to the next, in units along the ground. */
const PACE = 9;

const eased = (u: number) => 1 - (1 - u) * (1 - u);

export function drawCaller(ctx: Ctx, g: Game, l: Layout) {
  const p = g.pedlar;
  if (!p || p.at === "away") return;
  const from = -PEDLAR_LONG.front;
  const stop = l.fx + STOP * CELL;
  const to = l.sw + PEDLAR_LONG.back;
  let x = stop;
  if (!lively()) {
    if (p.at === "out" && p.t > LINGERS) return;
  } else if (p.at === "in") x = from + (stop - from) * eased(Math.min(1, p.t / COMING));
  else {
    const u = p.t / GOING;
    // He leans into it, and then it goes by itself.
    x = stop + (to - stop) * u * (0.4 + 0.6 * u);
  }
  const y = Math.min(l.sh - 5, l.fy + ROWS * CELL + 30);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(BIG, BIG);
  drawPedlar(ctx, { stride: x / PACE, t: x === stop ? 0 : p.t, greets: x === stop });
  ctx.restore();
}
