import type { RaiderId } from "../../game/core/types";
import { CREAM, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { mixHex } from "./chicken";
import { oval } from "../yard/things";

// The raiders. The fox and the hawk are Cluck & Cover's, drawn larger and given a walk and a
// bite; the rest are new, built the same way: flat ovals, no outlines, stick legs, a dot of an eye.

type Ctx = CanvasRenderingContext2D;

export interface RaiderPose {
  /** How far it has walked, for the legs. */
  stride: number;
  /** 0 to 1 through a bite, or -1 when it is not eating. */
  bite: number;
  flash: boolean;
  /** Honey on its feet. */
  stuck: boolean;
  flying: boolean;
  /** For a bucket fox: how much bucket is left, 0 to 1. */
  bucket: number;
  tick: number;
  /** A mole still tunnelling: only the earth it pushes up shows. */
  under?: boolean;
  /** A magpie with something in its beak, and one on its way out (drawn facing the other way). */
  loot?: boolean;
  away?: boolean;
  /** Bruin: 0 to 1 through drawing a paw back. Reynard: 0 to 1 through a crouch. */
  windup?: number;
  /** Reynard: at full stretch, and which way he is looking while he crouches: up a lane, down one, or straight ahead. */
  dash?: boolean;
  look?: -1 | 0 | 1;
}

/** Standing still, for a picture of one. */
export const STILL: RaiderPose = { stride: 0.9, bite: -1, flash: false, stuck: false, flying: false, bucket: 1, tick: 4 };

/** How big each is drawn, and where its nose is (so it can be stood with its nose on a mark). */
export const SIZE: Record<RaiderId, { z: number; nose: number; top: number }> = {
  fox: { z: 2.1, nose: 22, top: 26 },
  bucket: { z: 2.1, nose: 22, top: 30 },
  weasel: { z: 1.9, nose: 22, top: 16 },
  hawk: { z: 2.1, nose: 21, top: 14 },
  badger: { z: 2.45, nose: 22, top: 20 },
  wolf: { z: 3.0, nose: 26, top: 30 },
  magpie: { z: 1.9, nose: 17, top: 12 },
  mole: { z: 2.1, nose: 20, top: 15 },
  reynard: { z: 3.05, nose: 28, top: 32 },
  bruin: { z: 4.1, nose: 23, top: 30 },
};

/** How tall a raider stands, in the field's units, for bars and things that land on its head. */
export const raiderHeight = (kind: RaiderId) => SIZE[kind].z * SIZE[kind].top;
/** How far its body reaches back from its nose. */
export const raiderLength = (kind: RaiderId) => SIZE[kind].z * SIZE[kind].nose * 2;

const flashed = new Map<string, string>();
const white = (hex: string) => {
  let c = flashed.get(hex);
  if (!c) flashed.set(hex, (c = mixHex(hex, "#ffffff", 0.7)));
  return c;
};

function tri(ctx: Ctx, fill: string, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
}

/** Four stick legs: the far pair darker, each pair stepping against the other. */
function legs(ctx: Ctx, xs: [number, number], top: number, len: number, stride: number, near: string, far: string, width: number) {
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  for (const [color, dx, ph] of [[far, 2.2, Math.PI], [near, 0, 0]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    xs.forEach((lx, i) => {
      const swing = Math.sin(stride + ph + i * Math.PI) * len * 0.5;
      const lift = Math.max(0, Math.cos(stride + ph + i * Math.PI)) * len * 0.22;
      ctx.moveTo(lx + dx, top);
      ctx.lineTo(lx + dx + swing, -lift);
    });
    ctx.stroke();
  }
}

function fox(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1.2;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-8, 7], -6, 6, p.stride, c("#3f2316"), c("#2b1a12"), 2);
  // Tail, body, head, ears, the white tip and chin: Cluck & Cover's fox.
  oval(ctx, -17, -11 - run * 0.3, 9, 4.5, c("#d9662a"), -0.35);
  oval(ctx, -23, -13 - run * 0.3, 3.5, 3, c(CREAM), -0.35);
  oval(ctx, 0, -9 + run * 0.2, 12, 5.5, c("#e2742f"));
  oval(ctx, 5, -6.6 + run * 0.2, 5.5, 2.6, c("#f0d9b8"));
  ctx.save();
  ctx.translate(lunge * 3.5, lunge * 1.5 + run * 0.2);
  oval(ctx, 12, -13, 6, 5, c("#e2742f"));
  tri(ctx, c("#e2742f"), 8.6, -16, 10, -23.5, 13, -17);
  tri(ctx, c("#e2742f"), 12.6, -16.5, 15, -22.5, 16.8, -15);
  tri(ctx, c("#3f2316"), 9.6, -19.5, 10, -23.5, 11.2, -20);
  tri(ctx, c("#3f2316"), 14.2, -19.6, 15, -22.5, 15.7, -19);
  oval(ctx, 17, -11, 4, 2.4, c(CREAM));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -9.6, 20.5, -9.8, 16, -7.6 + lunge);
  oval(ctx, 20.5, -11.5, 1.3, 1.3, INK);
  oval(ctx, 13.5, -14.5, 1.1, 1.1, INK);
  if (p.bucket > 0) {
    // The bucket, worn low over the ears. It tips and dents as it takes eggs.
    ctx.translate(11.4, -17.2);
    ctx.rotate(-0.16 - (1 - p.bucket) * 0.28);
    ctx.fillStyle = c("#9aa3ab");
    ctx.beginPath();
    ctx.moveTo(-6.6, 1);
    ctx.lineTo(-4.9, -9.6);
    ctx.lineTo(4.9, -9.6);
    ctx.lineTo(6.6, 1);
    ctx.closePath();
    ctx.fill();
    oval(ctx, 0, -9.6, 4.9, 1.2, c("#c3cad0"));
    ctx.fillStyle = c("#7a848c");
    ctx.fillRect(-6.3, -1.4, 12.6, 1.5);
    ctx.strokeStyle = c("#6d767e");
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, -4.6, 7.4, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();
    if (p.bucket < 0.67) oval(ctx, 2.4, -5, 1.8, 1.3, c("#6d767e"), 0.4);
    if (p.bucket < 0.34) oval(ctx, -2.6, -3.2, 1.6, 1.1, c("#6d767e"), -0.3);
  }
  ctx.restore();
}

