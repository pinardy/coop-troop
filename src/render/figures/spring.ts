import { BARN_DEEP, CREAM, INK, STRAW } from "../../palette";
import { oval } from "../yard/things";
import type { RaiderPose } from "./critters";
import { legs, tri } from "./limbs";

// Who comes up with the river: the otter, the toad, and Stilts the heron. Drawn as the rest are in critters.ts, facing
// right with their feet on the line, and turned round there.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const lungeOf = (p: RaiderPose) => (p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0);

// ---- The otter ----

const FUR = "#7a5238", FUR_DARK = "#523524", FUR_WET = "#4a3227", BIB = "#e3cda9";

/** The head: broad and flat, small round ears, a big nose and a fan of whiskers. `look` turns its eyes to the next lane. */
function otterHead(ctx: Ctx, c: Tint, x: number, y: number, fur: string, gape = 0) {
  oval(ctx, x - 4.4, y - 4, 1.9, 1.8, c(FUR_DARK));
  oval(ctx, x, y, 6.7, 5, c(fur));
  oval(ctx, x - 1.6, y - 4.4, 1.9, 1.8, c(fur));
  oval(ctx, x - 1.5, y - 4.2, 0.9, 0.9, c(FUR_DARK));
  if (gape > 0.25) tri(ctx, c("#7d2a22"), x + 2, y + 2, x + 8.6, y + 1.6, x + 3, y + 3.4 + gape * 2.4);
  oval(ctx, x + 4.6, y + 1.4, 4.2, 2.9, c(BIB));
  oval(ctx, x + 5.2, y - 0.5, 3.6, 2, c(fur));
  oval(ctx, x + 8, y - 0.6, 1.8, 1.4, INK);
  oval(ctx, x + 2.5, y - 1.9, 1.1, 1.2, INK);
  oval(ctx, x + 2.9, y - 2.3, 0.4, 0.4, CREAM);
  ctx.strokeStyle = c("#f6ead2");
  ctx.lineWidth = 0.55;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const dy of [-0.9, 0.7, 2.3]) {
    ctx.moveTo(x + 5, y + 1.4);
    ctx.lineTo(x + 0.4, y + 2.4 + dy * 1.5);
  }
  ctx.stroke();
}

