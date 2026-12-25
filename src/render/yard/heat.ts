import type { Bird, FlockId, Game } from "../../game/core/types";
import { COLS, ROWS } from "../../game/core/grid";
import { brollyShade, coolReach, feelsHeat, isShaded, keptCool, shadeIn, shadeNext, sunIn } from "../../game/nights/heat";
import { isStill } from "../../game/puzzles/stand";
import { CREAM } from "../../palette";
import { raidTab } from "../hud/ahead";
import { BAR_H, CELL, standX, standY, type Layout } from "../layout";
import { fontOf, text } from "../text";
import type { Pose } from "../figures/chicken";
import { lively } from "./snow";
import { fillRound, oval, roundRect } from "./things";

// The sun and the shade on the ground. The barn's shade is dark grass with a hard edge to it, which is always along the
// side of a square but for the few seconds it is on the move. Where it goes with the next wave is a broken line with
// arrows. What a tree shades has leaves in it. Whoever has had too much of it hangs her head and has a sun over her, which
// fills up like a clock beforehand, so none of it has to be told by its colour.

type Ctx = CanvasRenderingContext2D;

const SHADE = "rgba(22,38,74,0.34)";
const EDGE = "rgba(18,30,60,0.6)";
/** The sign and the mark: hot, and dark enough for white on it. */
const HOT = "#c4501c";

/** Repeatable noise, as the rest of the ground has it. */
const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 31) * 43758.5453;
  return s - Math.floor(s);
};

