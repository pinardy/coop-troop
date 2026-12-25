import type { Game, Raider } from "../../game/core/types";
import { COLS, rowsOf } from "../../game/core/grid";
import { groundFor } from "../../game/core/ground";
import { wadeFor } from "../../game/raiders/basics";
import { MUD, bySham, isHalf, isMuddy, isMunching, isShamming, nosesTo } from "../../game/raiders/halfway";
import { CREAM, INK, STRAW } from "../../palette";
import { CLOD } from "../figures/limbs";
import type { RaiderPose } from "../figures/critters";
import { CELL, standX, standY, type Layout } from "../layout";
import { text } from "../text";
import { drawFlake, lively } from "./snow";
import { drawCorn, oval, roundRect } from "./things";

// What a boss that is half beaten does to the look of the yard: where somebody has to stand to catch Reynard shamming,
// where Bruin's nose is taking him, the wet patch Tusker rolls in, and the second of the squares Stilts has her eye on.
// See game/raiders/halfway.ts. As with the first of those squares, all of it is told by shape as well as by colour.

type Ctx = CanvasRenderingContext2D;

/** What of it there is to see on the one itself. */
export const halfPose = (r: Raider): Partial<RaiderPose> => {
  if (!r.half) return {};
  const at = r.half.at > 0;
  return {
    half: true, belly: isShamming(r) || (at && r.kind === "tusker"), sniff: at && r.kind === "bruin", munch: isMunching(r),
    mud: isMuddy(r) ? r.half.on / (MUD.dries * 60) : 0,
  };
};

/** How far one leans, in turns of the page: it shakes itself as it turns, and Reynard staggers about before he goes down. */
export function sway(r: Raider, tick: number): number {
  if (!r.half || !lively()) return 0;
  if (r.half.turn > 0) return Math.sin(tick * 0.55) * 0.07;
  return r.kind === "reynard" && r.half.at > 0 ? Math.sin(tick * 0.16) * 0.15 : 0;
}

/** Four corners round a square, in dashes, so as not to be taken for a square that something is about to happen to. */
function dashed(ctx: Ctx, l: Layout, row: number, col: number, size: number, color: string) {
  const at = CELL * (1 - size) / 2;
  for (const [stroke, w] of [[INK, 6], [color, 3.4]] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.setLineDash([13, 11]);
    ctx.strokeRect(l.fx + col * CELL + at, l.fy + row * CELL + at, CELL * size, CELL * size);
  }
  ctx.setLineDash([]);
}

/** A square somebody could be put down on to catch him at it. There are a good few of them, so they are only just there. */
function beside(ctx: Ctx, l: Layout, row: number, col: number) {
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 13]);
  roundRect(ctx, l.fx + (col + 0.13) * CELL, l.fy + (row + 0.13) * CELL, CELL * 0.74, CELL * 0.74, 14);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** A bear's footprint, going left. */
function paw(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 11, 8, "rgba(43,26,18,0.6)");
  for (const [dx, dy] of [[-15, -8], [-18, -1], [-15, 7]]) oval(ctx, x + dx, y + dy, 3.8, 3, "rgba(43,26,18,0.6)");
}

/** Where his nose would have him go, and a line of what he can smell from there to it. */
function scent(ctx: Ctx, g: Game, l: Layout, r: Raider, clock: number) {
  const { row, cob } = nosesTo(g, r);
  const from = { x: l.fx + r.x * CELL + 6, y: standY(l, r.row) - 80 };
  const to = cob ? { x: l.fx + cob.x * CELL, y: l.fy + cob.y * CELL } : { x: l.fx + r.x * CELL + 20, y: standY(l, row) - 10 };
  if (row !== r.row) for (const [dx, dy] of [[0, -14], [48, 2], [96, -14]]) paw(ctx, l.fx + r.x * CELL + 14 + dx, standY(l, row) + dy);
  const off = lively() ? (clock * 0.02) % 1 : 0;
  for (let i = 0; i < 7; i++) {
    const u = (i + 1 - off) / 7.4;
    oval(ctx, from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u - Math.sin(u * Math.PI) * 26, 5.4 - u * 1.6, 5.4 - u * 1.6, INK);
    oval(ctx, from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u - Math.sin(u * Math.PI) * 26, 3.6 - u * 1.4, 3.6 - u * 1.4, STRAW);
  }
}

