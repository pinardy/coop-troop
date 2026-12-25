import { CREAM, INK, STRAW } from "../../palette";
import { oval } from "../yard/things";
import type { RaiderPose } from "./critters";
import { legs, plaster, tri } from "./limbs";

// Who comes in the heat: the lizard, the goat, and Percival the peacock. Drawn as the rest are in critters.ts, facing
// right with their feet on the line, and turned round there.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const lungeOf = (p: RaiderPose) => (p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0);

/** A line through some points, bent round the middle ones. */
function bent(ctx: Ctx, stroke: string, w: number, from: readonly [number, number], by: readonly [number, number], to: readonly [number, number]) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.quadraticCurveTo(...by, ...to);
  ctx.stroke();
}

// ---- The lizard ----

const SCALE = "#5fae3c", SCALE_DARK = "#356f2a", SCALE_PALE = "#d9e58a", STRIPE = "#f0c24f";

/** The end of a lizard, by itself: a green taper with a kink in it. Its thick end is at the origin, and it lies off to the left. */
export function lizardTail(ctx: Ctx, wag: number, c: Tint = (hex) => hex) {
  for (const [fill, w] of [[SCALE_DARK, 1], [SCALE, 0.72]] as const) {
    ctx.fillStyle = c(fill);
    ctx.beginPath();
    ctx.moveTo(0, -2.9 * w);
    ctx.quadraticCurveTo(-9, -4 * w - wag * 3, -21, -1 - wag * 5);
    ctx.quadraticCurveTo(-9, 2.6 * w - wag * 2, 0, 2.6 * w);
    ctx.closePath();
    ctx.fill();
  }
  for (const x of [-4, -8, -12]) oval(ctx, x, -0.7 - wag * (-x / 6), 0.9, 1.9 + x * 0.06, c(STRIPE), 0.2);
}

/** One leg, out to the side and bent, with toes on the end. */
function crawl(ctx: Ctx, c: Tint, x: number, phase: number, fill: string) {
  const swing = Math.sin(phase) * 3.4, lift = Math.max(0, Math.cos(phase)) * 2;
  ctx.strokeStyle = c(fill);
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x, -5);
  ctx.lineTo(x - 2.6 + swing * 0.5, -3.4 - lift);
  ctx.lineTo(x + swing, -0.8 - lift);
  ctx.stroke();
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const [dx, dy] of [[3.4, 0.4], [3, -1], [1, 0.8]]) {
    ctx.moveTo(x + swing, -0.8 - lift);
    ctx.lineTo(x + swing + dx, -0.6 - lift + dy);
  }
  ctx.stroke();
}

