import type { ActId, RaiderId } from "../../game/core/types";
import { ACTS } from "../../game/raiders/acts";
import { CREAM, INK } from "../../palette";
import { STILL, drawRaider, raiderHeight, raiderLength } from "./critters";

// What raiders bring along to do things together with, and a picture of each pair of them as they come.

type Ctx = CanvasRenderingContext2D;

const RAIL = "#c08a4c";
const RUNG = "#e0b06a";

/** A ladder from its foot to its top. */
export function drawLadder(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, wide = 15) {
  const long = Math.hypot(x2 - x1, y2 - y1);
  const dx = (x2 - x1) / long, dy = (y2 - y1) / long;
  const nx = (-dy * wide) / 2, ny = (dx * wide) / 2;
  const n = Math.max(3, Math.round(long / 24));
  const trace = () => {
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x1 + nx * s, y1 + ny * s);
      ctx.lineTo(x2 + nx * s, y2 + ny * s);
    }
    for (let i = 1; i < n; i++) {
      const x = x1 + (x2 - x1) * (i / n), y = y1 + (y2 - y1) * (i / n);
      ctx.moveTo(x - nx, y - ny);
      ctx.lineTo(x + nx, y + ny);
    }
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = "round";
  // Dark round the outside, to stand out on grass and fur alike.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  trace();
  ctx.strokeStyle = RAIL;
  ctx.lineWidth = 4.4;
  trace();
  ctx.strokeStyle = RUNG;
  ctx.lineWidth = 1.6;
  trace();
  ctx.restore();
}

/** Rings going out from a mouth, down the lane and up and down across the ones beside it. `at` is how far along they are, from 0 to 1. */
export function drawRings(ctx: Ctx, x: number, y: number, far: number, at: number, n = 3) {
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const u = (at + i / n) % 1;
    ctx.globalAlpha = Math.min(1, u * 5, (1 - u) * 2.2) * 0.9;
    for (const [hex, w] of [[INK, 6.5], [CREAM, 3.4]] as const) {
      ctx.strokeStyle = hex;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(x, y, 16 + far * u, Math.PI * 0.68, Math.PI * 1.42);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Where somebody sat up on a back is: how far along it from his nose, over and above being a little behind him, and how far up. */
export const saddle = (kind: RaiderId) => (kind === "bruin" ? { along: 34, up: 93 } : { along: -14, up: 34 });

/** How much room a picture of each takes, in the measure of the yard. */
export const ACT_SIZE: Record<ActId, { long: number; tall: number }> = {
  rider: { long: raiderLength("badger") + 16, tall: 72 }, ladder: { long: 176, tall: 66 }, hole: { long: 150, tall: 56 }, howl: { long: raiderLength("wolf") + 34, tall: 100 },
};

/** The pair of them stood still, with the first one's nose at the origin and their feet on the line. */
export function drawAct(ctx: Ctx, act: ActId, kind: RaiderId = ACTS[act].lead) {
  const at = (x: number, y: number, k: RaiderId, more = {}) => {
    ctx.save();
    ctx.translate(x, y);
    drawRaider(ctx, k, { ...STILL, ...more });
    ctx.restore();
  };
  if (act === "rider") {
    const { along, up } = saddle(kind);
    at(24 + along, -up, "weasel");
    at(0, 0, kind);
  } else if (act === "ladder") {
    at(84, 0, "fox");
    at(0, 0, "bucket");
    drawLadder(ctx, 168, -27, 40, -29);
  } else if (act === "hole") {
    ctx.translate(76, 0);
    drawHole(ctx, 1);
    ctx.translate(-76, 0);
    at(0, 0, "mole");
  } else {
    at(26, 0, "wolf", { howl: 1 });
    drawRings(ctx, 44, -raiderHeight("wolf") + 6, 40, 0.55, 2);
  }
}

/** The hole a mole has left, with a fox in it who is `out` of it by so much, from 0 to 1. */
export function drawHole(ctx: Ctx, out: number) {
  const w = 33;
  const half = (from: number, to: number, hex: string, dy: number, rx: number, ry: number) => {
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.ellipse(w, dy, rx, ry, 0, from, to);
    ctx.fill();
  };
  half(0, Math.PI * 2, "#7a5233", 0, w + 7, 13);
  half(0, Math.PI * 2, INK, -1, w - 2, 8.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-20, -110, 130, 110);
  ctx.clip();
  // Ears first, and then the rest of her, nose in the air.
  ctx.translate(18, 34 - out * 52);
  ctx.rotate(0.85);
  drawRaider(ctx, "fox", STILL);
  ctx.restore();
  half(0, Math.PI, "#96703f", -1, w + 5, 13);
  half(0, Math.PI, "#7a5233", 3, w + 7, 11);
}
