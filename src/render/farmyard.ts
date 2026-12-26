import type { FlockId } from "../game/core/types";
import type { Farm } from "../game/nights/farm";
import type { KeepsakeId } from "../game/raiders/rival";
import { FLOCK } from "../game/birds/flock";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../palette";
import { REST, drawChicken, drawRosette } from "./figures/chicken";
import { drawnAt } from "./figures/chicks";
import { ENAMEL, SCARF, STILL, drawRaider } from "./figures/critters";
import { drawBale, drawCorn, oval } from "./yard/things";

// The farmyard as the farm's page shows it, with everything in it that has been built. It stands still, so it is
// painted once and again when something is built.

type Ctx = CanvasRenderingContext2D;

/** The size of the picture, in units of its own. */
export const FARM_W = 440;
export const FARM_H = 270;

const WOOD = "#80593a";
const WOOD_DARK = "#5a3421";
const SHADE = "rgba(20,8,2,0.2)";

function shape(ctx: Ctx, fill: string, points: readonly (readonly [number, number])[]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function line(ctx: Ctx, stroke: string, width: number, points: readonly (readonly [number, number])[]) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

/** A bird with her feet on `y`, looking right, or with `left` the other way. */
function bird(ctx: Ctx, kind: FlockId, x: number, y: number, z: number, left = false) {
  oval(ctx, x, y, 24 * z, 5 * z, SHADE);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(left ? -z : z, z);
  drawChicken(ctx, drawnAt(kind), { ...REST, rot: 0.05, hx: 2 });
  ctx.restore();
}

function sky(ctx: Ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 120);
  g.addColorStop(0, "#8fcdea");
  g.addColorStop(1, "#d8eef2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FARM_W, 130);
  oval(ctx, 388, 34, 17, 17, "#ffe08a");
  for (const [x, y, z] of [[70, 30, 1], [300, 24, 0.7]]) for (const [dx, dy, r] of [[-16, 3, 10], [0, 0, 14], [17, 4, 9]]) oval(
    ctx, x + dx * z, y + dy * z, r * z * 1.3, r * z * 0.75, "rgba(255,255,255,0.8)"
  );
  oval(ctx, 80, 140, 170, 48, "#8fce7d");
  oval(ctx, 340, 142, 190, 40, "#9bd488");
  ctx.fillStyle = "#7cc46c";
  ctx.fillRect(0, 118, FARM_W, FARM_H - 118);
  // The path up to the barn door, trodden bare.
  ctx.fillStyle = "#cdb07a";
  ctx.beginPath();
  ctx.moveTo(150, 168);
  ctx.quadraticCurveTo(142, 215, 176, FARM_H);
  ctx.lineTo(262, FARM_H);
  ctx.quadraticCurveTo(212, 215, 206, 168);
  ctx.fill();
  for (const [x, y] of [[24, 180], [118, 250], [300, 205], [418, 200], [60, 236], [330, 256], [404, 258], [262, 186]]) {
    line(ctx, "#5da552", 1.8, [[x - 4, y - 6], [x, y], [x + 1, y - 8]]);
    line(ctx, "#5da552", 1.8, [[x, y], [x + 5, y - 5]]);
  }
}

/** The barn, and with a hayloft the door up in its gable open and a bale on the hoist. */
function barn(ctx: Ctx, loft: boolean) {
  oval(ctx, 178, 170, 84, 9, SHADE);
  shape(ctx, BARN, [[112, 170], [112, 96], [130, 62], [178, 38], [226, 62], [244, 96], [244, 170]]);
  ctx.globalAlpha = 0.5;
  for (let x = 126; x < 244; x += 14) line(ctx, BARN_DEEP, 1.2, [[x, 170], [x, x < 178 ? 62 + (178 - x) * 0.35 : 62 + (x - 178) * 0.35]]);
  ctx.globalAlpha = 1;
  line(ctx, CREAM_DEEP, 7, [[104, 100], [126, 58], [178, 32], [230, 58], [252, 100]]);
  // The big doors.
  ctx.fillStyle = "#3f2316";
  ctx.fillRect(152, 118, 52, 52);
  for (const x of [130, 204]) {
    ctx.fillStyle = BARN_DEEP;
    ctx.fillRect(x, 118, 22, 52);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x + 1.2, 119.2, 19.6, 49.6);
    line(ctx, CREAM, 2.4, [[x + 1, 119], [x + 21, 169]]);
  }
  if (!loft) {
    ctx.fillStyle = BARN_DEEP;
    ctx.fillRect(164, 66, 28, 28);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(164, 66, 28, 28);
    return line(ctx, CREAM, 2.4, [[164, 66], [192, 94]]);
  }
  ctx.fillStyle = "#3f2316";
  ctx.fillRect(160, 62, 36, 34);
  for (const [x, y] of [[169, 96], [187, 96], [178, 82]]) drawBale(ctx, x, y, 8.5, x);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(160, 62, 36, 34);
  for (const [x, y, r] of [[92, 172, 15], [64, 176, 15], [78, 152, 15]]) {
    if (y > 160) oval(ctx, x, y, r * 1.1, 4, SHADE);
    drawBale(ctx, x, y, r, x);
  }
}

