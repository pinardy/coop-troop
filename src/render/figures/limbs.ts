import { CREAM, CREAM_DEEP, INK } from "../../palette";

// What more than one of the raiders is made of.

type Ctx = CanvasRenderingContext2D;

export function tri(ctx: Ctx, fill: string, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
}

/** Four stick legs: the far pair darker, each pair stepping against the other. */
export function legs(ctx: Ctx, xs: [number, number], top: number, len: number, stride: number, near: string, far: string, width: number) {
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  for (const [color, dx, ph] of [[far, 2.2, Math.PI], [near, 0, 0]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    xs.forEach((lx, i) => {
      const swing = Math.sin(stride + ph + i * Math.PI) * len * 0.5;
      const lift = Math.max(0, Math.cos(stride + ph + i * Math.PI)) * len * 0.22;
      ctx.moveTo(lx + dx, top);
      ctx.lineTo(lx + dx + swing, -lift);
    });
    ctx.stroke();
  }
}

/** Mud, as it is on somebody: round the edge, the thick of it, and where it is still wet. */
export const CLOD = { edge: "#2e1c11", fill: "#6a4427", wet: "#a37a50" };

/** Two strips of sticking plaster, crossed, on a boss that has begun to feel it. */
export function plaster(ctx: Ctx, c: (hex: string) => string, x: number, y: number, r: number, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineCap = "round";
  for (const [color, w] of [[INK, r * 0.95], [CREAM, r * 0.62]] as const) {
    ctx.strokeStyle = c(color);
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(-r, -r * s * 0.8);
      ctx.lineTo(r, r * s * 0.8);
    }
    ctx.stroke();
  }
  ctx.fillStyle = c(CREAM_DEEP);
  ctx.fillRect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.4);
  ctx.restore();
}

/** Four legs in the air, bent at the ankle, for one on its back. `colors` are of the near ones and the far. */
export function pawsUp(ctx: Ctx, c: (hex: string) => string, xs: readonly number[], from: number, len: number, tick: number, colors: readonly [string, string], width: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = width;
  xs.forEach((x, i) => {
    const kick = Math.sin(tick * 0.09 + i * 1.9) * 0.9;
    ctx.strokeStyle = c(colors[i % 2]);
    ctx.beginPath();
    ctx.moveTo(x, from + 4);
    ctx.lineTo(x + kick, from - len);
    ctx.lineTo(x + kick + 3.4, from - len + 1.6);
    ctx.stroke();
  });
}