function weasel(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  // It bounds rather than walks: the back arches with every stride.
  const arch = Math.sin(p.stride) * 1.6;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-10, 9], -4, 4.4, p.stride, c("#4a2f1b"), c("#2b1a12"), 1.9);
  ctx.strokeStyle = c("#8a5a34");
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-12, -7.5);
  ctx.quadraticCurveTo(-20, -8 - arch, -26, -13 + arch * 0.6);
  ctx.stroke();
  oval(ctx, -26, -13 + arch * 0.6, 2.2, 2, c("#3f2316"));
  oval(ctx, 0, -7 - Math.abs(arch) * 0.5, 14.5, 4.2, c("#9a6a3c"));
  oval(ctx, 2, -5 - Math.abs(arch) * 0.4, 11, 2, c("#f0dfc0"));
  ctx.save();
  ctx.translate(lunge * 3, lunge);
  oval(ctx, 11.8, -13.2, 1.9, 1.9, c("#8a5a34"));
  oval(ctx, 15, -9.5, 5.2, 3.9, c("#9a6a3c"));
  oval(ctx, 17.8, -8.2, 3.4, 2.1, c("#f0dfc0"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 16.5, -7.4, 20.5, -7.6, 17, -5.6 + lunge);
  oval(ctx, 20.6, -9, 1.1, 1.1, INK);
  oval(ctx, 16.2, -10.8, 1, 1, INK);
  ctx.restore();
}

