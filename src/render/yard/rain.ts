import { CELL, type Layout } from "../layout";
import { oval } from "./things";

// Rain, and the wet patch that says which square it will take next. The streaks go down in one
// stroke of one path, so there is no more to a downpour than to a line.

type Ctx = CanvasRenderingContext2D;

const STREAKS = 80;
const SPLASHES = 14;

const still = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

/** Where streak `n` falls, from 0 to 1. Scattered, but the same every time it is asked. */
const scatter = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Light streaks over the whole yard, and small rings where some of them land. Not drawn for anyone who has asked for less motion. */
export function drawRain(ctx: Ctx, l: Layout, clock: number) {
  if (still?.matches) return;
  const tall = l.sh + 80;
  ctx.strokeStyle = "rgba(226,238,246,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < STREAKS; i++) {
    const far = scatter(i) * tall + clock * (17 + (i % 5) * 2);
    const fall = far % tall;
    const len = 20 + (i % 4) * 6;
    // Leaning a little, and somewhere else each time down.
    const x = ((scatter(i + 200) * l.sw + Math.floor(far / tall) * 211) % (l.sw + 60)) - fall * 0.12 + 40;
    const y = fall - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.12, y + len);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(226,238,246,0.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < SPLASHES; i++) {
    const at = clock + i * 5;
    const u = (at % 22) / 22;
    const turn = Math.floor(at / 22) * SPLASHES + i;
    const x = l.fx + scatter(turn) * (l.sw - l.fx);
    const y = l.fy + scatter(turn + 0.5) * CELL * l.rows;
    const r = 3 + u * 9;
    ctx.moveTo(x + r, y);
    ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
}

/** A square about to turn to mud: a patch that darkens and spreads. `u` goes from 0 when it first shows to 1 when it goes. */
export function drawWet(ctx: Ctx, l: Layout, row: number, col: number, u: number) {
  const x = l.fx + (col + 0.5) * CELL;
  const y = l.fy + (row + 0.5) * CELL + 8;
  const z = 0.55 + 0.45 * u;
  ctx.globalAlpha = 0.6 + 0.35 * u;
  for (const [dx, dy, rx, ry] of [[0, 0, 44, 26], [-20, -10, 24, 15], [22, 10, 24, 15], [14, -14, 20, 12]]) oval(ctx, x + dx * z, y + dy * z, rx * z, ry * z, "#40603f");
  ctx.globalAlpha = 1;
  oval(ctx, x - 14 * z, y - 8 * z, 12 * z, 3.6 * z, "rgba(226,238,246,0.6)", -0.2);
  oval(ctx, x + 15 * z, y + 8 * z, 8 * z, 2.6 * z, "rgba(226,238,246,0.5)", -0.2);
  // Rings going out from it, so it is seen among the birds.
  const ring = (u * 3) % 1;
  ctx.strokeStyle = `rgba(226,238,246,${0.8 * (1 - ring)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 18 + ring * 32, 10 + ring * 20, 0, 0, Math.PI * 2);
  ctx.stroke();
}
