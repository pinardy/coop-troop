import type { Bird, Game } from "../../game/core/types";
import { COLS } from "../../game/core/grid";
import { DEN_PIECES, isBuilding, piecesOf, type Sally } from "../../game/nights/siege";
import { CREAM, CREAM_DEEP, INK, LEAF, STRAW } from "../../palette";
import { drawChicken, flashPalette, RIGS, type Pose } from "../figures/chicken";
import { drawnIn } from "../figures/chicks";
import { idlePose } from "../figures/pose";
import { CELL, standX, standY, type Layout } from "../layout";
import type { Subject } from "../pictures";
import { BAR_RED, drawBar, fillRound, oval } from "./things";
import { FLOCK } from "../../game/birds/flock";
import { lively } from "./snow";

// The dens at the ends of the lanes, coming to bits, and the chickens who are out seeing to that: see siege.ts.

type Ctx = CanvasRenderingContext2D;
const EARTH = "#80593a";
const EARTH_DARK = "#5a3b22";
const EARTH_LIGHT = "#a0744a";
const DARK = "#160d08";
const PLANK = "#b98a5a";
const PLANK_DARK = "#8a6238";

/** Where one stands, from the edge of the grass: the middle of its foot. */
export const denX = (l: Layout) => l.fx + COLS * CELL + 78;
/** Its doorway, which is where the eyes look out: see hedge.ts. */
export const doorX = (l: Layout) => denX(l) - 18;

const plank = (pen: Ctx, x: number, y: number, len: number, turn: number, wide = 10) => {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  fillRound(pen, -len / 2 - 1.5, -wide / 2 - 1.5, len + 3, wide + 3, 3, INK);
  fillRound(pen, -len / 2, -wide / 2, len, wide, 2, PLANK);
  pen.fillStyle = PLANK_DARK;
  pen.fillRect(-len / 2 + 4, 1, len - 10, 1.8);
  pen.restore();
};

/** What is left when it is down: a heap, and some boards that nobody will be needing. */
function heap(pen: Ctx) {
  oval(pen, 0, -6, 50, 13, EARTH_DARK);
  oval(pen, -8, -12, 32, 11, EARTH);
  oval(pen, 18, -9, 20, 8, EARTH_LIGHT);
  plank(pen, -20, -16, 40, 0.5);
  plank(pen, 16, -20, 44, -0.7);
  plank(pen, 0, -6, 34, 0.06);
}

/** One with so many pieces still up: the chimney goes first, then the boards over the door, then the roof falls in. */
export function drawDen(pen: Ctx, pieces: number) {
  if (pieces <= 0) return heap(pen);
  if (pieces >= 4) {
    // A stovepipe with a hat on.
    fillRound(pen, 14, -98, 15, 36, 3, INK);
    fillRound(pen, 16, -96, 11, 34, 2, "#9aa3ab");
    fillRound(pen, 9, -102, 25, 8, 4, INK);
  }
  // The mound, a bite out of the top of it once the roof has gone.
  pen.beginPath();
  pen.moveTo(-50, 0);
  pen.bezierCurveTo(-54, -44, -36, -74, 0, -76);
  if (pieces <= 2) {
    pen.lineTo(6, -58);
    pen.lineTo(14, -64);
    pen.lineTo(20, -46);
    pen.lineTo(30, -56);
  }
  pen.bezierCurveTo(44, -68, 54, -36, 52, 0);
  pen.closePath();
  pen.fillStyle = EARTH;
  pen.fill();
  pen.strokeStyle = INK;
  pen.lineWidth = 3;
  pen.stroke();
  oval(pen, 26, -30, 15, 9, EARTH_LIGHT, -0.5);
  oval(pen, -36, -32, 6, 10, EARTH_LIGHT, 0.3);
  for (const [x, y] of [[36, -14], [20, -52], [-30, -56], [40, -40]]) oval(pen, x, y, 3.4, 2.4, EARTH_DARK);
  // The way in.
  oval(pen, -18, -20, 22, 25, INK);
  oval(pen, -18, -19, 19, 22, DARK);
  pen.fillStyle = EARTH;
  pen.fillRect(-42, -1, 50, 3);
  if (pieces >= 2) {
    plank(pen, -40, -20, 42, Math.PI / 2 + (pieces === 2 ? 0.16 : 0));
    plank(pen, 5, -20, 42, Math.PI / 2);
  }
  if (pieces >= 3) plank(pen, -18, -47, 62, 0);
  else if (pieces === 2) plank(pen, -20, -36, 58, 0.42);
  else {
    // Down to the last of it: the door is half full of roof.
    plank(pen, -26, -10, 46, -0.5);
    plank(pen, 8, -8, 34, 0.35);
    oval(pen, -10, -4, 20, 8, EARTH_LIGHT);
  }
  if (pieces <= 3) {
    // Cracks, more of them as it goes.
    pen.strokeStyle = EARTH_DARK;
    pen.lineWidth = 3.4;
    pen.beginPath();
    for (const [x, y] of [[30, -62], [44, -24], [10, -66]].slice(0, 5 - pieces)) {
      pen.moveTo(x, y);
      pen.lineTo(x - 7, y + 10);
      pen.lineTo(x + 1, y + 16);
      pen.lineTo(x - 6, y + 27);
    }
    pen.stroke();
  }
}

