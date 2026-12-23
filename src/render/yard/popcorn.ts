import { BARN, BARN_DEEP, CARROT, CREAM, CREAM_DEEP } from "../../palette";
import { oval } from "./things";

// Popcorn on the grass: a red cob, so that it is taken neither for corn, which is yellow in a green husk, nor for a
// golden cob, which has a white one and shines. It trembles, more of it has popped the longer it lies there, and the
// ring round it runs down.

type Ctx = CanvasRenderingContext2D;

/** Where the white puffs come out, in shares of its length, in the order they do. */
const PUFFS = [[0.42, -0.5], [-0.46, 0.1], [0.1, -0.95], [0.5, 0.32], [-0.4, -0.55], [-0.1, 0.55], [0.12, -0.2]] as const;

function puff(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x + r * 0.1, y + r * 0.22, r * 1.05, r * 0.9, CREAM_DEEP);
  for (const [dx, dy] of [[-0.45, 0], [0.45, 0.05], [0, -0.45]]) oval(ctx, x + dx * r, y + dy * r, r * 0.62, r * 0.62, CREAM);
}

/** `z` is half its length, `left` how much of its time it has left, from 1 to 0, and `t` animates it. */
export function drawPopcorn(ctx: Ctx, x: number, y: number, z: number, left: number, t: number) {
  const hot = 1 - left;
  oval(ctx, x, y, z * 1.6, z * 1.6, "rgba(255,246,227,0.66)");
  if (left < 1) {
    ctx.lineWidth = z * 0.24;
    ctx.strokeStyle = "rgba(43,26,18,0.35)";
    ctx.beginPath();
    ctx.arc(x, y, z * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    // Red for the last of it, and by then it is flashing.
    ctx.strokeStyle = left < 0.35 ? (t % 14 < 7 ? BARN : CREAM) : CARROT;
    ctx.beginPath();
    ctx.arc(x, y, z * 1.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x + Math.sin(t * 1.9) * hot * 2.4, y + Math.cos(t * 2.3) * hot * 1.6);
  ctx.rotate(0.45 + Math.sin(t * 1.3) * (0.03 + hot * 0.07));
  oval(ctx, 0, 0, z * 0.56, z, BARN_DEEP);
  oval(ctx, 0, -z * 0.04, z * 0.48, z * 0.93, BARN);
  ctx.fillStyle = "#e8705a";
  for (let row = -3; row <= 3; row++) for (const dx of [-0.24, 0, 0.24]) {
    if (Math.abs(row) === 3 && dx !== 0) continue;
    ctx.beginPath();
    ctx.arc(dx * z, row * z * 0.24, z * 0.085, 0, Math.PI * 2);
    ctx.fill();
  }
  // Two are out before it lands, and the last just before it goes.
  const out = 2 + hot * (PUFFS.length - 2) * 1.1;
  PUFFS.forEach(([dx, dy], i) => {
    const grown = Math.min(1, out - i);
    if (grown > 0) puff(ctx, dx * z, dy * z, z * 0.36 * grown);
  });
  ctx.restore();
}
