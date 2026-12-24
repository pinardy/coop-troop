import type { Terrain } from "../../game/core/types";
import { COLS, ROWS } from "../../game/core/grid";
import { CREAM, STRAW } from "../../palette";
import { CELL, type Layout } from "../layout";
import { oval } from "./things";

// Spring: new grass, blossom on the trees behind the fence and in the hedge, daffodils along the foot of both, and
// petals that have come down in the lanes. All of it is painted once, with the ground.

type Ctx = CanvasRenderingContext2D;

/** The ground, as field.ts has it for grass. */
export const LUSH = { rough: "#6fbd57", even: "#7fc95d", odd: "#8fd56b", edge: "#5fa850", far: "#62ad52", tuft: "#5aa84c", scrub: "#4f9a48" };
const PINK = "#f7c3d2";
const PALE = "#fdeef2";
const STEM = "#3f8a44";

/** Repeatable noise, as the rest of the ground has it. */
const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 17) * 43758.5453;
  return s - Math.floor(s);
};

/** A small tree in blossom, up on the hill. */
function tree(ctx: Ctx, x: number, y: number, s: number, n: number) {
  ctx.strokeStyle = "#6a4829";
  ctx.lineWidth = 5 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 2 * s, y - 12 * s, x - s, y - 24 * s);
  ctx.moveTo(x, y - 14 * s);
  ctx.lineTo(x + 10 * s, y - 25 * s);
  ctx.stroke();
  for (const [dx, dy, r] of [[-15, -30, 13], [14, -31, 13], [0, -40, 16], [-2, -27, 13]]) oval(ctx, x + dx * s, y + dy * s, r * s, r * s * 0.86, PINK);
  for (let i = 0; i < 11; i++) oval(ctx, x + (noise(n + i) - 0.5) * 44 * s, y - (24 + noise(n + i + 40) * 26) * s, 4.2 * s, 3.4 * s, i % 3 ? PALE : "#eda2b8");
}

/** Trees in blossom behind the fence. */
export function paintBlossom(ctx: Ctx, l: Layout, horizon: number) {
  [0.05, 0.19, 0.34, 0.5, 0.83, 0.97].forEach((at, i) => tree(ctx, l.fx + at * COLS * CELL, horizon + 10 + noise(i) * 4, 0.84 + noise(i + 9) * 0.3, i * 31));
}

function daffodil(ctx: Ctx, x: number, y: number, s: number, lean: number) {
  const tall = 21 * s, tx = x + lean * tall, ty = y - tall;
  ctx.strokeStyle = STEM;
  ctx.lineWidth = 2.2 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x, y - tall * 0.6, tx, ty);
  for (const side of [-1, 1]) {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + side * 2 * s, y - tall * 0.5, x + side * 6 * s, y - tall * 0.66);
  }
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    oval(ctx, tx + Math.cos(a) * 4 * s, ty + Math.sin(a) * 4 * s, 3.3 * s, 2.3 * s, "#ffe07a", a);
  }
  oval(ctx, tx, ty, 2.7 * s, 2.7 * s, "#ee9a2e");
}

/** Daffodils: a line of them in bunches along the fence, and more along the near side of the yard. */
export function paintDaffodils(ctx: Ctx, l: Layout) {
  const bunches = (y: number, gap: number, s: number, n: number) => {
    for (let x = l.fx - 60 + noise(n) * gap, i = n; x < l.fx + COLS * CELL + 70; x += gap * (0.6 + noise(i) * 0.8), i++) {
      // None behind the meter and the name of the night, which are to be read.
      if (y > l.meter.y && x > l.meter.x - 130 && x < l.meter.x + l.meter.w + 20) continue;
      for (let j = 0; j < 3 + Math.floor(noise(i + 60) * 3); j++) daffodil(ctx, x + (j - 1.5) * 9 * s, y + noise(i * 5 + j) * 4, s * (0.8 + noise(i * 9 + j) * 0.3), (noise(i * 3 + j) - 0.5) * 0.5);
    }
  };
  bunches(l.fy - 3, 74, 0.95, 3);
  for (let row = 0; row < 3; row++) if (l.fy + ROWS * CELL + 34 + row * 40 < l.sh + 10) bunches(l.fy + ROWS * CELL + 34 + row * 40, 92, 1.15, 200 + row * 70);
}

/** Petals on the grass, and a primrose here and there. None on what is wet, and all of it small, so that it is not taken for corn. */
export function paintPetals(ctx: Ctx, l: Layout, terrain: Terrain) {
  const wet = (row: number, col: number) => !!terrain.pond?.includes(row) || !!terrain.mud?.some(([r, c]) => r === row && c === col);
  for (let i = 0; i < 80; i++) {
    const at = noise(i) * COLS, down = noise(i + 200) * ROWS;
    if (wet(Math.floor(down), Math.floor(at))) continue;
    const x = l.fx + at * CELL, y = l.fy + down * CELL;
    if (i % 8) oval(ctx, x, y, 3.2, 1.9, i % 3 ? PALE : PINK, noise(i + 400) * 3);
    else {
      for (let k = 0; k < 5; k++) oval(ctx, x + Math.cos(k * 1.257) * 3.4, y + Math.sin(k * 1.257) * 2.6, 2.6, 2.1, "#fdf3c4");
      oval(ctx, x, y, 1.5, 1.3, STRAW);
    }
  }
}

/** May blossom in the hedge, in sprays, with catkins hanging between them. `x0` is where its leaves begin. */
export function paintMay(ctx: Ctx, l: Layout, x0: number) {
  for (let i = 0; i < 17; i++) {
    const y = l.fy - 24 + (i / 17) * (ROWS * CELL + 60), x = x0 + 14 + noise(i + 5) * 46;
    if (i % 3 === 2) {
      for (const dx of [0, 7, 13]) oval(ctx, x + dx, y + 9 + noise(i + dx) * 6, 2.7, 9.5, "#e0cf72", 0.08);
      continue;
    }
    for (let k = 0; k < 6; k++) {
      const [px, py] = [x + (noise(i * 7 + k) - 0.5) * 30, y + (noise(i * 11 + k) - 0.5) * 20];
      oval(ctx, px, py, 5.4, 4.6, k % 2 ? CREAM : PALE);
      oval(ctx, px, py, 1.7, 1.5, "#eda2b8");
    }
  }
}