/** A lizard: long, low and green, with a gold stripe down it. It goes along in wriggles, and with its tail off it stops short. */
export function lizard(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = lungeOf(p);
  const wag = Math.sin(p.stride * 0.9);
  for (const [x, ph] of [[-7, Math.PI], [9, 0]]) crawl(ctx, c, x + 1.8, p.stride + ph + 1.5, SCALE_DARK);
  if (p.tailless) {
    // Only a stump, and a clean one.
    oval(ctx, -12.4, -6.4, 2.6, 2.4, c(SCALE_DARK));
    oval(ctx, -14, -6.4, 1.3, 1.7, c("#f3b9a6"));
  } else {
    ctx.save();
    ctx.translate(-10, -6.2);
    lizardTail(ctx, wag * 0.6 + 0.2, c);
    ctx.restore();
  }
  ctx.fillStyle = c(SCALE);
  ctx.beginPath();
  ctx.moveTo(-13, -6);
  ctx.quadraticCurveTo(-9, -11 - wag * 0.5, 0, -10.4 + wag * 0.6);
  ctx.quadraticCurveTo(8, -10.6, 13, -10.6);
  ctx.lineTo(13, -4.6);
  ctx.quadraticCurveTo(2, -1.4, -9, -3.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 1, -3.8, 10, 1.7, c(SCALE_PALE));
  bent(ctx, c(STRIPE), 1.5, [-12, -7.4], [-2, -9.4 + wag * 0.6], [12, -8.6]);
  for (const [x, y] of [[-8, -9], [-4, -9.8], [0.4, -9.8], [4.8, -10.2], [9, -10.4]]) oval(ctx, x, y + wag * 0.3, 1.2, 0.8, c(SCALE_DARK));
  for (const [x, ph] of [[-7, 0], [9, Math.PI]]) crawl(ctx, c, x, p.stride + ph + 1.5, "#478f30");
  // Its head is up, to see how much further the sun goes.
  ctx.save();
  ctx.translate(12.6 + lunge * 3, -9.4 + lunge * 1.6);
  ctx.rotate(-0.16 + lunge * 0.3);
  if (lunge > 0.2) tri(ctx, c("#d8566a"), 2, 0.8, 11, 0.6, 3, 2 + lunge * 3);
  else if (p.tick % 74 < 14) {
    ctx.strokeStyle = c("#d8566a");
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(11, 0.4);
    ctx.lineTo(15.4, 0.2);
    ctx.lineTo(17.2, -1);
    ctx.moveTo(15.4, 0.2);
    ctx.lineTo(17.2, 1.2);
    ctx.stroke();
  }
  ctx.fillStyle = c(SCALE);
  ctx.beginPath();
  ctx.moveTo(-3, -3);
  ctx.quadraticCurveTo(3.4, -6.6, 8.6, -2.6);
  ctx.quadraticCurveTo(12.8, -1.4, 12.2, 0.6);
  ctx.quadraticCurveTo(6, 2.6, -2.6, 3.4);
  ctx.closePath();
  ctx.fill();
  tri(ctx, c(SCALE_PALE), -1, 3.1, 11.8, 1, 3, 1.2);
  oval(ctx, 4.2, -3, 2.5, 2.3, c(STRIPE));
  oval(ctx, 4.7, -3, 0.9, 1.8, INK);
  oval(ctx, 10.9, -0.9, 0.5, 0.4, INK);
  ctx.restore();
}

// ---- The goat ----

const FLEECE = "#ece3d2", FLEECE_DARK = "#c6b79d", HORN = "#8f7a5c", HORN_PALE = "#b8a27e", HOOF = "#4a3b30", FACE = "#5d4a3d";

/** A curved horn, sweeping back off its forehead. */
function horn(ctx: Ctx, c: Tint, x: number, fill: string) {
  ctx.fillStyle = c(fill);
  ctx.beginPath();
  ctx.moveTo(x - 1.6, -4.6);
  ctx.quadraticCurveTo(x - 3, -13.4, x - 11.6, -13.8);
  ctx.quadraticCurveTo(x - 6, -10.4, x + 2.4, -4);
  ctx.closePath();
  ctx.fill();
}