/** An otter: a long loose body that humps along on land, and a tail as thick as it is where they join. In water there is a head, a wet back and the tail, or only a nose. */
export function otter(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = lungeOf(p);
  if (p.ducked) {
    // Its nose, the top of its head, and now and then a bit of its back.
    const bob = Math.sin(p.tick * 0.11) * 0.5;
    oval(ctx, 13.4, -11 + bob, 1.9, 1.8, c("#38241a"));
    oval(ctx, 17.6, -6.4 + bob, 6.8, 5, c(FUR_WET));
    oval(ctx, 22, -6.4 + bob, 4.2, 2.6, c("#6b4c3b"));
    oval(ctx, 16, -11.2 + bob, 1.9, 1.8, c(FUR_WET));
    oval(ctx, 25.4, -8.2 + bob, 2.1, 1.7, INK);
    oval(ctx, 19.6, -9 + bob, 1.2, 1.2, CREAM);
    oval(ctx, 19.9, -9 + bob, 0.7, 0.9, INK);
    oval(ctx, -3, -4.4 - Math.sin(p.tick * 0.07) * 1.4, 9, 3.4, c(FUR_WET));
    return;
  }
  if (p.swim) {
    const roll = Math.sin(p.tick * 0.12);
    // The end of its tail, its back, and its head well up to see over them.
    ctx.strokeStyle = c(FUR_WET);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-15, -4);
    ctx.quadraticCurveTo(-20, -9 - roll, -24, -6 - roll * 1.4);
    ctx.stroke();
    oval(ctx, -3, -5.4 - roll * 0.5, 13, 4.8, c(FUR_WET));
    oval(ctx, -4, -8 - roll * 0.5, 7, 1.2, c("#6b4c3b"));
    ctx.save();
    ctx.translate(lunge * 3, roll * 0.4 - lunge);
    oval(ctx, 11, -8.4, 4.6, 6, c(FUR_WET), 0.5);
    oval(ctx, 13, -7, 3, 4.6, c(BIB), 0.5);
    otterHead(ctx, c, 15.6, -13.6, FUR_WET, lunge);
    ctx.restore();
    return;
  }
  // It goes along in humps: its back up as its feet come together, and down as they part.
  const hump = Math.sin(p.stride);
  const up = 1.4 + hump * 1.4;
  const look = p.windup ? Math.min(1, p.windup * 4) : 0;
  legs(ctx, [-8.5, 8], -4.6, 4.6, look ? 0.9 : p.stride, c(FUR_DARK), c("#38241a"), 3);
  // Webbed feet.
  for (const x of [-8.5, 8]) oval(ctx, x + 1.4 + (look ? 0 : Math.sin(p.stride + (x > 0 ? Math.PI : 0)) * 2.2), -0.7, 2.6, 0.9, c(FUR_DARK));
  // The tail tapers from as wide as its hips to nothing.
  for (const [fill, dy] of [[FUR_DARK, 0], [FUR, -1.3]] as const) {
    ctx.fillStyle = c(fill);
    ctx.beginPath();
    ctx.moveTo(-7, -12.2 - up * 0.6 + dy * 0.2);
    ctx.quadraticCurveTo(-15, -11 - up * 0.3, -28 - dy * 1.6, -3.4 - hump * 2 + dy * 0.4);
    ctx.quadraticCurveTo(-18, -3.4 + dy, -7, -4.2 + dy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = c(FUR);
  ctx.beginPath();
  ctx.moveTo(-12, -5);
  ctx.bezierCurveTo(-15, -11 - up * 0.5, -8, -13 - up * 1.2, -2.4, -13 - up * 1.2);
  ctx.bezierCurveTo(4, -13 - up * 0.8, 7, -12, 13, -13.8);
  ctx.quadraticCurveTo(16.6, -8, 11, -4.4);
  ctx.quadraticCurveTo(0, -3.6 - up * 0.7, -12, -5);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -4, -10.4 - up, 6, 1.5, c("#946a4c"), -0.04);
  oval(ctx, 9.6, -6.6, 4.8, 2.8, c(BIB), -0.35);
  ctx.save();
  ctx.translate(lunge * 3.6 - look * 2, lunge * 1.4 - look * 3.6);
  // Up on its toes to see over, when there is water about.
  oval(ctx, 11.6, -10.2, 4.8, 5.4, c(FUR), 0.5);
  oval(ctx, 13.4, -8.8, 3, 4.2, c(BIB), 0.5);
  otterHead(ctx, c, 16.2, -13.2 + hump * 0.4, FUR, lunge);
  ctx.restore();
}

// ---- The toad ----

const SKIN = "#8c8a45", SKIN_DARK = "#605f2f", WART = "#aba75c", THROAT = "#ece0ae";

/** One of its hind legs, folded up beside it or stretched out behind. */
function hindLeg(ctx: Ctx, c: Tint, out: number, fill: string, dx: number) {
  ctx.strokeStyle = c(fill);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-5 + dx, -5.6);
  // Knee, heel, toes.
  const knee = [-3.4 - out * 9, -5 + out * 1.4], heel = [-10 - out * 8, -2 + out * 0.6], toe = [-3 - out * 21, -0.9 + out * 2.4];
  ctx.lineTo(knee[0] + dx, knee[1]);
  ctx.stroke();
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(knee[0] + dx, knee[1]);
  ctx.lineTo(heel[0] + dx, heel[1]);
  ctx.lineTo(toe[0] + dx, toe[1]);
  ctx.stroke();
}

