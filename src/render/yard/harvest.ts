import type { Game } from "../../game/core/types";
import { SMOULDER, isStalk } from "../../game/core/ground";
import { inCorn, squareOf } from "../../game/nights/harvest";
import { COLS, ROWS, sec } from "../../game/core/grid";
import { BARN, CREAM, STRAW, STRAW_DEEP } from "../../palette";
import { CELL, type Layout } from "../layout";
import { lively } from "./snow";
import { oval } from "./things";

// Harvest: stubble and sheaves, which are painted with the ground, and then what is standing on it or burning. Tall
// corn is drawn in two halves, one behind whoever is in it and one in front, so that a raider can be seen between the
// stalks by a player though not by a chicken. A square that smoulders has a ring round it that closes, and one that
// burns has flames as tall as a hen, so neither is taken for mud or for the glow of Ember's brazier.

type Ctx = CanvasRenderingContext2D;

/** The ground, as field.ts has it for grass. */
export const STUBBLE = { rough: "#d2b063", even: "#dfc27c", odd: "#e8cf8e", edge: "#b48f45", far: "#c9a659", tuft: "#b8934a", scrub: "#a98a42" };
const STALK = "#6f7d2a";
const STALK_LIT = "#98a53c";
const TASSEL = "#c98d33";
const SCORCHED = "#3a261c";
const FLAME = ["#d8432a", "#f58a2e", "#ffdf6b"] as const;

