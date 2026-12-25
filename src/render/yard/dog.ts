import { DOG, cowFirst, dogReady, hasCob, herdsTo, quarry, restOf, whyNotDog, type Dog, type TrickId } from "../../game/nights/dog";
import { bendAt } from "../../game/nights/crossing";
import { isWater, lanesOf } from "../../game/core/grid";
import { isFlooded } from "../../game/core/ground";
import type { Game } from "../../game/core/types";
import { BARN, CREAM, CREAM_DEEP, INK, LEAF, STRAW } from "../../palette";
import { CELL, endOf, rowsIn, turnedTo, type Layout } from "../layout";
import { lively } from "./snow";
import { drawRipple, fillRound, oval } from "./things";

// Fern: how she looks sitting, lying down to get her breath back, running and barking, and the lights on the grass
// that say where she could be sent. She faces the hedge, and only turns round to trot home.

type Ctx = CanvasRenderingContext2D;

const COAT = "#3d2f2c";
const COAT_LIT = "#59463f";
const TONGUE = "#e58a8a";
/** Room to tap her in, round her place in front of the bales. */
export const ROOM = { left: -66, right: 10 };

export interface DogPose {
  how: "sit" | "alert" | "lie" | "run" | "bark";
  /** For everything that goes round and round: ticks, or how far she has run. */
  t: number;
  /** She has a cob in her mouth. */
  cob?: boolean;
}

/** A cob held crossways, about the middle of it. */
function cobAt(ctx: Ctx, x: number, y: number) {
  oval(ctx, x + 6, y + 7, 4, 8, LEAF, 0.25);
  oval(ctx, x, y, 5.6, 11, STRAW, 0.25);
  oval(ctx, x - 1.6, y - 2, 1.8, 6, CREAM, 0.25);
}

const leg = (ctx: Ctx, x: number, y: number, tx: number, ty: number, fill: string) => {
  ctx.strokeStyle = fill;
  ctx.lineWidth = 6.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  oval(ctx, tx + 1.5, ty - 1, 4.4, 3, CREAM);
};

/** A plume with a white tip, from where it joins her to where it is waving. */
function tail(ctx: Ctx, x: number, y: number, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  oval(ctx, -11, 0, 13, 5.6, COAT);
  oval(ctx, -21, -0.5, 6.4, 4.2, CREAM);
  ctx.restore();
}