/** The corn store: a crib on legs, a cob's width taller for each step. */
function store(ctx: Ctx, n: number) {
  const h = 26 + n * 17, x = 272, w = 46, y = 160;
  oval(ctx, x + w / 2, y + 10, w * 0.7, 6, SHADE);
  for (const dx of [5, w - 5]) line(ctx, WOOD_DARK, 5, [[x + dx, y - 4], [x + dx, y + 9]]);
  ctx.fillStyle = "#4a2a1a";
  ctx.fillRect(x, y - h, w, h);
  for (let row = 0; row * 13 < h - 14; row++) for (let i = 0; i < 4; i++) drawCorn(ctx, x + 7 + i * 10.6, y - 9 - row * 13, 8, 0.25 + ((i + row) % 2) * 0.5);
  for (let dx = 0; dx <= w; dx += w / 4) line(ctx, WOOD, 3.4, [[x + dx, y], [x + dx, y - h]]);
  line(ctx, WOOD, 4, [[x - 1, y], [x + w + 1, y]]);
  shape(ctx, WOOD_DARK, [[x - 8, y - h + 2], [x + w / 2, y - h - 18], [x + w + 8, y - h + 2]]);
}

/** Water butts under the eaves, brim full. */
function butt(ctx: Ctx, n: number) {
  for (const [x, y, z] of [[254, 180, 1], [112, 186, 0.9]].slice(0, n)) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(z, z);
    oval(ctx, 0, 0, 17, 5, SHADE);
    ctx.fillStyle = WOOD;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-18, -17, -12, -34);
    ctx.lineTo(12, -34);
    ctx.quadraticCurveTo(18, -17, 12, 0);
    ctx.fill();
    for (const y of [-7, -26]) line(ctx, "#5b5f66", 3, [[-14, y], [14, y]]);
    oval(ctx, 0, -34, 12.5, 4.6, WOOD_DARK);
    oval(ctx, 0, -34, 10.4, 3.5, "#6fb8dc");
    ctx.restore();
  }
}

function trough(ctx: Ctx, n: number) {
  const w = n > 1 ? 96 : 58, mid = 310, x = mid - w / 2, y = 222;
  oval(ctx, mid, y + 3, w * 0.56, 5, SHADE);
  for (const dx of [8, w - 8]) line(ctx, WOOD_DARK, 4.5, [[x + dx - 4, y + 2], [x + dx + 4, y - 14]]);
  shape(ctx, WOOD, [[x - 5, y - 17], [x + w + 5, y - 17], [x + w - 3, y - 2], [x + 3, y - 2]]);
  oval(ctx, mid, y - 17, w / 2 + 3, 4.4, WOOD_DARK);
  oval(ctx, mid, y - 17, w / 2, 3, STRAW);
}

/** A pan over a fire, with what has popped in it. */
function pan(ctx: Ctx, n: number) {
  const x = 398, y = 258, r = n > 1 ? 23 : 17;
  oval(ctx, x, y, 24, 5, SHADE);
  for (const [dx, h, fill] of [[-8, 14, "#ee8f3b"], [8, 13, "#ee8f3b"], [0, 19, STRAW]] as const) shape(ctx, fill, [[x + dx - 7, y - 2], [x + dx, y - 2 - h], [x + dx + 7, y - 2]]);
  line(ctx, WOOD_DARK, 5, [[x - 16, y - 1], [x + 15, y + 1]]);
  line(ctx, WOOD_DARK, 5, [[x - 14, y + 2], [x + 16, y - 2]]);
  line(ctx, "#3a3d42", 4.5, [[x - r, y - 26], [x - r - 13, y - 30]]);
  const puffs = n > 1 ? [[-14, 0], [-5, -3], [5, -2], [14, 0], [-9, -8], [1, -10], [10, -8], [-2, -24], [15, -21]] : [[-9, 0], [0, -3], [9, 0], [2, -17]];
  for (const [dx, dy] of puffs) for (const [ox, oy] of [[-2.4, 0], [2.4, 0.4], [0, -2.6]]) oval(ctx, x + dx + ox, y - 29 + dy + oy, 3.6, 3.6, oy > 0 ? CREAM_DEEP : CREAM);
  ctx.fillStyle = "#3a3d42";
  ctx.beginPath();
  ctx.ellipse(x, y - 27, r, 9, 0, 0, Math.PI);
  ctx.fill();
  line(ctx, "#5b5f66", 2.6, [[x - r, y - 27], [x + r, y - 27]]);
}

