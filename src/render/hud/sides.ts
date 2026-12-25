import type { Game, Wave } from "../../game/core/types";
import { nextWave } from "../../game/core/engine";
import { isFar } from "../../game/core/grid";
import { whoComes } from "../../game/core/sight";
import { byEnd } from "../../game/nights/ends";
import { isStill } from "../../game/puzzles/stand";
import { BARN, CREAM, INK, STRAW } from "../../palette";
import { CELL, grassTop, type Layout } from "../layout";
import { text } from "../text";
import { lively } from "../yard/snow";

// Which end of the yard they come in at next, on a night when it has two: an arrow, the way they will be going. There is
// one by their faces under the tray, where those from the left are on the left, and one on the ground by the hedge itself.

type Ctx = CanvasRenderingContext2D;

/** A raid, as those by the hedge on the left and those by the one on the right, whichever of them there are. */
export function sidesOf(wave: Wave): { who: ReturnType<typeof whoComes>; way: -1 | 1 }[] {
  return ([-1, 1] as const).map((way) => ({ way, who: whoComes({ ...wave, spawns: wave.spawns.filter((s) => isFar(s.row) === (way < 0)) }) })).filter((s) => s.who.length);
}

/** The henhouse, small, to go between those who come at it from either side. */
export function drawHouse(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = BARN;
  ctx.fillRect(x - 7, y - 3, 14, 14);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 1);
  ctx.lineTo(x, y - 11);
  ctx.lineTo(x + 11, y - 1);
  ctx.stroke();
}

/** A fat arrow, pointing right, or left if `way` is -1. */
export function drawWay(ctx: Ctx, x: number, y: number, way: 1 | -1, z: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way * z, z);
  ctx.lineJoin = "round";
  for (const [w, fill] of [[6, INK], [0, STRAW]] as const) {
    ctx.beginPath();
    for (const [px, py] of [[-10, -4.5], [1, -4.5], [1, -11], [12, 0], [1, 11], [1, 4.5], [-10, 4.5]]) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    if (w) ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

/** On the rough grass by the hedge, under everybody's feet: a big arrow at whichever end the next raid is by. Whoever draws the far end turns it round. */
export function drawSideArrow(ctx: Ctx, g: Game, l: Layout, clock: number) {
  // The boards of a last stand hang there until it begins, and say it better.
  const wave = g.status === "playing" && !isStill(g) ? nextWave(g) : null;
  const n = wave ? byEnd(wave)[l.turned ? "far" : "near"] : 0;
  if (!n) return;
  const x = l.fx + l.cols * CELL + 44, y = grassTop(l) + (l.rows / 2) * CELL;
  drawWay(ctx, x - (lively() ? Math.abs(Math.sin(clock * 0.05)) * 7 : 0), y - 12, -1, 3.1);
  // With an end each, how many of them are whose is what there is to know.
  text(ctx, g.duo ? `Next: ${n}` : "Next", x, y + 48, 25, CREAM, "center", 700, 3);
}
