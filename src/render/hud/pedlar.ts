import type { FlockId, Game, RaiderId } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { ROWS } from "../../game/core/grid";
import { stillStruck, type BargainId } from "../../game/nights/pedlar";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { REST, drawChicken, drawRosette, rigOf } from "../figures/chicken";
import { drawnAt } from "../figures/chicks";
import { SIZE, STILL, drawRaider } from "../figures/critters";
import { pedlarPicture } from "../figures/pedlar";
import { drawMark } from "../figures/marks";
import { CELL, type Layout } from "../layout";
import { drawBale, drawCorn, drawGoldCob, fillRound, oval } from "../yard/things";
import { drawBoon } from "./boons";
import { Kept } from "./tray";

// A small picture for each side of each of the pedlar's bargains, for the sheet they are offered on, and a row of those
// still counting for something under the yard, where the endless night has its boons.

type Ctx = CanvasRenderingContext2D;
type Draw = (ctx: Ctx) => void;

function stroke(ctx: Ctx, color: string, width: number, ...points: [number, number][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

/** Struck through: there is none of it. */
function none(ctx: Ctx) {
  for (const [color, wide] of [[CREAM, 17], [BARN, 9]] as const) stroke(ctx, color, wide, [16, 84], [84, 16]);
}

/** Him, turned away. */
export function drawTurned(ctx: Ctx) {
  pedlarPicture(ctx);
  none(ctx);
}

/** A raider whole, its nose at a place. */
function raider(ctx: Ctx, kind: RaiderId, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / SIZE[kind].z, size / SIZE[kind].z);
  drawRaider(ctx, kind, STILL);
  ctx.restore();
}
const crowd: Draw = (ctx) => {
  raider(ctx, "fox", 30, 62, 1.35);
  raider(ctx, "fox", 8, 92, 1.7);
};

/** A chicken's face, with grass behind it: a white one would not show up on a card. */
function drawFace(ctx: Ctx, kind: FlockId, eye?: "closed") {
  oval(ctx, 50, 50, 47, 47, "#7da25a");
  const { hipY, bodyUp, headX, headUp } = rigOf(FLOCK[kind]);
  ctx.save();
  ctx.translate(50 - (headX + 3) * 1.7, 56 + (hipY + bodyUp + headUp - 3) * 1.7);
  ctx.scale(1.7, 1.7);
  drawChicken(ctx, drawnAt(kind), { ...REST, ...(eye && { eye }) });
  ctx.restore();
}

const card = (ctx: Ctx, x: number, y: number, tilt: number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  fillRound(ctx, -18, -26, 36, 52, 7, INK);
  fillRound(ctx, -15, -23, 30, 46, 5, CREAM);
  drawCorn(ctx, 0, 13, 6);
  oval(ctx, 0, -7, 9, 9, STRAW);
  ctx.restore();
};

const clock: Draw = (ctx) => {
  for (const x of [30, 70]) oval(ctx, x, 24, 14, 11, STRAW_DEEP, x < 50 ? -0.6 : 0.6);
  for (const x of [32, 68]) stroke(ctx, BARN_DEEP, 7, [50 + (x - 50) * 0.8, 78], [x, 92]);
  oval(ctx, 50, 56, 35, 35, BARN);
  oval(ctx, 50, 56, 27, 27, CREAM);
  stroke(ctx, INK, 6, [50, 38], [50, 57], [63, 64]);
};
/** Corn out of the sky. */
const rain: Draw = (ctx) => {
  oval(ctx, 32, 30, 22, 15, "#a9c4d6");
  oval(ctx, 60, 24, 26, 19, "#a9c4d6");
  oval(ctx, 76, 34, 18, 12, "#a9c4d6");
  drawCorn(ctx, 32, 68, 15);
  drawCorn(ctx, 66, 76, 15);
};
/** A price on a string. */
const tag: Draw = (ctx) => {
  stroke(ctx, INK, 4, [26, 26], [12, 8]);
  ctx.save();
  ctx.translate(54, 54);
  ctx.rotate(0.6);
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  for (const [x, y] of [[-44, 0], [-26, -24], [40, -24], [40, 24], [-26, 24]]) ctx.lineTo(x, y);
  ctx.fill();
  oval(ctx, -27, 0, 5, 5, INK);
  // It has gone up.
  stroke(ctx, BARN_DEEP, 8, [8, 13], [8, -12]);
  stroke(ctx, BARN_DEEP, 8, [-4, -1], [8, -13], [20, -1]);
  ctx.restore();
};
const cup: Draw = (ctx) => {
  ctx.strokeStyle = "#8f9aa5";
  ctx.lineWidth = 5;
  for (const x of [34, 54]) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.quadraticCurveTo(x - 10, 24, x, 17);
    ctx.quadraticCurveTo(x + 9, 11, x, 4);
    ctx.stroke();
  }
  ctx.strokeStyle = LEAF;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(74, 58, 13, -1.3, 1.6);
  ctx.stroke();
  ctx.fillStyle = LEAF;
  ctx.beginPath();
  ctx.moveTo(16, 42);
  ctx.lineTo(76, 42);
  ctx.quadraticCurveTo(76, 84, 46, 84);
  ctx.quadraticCurveTo(16, 84, 16, 42);
  ctx.fill();
  oval(ctx, 46, 43, 30, 7, CREAM_DEEP);
  oval(ctx, 46, 44, 25, 5, "#7a4326");
  oval(ctx, 46, 89, 38, 6, CREAM_DEEP);
};
const bottle: Draw = (ctx) => {
  ctx.fillStyle = "#4b7f94";
  ctx.beginPath();
  ctx.moveTo(41, 20);
  ctx.lineTo(41, 34);
  ctx.quadraticCurveTo(24, 40, 24, 56);
  ctx.lineTo(24, 88);
  ctx.quadraticCurveTo(24, 95, 32, 95);
  ctx.lineTo(68, 95);
  ctx.quadraticCurveTo(76, 95, 76, 88);
  ctx.lineTo(76, 56);
  ctx.quadraticCurveTo(76, 40, 59, 34);
  ctx.lineTo(59, 20);
  ctx.fill();
  fillRound(ctx, 39, 6, 22, 17, 4, "#a87d48");
  fillRound(ctx, 28, 54, 44, 30, 4, CREAM);
  // A chicken's arm, or as near as he could draw one.
  stroke(ctx, BARN, 7, [37, 76], [47, 76], [62, 69]);
  stroke(ctx, BARN, 7, [50, 73], [52, 62]);
};
const sleepy: Draw = (ctx) => {
  drawFace(ctx, "goldie", "closed");
  stroke(ctx, INK, 5, [80, 6], [95, 6], [80, 23], [95, 23]);
};
const boon = (id: "sack" | "bale"): Draw => (ctx) => drawBoon(ctx, id);

