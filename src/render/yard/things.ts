import type { ShotKind } from "../../game/core/types";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";

// Everything in the yard that is not a chicken, a raider or the grass. The egg, the quill, the
// honey pot and the bale are drawn as they are in Cluck & Cover; the corn and the boot are new.

type Ctx = CanvasRenderingContext2D;

export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

/** A star, point up, for a bird with her upgrade. */
export function drawStar(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.46 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

/** A heart, for a chicken with a trait. `r` is half of how wide it is. */
export function drawHeart(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  for (const s of [-1, 1]) {
    ctx.bezierCurveTo(x + s * r * 1.1, y + r * 0.2, x + s * r * 1.3, y - r * 0.95, x + s * r * 0.5, y - r * 0.85);
    ctx.quadraticCurveTo(x + s * r * 0.12, y - r * 0.8, x, y - r * 0.4);
    ctx.lineTo(x, y + r);
  }
  ctx.fill();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function fillRound(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

/** A green olive `r` across, with the red end of its stuffing to be seen, or not. */
export function olive(ctx: Ctx, x: number, y: number, r: number, stuffed = true) {
  oval(ctx, x, y, r * 1.15, r * 0.95, "#5f7030");
  oval(ctx, x - r * 0.1, y - r * 0.15, r * 0.95, r * 0.7, "#8fa445");
  if (stuffed) oval(ctx, x + r * 0.62, y + r * 0.05, r * 0.36, r * 0.42, BARN);
}

/** Draws one kind of shot at the origin, heading right. `t` animates it; `z` is its size. */
export function drawShot(ctx: Ctx, kind: ShotKind, z: number, t: number) {
  ctx.save();
  switch (kind) {
    case "egg":
      ctx.rotate(t * 0.3);
      oval(ctx, 0, 0, z * 1.0, z * 1.3, CREAM);
      oval(ctx, z * 0.15, z * 0.5, z * 0.62, z * 0.48, CREAM_DEEP);
      break;
    case "quill":
      // A feather thrown like a dart: a stiff shaft with the vane swept back.
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = z * 0.34;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-z * 3.4, 0);
      ctx.lineTo(z * 2, 0);
      ctx.stroke();
      ctx.fillStyle = BARN;
      ctx.beginPath();
      ctx.moveTo(-z * 3.4, 0);
      ctx.quadraticCurveTo(-z * 2, -z * 1.5, 0, 0);
      ctx.quadraticCurveTo(-z * 2, z * 1.5, -z * 3.4, 0);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(z * 2.6, 0);
      ctx.lineTo(z * 1.4, -z * 0.5);
      ctx.lineTo(z * 1.4, z * 0.5);
      ctx.closePath();
      ctx.fill();
      break;
    case "honey":
      // A little pot of honey, dripping.
      ctx.rotate(t * 0.18);
      oval(ctx, 0, z * 0.15, z * 1.05, z * 0.95, "#c98a2a");
      oval(ctx, 0, -z * 0.15, z * 0.95, z * 0.55, "#f0b840");
      ctx.fillStyle = "#8a5a22";
      ctx.fillRect(-z * 0.75, -z * 0.95, z * 1.5, z * 0.35);
      oval(ctx, z * 0.55, z * 0.95, z * 0.22, z * 0.36, "#f0b840");
      break;
    case "nail":
      // A nail, point first, with a shine along it.
      ctx.fillStyle = "#6d767e";
      ctx.fillRect(-z * 1.7, -z * 0.55, z * 0.42, z * 1.1);
      ctx.fillStyle = "#9aa3ab";
      ctx.beginPath();
      ctx.moveTo(-z * 1.4, -z * 0.26);
      ctx.lineTo(z * 1.1, -z * 0.26);
      ctx.lineTo(z * 1.9, 0);
      ctx.lineTo(z * 1.1, z * 0.26);
      ctx.lineTo(-z * 1.4, z * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e3e8ec";
      ctx.fillRect(-z * 1.3, -z * 0.26, z * 2.3, z * 0.18);
      break;
    case "clod":
      // A clod of earth, grit and all: Cluck & Cover's.
      ctx.rotate(t * 0.2);
      oval(ctx, 0, 0, z * 1.1, z * 0.95, "#7a5233");
      for (const [gx, gy, gr] of [
        [-0.5, -0.2, 0.34], [0.3, -0.4, 0.3], [0.1, 0.3, 0.4], [-0.3, 0.4, 0.26], [0.6, 0.1, 0.24],
      ]) oval(ctx, gx * z, gy * z, gr * z * 0.6, gr * z * 0.6, gr > 0.3 ? "#5a3b22" : "#96701f");
      break;
    case "olive":
      ctx.rotate(-t * 0.25);
      olive(ctx, 0, 0, z);
      break;
    case "stone":
      // A flat grey pebble, spinning: Cluck & Cover's skimming stone.
      ctx.rotate(t * 0.4);
      oval(ctx, 0, 0, z * 1.35, z * 0.75, "#8d867e");
      oval(ctx, -z * 0.2, -z * 0.15, z * 0.9, z * 0.42, "#b2aba3");
      break;
    case "boot":
      // An old boot, laces flying, turning end over end.
      ctx.rotate(t * 0.22);
      ctx.fillStyle = "#6b4028";
      ctx.beginPath();
      ctx.moveTo(-z * 0.9, -z * 1.5);
      ctx.lineTo(z * 0.2, -z * 1.5);
      ctx.lineTo(z * 0.3, z * 0.1);
      ctx.quadraticCurveTo(z * 1.7, z * 0.2, z * 1.7, z * 0.95);
      ctx.lineTo(-z * 0.9, z * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#3f2316";
      ctx.fillRect(-z * 1, z * 0.9, z * 2.8, z * 0.36);
      ctx.fillStyle = "#8a5f3a";
      ctx.fillRect(-z * 0.9, -z * 1.5, z * 1.1, z * 0.34);
      ctx.strokeStyle = CREAM_DEEP;
      ctx.lineWidth = z * 0.16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(z * 0.15, -z * 0.7);
      ctx.lineTo(z * 0.9, -z * 1.3);
      ctx.moveTo(z * 0.2, -z * 0.3);
      ctx.lineTo(z * 1, -z * 0.5);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/** A cob of corn, standing in for the yard's money. `z` is half its length. A golden one is brighter, in a white husk. */
export function drawCorn(ctx: Ctx, x: number, y: number, z: number, tilt = -0.5, golden = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // The husk, peeled back either side.
  ctx.fillStyle = golden ? "#fff6e3" : LEAF;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, z * 0.95);
    ctx.quadraticCurveTo(s * z * 1.05, z * 0.7, s * z * 0.8, -z * 0.25);
    ctx.quadraticCurveTo(s * z * 0.45, z * 0.3, 0, z * 0.95);
    ctx.fill();
  }
  oval(ctx, 0, 0, z * 0.5, z, golden ? "#e08a1e" : STRAW_DEEP);
  oval(ctx, 0, -z * 0.04, z * 0.43, z * 0.93, golden ? "#ffb52e" : STRAW);
  // Kernels: three rows of dots.
  ctx.fillStyle = golden ? "#fff3b0" : "#fbe08a";
  for (let row = -3; row <= 3; row++) for (const dx of [-0.22, 0, 0.22]) {
    if (Math.abs(row) === 3 && dx !== 0) continue;
    ctx.beginPath();
    ctx.arc(dx * z, row * z * 0.24, z * 0.085, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A golden cob, with a glint that goes round it. */
export function drawGoldCob(ctx: Ctx, x: number, y: number, z: number, t: number) {
  oval(ctx, x, y, z * 1.45, z * 1.45, "rgba(255,214,90,0.32)");
  drawCorn(ctx, x, y, z, -0.5 + Math.sin(t * 0.06) * 0.1, true);
  const a = t * 0.05;
  const k = 0.5 + 0.5 * Math.sin(t * 0.13);
  drawStar(ctx, x + Math.cos(a) * z * 0.95, y + Math.sin(a) * z * 0.95, z * (0.16 + k * 0.2), "#fffbe8");
}

/** Speckles, as places on an egg in shares of its width and height, and how big each is. */
const SPECKLES = [[-0.4, -0.2, 0.13], [0.15, -0.5, 0.1], [0.42, 0.05, 0.12], [-0.12, 0.12, 0.09], [-0.5, 0.35, 0.09], [0.2, 0.5, 0.13], [-0.2, 0.68, 0.08], [0.55, 0.42, 0.07]] as const;

/** One of the big eggs in a yard of them, sitting in a twist of straw. A speckled one has a chicken in. `rock` tips it. */
export function drawEgg(ctx: Ctx, x: number, y: number, speckled: boolean, rock: number) {
  oval(ctx, x, y + 3, 34, 9, "rgba(20,8,2,0.24)");
  ctx.strokeStyle = STRAW_DEEP;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const [dx, dy, len] of [[-34, 1, 22], [-20, 6, 26], [4, 6, 26], [14, 0, 22]]) {
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx + len, y + dy - 3);
  }
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock);
  const w = 25;
  const h = 33;
  ctx.fillStyle = speckled ? "#cfe3dc" : CREAM;
  ctx.beginPath();
  ctx.moveTo(0, -h * 2);
  ctx.bezierCurveTo(w * 0.85, -h * 2, w * 1.2, -h * 0.95, w, -h * 0.55);
  ctx.bezierCurveTo(w * 0.8, h * 0.06, -w * 0.8, h * 0.06, -w, -h * 0.55);
  ctx.bezierCurveTo(-w * 1.2, -h * 0.95, -w * 0.85, -h * 2, 0, -h * 2);
  ctx.fill();
  oval(ctx, w * 0.12, -h * 0.5, w * 0.7, h * 0.36, speckled ? "#b4cfc5" : CREAM_DEEP);
  oval(ctx, -w * 0.34, -h * 1.42, w * 0.2, h * 0.24, "rgba(255,255,255,0.75)", 0.5);
  if (speckled) for (const [sx, sy, r] of SPECKLES) oval(ctx, sx * w, -h * 0.95 + sy * h * 0.9, r * w * 1.25, r * w, "#4f8a78");
  ctx.restore();
  ctx.strokeStyle = STRAW;
  ctx.beginPath();
  for (const [dx, dy, len] of [[-30, 5, 24], [-8, 8, 22], [10, 4, 20]]) {
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx + len, y + dy - 4);
  }
  ctx.stroke();
}

/** A round bale of straw on its side, turning as it rolls: Cluck & Cover's. `r` is its radius. */
export function drawBale(ctx: Ctx, x: number, y: number, r: number, spin: number) {
  ctx.save();
  ctx.translate(x, y - r);
  ctx.rotate(spin);
  oval(ctx, 0, 0, r, r, STRAW_DEEP);
  oval(ctx, 0, 0, r - r * 0.14, r - r * 0.14, STRAW);
  ctx.strokeStyle = "#b98a3a";
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 6; a += 0.3) {
    const k = r * 0.1 + (a / (Math.PI * 6)) * (r * 0.72);
    ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  ctx.stroke();
  // Twine round the outside, so the turning shows.
  ctx.strokeStyle = BARN_DEEP;
  ctx.lineWidth = r * 0.11;
  ctx.beginPath();
  ctx.moveTo(-r + 1, 0);
  ctx.lineTo(r - 1, 0);
  ctx.stroke();
  ctx.restore();
}

/** The earth Shelly has pulled up round herself. Drawn over her feet. */
export function drawMound(ctx: Ctx, x: number, y: number, live: boolean, tick: number) {
  ctx.fillStyle = "#7a5233";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 32, 13, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(x + 32, y + 6);
  ctx.lineTo(x - 32, y + 6);
  ctx.fill();
  oval(ctx, x - 14, y - 3, 7, 3.4, "#96703f");
  oval(ctx, x + 12, y - 1, 5, 2.4, "#5a3b22");
  if (live && tick % 50 < 25) {
    // Dug in: a red light, blinking.
    oval(ctx, x + 22, y - 9, 4.2, 4.2, BARN);
    oval(ctx, x + 21, y - 10, 1.6, 1.6, "#f6a08e");
  }
}

/** The red of a bar: lighter than the barn's, which to some eyes is as dark as the bar it would be on. */
export const BAR_RED = "#e2604a";
/** Below this much of her health, one of ours is in trouble. */
const LOW = 0.4;

/**
 * A small bar over something that has taken a knock: one of `ours`, a raider (`theirs`), or a raider that is `mending`.
 * Red and green are the same to some, so one of ours who is nearly done for has a pale ring round hers as well, and one that is filling up again has a plus at the end.
 */
export function drawBar(ctx: Ctx, x: number, y: number, w: number, part: number, whose: "ours" | "theirs" | "mending") {
  const low = whose === "ours" && part <= LOW;
  if (low) for (const [out, color] of [[4.6, INK], [3.1, CREAM]] as const) fillRound(ctx, x - w / 2 - out, y - out, w + out * 2, 5 + out * 2, 2.5 + out, color);
  fillRound(ctx, x - w / 2 - 1.5, y - 1.5, w + 3, 8, 4, INK);
  fillRound(ctx, x - w / 2, y, Math.max(5, w * Math.max(0, Math.min(1, part))), 5, 2.5, whose === "theirs" || low ? BAR_RED : LEAF);
  if (whose !== "mending") return;
  const px = x + w / 2 + 3, py = y + 2.5;
  oval(ctx, px, py, 8.5, 8.5, INK);
  ctx.fillStyle = CREAM;
  ctx.fillRect(px - 5.5, py - 1.6, 11, 3.2);
  ctx.fillRect(px - 1.6, py - 5.5, 3.2, 11);
}

/** A lily pad, for Puddles to sit on. */
export function drawPad(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 40, 13, "#3f7f5a");
  ctx.fillStyle = "#4f9a61";
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 36, 11, 0, 0.35, Math.PI * 2 - 0.1);
  ctx.lineTo(x, y - 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3f7f5a";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const a of [2.2, 3.2, 4.2, 5.2]) {
    ctx.moveTo(x, y - 1);
    ctx.lineTo(x + Math.cos(a) * 30, y - 1 + Math.sin(a) * 9);
  }
  ctx.stroke();
}

/** Rings on the water round something standing or swimming in it. */
export function drawRipple(ctx: Ctx, x: number, y: number, w: number, tick: number) {
  const k = (tick % 60) / 60;
  ctx.strokeStyle = `rgba(230,245,251,${0.7 * (1 - k)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, w * (0.5 + k * 0.4), 5 + k * 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(90,169,201,0.85)";
  ctx.beginPath();
  ctx.ellipse(x, y + 3, w * 0.5, 6, 0, 0, Math.PI);
  ctx.fill();
}

/** A bucket the right way up, as Maggie has them: `left` is how much of it is, from 0 to 1. It dents as it goes. */
export function drawPail(ctx: Ctx, x: number, y: number, left: number, turn = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn - (1 - left) * 0.22);
  ctx.strokeStyle = "#6d767e";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -24, 13, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.fillStyle = "#9aa3ab";
  ctx.beginPath();
  ctx.moveTo(-15, -26);
  ctx.lineTo(15, -26);
  ctx.lineTo(11, 0);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, -26, 15, 4, "#c3cad0");
  oval(ctx, 0, -25.4, 12.4, 2.8, "#6d767e");
  ctx.fillStyle = "#7a848c";
  ctx.fillRect(-12.6, -10, 25.2, 3);
  if (left < 0.67) oval(ctx, 5, -17, 4, 3, "#6d767e", 0.4);
  if (left < 0.34) oval(ctx, -5, -5, 3.6, 2.6, "#6d767e", -0.3);
  ctx.restore();
}
