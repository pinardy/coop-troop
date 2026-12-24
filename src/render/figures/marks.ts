import type { MarkId } from "../../game/core/types";
import { BARN, CREAM, INK } from "../../palette";

// The badge on a marked raider: a shape, a colour and a sign for each, so that any one of the three is enough to tell it by.

type Ctx = CanvasRenderingContext2D;
type Points = readonly (readonly [x: number, y: number])[];

/** So many corners round a circle, the first at `turn`. With `dent`, a corner that much nearer the middle between each two. */
const round = (n: number, turn: number, dent = 0): Points =>
  Array.from({ length: dent ? n * 2 : n }, (_, i) => {
    const a = turn + (i * Math.PI * 2) / (dent ? n * 2 : n);
    const r = dent && i % 2 ? dent : 1;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });

/** A cushion, a wedge pointing the way they go, a stop sign, a diamond and a burst. */
const SHAPE: Record<MarkId, { fill: string; at: Points }> = {
  padded: { fill: "#3f7fc0", at: [[-0.98, -0.98], [0, -0.74], [0.98, -0.98], [0.74, 0], [0.98, 0.98], [0, 0.74], [-0.98, 0.98], [-0.74, 0]] },
  quick: { fill: "#e07a1f", at: [[-1.18, 0], [0.82, -1.08], [0.82, 1.08]] },
  stubborn: { fill: "#5d6872", at: round(8, Math.PI / 8) },
  sneaky: { fill: "#8a4fb0", at: round(4, 0).map(([x, y]) => [x * 1.16, y * 1.16] as const) },
  rowdy: { fill: BARN, at: round(9, -Math.PI / 2, 0.76).map(([x, y]) => [x * 1.12, y * 1.12] as const) },
};

function trace(ctx: Ctx, points: Points, x: number, y: number, r: number) {
  ctx.beginPath();
  for (const [dx, dy] of points) ctx.lineTo(x + dx * r, y + dy * r);
  ctx.closePath();
}

/** Lines through some points each, in the badge's own measure. */
function lines(ctx: Ctx, x: number, y: number, r: number, wide: number, ...of: Points[]) {
  ctx.lineWidth = wide * r;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  for (const points of of) points.forEach(([dx, dy], i) => (i ? ctx.lineTo(x + dx * r, y + dy * r) : ctx.moveTo(x + dx * r, y + dy * r)));
  ctx.stroke();
}

/** A mark's badge, to fit about a circle of this size. `off` is one that has done what it does, and is drawn faded. */
export function drawMark(ctx: Ctx, id: MarkId, x: number, y: number, r: number, off = false) {
  const { fill, at } = SHAPE[id];
  ctx.save();
  if (off) ctx.globalAlpha *= 0.5;
  ctx.lineJoin = "round";
  trace(ctx, at, x, y, r);
  // Dark round the outside and cream inside that, to stand out on grass, snow and night alike.
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.62;
  ctx.stroke();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = r * 0.3;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = CREAM;
  if (id === "padded") {
    // Stitched across, with a button where they meet.
    lines(ctx, x, y, r, 0.14, [[-0.55, -0.55], [0.55, 0.55]], [[-0.55, 0.55], [0.55, -0.55]]);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "quick") lines(ctx, x, y, r, 0.22, [[0.02, -0.4], [-0.46, 0], [0.02, 0.4]], [[0.54, -0.4], [0.06, 0], [0.54, 0.4]]);
  else if (id === "stubborn") lines(ctx, x, y, r, 0.36, [[-0.48, 0], [0.48, 0]]);
  else if (id === "sneaky") lines(ctx, x, y, r, 0.2, [[0, -0.62], [0, 0.62]], [[-0.3, -0.34], [0, -0.64], [0.3, -0.34]], [[-0.3, 0.34], [0, 0.64], [0.3, 0.34]]);
  else lines(ctx, x, y, r, 0.28, [[0, -0.5], [0, 0.1]], [[0, 0.48], [0, 0.49]]);
  ctx.restore();
}