/** What is to be had, and what it costs, as pictures. Who it is that goes home with him is only known in the yard. */
const PICTURES: Record<BargainId, readonly [gets: Draw, costs: Draw]> = {
  sack: [boon("sack"), crowd],
  pawn: [boon("sack"), (ctx) => { drawBale(ctx, 50, 88, 38, -0.25); none(ctx); }],
  fresh: [(ctx) => { card(ctx, 26, 54, -0.25); card(ctx, 74, 54, 0.25); card(ctx, 50, 48, 0); }, (ctx) => { rain(ctx); none(ctx); }],
  brisk: [clock, (ctx) => { drawCorn(ctx, 50, 50, 36); none(ctx); }],
  straw: [boon("bale"), (ctx) => drawFace(ctx, "goldie")],
  cob: [(ctx) => drawGoldCob(ctx, 50, 50, 36, 0), (ctx) => { raider(ctx, "fox", 6, 92, 1.95); drawMark(ctx, "quick", 74, 24, 19); }],
  ribbon: [(ctx) => drawRosette(ctx, 50, 42, 34, 1), tag],
  thin: [(ctx) => raider(ctx, "fox", 14, 84, 1.7), crowd],
  tea: [cup, sleepy],
  tonic: [bottle, (ctx) => drawCorn(ctx, 50, 50, 36)],
};

/** One side of a bargain in a square a hundred on a side, from its top left corner. `who` is whoever would go home, where somebody would. */
export function drawBargain(ctx: Ctx, id: BargainId, side: "gets" | "costs", who?: FlockId) {
  ctx.lineCap = ctx.lineJoin = "round";
  if (id === "straw" && side === "costs" && who) return drawFace(ctx, who);
  PICTURES[id][side === "gets" ? 0 : 1](ctx);
}

/** Which side of one there is more to be reminded of, once it is struck. */
const SIGN: Partial<Record<BargainId, "costs">> = { sack: "costs", fresh: "costs", cob: "costs", ribbon: "costs", thin: "costs" };
export const drawStruck = (ctx: Ctx, id: BargainId) => drawBargain(ctx, id, SIGN[id] ?? "gets");

const SIDE = 34;
const STEP = SIDE + 7;

/** Those struck that still count, in a row under the grass on the left. It is painted when one comes or goes, and copied after that. */
export class BargainRow {
  private picture = new Kept();

  show(ctx: Ctx, g: Game, l: Layout, k: number) {
    const all = stillStruck(g);
    if (!all.length) return;
    if (this.picture.stale(all.map((s) => s.id).join(), l, k)) {
      this.picture.wipe((all.length * STEP + 4) * k, (SIDE + 4) * k, k);
      const { pen } = this.picture;
      all.forEach(({ id }, i) => {
        pen.setTransform(k, 0, 0, k, (i * STEP + 2) * k, 2 * k);
        oval(pen, SIDE / 2, SIDE / 2, SIDE / 2, SIDE / 2, CREAM_DEEP);
        pen.save();
        pen.beginPath();
        pen.arc(SIDE / 2, SIDE / 2, SIDE / 2, 0, Math.PI * 2);
        pen.clip();
        pen.translate(SIDE * 0.14, SIDE * 0.14);
        pen.scale((SIDE * 0.72) / 100, (SIDE * 0.72) / 100);
        drawStruck(pen, id);
        pen.restore();
      });
    }
    this.picture.show(ctx, Math.round(l.fx * k), Math.round(Math.min(l.sh - SIDE - 3, l.fy + ROWS * CELL + 1) * k));
  }
}