function badger(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-8, 7], -5, 5, p.stride, c("#2b2622"), c("#1c1815"), 3);
  oval(ctx, -13.5, -10, 4, 3, c("#8d8680"), -0.3);
  oval(ctx, 0, -10.5 + run * 0.2, 13.5, 7.6, c("#77706a"));
  oval(ctx, -2, -13.5 + run * 0.2, 9, 3.4, c("#8d8680"));
  oval(ctx, 1, -6 + run * 0.2, 11, 3.4, c("#3a3430"));
  ctx.save();
  ctx.translate(lunge * 3, lunge * 1.2 + run * 0.2);
  // A white face with a dark stripe from the nose, over the eye, to the ear.
  oval(ctx, 9, -16.2, 2.4, 2.2, c("#2b2622"));
  oval(ctx, 13.5, -10.5, 7.4, 5.4, c("#f4efe6"));
  ctx.fillStyle = c("#2b2622");
  ctx.beginPath();
  ctx.moveTo(20, -11);
  ctx.quadraticCurveTo(15, -15.5, 8, -15.6);
  ctx.quadraticCurveTo(7.4, -12.4, 9.6, -11);
  ctx.quadraticCurveTo(15, -11.6, 20, -10);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 9.2, -16.6, 1.1, 0.9, c("#f4efe6"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -7.6, 20, -8, 16, -5.4 + lunge);
  oval(ctx, 20.6, -10.2, 1.5, 1.4, INK);
  oval(ctx, 14, -13, 1, 1, c("#f4efe6"));
  ctx.restore();
}

function wolf(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-9, 8], -9, 9.5, p.stride, c("#3b414c"), c("#2a2f38"), 2.4);
  oval(ctx, -17, -12 - run * 0.3, 8.5, 3.8, c("#474e5a"), 0.5);
  oval(ctx, -21, -9.4 - run * 0.3, 3, 2.4, c("#2a2f38"), 0.5);
  oval(ctx, 0, -14 + run * 0.2, 13.5, 6.6, c("#5c6472"));
  oval(ctx, -2, -16.6 + run * 0.2, 10, 3.4, c("#474e5a"));
  oval(ctx, 5, -10.6 + run * 0.2, 7, 3, c("#c9ccd2"));
  // A ruff at the neck.
  oval(ctx, 9.5, -15, 5.2, 6.2, c("#6a7280"), 0.5);
  ctx.save();
  ctx.translate(lunge * 4.5, lunge * 2 + run * 0.2);
  oval(ctx, 13.5, -19, 6.4, 5.4, c("#5c6472"));
  tri(ctx, c("#474e5a"), 9.4, -22, 10.4, -30, 13.4, -23);
  tri(ctx, c("#5c6472"), 13.4, -22.6, 16, -29.4, 17.8, -21.6);
  oval(ctx, 20, -16.8, 5.6, 2.8, c("#c9ccd2"));
  // Jaw and teeth, showing when it bites.
  if (lunge > 0.2) {
    tri(ctx, c("#7d2a22"), 16, -15, 24, -15.4, 17.5, -11.4 + lunge * 2);
    for (let i = 0; i < 3; i++) tri(ctx, c(CREAM), 18.6 + i * 1.8, -15.2, 19.8 + i * 1.8, -15.2, 19.2 + i * 1.8, -13.6);
  }
  oval(ctx, 25, -17.4, 1.6, 1.4, INK);
  oval(ctx, 15.4, -20.4, 1.5, 1.4, c(STRAW));
  oval(ctx, 15.8, -20.4, 0.7, 1, INK);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13, -23);
  ctx.lineTo(17.6, -21.4);
  ctx.stroke();
  ctx.restore();
}