/** Her head, with the middle of it at the origin. `open` is how wide her mouth is, and `ears` how far up they are. */
function head(ctx: Ctx, open: number, ears: number, asleep: boolean) {
  // The far ear, then the near one over the top of her head.
  for (const [x, fill] of [[1, COAT_LIT], [-7, COAT]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - 5, -6);
    ctx.quadraticCurveTo(x - 5, -18 - ears * 4, x + 1, -18 - ears * 3);
    // The tips of them fold over.
    ctx.lineTo(x + 7 - ears * 3, -12 - ears * 3);
    ctx.lineTo(x + 6, -5);
    ctx.fill();
  }
  if (open > 0) {
    ctx.fillStyle = "#7d2a22";
    ctx.beginPath();
    ctx.moveTo(5, 3);
    ctx.lineTo(20, 2);
    ctx.lineTo(17, 5 + open * 8);
    ctx.lineTo(6, 8);
    ctx.fill();
    oval(ctx, 13, 5 + open * 4, 5, 2.4, TONGUE, 0.3);
    oval(ctx, 11, 6 + open * 7, 7, 2.6, CREAM, 0.35 * open);
  }
  oval(ctx, 0, 0, 12.5, 11, COAT);
  // The blaze down her face, and her muzzle.
  oval(ctx, 7, -5.5, 6, 3.4, CREAM, 0.75);
  oval(ctx, 12.5, 2, 9, 5.4, CREAM);
  oval(ctx, 19.5, -0.5, 3.2, 2.7, INK);
  if (asleep) {
    ctx.strokeStyle = CREAM_DEEP;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(3.5, -3, 2.8, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    oval(ctx, 3.6, -3, 2.9, 3.1, CREAM);
    oval(ctx, 4.4, -2.8, 2, 2.3, INK);
  }
}

/** Her red neckerchief, below her chin. */
function scarf(ctx: Ctx, x: number, y: number, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  fillRound(ctx, -9, -3, 18, 6, 3, BARN);
  ctx.fillStyle = BARN;
  ctx.beginPath();
  ctx.moveTo(-6, 1);
  ctx.lineTo(8, 1);
  ctx.lineTo(3, 12);
  ctx.fill();
  oval(ctx, 2, 5, 1.6, 1.6, CREAM);
  ctx.restore();
}

/** Fern at the origin, feet on the ground and facing right. */
export function drawDog(ctx: Ctx, { how, t, cob }: DogPose) {
  const moves = lively();
  ctx.save();
  ctx.lineCap = "round";
  if (how === "sit" || how === "alert") {
    const up = how === "alert" ? 1 : 0;
    const wag = moves ? Math.sin(t * (up ? 0.42 : 0.1)) * (up ? 0.5 : 0.16) : 0.2;
    const breath = moves ? Math.sin(t * 0.06) * 0.8 : 0;
    tail(ctx, -13, -7, 0.35 + wag);
    // Haunch, back and chest, sloping up to her shoulders.
    ctx.fillStyle = COAT;
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.quadraticCurveTo(-22, -22, -4, -38 - breath);
    ctx.quadraticCurveTo(9, -44 - breath, 13, -28);
    ctx.lineTo(9, -2);
    ctx.fill();
    leg(ctx, 5, -20, 6, -1, COAT_LIT);
    oval(ctx, 9, -25 - breath * 0.5, 7, 13, CREAM, 0.1);
    leg(ctx, 10, -18, 12, -1, CREAM);
    oval(ctx, -9, -10, 11, 9.6, COAT_LIT);
    oval(ctx, -4, -2.4, 8, 3.2, CREAM);
    scarf(ctx, 7, -37 - breath, 0.15);
    ctx.translate(6, -50 - breath - up * 3);
    ctx.rotate(up * -0.1);
    head(ctx, up && moves ? 0.35 + Math.sin(t * 0.3) * 0.15 : up * 0.3, up, false);
  } else if (how === "lie") {
    // Flat out, chin on the ground, and blowing.
    const breath = moves ? Math.sin(t * 0.16) * 1.4 : 0;
    tail(ctx, -25, -6, 0.1);
    oval(ctx, -6, -11 - breath * 0.4, 24, 11 + breath, COAT);
    oval(ctx, 8, -7, 12, 6, CREAM);
    leg(ctx, 6, -4, 24, -1, CREAM);
    oval(ctx, -17, -8, 10, 8, COAT_LIT);
    oval(ctx, -10, -2.2, 8, 3, CREAM);
    scarf(ctx, 14, -13, 0.9);
    ctx.translate(20, -16 + breath * 0.3);
    ctx.rotate(0.1);
    head(ctx, moves ? 0.3 + Math.sin(t * 0.32) * 0.2 : 0.3, 0, true);
  } else {
    const bark = how === "bark";
    // Two barks, with her front down and her feet coming off the ground at each.
    const woof = bark ? Math.max(0, Math.sin((t / DOG.barks) * Math.PI * 4 - 0.4)) : 0;
    const g = bark ? 0 : t;
    const bound = bark ? woof * 3 : Math.abs(Math.sin(g * 0.5)) * 6;
    ctx.translate(bark ? woof * 5 : 0, -bound);
    const reach = Math.sin(g * 0.5) * 12;
    for (const [back, front, fill] of [[-reach * 0.8, reach * 0.8, COAT_LIT], [reach, -reach, COAT]] as const) {
      leg(ctx, -15, -16, -16 + (bark ? -5 : back), bark ? bound : -Math.max(0, reach) * 0.2, fill);
      leg(ctx, 13, -15, 14 + (bark ? 5 : front), bark ? bound : -Math.max(0, -reach) * 0.2, fill);
    }
    tail(ctx, -23, bark ? -27 : -23, bark ? 0.9 : 0.15 + Math.sin(g * 0.5) * 0.15);
    ctx.save();
    ctx.rotate(bark ? 0.14 : Math.sin(g * 0.5) * 0.07);
    oval(ctx, -1, -20, 25, 10.5, COAT);
    oval(ctx, 13, -16, 11, 8, CREAM);
    oval(ctx, -5, -24, 15, 5, COAT_LIT);
    ctx.restore();
    scarf(ctx, 20, -25, 0.55);
    ctx.translate(28, -32 + (bark ? 4 - woof * 7 : 0));
    ctx.rotate(bark ? -0.12 - woof * 0.22 : 0.08);
    head(ctx, bark ? woof : 0.35, bark ? 0 : -0.8, false);
    if (cob) cobAt(ctx, 16, 7);
  }
  ctx.restore();
}

/** Where she is on the stage: her feet, in the lane she is in or between two of them. At home she sits towards the front, so that the bale shows behind her. */
export function dogSpot(l: Layout, g: Game, d: Dog): { x: number; y: number } {
  const x = l.fx + d.x * CELL;
  const bend = d.x > 0 ? bendAt(g.level.terrain, d.row, d.x) : 0;
  return { x, y: l.fy + (d.at + bend) * CELL + 90 };
}

const howOf = (d: Dog, wanted: boolean): DogPose["how"] => (d.doing === "bark" ? "bark" : d.doing !== "home" ? "run" : d.rest > 0 ? "lie" : wanted ? "alert" : "sit");
/** Somebody in some lane she could be sent after. */
const anyone = (g: Game) => lanesOf(g.level).some((row) => quarry(g, row));

/** Fern in the yard, with the clock that says how long she has still to rest. `held` is when the player has her in hand. */
export function yardDog(ctx: Ctx, g: Game, l: Layout, held: boolean, hud: boolean, clock: number) {
  const d = g.dog!;
  const { x, y } = dogSpot(l, g, d);
  const ready = dogReady(g);
  const how = howOf(d, held || (ready && anyone(g)));
  const wet = d.x > 0 && (isWater(g.level, d.row) || isFlooded(g, d.row));
  if (hud && held) oval(ctx, x, y - 2, 42, 13, `rgba(255,210,74,${0.6 + (lively() ? Math.sin(clock * 0.12) * 0.2 : 0)})`);
  else if (!wet) oval(ctx, x, y, 27, 6, "rgba(20,8,2,0.24)");
  ctx.save();
  if (wet) {
    ctx.beginPath();
    ctx.rect(x - 80, y - 120, 160, 112);
    ctx.clip();
    ctx.translate(x, y + 6);
  } else ctx.translate(x, y);
  if (d.doing === "back") ctx.scale(-1, 1);
  // Running, her legs go by how far she has gone, so they stop when the yard does.
  drawDog(ctx, { how, t: how === "bark" ? DOG.barks - d.bark : how === "run" ? Math.abs(d.x + d.at) * (d.doing === "back" ? 36 : 26) : clock, cob: hasCob(d) });
  ctx.restore();
  if (wet) drawRipple(ctx, x, y - 9, 56, clock);
  if (!hud || d.doing !== "home") return;
  if (d.rest > 0) {
    // The same clock as a chicken's power has, going round as she gets her breath back.
    const cx = x + 6, cy = y - 47;
    oval(ctx, cx, cy, 13, 13, "rgba(43,26,18,0.65)");
    ctx.fillStyle = STRAW;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 9.5, -Math.PI / 2, -Math.PI / 2 + (1 - Math.min(1, d.rest / restOf(d))) * Math.PI * 2);
    ctx.fill();
  } else if (how === "alert" && !held) {
    // Somebody she could see to: a paw print over her head.
    const cy = y - 88 - (lively() ? Math.abs(Math.sin(clock * 0.09)) * 5 : 0);
    oval(ctx, x + 6, cy, 16, 16, INK);
    oval(ctx, x + 6, cy, 13, 13, STRAW);
    paw(ctx, x + 6, cy, 1, INK);
  }
}