/** A toad: as wide as it is long, all warts, with gold eyes on top and a throat that goes in and out. It squashes flat before a hop and is twice the length in the air. */
export function toad(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = lungeOf(p);
  const down = Math.min(1, (p.windup ?? 0) * 2.4);
  const air = p.hop !== undefined;
  // Stretched on the way up, and tucked in again for the landing.
  const out = air ? Math.max(0, 1 - Math.max(0, p.hop! - 0.55) * 2.2) : 0;
  const puff = air ? 0 : (Math.sin(p.tick * (down ? 0.5 : 0.13)) + 1) / 2;
  const waddle = Math.sin(p.stride) * (air || down ? 0 : 0.8);
  ctx.save();
  ctx.translate(-3, 0);
  if (air) ctx.rotate((p.hop! - 0.42) * 0.9);
  hindLeg(ctx, c, out, "#4b4a24", -1.6);
  // The far arm.
  ctx.strokeStyle = c("#4b4a24");
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -5);
  ctx.lineTo(9.6 + out * 5.4, -0.9 - out * 2.4);
  ctx.stroke();
  ctx.save();
  ctx.translate(waddle * 0.4, down * 1.5);
  ctx.scale(1 + down * 0.14 + out * 0.12, 1 - down * 0.26 - out * 0.16);
  // A sack of a body, higher at the front, and paler underneath.
  ctx.fillStyle = c(SKIN);
  ctx.beginPath();
  ctx.moveTo(-12, -2.4);
  ctx.quadraticCurveTo(-13.6, -9.4, -5, -12.6);
  ctx.quadraticCurveTo(3, -17, 10, -14.6);
  ctx.quadraticCurveTo(17.4, -12.4, 18.4, -8.6);
  ctx.quadraticCurveTo(17.4, -4, 9, -2);
  ctx.quadraticCurveTo(-2, -0.6, -12, -2.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 1, -3, 10.5, 2.2, c(THROAT), -0.05);
  oval(ctx, 11, -5.2 + puff * 0.4, 5.4 + puff * 1.2, 2.8 + puff * 1.5, c(THROAT), -0.14);
  // Warts, with a light side to them.
  for (const [x, y, r] of [[-8, -8.6, 1.5], [-3.6, -11, 1.7], [1.4, -12.6, 1.4], [-5.6, -5.8, 1.1], [0.4, -8.6, 1.6], [4.6, -10, 1.1], [-10.4, -5.6, 1.1], [4.4, -6.6, 1]]) {
    oval(ctx, x, y, r, r * 0.86, c(SKIN_DARK));
    oval(ctx, x + 0.2, y - 0.4, r * 0.68, r * 0.54, c(WART));
  }
  // A mouth from one side of its face to the other, and not a happy one.
  if (lunge > 0.1) {
    ctx.strokeStyle = c("#d8707a");
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14.6, -8);
    ctx.lineTo(16 + lunge * 11, -7.6 + lunge);
    ctx.stroke();
    oval(ctx, 16.6 + lunge * 11, -7.5 + lunge, 1.9, 1.7, c("#d8707a"));
  }
  ctx.strokeStyle = c("#454421");
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(18, -8.6);
  ctx.quadraticCurveTo(12.6, -8 - lunge, 8, -6.2);
  ctx.stroke();
  oval(ctx, 17, -10.4, 0.5, 0.4, c("#454421"));
  // Gold eyes, high up, with a flat pupil. Down to slits before it goes.
  oval(ctx, 7.6, -15.4, 2.6, 2.6, c("#4b4a24"));
  oval(ctx, 11.4, -15.2, 3.5, 3.4, c(SKIN));
  oval(ctx, 11.8, -15.3, 2.5, 2.4 * (1 - down * 0.45), c(STRAW));
  oval(ctx, 12.2, -15.2, 1.6, 0.8, INK);
  ctx.restore();
  hindLeg(ctx, c, out, SKIN_DARK, 0);
  if (!out) oval(ctx, -5.4, -5 + down, 5.4, 4.2, c(SKIN), -0.3);
  if (!out) oval(ctx, -6, -6 + down, 1.2, 1, c(WART));
  ctx.strokeStyle = c(SKIN_DARK);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4.4, -5 + down);
  ctx.quadraticCurveTo(3 + out * 6, -2.4, 7 + out * 7, -0.9 - out * 2);
  ctx.stroke();
  ctx.restore();
}