/** Cluck & Cover's hawk: broad wings beating, a hooked beak, talons out. On the ground it hops, wings half up. */
function hawk(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const beat = Math.sin(p.tick * (p.flying ? 0.24 : 0.5)) * (p.flying ? 1 : 0.35) + (p.flying ? 0 : 0.5);
  const hop = p.flying ? Math.sin(p.tick * 0.12) * 1.5 : -Math.abs(Math.sin(p.stride * 0.7)) * 3;
  ctx.translate(lunge * 3, (p.flying ? -30 : -9) + hop + lunge * 2);
  for (const s of [-1, 1]) {
    ctx.fillStyle = c(s < 0 ? "#5b3a22" : "#6f4a2c");
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-10, -14 * beat * s - 6 * s, -30, -18 * beat * s - 2);
    ctx.quadraticCurveTo(-14, -4 * s, 6, 0);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, 0, 0, 13, 6, c("#7a5030"));
  oval(ctx, 2, 2, 9, 3.5, c("#e8d8b8"));
  tri(ctx, c("#5b3a22"), -12, -2, -22, -5, -22, 4);
  oval(ctx, 12, -3, 5, 4.5, c("#7a5030"));
  oval(ctx, 13.5, -4, 1.2, 1.2, INK);
  ctx.fillStyle = c(STRAW_DEEP);
  ctx.beginPath();
  ctx.moveTo(16, -4);
  ctx.quadraticCurveTo(21, -3, 18, 1 + lunge * 2);
  ctx.lineTo(16, -1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(STRAW_DEEP);
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const lx of [-2, 3]) {
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx + (p.flying ? -3 : 0), p.flying ? 8 : 9 - hop);
  }
  ctx.stroke();
}

/** A magpie: black and white, a long tail with a green shine, and whatever it has stolen in its beak. */
function magpie(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const beat = Math.sin(p.tick * 0.5);
  ctx.translate(0, -26 + Math.sin(p.tick * 0.16) * 1.5);
  // Tail, long and straight back.
  ctx.fillStyle = c("#1f4f4a");
  ctx.beginPath();
  ctx.moveTo(-8, -1.5);
  ctx.lineTo(-27, -3);
  ctx.lineTo(-27, 1);
  ctx.lineTo(-8, 2.5);
  ctx.closePath();
  ctx.fill();
  // The far wing, then the body, then the near wing over it.
  for (const s of [-1, 1]) {
    if (s > 0) {
      oval(ctx, 0, 0, 10, 5.4, c("#1d1b22"));
      oval(ctx, -1, 2.2, 7, 3, c("#f4efe6"));
    }
    ctx.fillStyle = c(s < 0 ? "#141318" : "#24384f");
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.quadraticCurveTo(-7, -12 * beat * s - 5 * s, -19, -14 * beat * s - 2);
    ctx.quadraticCurveTo(-9, -3 * s, 5, 0);
    ctx.closePath();
    ctx.fill();
    if (s > 0) oval(ctx, -9, -7 * beat - 2, 4, 2, c("#f4efe6"), 0.3 * beat);
  }
  oval(ctx, 10, -2.6, 4.6, 4.2, c("#1d1b22"));
  tri(ctx, c("#2b1a12"), 13.6, -4, 17, -2.2, 13.6, -0.8);
  oval(ctx, 11.2, -3.6, 1.2, 1.2, c("#f4efe6"));
  oval(ctx, 11.5, -3.6, 0.6, 0.6, INK);
  if (p.loot) {
    oval(ctx, 17.6, -0.4, 2.4, 4.2, c(STRAW_DEEP), 0.9);
    oval(ctx, 17.6, -0.6, 1.9, 3.6, c(STRAW), 0.9);
  }
}

