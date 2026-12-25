import type { Game } from "../../game/core/types";
import { COLS, HZ, fogFrom } from "../../game/core/grid";
import { isCold } from "../../game/nights/cold";
import { COW, COW_WARNING, FLANK, PONDERS, STEP_OVER, cowLane, type Cow } from "../../game/nights/cow";
import { BACK, SETTLES, STOOPS, bigOne, owlOf, owlRoom, tooNear, type Owl } from "../../game/nights/owl";
import { BARN, CREAM, INK, STRAW } from "../../palette";
import { drawCow, drawCowFace, drawOwl, drawOwlFace, drawPost } from "../figures/visitors";
import { BAR_H, CELL, standX, standY, type Layout } from "../layout";
import { fontOf, text } from "../text";
import { lively } from "./snow";
import { fillRound, oval } from "./things";

// Whoever has dropped by, in the yard: Gladys in her lane, with a sign beforehand of which it will be and an arrow for where
// she is off to next, and Mrs Tidmarsh on her post or after her supper, with the squares marked that she wants kept free.
// Where nothing is to move that need not, they still go where they go, but do not fidget.

type Ctx = CanvasRenderingContext2D;

const MEADOW = "#3f6b3a";
/** How big each is drawn. */
const COW_BIG = 1;
const OWL_BIG = 1.12;
/** How high the top of the post is, and how high she flies over the grass. */
const TOP = 56;
const ALOFT = 46;
/** Walked, in squares, to a turn of her legs. */
const PACE = 7.5;

const eased = (u: number) => u * u * (3 - 2 * u);
const still = (clock: number) => (lively() ? clock : 40);

/** How far her head is down: it goes down as she stops, comes up when she has made up her mind to go, and stays down over a cob. */
function headDown(c: Cow): number {
  if (c.at !== "grazing") return 0;
  if (c.bite) return 1;
  const settle = Math.min(1, c.t / 40), leaves = Math.min(1, Math.max(0, (c.stay - PONDERS) / 30));
  return eased(Math.min(settle, leaves));
}

/** Where her feet are on the stage. */
function cowSpot(l: Layout, c: Cow): { x: number; y: number } {
  const u = c.at === "over" ? eased(Math.min(1, c.t / STEP_OVER)) : 1;
  return { x: l.fx + c.x * CELL, y: standY(l, c.from) + (standY(l, c.row) - standY(l, c.from)) * u + 3 };
}

/** What lies on the grass, under everybody: the lane she is coming in by, or the squares the owl wants to herself. `held` is a chicken in hand. */
export function drawVisitorUnder(ctx: Ctx, g: Game, l: Layout, clock: number, held: boolean) {
  const v = g.visitor!;
  if (v.id === "cow") {
    if (v.at === "coming") comingLane(ctx, l, v, clock);
  } else if (g.status === "playing" && (held || v.at === "away") && !inFog(g, v)) wanted(ctx, g, l, v, held);
}

/** Her post is out in the fog, or right at the edge of it, so she and her squares are drawn over it, or there would be no telling. */
const inFog = (g: Game, o: Owl) => o.col + 2 > fogFrom(g.level);

/** A row of hoof prints in from the hedge, down the lane it will be. */
function comingLane(ctx: Ctx, l: Layout, c: Cow, clock: number) {
  const y = l.fy + c.row * CELL;
  const glow = 0.2 + (lively() ? Math.sin(clock * 0.14) * 0.07 : 0);
  const shade = ctx.createLinearGradient(l.fx + 4.4 * CELL, 0, l.fx + COLS * CELL, 0);
  shade.addColorStop(0, "rgba(255,246,227,0)");
  shade.addColorStop(1, `rgba(255,246,227,${glow + 0.16})`);
  ctx.fillStyle = shade;
  ctx.fillRect(l.fx + 4.4 * CELL, y + 3, (COLS - 4.4) * CELL, CELL - 6);
  const shown = Math.min(8, Math.floor((c.t / (COW_WARNING * HZ)) * 10));
  for (let i = 0; i < (lively() ? shown : 8); i++) {
    const x = l.fx + (8.7 - i * 0.42) * CELL, py = y + (i % 2 ? 66 : 82);
    for (const dy of [-4, 4]) oval(ctx, x, py + dy, 8, 3.4, "rgba(43,26,18,0.42)", dy * -0.05);
  }
}