// ---- Stilts ----

const SLATE = "#8399a8", SLATE_DARK = "#4d6070", SLATE_PALE = "#b9c8d1", PLUME = "#27313c", BONE = "#f4f1e8", BEAK = "#e8a33a", BEAK_DARK = "#b97722", SHANK = "#8c7b52";

/** One long leg, with its knee bent the wrong way, lifted high out of the water at each step. */
function shank(ctx: Ctx, c: Tint, x: number, phase: number, fill: string, still: boolean) {
  const swing = still ? 0 : Math.sin(phase);
  const lift = still ? 0 : Math.max(0, Math.cos(phase));
  const foot = [x + swing * 6.4, -lift * 6];
  const knee = [x - 1.6 + swing * 2.6 - lift * 2.6, -11 - lift * 2.6];
  ctx.strokeStyle = c(fill);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(x, -21);
  ctx.lineTo(knee[0], knee[1]);
  ctx.lineTo(foot[0], foot[1] - 0.6);
  ctx.stroke();
  oval(ctx, knee[0], knee[1], 1.4, 1.5, c(fill));
  // Three toes forward, and one back. They hang while the foot is up.
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const [dx, dy] of [[4.8, 0.2], [4, -1], [-2.6, 0.2]]) {
    ctx.moveTo(foot[0], foot[1] - 0.6);
    ctx.lineTo(foot[0] + dx * (1 - lift * 0.4), foot[1] - 0.4 + dy + lift * 2);
  }
  ctx.stroke();
}

/** One wing, up: `open` from 0, shut, to 1. Dark fingers at the end of it. */
function wing(ctx: Ctx, c: Tint, open: number, beat: number, near: boolean) {
  ctx.save();
  ctx.translate(near ? 1 : 4, -28);
  ctx.rotate(-0.3 + open * (near ? 1.05 : 1.45) + beat * 0.5);
  ctx.scale(1, 0.4 + open * 0.6);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate(-0.16 + i * 0.13 * open);
    oval(ctx, -20 + i * 1.7, 0.6, 11.4 - i * 0.6, 2.3, c(near ? PLUME : "#1c242c"), 0.04);
    ctx.restore();
  }
  ctx.fillStyle = c(near ? SLATE_DARK : "#3d4d5a");
  ctx.beginPath();
  ctx.moveTo(5, -2);
  ctx.quadraticCurveTo(-7, -6.4, -21, -3);
  ctx.quadraticCurveTo(-16, 8, -2, 8.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(near ? SLATE : SLATE_DARK);
  ctx.beginPath();
  ctx.moveTo(5, -2);
  ctx.quadraticCurveTo(-5, -5.6, -14, -2.8);
  ctx.quadraticCurveTo(-9, 4.6, 0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Her head, with the beak along `turn`: a black stripe over the eye that goes on into two long plumes, and a beak as long as the rest of it. */
function heronHead(ctx: Ctx, c: Tint, x: number, y: number, turn: number, gape: number, p: RaiderPose, stuck: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.strokeStyle = c(PLUME);
  ctx.lineCap = "round";
  ctx.lineWidth = 1.3;
  const blown = Math.sin(p.tick * 0.07) * 1.2;
  for (const [dy, len] of [[-1.6, 12], [-0.4, 9.4]]) {
    ctx.beginPath();
    ctx.moveTo(-1, -2.4);
    ctx.quadraticCurveTo(-6, -4.4 + dy, -len, dy + 2 + blown);
    ctx.stroke();
  }
  // Half beaten, her crest is up: five feathers on end, like a brush.
  if (p.half) for (let i = 0; i < 5; i++) tri(ctx, c(i % 2 ? SLATE_DARK : PLUME), -5 + i * 1.7, -1.6, -2.8 + i * 1.7, -2, -9.4 + i * 3.1, -8.8 - Math.sin(i * 0.9) * 2.6 + blown * 0.3);
  // The lower half drops when she cries out.
  ctx.save();
  ctx.translate(3, 0.6);
  ctx.rotate(gape * 0.36);
  tri(ctx, c(BEAK_DARK), 0, -0.6, 14.6, 0.2, 0, 1.7);
  ctx.restore();
  tri(ctx, c(BEAK), 2.4, -2, 18.6, 0.5 - gape * 1.2, 2.6, 0.9);
  oval(ctx, 0, 0, 4.6, 3.3, c(BONE));
  ctx.fillStyle = c(PLUME);
  ctx.beginPath();
  ctx.moveTo(3.4, -1.9);
  ctx.quadraticCurveTo(-0.6, -4.8, -5.4, -1.8);
  ctx.quadraticCurveTo(-1.4, -2.4, 3.4, -1.9);
  ctx.closePath();
  ctx.fill();
  if (stuck) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(0.4, -0.6 - 1.2 * s);
      ctx.lineTo(2.8, -0.6 + 1.2 * s);
    }
    ctx.stroke();
  } else {
    oval(ctx, 1.6, -0.8, 1.4, 1.3, c("#f6d34a"));
    oval(ctx, 1.9, -0.8, 0.6, 0.7, INK);
  }
  ctx.restore();
}