/** A goat: a barrel in a shaggy coat, two great horns and a beard. Its head goes right down before it goes for somebody. */
export function goat(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = lungeOf(p);
  const t = p.windup ?? 0;
  const run = Math.sin(p.stride);
  const down = Math.min(1, t * 2.6), go = t >= 1 ? 1 : 0;
  const daze = p.reel ? Math.sin(p.tick * 0.14) : 0;
  legs(ctx, go ? [-12, 11] : [-9, 7], -9, 9.4, t > 0 && !go ? 0.9 : p.stride, c(FACE), c(HOOF), 2.8);
  if (t > 0 && !go) {
    // One hoof rakes the grass.
    const s = (p.tick % 22) / 22;
    bent(ctx, c(FACE), 2.8, [8, -9], [13, -6], [13.6 - s * 9, -0.8 - Math.sin(s * Math.PI) * 1.4]);
  }
  ctx.save();
  ctx.translate(-down * 1.6 + go * 2.4, run * 0.4 + down * 0.8);
  // A tuft of a tail, which goes up.
  tri(ctx, c(FLEECE_DARK), -12, -18, -18.4, -22 - run - down * 2.6, -10.4, -21.4);
  oval(ctx, -1, -15.4, 13, 7, c(FLEECE));
  // The coat hangs down in points.
  ctx.fillStyle = c(FLEECE);
  ctx.beginPath();
  ctx.moveTo(-13, -15);
  for (let i = 0; i < 7; i++) {
    const x = -12 + i * 3.7;
    ctx.lineTo(x + 0.6, -6.4 + (i % 2) * 1.6 + Math.sin(p.stride + i) * 0.5);
    ctx.lineTo(x + 3.2, -9.6);
  }
  ctx.lineTo(12, -15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(FLEECE_DARK);
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [x, y] of [[-9, -17], [-4, -13.6], [0.6, -18], [4.6, -13.8], [-7.6, -11.4], [1.4, -11]]) {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 0.4, y + 2.4, x + 2.6, y + 2.6);
  }
  ctx.stroke();
  // Its neck and its head, up and looking down its nose, or down between its knees.
  const hx = 13.4 + lunge * 3 + down * 2.6, hy = -23.6 + lunge * 3 + down * 11;
  ctx.strokeStyle = c(FLEECE);
  ctx.lineWidth = 7.6;
  ctx.beginPath();
  ctx.moveTo(7, -17);
  ctx.lineTo(hx - 2.4, hy + 1.4);
  ctx.stroke();
  ctx.translate(hx, hy);
  ctx.rotate(0.2 + down * 0.86 + lunge * 0.24 + daze * 0.16);
  horn(ctx, c, 1.8, HORN);
  // An ear, out sideways.
  oval(ctx, -4.6, -1.2 + daze, 4, 1.7, c(FLEECE_DARK), 0.44);
  if (lunge > 0.2) tri(ctx, c("#7d2a22"), 3, 3, 9.6, 3, 3.6, 5 + lunge * 2);
  // A beard, and a long dark face with a pale nose.
  tri(ctx, c(FLEECE_DARK), 1.4, 3, 6.4, 3.4, 1.8 - run * 0.8, 11.4 + lunge * 2);
  ctx.fillStyle = c(FACE);
  ctx.beginPath();
  ctx.moveTo(-3.4, -4.4);
  ctx.quadraticCurveTo(3, -7, 7, -2);
  ctx.quadraticCurveTo(11.4, -0.4, 10.4, 3);
  ctx.quadraticCurveTo(5, 5.6, -2, 4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 8.6, 1.4, 2.7, 2.5, c(FLEECE));
  oval(ctx, 9.8, 0.4, 0.7, 0.5, INK);
  tri(ctx, c(FLEECE), -2, -4, 3.6, -5, 5.6, -0.4);
  horn(ctx, c, 0, HORN_PALE);
  for (const [x, y] of [[-3.4, -9.6], [-6, -11.4]]) bent(ctx, c(HORN), 0.9, [x, y - 1.4], [x + 1.6, y], [x + 2, y + 2]);
  if (p.reel) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(1.8, -1.4 - 1.5 * s);
      ctx.lineTo(4.8, -1.4 + 1.5 * s);
    }
    ctx.stroke();
  } else {
    // Yellow, with the pupil on its side.
    oval(ctx, 3.2, -1.4, 1.8, 1.6, c(STRAW));
    oval(ctx, 3.4, -1.3, 1.3, 0.55, INK);
  }
  ctx.restore();
}

// ---- Percival ----

const BLUE = "#1f63c4", BLUE_DARK = "#143f86", TEAL = "#12857d", GREEN = "#2f9b52", GREEN_DARK = "#1c6a42", BRONZE = "#b98a3c", GOLD = "#f0c24f";

/** The eye at the end of one of his feathers. */
function eye(ctx: Ctx, c: Tint, r: number, turn: number) {
  oval(ctx, 0, 0, r * 1.18, r, c(GREEN), turn);
  oval(ctx, 0, 0, r * 0.92, r * 0.78, c(GOLD), turn);
  oval(ctx, -r * 0.1, 0, r * 0.68, r * 0.58, c("#27b0c4"), turn);
  oval(ctx, -r * 0.22, 0, r * 0.42, r * 0.4, c(BLUE_DARK), turn);
}