/** Rosettes pegged on a line from the store to a post by the gate. */
function ribbons(ctx: Ctx, n: number) {
  line(ctx, WOOD_DARK, 4.5, [[330, 166], [330, 112]]);
  line(ctx, WOOD_DARK, 4.5, [[422, 170], [422, 112]]);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(330, 114);
  ctx.quadraticCurveTo(376, 128, 422, 114);
  ctx.stroke();
  const at = n > 1 ? [344, 360, 376, 392, 408] : [352, 376, 400];
  at.forEach((x, i) => drawRosette(ctx, x, 124 + (x === 376 ? 3 : Math.abs(x - 376) > 25 ? 0 : 2), 7.5, i % 2 ? 2 : 1));
}

/** The gate is always there. The bell is not. */
function gate(ctx: Ctx, bell: boolean) {
  for (const y of [178, 188]) line(ctx, CREAM_DEEP, 4, [[352, y], [FARM_W, y]]);
  for (const x of [356, 384, 412, 436]) line(ctx, CREAM, 6, [[x, 196], [x, 172]]);
  if (!bell) return;
  line(ctx, WOOD_DARK, 5.5, [[372, 196], [372, 140], [396, 140]]);
  line(ctx, WOOD_DARK, 3.5, [[372, 152], [384, 140]]);
  ctx.fillStyle = STRAW_DEEP;
  ctx.beginPath();
  ctx.moveTo(381, 163);
  ctx.quadraticCurveTo(385, 159, 385, 152);
  ctx.quadraticCurveTo(385, 144, 392, 144);
  ctx.quadraticCurveTo(399, 144, 399, 152);
  ctx.quadraticCurveTo(399, 159, 403, 163);
  ctx.fill();
  oval(ctx, 390, 153, 2.4, 6, "#ffe9a8");
  oval(ctx, 392, 165, 3.4, 3.4, WOOD_DARK);
}

/** The flock on its rail: six, and a seventh once there is a perch for her. Before that she is on the grass, looking up at them. */
const SITTING: readonly FlockId[] = ["henrietta", "tom", "shelly", "pepper", "clover", "goldie"];
function perch(ctx: Ctx, longer: boolean) {
  const x = 16, y = 232, by = 25, w = SITTING.length * by + (longer ? by : 0);
  oval(ctx, x + w / 2, y + 20, w * 0.52, 5, SHADE);
  for (const dx of [6, w - 6]) line(ctx, WOOD_DARK, 5, [[x + dx, y], [x + dx, y + 19]]);
  line(ctx, WOOD, 6, [[x, y], [x + w, y]]);
  [...SITTING, ...(longer ? ["duke" as const] : [])].forEach((k, i) => {
    ctx.save();
    ctx.translate(x + by * (i + 0.5), y - 2);
    const z = FLOCK[k].breed === "rooster" ? 0.3 : 0.36;
    ctx.scale(z, z);
    drawChicken(ctx, drawnAt(k), { ...REST, rot: 0.05, hx: 2 });
    ctx.restore();
  });
  if (!longer) bird(ctx, "duke", x + w + 24, y + 22, 0.36, true);
}

/** A scarecrow with nothing on it worth having but Slink's scarf. */
function scarecrow(ctx: Ctx) {
  const x = 36, y = 198;
  oval(ctx, x, y, 13, 3.6, SHADE);
  line(ctx, WOOD_DARK, 4, [[x, y], [x, y - 44]]);
  line(ctx, WOOD_DARK, 4, [[x - 19, y - 33], [x + 19, y - 36]]);
  shape(ctx, "#6d86a0", [[x - 15, y - 39], [x + 15, y - 41], [x + 10, y - 12], [x - 11, y - 11]]);
  for (const [dx, dy, r] of [[-19, -33, 1], [19, -36, -1]]) for (const a of [-3, 0, 3]) line(ctx, STRAW, 1.8, [[x + dx, y + dy], [x + dx - r * 6, y + dy + a]]);
  for (const dx of [-7, -2, 4, 8]) line(ctx, STRAW, 1.8, [[x + dx, y - 12], [x + dx * 1.2, y - 5]]);
  oval(ctx, x, y - 48, 8.4, 8.8, "#e3c78f");
  for (const dx of [-3, 3.4]) oval(ctx, x + dx, y - 49, 1.1, 1.3, WOOD_DARK);
  line(ctx, WOOD_DARK, 1.1, [[x - 3, y - 44.6], [x, y - 43.6], [x + 3.4, y - 45]]);
  oval(ctx, x, y - 55, 13, 2.8, STRAW_DEEP);
  shape(ctx, STRAW, [[x - 7, y - 55], [x - 4.6, y - 64], [x + 5, y - 63.4], [x + 7, y - 55]]);
  line(ctx, SCARF, 5, [[x - 7, y - 39.6], [x, y - 37.6], [x + 7, y - 40.4]]);
  line(ctx, SCARF, 4.4, [[x + 5, y - 38], [x + 15, y - 31], [x + 25, y - 32]]);
}