/** Her neck, from her shoulders to her head: pale, with a broken black line down the front of it. */
function neck(ctx: Ctx, c: Tint, x: number, y: number, by: readonly [number, number, number, number]) {
  const path = (dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(7 + dx, -26 + dy);
    ctx.bezierCurveTo(by[0] + dx, by[1] + dy, by[2] + dx, by[3] + dy, x + dx, y + dy);
    ctx.stroke();
  };
  ctx.lineCap = "round";
  ctx.lineWidth = 5.4;
  ctx.strokeStyle = c(SLATE_PALE);
  path(0, 0);
  ctx.lineWidth = 3;
  ctx.strokeStyle = c(BONE);
  path(0.7, 0.5);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = c(PLUME);
  ctx.setLineDash([2, 2.4]);
  path(1.3, 0.9);
  ctx.setLineDash([]);
}

/**
 * Stilts, the heron: legs as long as the rest of her, a cloak of slate feathers, and a beak like a hay fork. Her neck
 * folds right back before a stab and comes out as far as the square she means. Her wings go up before she uses them, and
 * her beak goes up before she calls.
 */
export function stilts(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = lungeOf(p);
  const t = p.windup ?? 0;
  const ready = (does: RaiderPose["does"], by: number) => (t > 0 && p.does === does ? Math.min(1, t * by) : 0);
  const back = ready("stab", 2.4), open = p.dash ? 1 : ready("fly", 1.8), cry = ready("call", 1.8);
  const out = p.out ?? 0;
  const still = t > 0 || !!p.reel || out > 0 || !!p.dash;
  const tug = p.reel ? Math.sin(p.tick * 0.32) : 0;
  const nod = still ? 0 : Math.sin(p.stride) * 1.2;
  const beat = p.dash ? Math.sin(p.tick * 0.42) : open > 0.9 ? Math.sin(p.tick * 0.25) * 0.22 : 0;
  const rise = p.dash ? 9 : 0;
  ctx.save();
  ctx.translate(0, -rise);
  if (open) wing(ctx, c, open, beat, false);
  shank(ctx, c, 1.4, p.dash ? 2.6 : p.stride * 0.5 + Math.PI, "#66593a", still);
  shank(ctx, c, -1.4, p.dash ? 2.2 : p.stride * 0.5, SHANK, still);
  ctx.save();
  // The whole of her tips forward behind a stab, and back to pull.
  ctx.translate(-tug * 0.8 - back * 1.6 + out * 2, 0);
  ctx.translate(0, -22);
  ctx.rotate(out * 0.2 - back * 0.1 - tug * 0.05);
  ctx.translate(0, 22);
  // A short tail, and the body under its cloak.
  tri(ctx, c(SLATE_DARK), -9, -26, -18.4, -17.6, -7, -19.6);
  oval(ctx, 0, -24.6, 11.6, 6.6, c(SLATE_PALE), -0.24);
  if (!open) {
    oval(ctx, -2, -25.6, 11.4, 6, c(SLATE), -0.28);
    ctx.fillStyle = c(PLUME);
    ctx.beginPath();
    ctx.moveTo(-1, -21);
    ctx.quadraticCurveTo(-9, -21.4, -15, -16.4);
    ctx.quadraticCurveTo(-13.4, -23, -5, -25);
    ctx.closePath();
    ctx.fill();
    oval(ctx, -3, -27.4, 8, 2.4, c("#9bafbc"), -0.3);
    oval(ctx, 6.6, -25, 2.8, 2.2, c(PLUME), -0.4);
    // And the feathers along her back.
    if (p.half) for (let i = 0; i < 4; i++) tri(ctx, c(SLATE_DARK), 2 - i * 3.6, -30.4 + i * 1.5, -2 - i * 3.6, -29 + i * 1.5, -3.4 - i * 3.6, -34.6 + i * 1.7);
  } else oval(ctx, -1, -26, 10.4, 5, c(SLATE), -0.26);
  // Long loose feathers down her front, which the wind has.
  ctx.strokeStyle = c(BONE);
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(7.4 - i * 1.4, -22.6);
    ctx.quadraticCurveTo(8 - i * 1.4, -18, 5.4 - i * 1.6 + Math.sin(p.tick * 0.06 + i) * 0.8, -15.4 + (i % 2));
  }
  ctx.stroke();
  ctx.restore();
  // Her neck and her head, wherever they have got to.
  if (out > 0) {
    const far = (p.far ?? 0) + 24;
    const hx = 12 + (far - 12 - 13) * out;
    const hy = -34 + out * (p.reel ? 21 : 22.5);
    neck(ctx, c, hx, hy, [16 + out * 6, -33 + out * 2, hx * 0.7, hy - 8 * out - tug * 2]);
    heronHead(ctx, c, hx, hy, 0.25 + out * 0.42, 0, p, !!p.reel);
  } else if (cry) {
    neck(ctx, c, 8 + nod - cry * 0.6, -37 - cry * 4, [15, -31, 5, -31]);
    heronHead(ctx, c, 8 - cry * 0.6, -37.6 - cry * 4, -cry * 1.15, t > 0.55 ? 0.7 + Math.sin(p.tick * 0.7) * 0.3 : 0, p, false);
  } else {
    // An S, folded tighter and further back the nearer she is to letting go.
    const shake = back === 1 ? Math.sin(p.tick * 1.1) * 0.25 : 0;
    const hx = 8.6 + nod - back * 7 + lunge * 7 + shake, hy = -36.6 + back * 1.4 + lunge * 9;
    neck(ctx, c, hx, hy, [17 + back * 4, -29 + back * 5, 0 - back * 11 + lunge * 8, -31 - back * 1 + lunge * 3]);
    heronHead(ctx, c, hx, hy, 0.06 + back * 0.34 + lunge * 0.5, lunge * 0.4, p, false);
  }
  if (open) wing(ctx, c, open, beat, true);
  if (p.reel) oval(ctx, (p.far ?? 0) + 24, 0, 5, 1.6, BARN_DEEP + "55");
  ctx.restore();
}