/** How a den is getting on: a bar in four, one for each piece, so that how much is gone can be counted. A plus for one that is being built back up. */
function denBar(ctx: Ctx, x: number, y: number, part: number, building: boolean) {
  const w = 92, h = 11;
  fillRound(ctx, x - w / 2 - 3, y - 3, w + 6, h + 6, 6, INK);
  ctx.fillStyle = building ? LEAF : BAR_RED;
  ctx.fillRect(x - w / 2, y, Math.max(2, w * part), h);
  ctx.fillStyle = INK;
  for (let i = 1; i < DEN_PIECES; i++) ctx.fillRect(x - w / 2 + (w * i) / DEN_PIECES - 1.5, y, 3, h);
  if (!building) return;
  oval(ctx, x - w / 2 - 6, y + h / 2, 11, 11, INK);
  ctx.fillStyle = CREAM;
  ctx.fillRect(x - w / 2 - 13, y + h / 2 - 2, 14, 4);
  ctx.fillRect(x - w / 2 - 8, y + h / 2 - 7, 4, 14);
}

/** Whoever is mending one, by the only part of them that shows: a hammer, going up and down behind the roof. */
function hammer(ctx: Ctx, x: number, y: number, clock: number) {
  ctx.save();
  ctx.translate(x + 34, y - 58);
  ctx.rotate(lively() ? -0.5 + Math.abs(Math.sin(clock * 0.12)) * 0.9 : -0.2);
  fillRound(ctx, -4, -38, 8, 40, 3, INK);
  fillRound(ctx, -2.4, -37, 4.8, 38, 2, PLANK);
  fillRound(ctx, -17, -48, 32, 15, 4, INK);
  fillRound(ctx, -15, -46, 28, 11, 3, "#9aa3ab");
  ctx.restore();
}

/** Flames along the top of one that Ember has been at. */
function alight(ctx: Ctx, x: number, y: number, clock: number) {
  for (let i = 0; i < 4; i++) {
    const h = 20 + (lively() ? Math.sin(clock * 0.3 + i * 2) * 6 : 0);
    const fx = x - 26 + i * 18, fy = y - 60 - (i % 3) * 7;
    for (const [color, k] of [["#dc5038", 1], ["#f2a03d", 0.66], ["#ffe08a", 0.34]] as const) oval(ctx, fx, fy - (h * k) / 2, 9 * k, h * 0.75 * k, color);
  }
}

const ROOM = { left: 58, right: 60, up: 106, down: 8 };
type Copy = (x: number, y: number, what: Subject) => boolean;