/** Slink's bucket, with something better in it than his head. */
function planter(ctx: Ctx) {
  const x = 282, y = 252;
  oval(ctx, x, y, 14, 4, SHADE);
  for (const [dx, h, fill] of [[-8, 17, "#f3b7c4"], [0, 23, STRAW], [8, 16, CREAM], [-3, 13, "#e98a5b"], [5, 12, "#f3b7c4"]] as const) {
    line(ctx, "#3f8f4f", 1.6, [[x + dx * 0.6, y - 20], [x + dx, y - 20 - h]]);
    for (let i = 0; i < 5; i++) oval(ctx, x + dx + Math.cos(i * 1.257) * 2.8, y - 20 - h + Math.sin(i * 1.257) * 2.8, 2.1, 2.1, fill);
    oval(ctx, x + dx, y - 20 - h, 1.6, 1.6, fill === STRAW ? "#b5652c" : STRAW_DEEP);
  }
  shape(ctx, ENAMEL.side, [[x - 12, y - 21], [x + 12, y - 21], [x + 8.6, y], [x - 8.6, y]]);
  line(ctx, ENAMEL.rim, 2.8, [[x - 12, y - 21], [x + 12, y - 21]]);
  oval(ctx, x - 3.6, y - 11, 2.6, 1.8, ENAMEL.dark, 0.4);
  oval(ctx, x + 4.4, y - 7, 2, 1.4, ENAMEL.dark, -0.3);
}

/** A weathervane on the ridge of the barn: a fox in a scarf, always about to be off. */
function vane(ctx: Ctx) {
  const x = 178, y = 31;
  line(ctx, WOOD_DARK, 2.4, [[x, y], [x, y - 14]]);
  line(ctx, WOOD_DARK, 1.6, [[x - 7, y - 6], [x + 7, y - 6]]);
  const gold = "#d9992b";
  oval(ctx, x - 1, y - 17, 8.4, 3, gold);
  for (const dx of [-7, 4]) line(ctx, gold, 1.8, [[x + dx, y - 16], [x + dx - 1.6, y - 10.6]]);
  for (const dx of [-4, 7]) line(ctx, gold, 1.8, [[x + dx, y - 16], [x + dx + 1.6, y - 10.6]]);
  oval(ctx, x + 12, y - 19, 6, 2.6, gold, -0.4);
  oval(ctx, x - 9.6, y - 21, 3.8, 3.2, gold);
  shape(ctx, gold, [[x - 11, y - 22.6], [x - 19, y - 19.6], [x - 10, y - 18.4]]);
  for (const dx of [-11.6, -7.6]) shape(ctx, gold, [[x + dx - 1.6, y - 22.6], [x + dx, y - 28], [x + dx + 1.8, y - 22.6]]);
  line(ctx, SCARF, 2.4, [[x - 6.6, y - 18.6], [x - 2, y - 20.4], [x + 3.4, y - 19.8]]);
}

/** Slink, who works here now, with a broom, and in no hurry. */
function sweeper(ctx: Ctx) {
  const x = 226, y = 212;
  oval(ctx, x + 30, y, 30, 4.6, SHADE);
  line(ctx, WOOD, 2.6, [[x - 1, y - 38], [x - 9, y - 6]]);
  shape(ctx, STRAW, [[x - 12, y - 8], [x - 6, y - 7], [x - 5, y + 2], [x - 17, y + 1]]);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.56, 0.56);
  drawRaider(ctx, "slink", STILL);
  ctx.restore();
}

/** `kept` is what there is to show for beating Slink, and `fox` is whether he has come to stay. */
export function drawFarm(ctx: Ctx, farm: Farm, kept: readonly KeepsakeId[] = [], fox = false) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  sky(ctx);
  if (farm.ribbons) ribbons(ctx, farm.ribbons);
  barn(ctx, !!farm.loft);
  if (kept.includes("vane")) vane(ctx);
  if (farm.store) store(ctx, farm.store);
  gate(ctx, !!farm.bell);
  if (farm.butt) butt(ctx, farm.butt);
  if (farm.trough) trough(ctx, farm.trough);
  if (farm.pan) pan(ctx, farm.pan);
  if (kept.includes("scarf")) scarecrow(ctx);
  if (kept.includes("bucket")) planter(ctx);
  if (fox) sweeper(ctx);
  perch(ctx, !!farm.perch);
  // Somebody at the trough, wherever that ends.
  bird(ctx, "puddles", 240, 238, 0.4);
}
