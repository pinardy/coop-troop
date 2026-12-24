import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { drawCorn, oval } from "../yard/things";

// Mr Pye and his cart. He is a magpie, on foot like an honest bird, with a flat cap and a waistcoat to show there is
// nothing up his wing. He faces the hedge, between the shafts, with the cart behind him.

type Ctx = CanvasRenderingContext2D;

const COAT = "#26242e";
const SHEEN = "#1f5a54";
const WING = "#2f4a66";
const WOOD = "#8a5a34";
const WOOD_DARK = "#5f3b22";
const TWEED = "#8d7a58";
const TWEED_DARK = "#6d5d42";

export interface PedlarPose {
  /** How far he has walked, for his legs and the wheel. */
  stride: number;
  /** Ticks, for whatever sways. */
  t: number;
  /** Touching his cap: he has stopped, and there is somebody to be polite to. */
  greets?: boolean;
}

function stroke(ctx: Ctx, color: string, width: number, ...points: [number, number][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

function shape(ctx: Ctx, fill: string, ...points: [number, number][]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.fill();
}

/** The cart, with its wheel on the ground at the origin: a sack, a clock, a bottle and a bale, none of them with a receipt. */
function cart(ctx: Ctx, turn: number, sway: number) {
  ctx.save();
  ctx.translate(0, sway);
  // The load, from the back.
  ctx.fillStyle = STRAW;
  ctx.fillRect(-35, -56, 25, 20);
  ctx.fillStyle = STRAW_DEEP;
  ctx.fillRect(-29, -56, 3, 20);
  ctx.fillRect(-18, -56, 3, 20);
  oval(ctx, 1, -46, 13, 15, "#c49a63");
  oval(ctx, 1, -59, 6, 3.4, "#a87d48");
  drawCorn(ctx, 1, -45, 7);
  oval(ctx, 21, -45, 9.5, 9.5, BARN);
  oval(ctx, 21, -45, 7, 7, CREAM);
  stroke(ctx, INK, 1.8, [21, -50], [21, -45], [24.5, -43]);
  // A lantern on a hook, which swings.
  stroke(ctx, WOOD_DARK, 3, [-36, -30], [-36, -72], [-46, -72]);
  ctx.save();
  ctx.translate(-46, -72);
  ctx.rotate(sway * 0.12);
  stroke(ctx, INK, 1.6, [0, 0], [0, 5]);
  oval(ctx, 0, 11, 5, 6.4, STRAW);
  oval(ctx, 0, 11, 2.4, 3.6, CREAM);
  ctx.restore();
  // The bed and the shafts, out to his wings.
  shape(ctx, WOOD, [-42, -40], [33, -40], [29, -21], [-38, -21]);
  shape(ctx, WOOD_DARK, [-40.6, -32], [31.4, -32], [31, -29], [-40, -29]);
  stroke(ctx, WOOD_DARK, 4, [28, -27], [70, -31]);
  ctx.restore();
  ctx.save();
  ctx.translate(-5, -16);
  ctx.rotate(turn);
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    stroke(ctx, WOOD, 3, [-13, 0], [13, 0]);
  }
  oval(ctx, 0, 0, 4, 4, STRAW_DEEP);
  ctx.restore();
}

/** Mr Pye himself, his feet on the ground at the origin. */
function pye(ctx: Ctx, stride: number, greets: boolean) {
  const bob = Math.abs(Math.sin(stride)) * 1.8;
  for (const [ph, color] of [[Math.PI, "#1b1a20"], [0, "#3d3a45"]] as const) {
    const s = Math.sin(stride + ph) * 6;
    const lift = Math.max(0, Math.cos(stride + ph)) * 3;
    stroke(ctx, color, 3, [0, -17], [s, -lift - 1], [s + 6, -lift - 1]);
  }
  ctx.save();
  ctx.translate(0, -bob);
  // A long tail, which he cannot do anything about.
  shape(ctx, SHEEN, [-8, -30], [-39, -17], [-36, -11], [-6, -20]);
  shape(ctx, COAT, [-8, -26], [-35, -12], [-33, -9], [-6, -20]);
  oval(ctx, 0, -29, 14, 13.5, COAT, 0.2);
  oval(ctx, 5, -26, 10, 11, CREAM, 0.25);
  // The waistcoat, one button short.
  ctx.fillStyle = BARN;
  ctx.beginPath();
  ctx.ellipse(1.5, -26.5, 12, 11.5, 0.2, -0.5, Math.PI + 0.6);
  ctx.quadraticCurveTo(-2, -30, 9.5, -33);
  ctx.fill();
  for (const [x, y] of [[8.4, -26], [8, -20.5]]) oval(ctx, x, y, 1.5, 1.5, STRAW);
  // His head, held high.
  oval(ctx, 9, -47, 11, 10.5, COAT);
  shape(ctx, "#3a3642", [17, -51], [31.5, -45.5], [17, -42]);
  oval(ctx, 13.4, -48.5, 3, 3.1, CREAM);
  oval(ctx, 14.3, -48.3, 1.5, 1.7, INK);
  // A spotted neckerchief.
  oval(ctx, 6.5, -37.5, 8.5, 3.6, STRAW, 0.15);
  shape(ctx, STRAW, [-1, -38], [-9, -33], [-6, -40]);
  for (const x of [3, 8, 12]) oval(ctx, x, -37.2, 1, 1, BARN_DEEP);
  ctx.save();
  ctx.translate(7, -56);
  ctx.rotate(greets ? -0.34 : -0.1);
  ctx.translate(0, greets ? -4 : 0);
  oval(ctx, -1, -1, 13, 5.6, TWEED);
  shape(ctx, TWEED_DARK, [3, 1], [17, 2.6], [15, 5.4], [2, 5]);
  oval(ctx, -1, -5, 2, 1.5, TWEED_DARK);
  ctx.restore();
  // The near wing: to his cap, or on the shaft.
  if (greets) stroke(ctx, WING, 7, [-4, -33], [-8, -46], [-1, -57]);
  else stroke(ctx, WING, 7.5, [-4, -34], [-9, -26], [2, -24]);
  if (greets) oval(ctx, -0.5, -57.5, 3.4, 2.6, CREAM_DEEP);
  ctx.restore();
}

/** Where his middle is from the wheel of the cart. */
const SHAFT = 62;
/** From the back of the cart to the tip of his beak, either side of the origin, which is on the ground half way between the two. */
export const PEDLAR_LONG = { back: 90, front: 66, tall: 80 };

/** Both of them. A figure is about eighty high, in the units of the yard. */
export function drawPedlar(ctx: Ctx, { stride, t, greets = false }: PedlarPose) {
  const sway = greets ? 0 : Math.sin(t * 0.3) * 1.2;
  oval(ctx, -36, 1, 46, 5, "rgba(20,8,2,0.22)");
  oval(ctx, 32, 1, 20, 4, "rgba(20,8,2,0.22)");
  ctx.save();
  ctx.translate(-34, 0);
  cart(ctx, stride * 0.55, sway);
  ctx.translate(SHAFT, 0);
  pye(ctx, stride, greets);
  ctx.restore();
}

/** He and the cart in a square a hundred on a side, for a picture of him. */
export function pedlarPicture(ctx: Ctx) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.save();
  ctx.translate(56, 88);
  ctx.scale(0.64, 0.64);
  drawPedlar(ctx, { stride: 0.4, t: 0, greets: true });
  ctx.restore();
}
/** And only his face. */
export function pedlarFace(ctx: Ctx) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.save();
  ctx.translate(26, 166);
  ctx.scale(2.35, 2.35);
  pye(ctx, 0.4, true);
  ctx.restore();
}