/** The dens, over the hedge they are in. `copy` puts a kept picture on the screen. */
export function drawDens(ctx: Ctx, g: Game, l: Layout, clock: number, copy: Copy) {
  for (const d of g.siege!.dens) {
    const x = denX(l), y = standY(l, d.row) + 8;
    const pieces = piecesOf(g.level, d);
    const draw = (pen: Ctx) => drawDen(pen, pieces);
    if (!copy(x, y, { key: "den", room: ROOM, at: pieces, many: DEN_PIECES + 1, draw })) {
      ctx.save();
      ctx.translate(x, y);
      draw(ctx);
      ctx.restore();
    }
    if (d.hp <= 0) continue;
    if (d.burn > 0) alight(ctx, x, y, clock);
    const building = isBuilding(g, d);
    if (building) hammer(ctx, x, y, clock);
    denBar(ctx, x, y - 1, d.hp / g.level.siege!.hp, building);
  }
}

/** How a chicken who is out holds herself: head down and running, or having a go at something. */
function outPose(s: Sally, tick: number): Pose {
  const { bird: b } = s;
  const { leg } = RIGS[FLOCK[b.kind].breed];
  const base = idlePose(tick, b.id);
  if (b.act < 14 && s.doing === "out") {
    // A peck: rear back, and in with the whole of her.
    const k = Math.sin((b.act / 14) * Math.PI);
    return { ...base, bx: 9 * k, rot: 0.34 * k, hx: 2 + 15 * k, hy: -9 * k, beak: 1 - k, wing: 0.4 + k * 0.6, wingExt: 1.1, eye: "angry" };
  }
  const ph = b.age * 0.42;
  const up = Math.abs(Math.sin(ph));
  return {
    ...base, by: up * 5, rot: 0.24, hx: 7, hy: -3 + up * 2, wing: 0.5 + Math.sin(ph * 2) * 0.5, wingExt: 1.1, tail: Math.sin(ph) * 0.12, eye: s.doing === "home" ? "hurt" : "angry",
    f1x: Math.sin(ph) * leg * 0.7, f1y: Math.max(0, Math.cos(ph)) * 7, f2x: -Math.sin(ph) * leg * 0.7, f2y: Math.max(0, -Math.cos(ph)) * 7,
  };
}

/** A chicken who is out. `size` is how big she is drawn. */
export function drawOut(ctx: Ctx, g: Game, l: Layout, s: Sally, size: number, worn: Parameters<typeof drawChicken>[5], tick: number) {
  const b = s.bird;
  const def = drawnIn(g, b.kind, b.by !== g.who);
  const x = standX(l, b.col), y = standY(l, b.row) + 3;
  oval(ctx, x, y + 2, 28 * size, 8, "rgba(20,8,2,0.22)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * (s.doing === "home" ? -1 : 1), size);
  drawChicken(ctx, def, outPose(s, tick), b.hurt > 4 ? flashPalette(def) : undefined, b.rank, worn);
  ctx.restore();
  if (s.doing === "home") puffs(ctx, x + 34, y - 4, tick + b.id * 5);
  if (b.hp < b.maxHp) drawBar(ctx, x, y + 6, 46, b.hp / b.maxHp, "ours");
}

/** Dust behind somebody in a hurry. */
function puffs(ctx: Ctx, x: number, y: number, tick: number) {
  if (!lively()) return;
  for (let i = 0; i < 2; i++) {
    const u = ((tick + i * 10) % 20) / 20;
    ctx.globalAlpha = 0.6 * (1 - u);
    oval(ctx, x + u * 22, y - u * 8, 4 + u * 5, 3 + u * 4, CREAM_DEEP);
  }
  ctx.globalAlpha = 1;
}

/** The square somebody has gone from: a dashed line round it, and her footprints going. It is free to be used meanwhile. */
export function markAway(ctx: Ctx, l: Layout, { bird, from }: Pick<Sally, "from"> & { bird: Bird }) {
  const x = l.fx + from * CELL, y = l.fy + bird.row * CELL;
  ctx.strokeStyle = "rgba(255,246,227,0.85)";
  ctx.lineWidth = 3;
  ctx.setLineDash([11, 8]);
  ctx.strokeRect(x + 9, y + 9, CELL - 18, CELL - 18);
  ctx.setLineDash([]);
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const fx = x + 30 + i * 20, fy = y + 62 + (i % 2) * 13;
    for (const dy of [-7, 0, 7]) {
      ctx.moveTo(fx - 5, fy);
      ctx.lineTo(fx + 7, fy + dy);
    }
  }
  ctx.stroke();
}