/** The leaves over a square, thick at the edges and with the sun coming through here and there. */
function dapple(ctx: Ctx, l: Layout, row: number, col: number) {
  const x = l.fx + col * CELL, y = l.fy + row * CELL, n = row * 17 + col * 5;
  ctx.fillStyle = SHADE;
  ctx.beginPath();
  // One shape, wound one way, with the gaps wound the other, or it would be darker wherever two leaves met.
  ctx.moveTo(x + 8, y + 3);
  for (let i = 0; i < 24; i++) {
    const side = Math.floor(i / 6), u = (i % 6) / 6, k = 3 + noise(n + i) * 5;
    const [px, py] = [[x + 6 + u * 88, y + k], [x + CELL - k, y + 6 + u * 88], [x + 94 - u * 88, y + CELL - k], [x + k, y + 94 - u * 88]][side];
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  for (let i = 0; i < 9; i++) {
    const gx = x + 14 + (i % 3) * 30 + noise(n + i * 3) * 12, gy = y + 14 + Math.floor(i / 3) * 30 + noise(n + i * 7) * 12, r = 3.5 + noise(n + i) * 3.5;
    ctx.moveTo(gx + r, gy);
    ctx.ellipse(gx, gy, r, r * 0.7, 0, 0, Math.PI * 2, true);
  }
  ctx.fill();
  // And what has come down out of it.
  for (let i = 0; i < 2; i++) {
    const px = x + 12 + noise(n + i + 60) * 74, py = y + 80 + noise(n + i + 70) * 12;
    oval(ctx, px, py, 4.6, 4.2, "#5b2f66");
    oval(ctx, px - 1.3, py - 1.3, 1.4, 1.1, "#a77bb0");
  }
}

/** The shade, where it goes next, and what Minty and Brolly keep cool. All of it is under everybody's feet. */
export function drawShade(ctx: Ctx, g: Game, l: Layout, clock: number) {
  const h = g.heat;
  if (!h) return;
  const top = l.fy, tall = ROWS * CELL, edge = l.fx + h.shade * CELL;
  ctx.fillStyle = SHADE;
  ctx.fillRect(l.fx - 100, top, edge - l.fx + 100, tall);
  for (const [row, col] of g.level.heat!.trees ?? []) if (col + 0.5 >= h.shade) dapple(ctx, l, row, col);
  if (h.shade > 0 && h.shade < COLS) {
    // The eaves of the barn, tile by tile.
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(edge, top);
    for (let y = top; y < top + tall; y += 25) ctx.quadraticCurveTo(edge + 7, y + 12.5, edge, y + 25);
    ctx.stroke();
  }
  const way = g.status === "playing" ? shadeNext(g) : 0;
  if (way) {
    const x = l.fx + shadeIn(g.level, g.wave + 1) * CELL;
    ctx.strokeStyle = "rgba(255,246,227,0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 12]);
    ctx.beginPath();
    ctx.moveTo(x, top + 4);
    ctx.lineTo(x, top + tall - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    const go = lively() ? Math.sin(clock * 0.08) * 3 : 0;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let row = 0; row < ROWS; row++) {
      const cx = x + way * (12 + go), cy = top + (row + 0.14) * CELL;
      ctx.moveTo(cx - way * 5, cy - 8);
      ctx.lineTo(cx + way * 4, cy);
      ctx.lineTo(cx - way * 5, cy + 8);
    }
    ctx.stroke();
  }
  if (isStill(g)) drawCourse(ctx, g, l);
  for (const b of g.birds) {
    if (b.kind === "minty") {
      const far = coolReach(g, b);
      cool(ctx, l, Math.max(0, b.row - far), Math.min(ROWS, b.row + far + 1), Math.max(0, b.col - far), Math.min(COLS, b.col + far + 1));
    } else if (b.kind === "brolly") {
      const c1 = Math.min(COLS, b.col + brollyShade(g, b) + 1);
      // Where there is no other shade for hers to be lost in.
      if (!isShaded(g, b.row, c1 - 1)) {
        const x = l.fx + (b.col + (c1 - b.col) / 2) * CELL;
        oval(ctx, x + 14, l.fy + (b.row + 0.72) * CELL, ((c1 - b.col) * CELL) / 2 - 12, 24, SHADE);
      }
    }
  }
}

/** While a last stand is being set out: a line for everywhere the edge of the shade is going to be, with the raids it will be there for on it. */
function drawCourse(ctx: Ctx, g: Game, l: Layout) {
  const { waves } = g.level;
  for (let n = 1, to = n; n <= waves; n = to + 1) {
    const at = shadeIn(g.level, n);
    for (to = n; to < waves && shadeIn(g.level, to + 1) === at;) to++;
    const x = l.fx + at * CELL;
    ctx.strokeStyle = "rgba(255,246,227,0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 12]);
    ctx.beginPath();
    ctx.moveTo(x, l.fy + 4);
    ctx.lineTo(x, l.fy + ROWS * CELL - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    // Low enough to be clear of what is said under the tray.
    raidTab(ctx, to > n ? `${n}-${to}` : String(n), x, l.fy + 28);
  }
}

/** The squares a jug of lemonade goes round. */
function cool(ctx: Ctx, l: Layout, r0: number, r1: number, c0: number, c1: number) {
  const box = [l.fx + c0 * CELL + 5, l.fy + r0 * CELL + 5, (c1 - c0) * CELL - 10, (r1 - r0) * CELL - 10] as const;
  fillRound(ctx, ...box, 26, "rgba(214,244,226,0.2)");
  ctx.strokeStyle = "rgba(230,250,238,0.85)";
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 11]);
  roundRect(ctx, ...box, 26);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The air over the far fence, which will not keep still. */
export function drawHaze(ctx: Ctx, g: Game, l: Layout, clock: number) {
  if (!g.heat || g.level.time === "night") return;
  const go = lively() ? clock * 0.05 : 0;
  ctx.strokeStyle = "rgba(255,250,226,0.32)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) for (let x = l.fx - 90; x <= l.sw; x += 14) {
    const y = l.fy - 40 - i * 11 + Math.sin(x * 0.055 + go + i * 2) * 3;
    if (x === l.fx - 90) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// ---- Whoever is in it ----

/** The shadow somebody has: longer in the evening, and none to speak of where there is no sun. It falls the way the barn's does. */
export function drawShadow(ctx: Ctx, g: Game, b: Bird, x: number, y: number, size: number) {
  if (!g.heat || isShaded(g, b.row, b.col)) return oval(ctx, x, y + 2, 30 * size, 8, "rgba(20,8,2,0.22)");
  const long = g.level.time === "dusk" ? 30 : 9;
  oval(ctx, x + long, y + 1, (30 + long) * size, 8, "rgba(20,8,2,0.3)");
}

/** Her pose when it has got to her: head down, beak open and wings held off. */
export function wilted(pose: Readonly<Pose>, tick: number, n: number): Pose {
  const pant = lively() ? (Math.sin(tick * 0.35 + n) + 1) / 2 : 0.5;
  const wing = Math.max(pose.wing, 0.15 + pant * 0.12);
  return { ...pose, rot: pose.rot + 0.14, hx: pose.hx + 5, hy: pose.hy - 9, hrot: pose.hrot + 0.34, beak: 0.35 + pant * 0.45, wing, tail: -0.35, eye: "closed" };
}

/** A sun: a round and eight rays, for the sign, for whoever is hot and for the card in How to play. */
export function drawSun(ctx: Ctx, x: number, y: number, r: number, color: string) {
  oval(ctx, x, y, r * 0.48, r * 0.48, color);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.8, r * 0.22);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.moveTo(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.stroke();
}

/** The mark over a chicken in the sun. It fills up as she does, from 0 to 1, and then has a line round it. */
export function drawHot(ctx: Ctx, x: number, y: number, full: number) {
  oval(ctx, x, y, 13, 13, full >= 1 ? HOT : "rgba(43,26,18,0.55)");
  if (full < 1) {
    ctx.fillStyle = HOT;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + full * Math.PI * 2);
    ctx.fill();
  }
  drawSun(ctx, x, y, 9, "#ffffff");
  if (full < 1) return;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 13.5, 0, Math.PI * 2);
  ctx.stroke();
}