/** Repeatable noise, as the rest of the ground has it. */
const noise = (n: number) => {
  const s = Math.sin(n * 91.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A sheaf: a bundle tied round the middle, ears at the top. */
function sheaf(ctx: Ctx, x: number, y: number, s: number, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(s, s);
  ctx.fillStyle = STRAW_DEEP;
  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.quadraticCurveTo(-4, -22, -17, -46);
  ctx.lineTo(17, -46);
  ctx.quadraticCurveTo(4, -22, 15, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const i of [-2, -1, 0, 1, 2]) {
    ctx.moveTo(i * 5.5, -1);
    ctx.quadraticCurveTo(i * 1.6, -22, i * 6.5, -44);
  }
  ctx.stroke();
  for (const i of [-2, -1, 0, 1, 2]) oval(ctx, i * 7, -48 + Math.abs(i) * 2, 3.4, 7, i % 2 ? STRAW : "#e0ac3c", i * 0.22);
  ctx.fillStyle = "#8a5a2c";
  ctx.fillRect(-7.5, -25, 15, 5);
  ctx.restore();
}

/** Three sheaves stood up against each other to dry. */
function stook(ctx: Ctx, x: number, y: number, s: number) {
  oval(ctx, x, y, 34 * s, 7 * s, "rgba(20,8,2,0.18)");
  sheaf(ctx, x - 14 * s, y, s, 0.2);
  sheaf(ctx, x + 14 * s, y, s, -0.2);
  sheaf(ctx, x, y + 3 * s, s * 1.06);
}

/** What the scythe has left: short stalks in rows, and sheaves along the near side and up on the hill. */
export function paintStubble(ctx: Ctx, l: Layout, terrain: Game["level"]["terrain"]) {
  ctx.lineCap = "round";
  ctx.lineWidth = 2;
  const wet = (row: number, col: number) => !!terrain?.pond?.includes(row) || !!terrain?.mud?.some(([r, c]) => r === row && c === col);
  for (const [n, color] of [[0, STUBBLE.tuft], [1, "#f6e3ae"]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let row = 0; row < ROWS; row++) for (let line = 0; line < 4; line++) for (let i = 0; i < COLS * 5; i++) {
      const seed = row * 977 + line * 131 + i * 3 + n * 57;
      if (noise(seed) < 0.45 || wet(row, Math.floor(i / 5))) continue;
      const x = l.fx + (i + 0.3 + noise(seed + 1) * 0.5) * 20 + n * 2;
      const y = l.fy + row * CELL + 18 + line * 25;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (noise(seed + 2) - 0.5) * 4, y - 5 - noise(seed + 3) * 4);
    }
    ctx.stroke();
  }
  // The near side of the yard is all there is room for them on: the lanes are for chickens.
  for (let i = 0; i < 7; i++) stook(ctx, l.fx + (0.7 + i * 1.32 + noise(i + 5) * 0.3) * CELL, l.fy + ROWS * CELL + 58 + noise(i) * 10, 0.86);
}

/** Sheaves on the near hill, behind the fence. */
export function paintSheaves(ctx: Ctx, l: Layout, horizon: number) {
  for (const at of [0.1, 0.24, 0.41, 0.53, 0.88]) stook(ctx, l.fx + at * COLS * CELL, horizon + 6 + noise(at * 50) * 4, 0.56);
}

// ---- Tall corn ----

/** Where the stalks of a square stand, how tall they are and how they lean: those behind, and those in front, which are shorter and leave gaps to see through. */
const BACK = [[-38, 0.98, -0.05], [-13, 1.08, 0.03], [14, 1.0, -0.02], [39, 1.06, 0.06]] as const;
const FRONT = [[-29, 0.62, -0.08], [3, 0.55, 0.04], [31, 0.64, 0.09]] as const;

function stalks(ctx: Ctx, x: number, y: number, set: readonly (readonly [number, number, number])[], sway: (i: number) => number, front: boolean) {
  const tall = 70;
  const tops = set.map(([dx, h, lean], i) => ({ x: x + dx, h: h * tall, tip: x + dx + (lean + sway(i)) * h * tall }));
  ctx.lineCap = "round";
  ctx.strokeStyle = front ? STALK_LIT : STALK;
  ctx.lineWidth = front ? 4.5 : 5;
  ctx.beginPath();
  for (const s of tops) {
    ctx.moveTo(s.x, y);
    ctx.quadraticCurveTo(s.x, y - s.h * 0.55, s.tip, y - s.h);
  }
  ctx.stroke();
  // Leaves: long, bent over, and one each side.
  ctx.lineWidth = front ? 5 : 6;
  ctx.beginPath();
  for (const [i, s] of tops.entries()) for (const [up, side] of [[0.36, 1], [0.58, -1], [0.78, 1]] as const) {
    const at = s.x + (s.tip - s.x) * up * up;
    const way = i % 2 ? -side : side;
    const yy = y - s.h * up;
    ctx.moveTo(at, yy);
    ctx.quadraticCurveTo(at + way * 9, yy - 15, at + way * 20, yy - 3 + sway(i) * 20);
  }
  ctx.stroke();
  for (const [i, s] of tops.entries()) {
    if (!front) oval(ctx, s.tip, y - s.h - 5, 3, 9, TASSEL, 0.1);
    if ((i + (front ? 1 : 0)) % 2) oval(ctx, s.x + (s.tip - s.x) * 0.25 + 5, y - s.h * 0.52, 4.5, 9, STRAW, 0.35);
  }
}

/** The squares of a lane with raiders pushing through them, which shake. */
const shaken = (g: Game, row: number) => new Set(g.raiders.filter((r) => r.row === row && inCorn(g, r)).map(squareOf));

/** One half of the tall corn in a lane: `front` goes over the raiders, and the other under them. */
export function drawCorn(ctx: Ctx, g: Game, l: Layout, row: number, clock: number, front: boolean) {
  if (!g.harvest?.stalks.length) return;
  const busy = shaken(g, row);
  for (const [r, col] of g.harvest.stalks) {
    if (r !== row) continue;
    const x = l.fx + (col + 0.5) * CELL;
    const y = l.fy + row * CELL + (front ? 95 : 62);
    const stirs = busy.has(col);
    // With things kept still, stalks that somebody is pushing through lean, and those that nobody is stand up.
    const sway = (i: number) => (!lively() ? (stirs ? -0.24 : 0) : stirs ? Math.sin(clock * 0.45 + i * 2.1) * 0.17 - 0.08 : Math.sin(clock * 0.025 + col + i * 0.7) * 0.025);
    if (!front) oval(ctx, x, y + 14, 47, 24, "rgba(92,84,22,0.3)");
    stalks(ctx, x, y, front ? FRONT : BACK, sway, front);
  }
}

/** Where tall corn has been cleared: what is left of it, lying flat. */
export function drawCut(ctx: Ctx, g: Game, l: Layout) {
  if (!g.harvest) return;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(122,124,44,0.75)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const [row, col] of g.level.terrain?.stalks ?? []) {
    if (isStalk(g, row, col)) continue;
    const x = l.fx + col * CELL;
    const y = l.fy + row * CELL;
    for (let i = 0; i < 5; i++) {
      const seed = row * 61 + col * 17 + i;
      const sx = x + 14 + noise(seed) * 50;
      const sy = y + 58 + noise(seed + 9) * 34;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 22, sy - 6 + noise(seed + 4) * 12);
    }
  }
  ctx.stroke();
}

// ---- Fire ----

/** One tongue of flame, `h` tall, from its foot. */
function tongue(ctx: Ctx, x: number, y: number, w: number, h: number, lean: number) {
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 1.2, y - h * 0.45, x + lean, y - h);
  ctx.quadraticCurveTo(x + w * 1.2, y - h * 0.45, x + w, y);
  ctx.closePath();
}