/** Feathers in the fan, how far round it goes to either side, and how long they are. */
const FEATHERS = 15, WIDE = 1.62, LONG = 34;

/** His tail, open by so much from 0 to 1: up and round behind him, an eye at the end of every feather. `shake` has it rattle. */
function fan(ctx: Ctx, c: Tint, open: number, shake: number, p: RaiderPose) {
  ctx.save();
  ctx.translate(-5, -13);
  const wide = WIDE * Math.max(0.06, open), long = LONG * (0.72 + open * 0.28);
  const at = (i: number, n: number) => -Math.PI / 2 - 0.12 - (1 - open) * 1.15 + ((i / (n - 1)) * 2 - 1) * wide;
  // Solid behind, so that it is one great shape from the other end of the yard.
  ctx.fillStyle = c(GREEN_DARK);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, long * 0.88, at(0, 2) - 0.05, at(1, 2) + 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(TEAL);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, long * 0.56, at(0, 2), at(1, 2));
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < FEATHERS; i++) {
    const a = at(i, FEATHERS) + shake * Math.sin(p.tick * 1.3 + i * 2.1) * 0.035;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = c(i % 2 ? GREEN : BRONZE);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(long - 2, 0);
    ctx.stroke();
    ctx.translate(long + (i % 2 ? 0 : 1.4), 0);
    // Half beaten, he has the best ones out: gold all round.
    if (p.half) oval(ctx, 0.6, 0, 5.4, 4.5, c(GOLD));
    eye(ctx, c, 3.6, 0);
    ctx.restore();
  }
  // And a second row nearer in, between those.
  for (let i = 0; i < 9; i++) {
    ctx.save();
    ctx.rotate(at(i + 0.5, 10) + shake * Math.sin(p.tick * 1.3 + i * 1.7) * 0.03);
    ctx.translate(long * 0.66, 0);
    eye(ctx, c, 2.7, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** The same tail folded: a train as long as he is, along the ground behind him. */
function train(ctx: Ctx, c: Tint, sway: number) {
  for (const [fill, w, long] of [[GREEN_DARK, 1, 38], [GREEN, 0.68, 34], [TEAL, 0.4, 28]] as const) {
    ctx.fillStyle = c(fill);
    ctx.beginPath();
    ctx.moveTo(-2, -13 - 6 * w);
    ctx.quadraticCurveTo(-18, -14 * w - 2 + sway, -long, -1.4 - 4 * w + sway * 1.4);
    ctx.quadraticCurveTo(-long - 2, -1 + sway * 0.4, -long + 4, -0.8);
    ctx.quadraticCurveTo(-16, -2.4, -2, -13 + 5 * w);
    ctx.closePath();
    ctx.fill();
  }
  for (const [x, y, r] of [[-35, -3.6, 3], [-28, -6.4, 2.8], [-27, -2.6, 2.4], [-20, -8.4, 2.5], [-19, -4.8, 2.2], [-13, -10.4, 2]]) {
    ctx.save();
    ctx.translate(x, y + sway * (-x / 34));
    eye(ctx, c, r, 0.2);
    ctx.restore();
  }
}

/**
 * Percival, the peacock: all neck, with his beak in the air and five feathers on top of his head. His tail trails along
 * behind him until he shakes it out, and then there is not much else to be seen.
 */
export function percival(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = lungeOf(p);
  const open = p.fan ?? 0;
  const shaking = !!p.windup;
  const run = Math.sin(p.stride * 0.6);
  const nod = shaking ? 0 : Math.sin(p.stride * 1.2) * 0.9;
  if (open > 0.02) fan(ctx, c, open, shaking || p.half ? 1 : 0.35, p);
  else train(ctx, c, run * 0.7);
  // Two legs, which he picks up very carefully.
  for (const [x, ph, fill] of [[2.6, Math.PI, "#6d6151"], [-1, 0, "#94846b"]] as const) {
    const s = shaking ? 0 : Math.sin(p.stride * 0.7 + ph), lift = shaking ? 0 : Math.max(0, Math.cos(p.stride * 0.7 + ph));
    ctx.strokeStyle = c(fill);
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, -9);
    ctx.lineTo(x - 1.6 + s * 1.6 + lift * 2, -5 - lift * 2.4);
    ctx.lineTo(x + s * 4, -0.7 - lift * 3.4);
    for (const dx of [3.6, -2]) {
      ctx.moveTo(x + s * 4, -0.7 - lift * 3.4);
      ctx.lineTo(x + s * 4 + dx, -0.3 - lift * 2.6);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, shaking ? Math.sin(p.tick * 1.3) * 0.5 : 0);
  // Barred wings folded on a dark body, and a chest that goes before him.
  oval(ctx, -1.4, -13.4, 10, 6.4, c(BLUE_DARK), -0.2);
  oval(ctx, -4.6, -14.4, 7.4, 4.2, c("#d9c9a4"), -0.26);
  for (let i = 0; i < 4; i++) bent(ctx, c("#6d5a41"), 1, [-9.6 + i * 2.8, -11.4 - i * 0.7], [-8.6 + i * 2.8, -14 - i * 0.7], [-9 + i * 2.8, -16.4 - i * 0.6]);
  const hx = 11 + nod + lunge * 6, hy = -34 + lunge * 9;
  ctx.fillStyle = c(BLUE);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(9.4 + lunge * 2, -21, hx - 3.4, hy + 1);
  ctx.lineTo(hx + 2, hy + 1.4);
  ctx.quadraticCurveTo(14.6 + lunge * 2, -19, 11, -12.4);
  ctx.quadraticCurveTo(4, -6.4, -2, -9.6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 6.4, -13.6, 4.6, 4.4, c("#2f86e0"), 0.5);
  // Scales at the bottom of his neck.
  for (const [x, y] of [[4, -17.6], [7.6, -17.6], [5.8, -14.8], [9.4, -14.6], [7.6, -11.8]]) bent(ctx, c("#5fd0d6"), 0.8, [x - 1.4, y], [x, y + 1.6], [x + 1.4, y]);
  // His head, and what he has on it.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.1 - open * 0.14 + lunge * 0.5);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 - 0.62 + i * 0.27;
    const x = Math.cos(a) * 9.4, y = -1.6 + Math.sin(a) * 8.6;
    bent(ctx, c(BLUE_DARK), 0.7, [-0.4, -2.6], [x * 0.4, y * 0.6], [x, y]);
    oval(ctx, x, y, 1.5, 1.5, c(i % 2 ? "#27b0c4" : BLUE));
  }
  tri(ctx, c("#cbbf9f"), 2.6, -1.6, 10.6, 1 + lunge, 2.8, 1.8);
  if (lunge > 0.2 || (shaking && p.tick % 40 < 22)) tri(ctx, c("#8f8468"), 2.4, 1.4, 9, 3.4, 2, 3);
  oval(ctx, 0, 0, 4.4, 3.8, c(BLUE));
  oval(ctx, 1.6, 1.4, 2.5, 1.2, c(CREAM), 0.1);
  oval(ctx, 1.2, -2.2, 2.7, 0.8, c(CREAM), 0.16);
  if (open >= 1) {
    // Too good to look at anybody.
    bent(ctx, INK, 0.9, [0.2, -0.2], [1.6, 1.2], [3, -0.2]);
  } else {
    oval(ctx, 1.6, -0.4, 1.2, 1.1, INK);
    oval(ctx, 2, -0.8, 0.4, 0.4, CREAM);
  }
  ctx.restore();
  if (p.half) plaster(ctx, c, 8.6, -22.4, 2.6, 0.3);
  ctx.restore();
}