/** Whether there is a mark to show over somebody: she is in the sun and minds, or is still getting over it. */
export const showsSun = (g: Game, b: Bird) => !!g.heat && feelsHeat(b) && (sunIn(b) >= 1 || !keptCool(g, b.row, b.col));

/** The same over somebody still in hand, if the sun would get to her on the square she is held over. */
export function sunOver(ctx: Ctx, g: Game, l: Layout, kind: FlockId, { row, col }: { row: number; col: number }) {
  if (g.heat && feelsHeat({ kind }) && !keptCool(g, row, col)) drawHot(ctx, standX(l, col) + 36, standY(l, row) - 74, 0);
}

/** The sign that says how far out the shade is and which way it goes next, in the strip under the tray after whatever else is there. Returns where it ends. */
export function drawHeatSign(ctx: Ctx, g: Game, l: Layout, from: number): number {
  if (!g.heat || g.status !== "playing") return from;
  const y = Math.min(BAR_H + 30, l.fy - 6);
  const x = Math.max(6, l.fx - 140, from && from + 8);
  const way = shadeNext(g);
  const words = `Shade ${shadeIn(g.level, Math.max(1, g.wave))}${way ? `, then ${shadeIn(g.level, g.wave + 1)}` : ""}`;
  ctx.font = fontOf(600, 22);
  const w = ctx.measureText(words).width + 52;
  fillRound(ctx, x, y - 23, w, 32, 16, "rgba(43,26,18,0.82)");
  drawSun(ctx, x + 20, y - 7, 10, "#ffd24a");
  text(ctx, words, x + 38, y, 22, CREAM, "left", 600, 0);
  return x + w;
}

/** The glass a raider has stopped for, held up in front of it. */
export function drawGlass(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 22);
  ctx.lineTo(x + 8, y - 22);
  ctx.lineTo(x + 6, y);
  ctx.lineTo(x - 6, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f3da5e";
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 15);
  ctx.lineTo(x + 7, y - 15);
  ctx.lineTo(x + 5.4, y - 1.5);
  ctx.lineTo(x - 5.4, y - 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#c33f33";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 8);
  ctx.lineTo(x + 6, y - 31);
  ctx.stroke();
  // A slice of lemon on the rim.
  oval(ctx, x - 8, y - 22, 5, 5, "#fff3a8");
}