function flames(ctx: Ctx, x: number, y: number, clock: number, size: number, set: readonly (readonly [number, number])[]) {
  for (const [n, color] of FLAME.entries()) {
    const part = 1 - n * 0.3;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [i, [dx, h]] of set.entries()) {
      const lick = lively() ? Math.sin(clock * 0.21 + i * 2.3 + x) * 0.16 : 0;
      tongue(ctx, x + dx, y + n * 0.5, 13 * part * size, h * part * (1 + lick) * size, (lively() ? Math.sin(clock * 0.13 + i * 1.7) * 5 : (i % 2) * 4 - 2) * part);
    }
    ctx.fill();
  }
}

/** A square of tall corn, and a fire, by themselves: for the picture in How to play. */
export function drawStand(ctx: Ctx, x: number, back: number, front: number) {
  stalks(ctx, x, back, BACK, () => 0, false);
  stalks(ctx, x, front, FRONT, () => 0, true);
}
export const drawBlaze = (ctx: Ctx, x: number, y: number) => flames(ctx, x, y, 0, 1, [[-20, 58], [2, 86], [22, 62]]);

/** How far on a fire is: from 0 to 1 while it smoulders, and `lit` from 0 to 1 as it takes hold, dying down again at the end. */
function stage(g: Game, t: number) {
  const start = sec(SMOULDER), lasts = sec(g.level.fires?.lasts ?? 1);
  return { warm: Math.min(1, t / start), lit: t < start ? 0 : Math.min(1, (t - start) / 20 + 0.3, (start + lasts - t) / 40 + 0.2) };
}

/** The ground of every square that smoulders or burns: scorched, with sparks in it. */
export function drawEmbers(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const f of g.harvest?.fires ?? []) {
    const { warm, lit } = stage(g, f.t);
    const x = l.fx + (f.col + 0.5) * CELL;
    const y = l.fy + (f.row + 0.5) * CELL + 10;
    const z = 0.5 + 0.5 * warm;
    ctx.globalAlpha = 0.5 + 0.4 * warm;
    for (const [dx, dy, rx, ry] of [[0, 0, 44, 26], [-20, -9, 24, 16], [21, 9, 24, 15], [16, -13, 21, 12]]) oval(ctx, x + dx * z, y + dy * z, rx * z, ry * z, SCORCHED);
    ctx.globalAlpha = 1;
    // Sparks creeping along the straw.
    ctx.strokeStyle = lit ? FLAME[2] : FLAME[1];
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = (8 + i * 5) * z;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.55;
      if (lively() && Math.sin(clock * 0.12 + i * 1.9) < -0.3) continue;
      ctx.moveTo(px - 4, py);
      ctx.lineTo(px + 1, py - 3);
      ctx.lineTo(px + 5, py + 1);
    }
    ctx.stroke();
  }
}

/**
 * What stands up from a fire in one lane: smoke, with a ring that closes for as long as there is still time, and flames
 * once it has caught. The `front` ones lick over the feet of whoever is on it.
 */
export function drawFires(ctx: Ctx, g: Game, l: Layout, row: number, clock: number, front: boolean) {
  for (const f of g.harvest?.fires ?? []) {
    if (f.row !== row) continue;
    const { warm, lit } = stage(g, f.t);
    const x = l.fx + (f.col + 0.5) * CELL;
    const y = l.fy + row * CELL;
    if (lit && !front) flames(ctx, x, y + 62, clock, lit, [[-28, 66], [-4, 88], [24, 70]]);
    if (lit && front) flames(ctx, x, y + 89, clock + 40, lit, [[-37, 32], [-15, 17], [12, 18], [36, 34]]);
    if (!front) continue;
    if (!lit) for (const [color, wide, left] of [["rgba(43,26,18,0.6)", 9, 1], [CREAM, 5, 1], [BARN, 5, 1 - warm]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.ellipse(x, y + 58, 43, 34, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      ctx.stroke();
    }
    // Smoke, a puff after another, thin at first.
    for (let i = 0; i < 4; i++) {
      const u = lively() ? ((clock * 0.011 + i / 4) % 1) : (i + 0.5) / 4;
      ctx.globalAlpha = (lit ? 0.42 : 0.25 + 0.35 * warm) * (1 - u) * Math.min(1, u * 6);
      oval(ctx, x + Math.sin(u * 5 + i + f.col) * 10 + u * 16, y + (lit ? 6 : 52) - u * 92, 9 + u * 17, 8 + u * 13, lit ? "#5d5250" : "#8f8780");
    }
    ctx.globalAlpha = 1;
  }
}
