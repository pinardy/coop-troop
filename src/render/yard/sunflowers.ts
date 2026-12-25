import type { Terrain } from "../../game/core/types";
import { COLS, ROWS } from "../../game/core/grid";
import { CREAM, STRAW } from "../../palette";
import { CELL, type Layout } from "../layout";
import { oval } from "./things";

// Summer: grass gone dry and pale, with bare patches worn in it, sunflowers looking over the fence, poppies and moon
// daisies on the near side of the yard, and dog roses in the hedge. All of it is painted once, with the ground.

type Ctx = CanvasRenderingContext2D;

/** The ground, as field.ts has it for grass: dry, but not cut and gold as it is in the harvest. */
export const PARCHED = { rough: "#a9b063", even: "#b4bd6c", odd: "#c1c87a", edge: "#929a50", far: "#9da558", tuft: "#8c9a4c", scrub: "#7f8f48" };
const STEM = "#5d7f3a";
const POPPY = "#d8402f";
const ROSE = "#f4a9bd";

/** Repeatable noise, as the rest of the ground has it. */
const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 23) * 43758.5453;
  return s - Math.floor(s);
};

function sunflower(ctx: Ctx, x: number, y: number, s: number, lean: number) {
  const tall = 46 * s, tx = x + lean * 10 * s, ty = y - tall;
  ctx.strokeStyle = STEM;
  ctx.lineWidth = 3.4 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x, y - tall * 0.6, tx, ty);
  ctx.stroke();
  for (const side of [-1, 1]) oval(ctx, x + side * 7 * s, y - tall * (0.4 + side * 0.08), 7.5 * s, 3.6 * s, STEM, side * -0.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    oval(ctx, tx + Math.cos(a) * 9 * s, ty + Math.sin(a) * 9 * s, 5 * s, 2.5 * s, i % 2 ? STRAW : "#f8d25c", a);
  }
  oval(ctx, tx, ty, 7 * s, 7 * s, "#6a4326");
  oval(ctx, tx, ty, 3.6 * s, 3.6 * s, "#4c2e1a");
}

/** Sunflowers behind the fence, in rows, with their heads over the top of it. */
export function paintSunflowers(ctx: Ctx, l: Layout, horizon: number) {
  for (let i = 0; i < 26; i++) {
    const at = i / 25;
    // Room left for the barn.
    if (at > 0.56 && at < 0.78) continue;
    sunflower(ctx, l.fx - 70 + at * (COLS * CELL + 140) + noise(i) * 16, horizon + 14, 0.68 + noise(i + 40) * 0.24, (noise(i + 80) - 0.5) * 1.4);
  }
}

function poppy(ctx: Ctx, x: number, y: number, s: number, n: number) {
  const tall = 20 * s, tx = x + (noise(n) - 0.5) * 12 * s;
  ctx.strokeStyle = STEM;
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x, y - tall * 0.6, tx, y - tall);
  ctx.stroke();
  if (n % 3 === 0) {
    // A moon daisy.
    for (let i = 0; i < 9; i++) oval(ctx, tx + Math.cos(i * 0.698) * 4.4 * s, y - tall + Math.sin(i * 0.698) * 3.8 * s, 3 * s, 1.5 * s, CREAM, i * 0.698);
    return oval(ctx, tx, y - tall, 2.6 * s, 2.3 * s, STRAW);
  }
  for (const [dx, dy] of [[-3.4, 0], [3.4, 0], [0, 2.2], [0, -2.4]]) oval(ctx, tx + dx * s, y - tall + dy * s, 4.8 * s, 3.9 * s, POPPY);
  oval(ctx, tx, y - tall, 1.9 * s, 1.7 * s, "#2b1a12");
}

/** Poppies and moon daisies, thin along the fence and thicker along the near side of the yard. */
export function paintPoppies(ctx: Ctx, l: Layout) {
  const line = (y: number, gap: number, s: number, n: number) => {
    for (let x = l.fx - 60 + noise(n) * gap, i = n; x < l.fx + COLS * CELL + 70; x += gap * (0.4 + noise(i) * 1.1), i++) {
      // None behind the meter and the name of the night, which are to be read.
      if (y > l.meter.y && x > l.meter.x - 130 && x < l.meter.x + l.meter.w + 20) continue;
      poppy(ctx, x, y + noise(i * 5) * 6, s * (0.8 + noise(i * 9) * 0.35), i);
    }
  };
  line(l.fy - 3, 62, 0.9, 5);
  for (let row = 0; row < 3; row++) if (l.fy + ROWS * CELL + 34 + row * 38 < l.sh + 10) line(l.fy + ROWS * CELL + 34 + row * 38, 38, 1.15, 210 + row * 71);
}

/** Bare earth where the grass has given up, and cracks in it. None on what is wet. */
export function paintParched(ctx: Ctx, l: Layout, terrain: Terrain) {
  const wet = (row: number, col: number) => !!terrain.pond?.includes(row) || !!terrain.mud?.some(([r, c]) => r === row && c === col);
  for (let i = 0; i < 24; i++) {
    const at = noise(i) * COLS, down = noise(i + 200) * ROWS;
    if (wet(Math.floor(down), Math.floor(at))) continue;
    const x = l.fx + at * CELL, y = l.fy + down * CELL, r = 10 + noise(i + 300) * 15;
    oval(ctx, x, y, r, r * 0.4, "rgba(214,184,122,0.55)");
    if (i % 2) continue;
    ctx.strokeStyle = "rgba(140,108,62,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - 1);
    ctx.lineTo(x - r * 0.1, y + 2);
    ctx.lineTo(x + r * 0.6, y - 2);
    ctx.moveTo(x - r * 0.1, y + 2);
    ctx.lineTo(x + r * 0.15, y + r * 0.3);
    ctx.stroke();
  }
}

/** Dog roses in the hedge. `x0` is where its leaves begin. */
export function paintRoses(ctx: Ctx, l: Layout, x0: number) {
  for (let i = 0; i < 19; i++) {
    const y = l.fy - 26 + (i / 19) * (ROWS * CELL + 66), x = x0 + 12 + noise(i + 5) * 50, s = 0.8 + noise(i + 90) * 0.4;
    for (let k = 0; k < 5; k++) oval(ctx, x + Math.cos(k * 1.257) * 5 * s, y + Math.sin(k * 1.257) * 4.4 * s, 4.2 * s, 3.6 * s, i % 4 ? ROSE : "#fbe3ea");
    oval(ctx, x, y, 2.4 * s, 2.2 * s, STRAW);
  }
}