/** A mole: velvet, pink at both ends, and paws like spades. Underground, just the earth it shoulders up. */
function mole(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  if (p.under) {
    const heave = Math.sin(p.tick * 0.3) * 1.2;
    // The run it leaves behind it, then the mound it is under.
    for (let i = 1; i <= 4; i++) oval(ctx, -8 - i * 9, -1, 5 - i * 0.6, 2.2 - i * 0.3, "#7a5233");
    ctx.fillStyle = "#7a5233";
    ctx.beginPath();
    ctx.ellipse(6, 0, 15, 8 + heave, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#96703f";
    ctx.beginPath();
    ctx.ellipse(4, -1, 9, 5 + heave, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    oval(ctx, 13, -1.4, 2.4, 1.6, "#5a3b22");
    oval(ctx, -4, -1, 2.8, 1.6, "#5a3b22");
    oval(ctx, 18 + heave, -4 - heave, 1.4, 1.4, "#96703f");
    return;
  }
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  oval(ctx, -13, -6.5, 3, 1.6, c("#e8a6a0"), -0.3);
  oval(ctx, 0, -7.5 + run * 0.2, 12.5, 7.2, c("#4a4048"));
  oval(ctx, -2, -10.4 + run * 0.2, 8, 3, c("#5c515a"));
  // Hind paw, then the big digging paw at the front, working as it walks.
  oval(ctx, -7 + Math.sin(p.stride) * 2, -0.8, 3.6, 1.8, c("#e8a6a0"));
  ctx.save();
  ctx.translate(lunge * 3, lunge + run * 0.2);
  oval(ctx, 12, -8, 6, 5.4, c("#4a4048"));
  ctx.fillStyle = c("#e8a6a0");
  ctx.beginPath();
  ctx.moveTo(16, -10.5);
  ctx.lineTo(21, -7.6);
  ctx.lineTo(16, -5.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 20.4, -7.6, 1.5, 1.4, c("#d77a78"));
  oval(ctx, 13.2, -10, 0.8, 0.8, INK);
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 15, -5.6, 19.6, -6, 16, -3.4 + lunge);
  ctx.restore();
  ctx.save();
  ctx.translate(8, -2.4);
  ctx.rotate(Math.sin(p.stride + 1) * 0.5 - lunge * 0.8);
  oval(ctx, 2.6, 0, 4.4, 2.6, c("#e8a6a0"));
  for (const dy of [-1.6, 0, 1.6]) tri(ctx, c(CREAM), 6, dy - 0.7, 9.4, dy, 6, dy + 0.7);
  ctx.restore();
}

/** Reynard: an old fox, longer than a wolf, grey about the muzzle, with a torn ear and a feather he did not grow himself. */
function reynard(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 1.1;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  // Down in an instant, then only his hindquarters move.
  const low = Math.min(1, up * 6);
  const wiggle = up > 0.3 ? Math.sin(p.tick * 0.55) * 1.3 : 0;
  const dash = !!p.dash;
  const sock = "#38211a";
  if (dash) {
    // All four feet off the ground, two forward and two back.
    ctx.lineCap = "round";
    ctx.lineWidth = 2.9;
    for (const [color, dy] of [["#241510", -2], [sock, 0]] as const) {
      ctx.strokeStyle = c(color);
      ctx.beginPath();
      ctx.moveTo(-11, -9 + dy);
      ctx.lineTo(-23, -3.5 + dy);
      ctx.moveTo(10, -9 + dy);
      ctx.lineTo(23, -4 + dy);
      ctx.stroke();
    }
  } else {
    ctx.save();
    ctx.translate(0, low * 0.4);
    legs(ctx, [-11, 8.5], -8 + low * 3.4, 8 - low * 1.6, low ? 0.9 : p.stride, c(sock), c("#241510"), 2.9);
    ctx.restore();
  }
  // The brush: thick in the middle, dark before the tip, and the tip gone grey.
  ctx.save();
  ctx.translate(-12, -13 - low * 1.5);
  ctx.rotate(dash ? 0.06 : 0.12 + low * 0.5 + wiggle * 0.09 + run * 0.04);
  ctx.fillStyle = c("#b9502a");
  ctx.beginPath();
  ctx.moveTo(3, -2);
  ctx.quadraticCurveTo(-8, -10.5, -19, -4.4);
  ctx.lineTo(-18, 3.4);
  ctx.quadraticCurveTo(-8, 7.4, 3, 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c("#ddd3c4");
  ctx.beginPath();
  ctx.moveTo(-15.6, -5.8);
  ctx.quadraticCurveTo(-23, -4.6, -25.6, 1.4);
  ctx.quadraticCurveTo(-20, 5, -14.8, 4.6);
  ctx.lineTo(-16.6, 2.2);
  ctx.lineTo(-14.6, -0.4);
  ctx.lineTo(-16.8, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Body: a lean back, haunches, and a grey shirt front. Crouched, the front end goes down and the back end stays up.
  ctx.save();
  ctx.translate(0, low * 4 + run * 0.2);
  ctx.rotate(low * 0.19);
  if (dash) ctx.scale(1.12, 0.86);
  oval(ctx, 0, -13, 15.5, 6.6, c("#c9582c"));
  oval(ctx, -9, -12.4 + wiggle * 0.5, 7, 6.6, c("#c9582c"));
  oval(ctx, -1, -16.6, 11, 3, c("#a94724"));
  oval(ctx, 9.4, -10.6, 6.4, 4.4, c("#ddd3c4"));
  ctx.restore();
  // Head.
  ctx.save();
  ctx.translate(lunge * 4 + (dash ? 3 : 0), lunge * 2 + run * 0.2 + low * 10 + (dash ? 3.4 : 0));
  ctx.translate(13, -20);
  ctx.rotate(low * (p.look ?? 0) * 0.34 - lunge * 0.06);
  ctx.translate(-13, 20);
  // Ears go flat when he means it.
  const flat = dash ? 1 : low * 0.55;
  ctx.save();
  ctx.translate(9, -25);
  ctx.rotate(-0.12 - flat * 0.9);
  // The feather, then the torn ear over its quill.
  ctx.save();
  ctx.translate(-2, -1);
  ctx.rotate(-0.72 + run * 0.03);
  // Green, off some rooster's tail: it shows against his fur and against a pale card.
  oval(ctx, 0, -7.6, 2.6, 7.6, c(LEAF));
  tri(ctx, c("#1f6650"), -2.2, -11, 0, -16, 2.2, -11);
  ctx.fillStyle = c("#bfe0cf");
  ctx.fillRect(-0.4, -11, 0.8, 11.4);
  ctx.restore();
  ctx.fillStyle = c("#c9582c");
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.lineTo(-3, -10.6);
  ctx.lineTo(-0.6, -7.8);
  ctx.lineTo(-1.2, -4);
  ctx.lineTo(2, -5.6);
  ctx.lineTo(4.4, 1.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(16.4, -25);
  ctx.rotate(0.1 - flat * 0.9);
  tri(ctx, c("#c9582c"), -3.6, 2.4, 0.6, -8.8, 3.4, 2);
  tri(ctx, c(sock), -1.2, -3.6, 0.6, -8.8, 1.9, -3.4);
  ctx.restore();
  oval(ctx, 13.5, -20, 8.6, 7.2, c("#c9582c"));
  // Grey whiskers off the cheek, and a long grey muzzle.
  ctx.fillStyle = c("#ddd3c4");
  ctx.beginPath();
  ctx.moveTo(14.6, -19.4);
  ctx.quadraticCurveTo(22, -20.6, 28.4, -17);
  ctx.quadraticCurveTo(27, -13, 19, -12.6);
  ctx.lineTo(13.4, -9.6);
  ctx.lineTo(13, -12.6);
  ctx.lineTo(8.4, -11.6);
  ctx.lineTo(10, -14.6);
  ctx.quadraticCurveTo(11.6, -18.6, 14.6, -19.4);
  ctx.closePath();
  ctx.fill();
  if (lunge > 0.2) {
    tri(ctx, c("#7d2a22"), 17, -13.4, 26.6, -14, 18.6, -9.6 + lunge * 1.4);
    tri(ctx, c(CREAM), 23, -14.2, 25, -14.2, 24, -12);
  } else {
    ctx.strokeStyle = c("#8f8478");
    ctx.lineWidth = 0.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(25.6, -14.4);
    ctx.quadraticCurveTo(21, -13.6, 18, -15.6);
    ctx.stroke();
  }
  oval(ctx, 27.8, -17.6, 2, 1.7, INK);
  // One yellow eye, half shut, under a grey brow.
  oval(ctx, 16.6, -21, 2.2, 1.9, c(STRAW));
  oval(ctx, 17.2, -20.9, 0.9, 1.5, INK);
  ctx.strokeStyle = c("#ddd3c4");
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13.4, -24);
  ctx.lineTo(19.4, -22.6);
  ctx.stroke();
  ctx.restore();
}

/** Bruin, the bear: as big as a lane is deep, with a paw he draws back before he swats. */
function bruin(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const run = Math.sin(p.stride) * 0.7;
  const up = p.windup ?? 0;
  legs(ctx, [-9, 7], -7, 7.5, p.stride, c("#5e3b22"), c("#472b18"), 4.6);
  oval(ctx, -15, -15, 3, 2.6, c("#5e3b22"));
  oval(ctx, 0, -15 + run * 0.2, 15.5, 9.6, c("#7a4f2e"));
  oval(ctx, -2, -19.5 + run * 0.2, 11, 4.4, c("#8b5d38"));
  oval(ctx, 2, -9.4 + run * 0.2, 11, 3.6, c("#5e3b22"));
  // The swatting paw: back and up as he winds up, down hard at the end.
  if (up > 0) {
    ctx.save();
    ctx.translate(9, -14);
    ctx.rotate(-2.4 * Math.min(1, up * 1.4) + (up > 0.85 ? (up - 0.85) * 22 : 0));
    ctx.strokeStyle = c("#7a4f2e");
    ctx.lineWidth = 5.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 3);
    ctx.stroke();
    oval(ctx, 12, 3.6, 4.2, 3.6, c("#5e3b22"));
    for (const dy of [-2, 0, 2]) tri(ctx, c(CREAM), 15, 3 + dy, 18, 3.6 + dy, 15, 4.4 + dy);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(up * -1.5, run * 0.2 - up * 1.5);
  oval(ctx, 9.6, -26.4, 3, 3, c("#5e3b22"));
  oval(ctx, 17, -26.6, 2.8, 2.8, c("#7a4f2e"));
  oval(ctx, 14, -20, 7.6, 7, c("#7a4f2e"));
  oval(ctx, 9.8, -26.2, 1.4, 1.4, c("#c9a27a"));
  oval(ctx, 19, -17.6, 4.6, 3.6, c("#c9a27a"));
  // The mouth is open when he roars or has his paw up.
  if (up > 0.1) oval(ctx, 19.6, -15.6, 2.6, 1.6 + up, c("#7d2a22"));
  oval(ctx, 22.6, -19, 1.8, 1.5, INK);
  oval(ctx, 15.6, -22, 1.1, 1.1, INK);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13.4, -24.4);
  ctx.lineTo(17.6, -23.2);
  ctx.stroke();
  ctx.restore();
}

const DRAW: Record<RaiderId, (ctx: Ctx, p: RaiderPose, c: (hex: string) => string) => void> = {
  fox, bucket: fox, weasel, badger, wolf, hawk, magpie, mole, reynard, bruin,
};

/**
 * Draws a raider walking left, with its nose on the origin and its feet on the ground line.
 * The caller positions it.
 */
export function drawRaider(ctx: Ctx, kind: RaiderId, p: RaiderPose) {
  const { z, nose } = SIZE[kind];
  ctx.save();
  if (p.stuck && !p.under) {
    // Honey round its feet.
    oval(ctx, nose * z, 1, nose * z * 0.8, 5, "rgba(240,184,64,0.75)");
    oval(ctx, nose * z * 0.7, 2, nose * z * 0.3, 2.4, "rgba(255,226,140,0.8)");
  }
  // Walking left, towards the henhouse; a magpie on its way out is the only thing that faces the other way.
  ctx.scale(p.away ? z : -z, z);
  ctx.translate(-nose, 0);
  DRAW[kind](ctx, kind === "bucket" ? p : { ...p, bucket: 0 }, p.flash ? white : (hex) => hex);
  ctx.restore();
}