export function paw(ctx: Ctx, x: number, y: number, z: number, fill: string) {
  oval(ctx, x, y + 3 * z, 5 * z, 4 * z, fill);
  for (const [dx, dy] of [[-6, -1], [-2.2, -5], [2.2, -5], [6, -1]]) oval(ctx, x + dx * z, y + dy * z, 1.8 * z, 2.3 * z, fill);
}

/** Whether a point is on her, while she is at home. */
export function onDog(g: Game, l: Layout, px: number, y: number): boolean {
  const d = g.dog;
  if (!d || d.doing !== "home") return false;
  const end = endOf(l, d.row);
  const x = turnedTo(end, { x: px, y }).x;
  const top = end.fy + d.row * CELL;
  return x >= l.fx + ROOM.left && x <= l.fx + ROOM.right && y >= top && y < top + CELL;
}

/** The lane under a point, from the henhouse wall to the hedge, or -1. */
export function laneAt(l: Layout, x: number, y: number): number {
  if (l.far && x < l.mid!) return laneAt(l.far, 2 * l.mid! - x, y);
  const row = Math.floor((y - l.fy) / CELL);
  return row >= l.first && row < l.first + l.rows && x >= l.fx - 106 && x <= l.fx + (l.cols + 0.6) * CELL ? row : -1;
}

