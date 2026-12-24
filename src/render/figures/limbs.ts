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