/** The post's square and the four beside it: a dashed edge round them all, and a cross on whatever is standing in the way. */
function wanted(ctx: Ctx, g: Game, l: Layout, o: Owl, held: boolean) {
  const room = owlRoom(o).filter(([row]) => row >= 0 && row < l.rows);
  const near = tooNear(g, o);
  const has = (row: number, col: number) => room.some(([r, c]) => r === row && c === col);
  ctx.save();
  ctx.fillStyle = held ? "rgba(255,246,227,0.2)" : "rgba(255,246,227,0.09)";
  for (const [row, col] of room) ctx.fillRect(l.fx + col * CELL, l.fy + row * CELL, CELL, CELL);
  ctx.strokeStyle = held ? CREAM : "rgba(255,246,227,0.72)";
  ctx.lineWidth = held ? 4 : 3;
  ctx.setLineDash([11, 9]);
  ctx.beginPath();
  // Only the outside of it, so that it reads as one patch.
  for (const [row, col] of room) {
    const x = l.fx + col * CELL, y = l.fy + row * CELL;
    if (!has(row - 1, col)) { ctx.moveTo(x, y + 2); ctx.lineTo(x + CELL, y + 2); }
    if (!has(row + 1, col)) { ctx.moveTo(x, y + CELL - 2); ctx.lineTo(x + CELL, y + CELL - 2); }
    if (!has(row, col - 1)) { ctx.moveTo(x + 2, y); ctx.lineTo(x + 2, y + CELL); }
    if (!has(row, col + 1)) { ctx.moveTo(x + CELL - 2, y); ctx.lineTo(x + CELL - 2, y + CELL); }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  for (const { row, col } of near) {
    const x = l.fx + col * CELL, y = l.fy + row * CELL;
    ctx.fillStyle = "rgba(181,57,44,0.3)";
    ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    ctx.strokeStyle = BARN;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x + 84 - 7, y + 17 - 7 * s);
      ctx.lineTo(x + 84 + 7, y + 17 + 7 * s);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Whatever of them is standing in a lane. The owl's post is behind whoever is on its square, and the cow is in front of the chickens. */
export function drawVisitorPost(ctx: Ctx, g: Game, l: Layout, row: number, clock: number) {
  const o = owlOf(g);
  if (o && o.row === row && !inFog(g, o)) post(ctx, l, o, clock);
}

function post(ctx: Ctx, l: Layout, o: Owl, clock: number) {
  const x = standX(l, o.col), y = standY(l, o.row) - 4;
  oval(ctx, x, y + 1, 17, 5, "rgba(20,8,2,0.24)");
  ctx.save();
  ctx.translate(x, y);
  drawPost(ctx);
  if (o.at === "up") {
    ctx.translate(1.5, -TOP);
    ctx.scale(OWL_BIG, OWL_BIG);
    drawOwl(ctx, { t: still(clock) });
  }
  ctx.restore();
}

export function drawVisitorLane(ctx: Ctx, g: Game, l: Layout, row: number, clock: number) {
  const c = g.visitor;
  if (c?.id !== "cow" || c.at === "away" || c.at === "coming" || cowLane(c) !== row) return;
  const { x, y } = cowSpot(l, c);
  oval(ctx, x, y + 1, FLANK * CELL, 9, "rgba(20,8,2,0.25)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(c.way * COW_BIG, COW_BIG);
  const walks = c.at === "over" || c.goes;
  drawCow(ctx, { stride: c.at === "over" ? c.t * 0.12 : c.x * PACE, walks, t: still(clock), graze: walks ? 0 : headDown(c), scarf: isCold(g.level) });
  ctx.restore();
}

/** Over the fog and everybody's heads: the owl on the wing, and what either of them has in mind. */
export function drawVisitorOver(ctx: Ctx, g: Game, l: Layout, clock: number, hud: boolean, held: boolean) {
  const v = g.visitor!;
  if (v.id === "owl") {
    if (inFog(g, v)) {
      if (hud && g.status === "playing" && (held || v.at === "away")) wanted(ctx, g, l, v, held);
      post(ctx, l, v, clock);
    }
    owlFlying(ctx, l, v, clock);
    if (hud && v.at === "away" && g.status === "playing") owlMind(ctx, g, l, v);
    return;
  }
  if (!hud || g.status !== "playing") return;
  if (v.at === "coming") {
    // Her face at the gap in the hedge she will come through.
    const x = l.fx + (COLS - 0.12) * CELL, y = l.fy + (v.row + 0.45) * CELL - (lively() ? Math.abs(Math.sin(clock * 0.09)) * 5 : 0);
    bubble(ctx, x, y, 27);
    drawCowFace(ctx, x, y + 1, 20);
  } else if (v.at === "grazing" && v.stay <= PONDERS && !v.bite) {
    // In the top lane it is over her back, since there is no room above.
    const { x, y } = cowSpot(l, v), up = Math.max(y - 112, l.fy + 18);
    bubble(ctx, x - 8, up, 19);
    arrow(ctx, x - 8, up, v.next);
  }
}

function bubble(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r + 3, r + 3, INK);
  oval(ctx, x, y, r, r, CREAM);
}

/** Up a lane, down one, or out to the hedge. */
function arrow(ctx: Ctx, x: number, y: number, way: 1 | -1 | 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(way === 0 ? 0 : (way * Math.PI) / 2);
  ctx.fillStyle = MEADOW;
  ctx.beginPath();
  for (const [px, py] of [[-12, -4.5], [1, -4.5], [1, -11], [13, 0], [1, 11], [1, 4.5], [-12, 4.5]]) ctx.lineTo(px, py);
  ctx.fill();
  ctx.restore();
}

/** On her way down to the post, after somebody, or on the way back with it. */
function owlFlying(ctx: Ctx, l: Layout, o: Owl, clock: number) {
  if (o.at === "away" || o.at === "up") return;
  const px = standX(l, o.col), py = standY(l, o.row) - 4 - TOP;
  const tx = l.fx + (o.x + 0.35) * CELL, ty = l.fy + (o.y + 0.5) * CELL + 6;
  const [from, to, all] = o.at === "in" ? [[l.sw + 60, py - 150], [px, py], SETTLES] as const : o.at === "stoop" ? [[px, py], [tx, ty], STOOPS] as const : [[tx, ty], [px, py], BACK] as const;
  const u = eased(Math.min(1, o.t / all));
  // With something in her feet she goes round by the hedge, and comes back without it.
  const off = o.at === "back" && o.prey ? Math.sin(u * Math.PI) : 0;
  const x = from[0] + (to[0] - from[0]) * u + off * 260, y = from[1] + (to[1] - from[1]) * u - Math.sin(u * Math.PI) * (o.at === "in" ? 0 : ALOFT) - off * 130;
  const way = o.at === "in" ? -1 : o.at === "stoop" ? (tx < px ? -1 : 1) : off && u < 0.5 ? 1 : to[0] < x ? -1 : 1;
  if (o.at !== "in") oval(ctx, x, Math.max(y + 30, py + TOP), 24, 5, "rgba(20,8,2,0.14)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way * OWL_BIG, OWL_BIG);
  const holds = o.at === "back" && o.prey > 0 && u < 0.62;
  if (holds) sack(ctx);
  drawOwl(ctx, { t: lively() ? clock : 12, flies: true, holds });
  ctx.restore();
}

/** Whoever it was, from a long way off: a dangling bundle with a tail. */
function sack(ctx: Ctx) {
  oval(ctx, 5, 9, 15, 10, "#a8552b", 0.25);
  oval(ctx, 17, 14, 7, 6, "#a8552b");
  oval(ctx, 21, 17, 3.4, 2.4, CREAM, 0.4);
  oval(ctx, -13, 13, 11, 4.6, "#a8552b", 0.7);
  oval(ctx, -20, 19, 5, 3.4, CREAM, 0.7);
  for (const x of [0, 9]) oval(ctx, x, 19, 2.6, 6, INK);
}

/** Over her empty post: her face, with a bar across it while something is keeping her away, or a ring that closes as she makes up her mind. */
function owlMind(ctx: Ctx, g: Game, l: Layout, o: Owl) {
  const x = standX(l, o.col) + 1, y = standY(l, o.row) - 4 - TOP - 24;
  const shy = tooNear(g, o).length > 0 || bigOne(g);
  bubble(ctx, x, y, 21);
  ctx.globalAlpha = shy ? 0.55 : 1;
  drawOwlFace(ctx, x, y + 1, 15);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (shy) {
    ctx.strokeStyle = BARN;
    ctx.arc(x, y, 18.5, 0, Math.PI * 2);
    ctx.moveTo(x - 13, y - 13);
    ctx.lineTo(x + 13, y + 13);
  } else {
    ctx.strokeStyle = STRAW;
    ctx.arc(x, y, 18.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, o.t / (o.wants * HZ)));
  }
  ctx.stroke();
}

/** The sign that says she is coming, in the strip under the tray after whatever else is there. Returns where it ends. */
export function drawVisitorSign(ctx: Ctx, g: Game, l: Layout, clock: number, from: number): number {
  const c = g.visitor;
  if (c?.id !== "cow" || c.at !== "coming" || g.status !== "playing") return from;
  const y = Math.min(BAR_H + 30, l.fy - 6), x = Math.max(6, l.fx - 140, from && from + 8);
  ctx.font = fontOf(600, 22);
  const w = ctx.measureText(`${COW} in 8`).width + 50;
  fillRound(ctx, x, y - 23, w, 32, 16, !lively() || clock % 40 < 24 ? MEADOW : "rgba(43,26,18,0.82)");
  drawCowFace(ctx, x + 20, y - 7, 11);
  text(ctx, `${COW} in ${Math.max(1, Math.ceil(COW_WARNING - c.t / HZ))}`, x + 38, y, 22, CREAM, "left", 600, 0);
  return x + w;
}