/** The square a pair of eyes is on, by its number. */
function numbered(ctx: Ctx, l: Layout, row: number, col: number, n: number) {
  const x = l.fx + col * CELL + 20, y = l.fy + row * CELL + 20;
  oval(ctx, x, y, 15, 15, INK);
  text(ctx, String(n), x, y + 8, 22, CREAM, "center", 700, 0);
}

/** What goes on the grass, under everybody's feet. */
export function markHalfway(ctx: Ctx, g: Game, l: Layout) {
  for (const r of g.raiders) {
    if (!isHalf(r) || r.hp <= 0) continue;
    const { at, to } = r.half;
    if (r.kind === "reynard" && (at > 0 || isShamming(r))) {
      for (let row = 0; row < rowsOf(g.level); row++) for (let col = 0; col < COLS; col++)
        if (bySham(r, row, col) && !groundFor(g, "goldie", row, col)) beside(ctx, l, row, col);
    }
    if (r.kind === "tusker" && at > 0) {
      const u = Math.min(1, at / 30);
      oval(ctx, l.fx + r.x * CELL + 88, standY(l, r.row) - 2, 116 * u, 20 * u, CLOD.edge);
      oval(ctx, l.fx + r.x * CELL + 88, standY(l, r.row) - 4, 106 * u, 16 * u, CLOD.fill);
    }
    if (r.wade?.does === "stab" && r.windup > 0 && to >= 0) {
      const u = r.windup / wadeFor(r);
      ctx.fillStyle = `rgba(181,57,44,${0.12 + u * 0.14})`;
      ctx.fillRect(l.fx + to * CELL, l.fy + r.wade.row * CELL, CELL, CELL);
      dashed(ctx, l, r.wade.row, to, 0.86, STRAW);
      numbered(ctx, l, r.wade.row, to, 2);
      numbered(ctx, l, r.wade.row, r.wade.col, 1);
    }
  }
}

/** And over their heads. */
export function overHalfway(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const r of g.raiders) {
    if (!isHalf(r) || r.hp <= 0) continue;
    const x = l.fx + r.x * CELL, y = standY(l, r.row);
    if (isShamming(r)) {
      const bob = lively() ? Math.sin(clock * 0.09) * 4 : 0;
      text(ctx, "?", x + 34, y - 74 + bob, 46, CREAM, "center", 700, 5);
    }
    // Up here because of the fog, which he is as often in as not.
    if (r.kind === "bruin" && r.half.at > 0) scent(ctx, g, l, r, clock);
    // The snow comes to him from all round while his head goes back.
    if (r.kind === "boreas" && r.windup > 0 && g.level.cold) for (let i = 0; i < 9; i++) {
      const u = lively() ? ((clock * 0.018 + i / 9) % 1) : i / 9;
      const a = i * 2.4 + u * 1.6;
      const far = 24 + (1 - u) * 120;
      ctx.globalAlpha = Math.min(1, u * 3);
      drawFlake(ctx, x + 40 + Math.cos(a) * far, y - 116 + Math.sin(a) * far * 0.7, 9 - u * 3, "#ffffff");
      ctx.globalAlpha = 1;
    }
    // What he is having.
    if (isMunching(r)) drawCorn(ctx, x + 6, y - 14 + (lively() ? Math.sin(clock * 0.4) * 2 : 0), 15, 0.5);
    if (r.wade?.does === "stab" && r.windup > 0 && r.half.to >= 0) {
      const bx = standX(l, r.half.to), by = y - 100;
      ctx.beginPath();
      ctx.moveTo(bx - 12, by - 26);
      ctx.lineTo(bx + 12, by - 26);
      ctx.lineTo(bx, by + 2);
      ctx.closePath();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = CREAM;
      ctx.fill();
    }
  }
}