/** With her in hand: every lane with somebody in it for her is lit as far as she would go, and the one pointed at more so, with a ring round whoever it would be. */
export function markDog(ctx: Ctx, g: Game, l: Layout, over: number, clock: number) {
  const from = l.fx - 106;
  for (const row of rowsIn(l)) {
    const why = whyNotDog(g, row);
    if (why && row !== over) continue;
    const y = l.fy + row * CELL;
    ctx.fillStyle = why ? "rgba(181,57,44,0.32)" : `rgba(255,232,150,${row === over ? 0.42 : 0.18 + (lively() ? Math.sin(clock * 0.1) * 0.05 : 0)})`;
    // The cow she will go as far as she has to for.
    const cow = why ? undefined : cowFirst(g, row);
    ctx.fillRect(from, y, l.fx + Math.max(DOG.reach, cow?.x ?? 0) * CELL - from, CELL);
    if (cow) {
      ctx.strokeStyle = row === over ? STRAW : "rgba(255,246,227,0.75)";
      ctx.lineWidth = row === over ? 6 : 4;
      ctx.beginPath();
      ctx.ellipse(l.fx + cow.x * CELL, y + 92, 82, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const r = why || cow ? null : quarry(g, row);
    if (!r) continue;
    const x = l.fx + r.x * CELL + 40;
    ctx.strokeStyle = row === over ? STRAW : "rgba(255,246,227,0.75)";
    ctx.lineWidth = row === over ? 6 : 4;
    ctx.beginPath();
    ctx.ellipse(x, y + bendAt(g.level.terrain, row, r.x) * CELL + 86, 50, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    const to = g.dog!.trick === "herd" ? herdsTo(g, r) : null;
    if (to !== null) arrow(ctx, x + 58, y + 50, to < row ? -1 : 1, row === over ? STRAW : CREAM);
  }
}

/** Which way she would send somebody: up a lane or down one. */
function arrow(ctx: Ctx, x: number, y: number, way: 1 | -1, fill: string) {
  for (const [grow, f] of [[4, INK], [0, fill]] as const) {
    ctx.fillStyle = ctx.strokeStyle = f;
    ctx.lineWidth = grow * 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [dx, dy] of [[-6, -18], [6, -18], [6, 2], [16, 2], [0, 20], [-16, 2], [-6, 2]]) ctx.lineTo(x + dx, y + dy * way);
    ctx.closePath();
    if (grow) ctx.stroke();
    ctx.fill();
  }
}

/** One of her tricks, in a box a hundred across. */
export function drawTrick(ctx: Ctx, trick: TrickId) {
  ctx.save();
  if (trick === "guard") fillRound(ctx, 6, 84, 88, 10, 5, "#8fb563");
  ctx.save();
  ctx.translate(trick === "guard" ? 48 : trick === "herd" ? 36 : 44, 88);
  ctx.scale(trick === "guard" ? 1.15 : 1.05, trick === "guard" ? 1.15 : 1.05);
  drawDog(ctx, trick === "guard" ? { how: "alert", t: 0 } : trick === "herd" ? { how: "bark", t: 7 } : { how: "run", t: 3, cob: true });
  ctx.restore();
  if (trick === "herd") arrow(ctx, 84, 30, -1, STRAW);
  ctx.restore();
}

/** Dragged, she is under the finger. */
export function dogInHand(ctx: Ctx, at: { x: number; y: number }, clock: number) {
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.translate(at.x, at.y + 34);
  drawDog(ctx, { how: "alert", t: clock });
  ctx.restore();
}
