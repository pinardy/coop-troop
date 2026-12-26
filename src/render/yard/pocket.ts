import { FIREWORK, POCKETS, pocketLeft, whyNotPocket, type PocketId } from "../../game/nights/pocket";
import { COLS } from "../../game/core/grid";
import type { Game } from "../../game/core/types";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { cardKey } from "../hud/card";
import { CELL, type Layout } from "../layout";
import { text } from "../text";
import { lively } from "./snow";
import { drawStar, fillRound, oval } from "./things";
import { drawVane } from "./vane";

// Whatever there is in a pocket: a picture of each, the button it hangs on by the hedge, the yard with it in hand, and a
// firework on its way down a lane.

type Ctx = CanvasRenderingContext2D;

function rocket(ctx: Ctx) {
  ctx.save();
  ctx.translate(50, 50);
  ctx.rotate(0.62);
  fillRound(ctx, -2.5, 6, 5, 42, 2, "#8a6238");
  fillRound(ctx, -12, -22, 24, 42, 4, BARN);
  for (const y of [-14, 4]) fillRound(ctx, -12, y, 24, 7, 0, CREAM);
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  for (const [x, y] of [[-17, -20], [0, -46], [17, -20]]) ctx.lineTo(x, y);
  ctx.fill();
  ctx.restore();
  drawStar(ctx, 22, 26, 9, STRAW);
  drawStar(ctx, 84, 66, 6, CREAM);
}

/** A hand bell, so that nobody takes it for the one on the farm's gate. */
function handBell(ctx: Ctx) {
  ctx.save();
  ctx.translate(50, 52);
  ctx.rotate(0.3);
  fillRound(ctx, -6, -44, 12, 28, 5, "#7a4f2e");
  oval(ctx, 0, 34, 8, 8, STRAW_DEEP);
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  ctx.moveTo(-30, 30);
  ctx.quadraticCurveTo(-18, 18, -17, -4);
  ctx.quadraticCurveTo(-15, -20, 0, -20);
  ctx.quadraticCurveTo(15, -20, 17, -4);
  ctx.quadraticCurveTo(18, 18, 30, 30);
  ctx.fill();
  fillRound(ctx, -32, 26, 64, 8, 4, STRAW_DEEP);
  ctx.restore();
}

function lollies(ctx: Ctx) {
  for (const [x, y, r, turn, fill] of [[34, 40, 19, -0.35, "#6fae7c"], [62, 36, 23, 0.25, BARN]] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    fillRound(ctx, -2.5, r - 4, 5, 40, 2, CREAM_DEEP);
    oval(ctx, 0, 0, r, r, fill);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let a = 0; a < 11; a += 0.4) ctx.lineTo(Math.cos(a) * a * (r / 14), Math.sin(a) * a * (r / 14));
    ctx.stroke();
    ctx.restore();
  }
}

function flourBag(ctx: Ctx) {
  oval(ctx, 50, 88, 40, 7, CREAM);
  ctx.fillStyle = CREAM_DEEP;
  ctx.beginPath();
  ctx.moveTo(24, 86);
  ctx.quadraticCurveTo(16, 56, 28, 32);
  ctx.lineTo(72, 32);
  ctx.quadraticCurveTo(84, 56, 76, 86);
  ctx.fill();
  fillRound(ctx, 24, 18, 52, 18, 6, "#d3bd93");
  oval(ctx, 50, 19, 21, 7, CREAM);
  // An ear of wheat on the front.
  fillRound(ctx, 48.5, 48, 3, 32, 1, STRAW_DEEP);
  for (const [y, s] of [[52, 1], [60, 1], [68, 1], [52, -1], [60, -1], [68, -1]]) oval(ctx, 50 + s * 6, y, 6, 3.4, STRAW_DEEP, s * -0.6);
  oval(ctx, 50, 45, 3.4, 6, STRAW_DEEP);
}

/** A tin with its lid off, and what is in it: two biscuits, bone shaped. */
function treatTin(ctx: Ctx) {
  for (const [x, y, turn] of [[36, 36, -0.5], [64, 32, 0.45]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    fillRound(ctx, -5.5, -14, 11, 34, 4, "#c98a45");
    for (const s of [-1, 1]) oval(ctx, s * 6, -16, 7.5, 7, "#c98a45");
    ctx.restore();
  }
  fillRound(ctx, 18, 46, 64, 42, 7, BARN);
  oval(ctx, 50, 47, 32, 7, BARN_DEEP);
  oval(ctx, 50, 48, 27, 4.6, INK);
  fillRound(ctx, 18, 60, 64, 19, 0, CREAM);
  // A paw on the label.
  oval(ctx, 50, 73, 6, 4.6, BARN_DEEP);
  for (const [x, y] of [[42.5, 68], [47.4, 64.6], [52.6, 64.6], [57.5, 68]]) oval(ctx, x, y, 2.4, 2.8, BARN_DEEP);
  // The lid, leaning on it.
  ctx.save();
  ctx.translate(85, 72);
  ctx.rotate(0.24);
  oval(ctx, 0, 0, 7, 19, BARN_DEEP);
  oval(ctx, -2, 0, 5.4, 17, STRAW_DEEP);
  ctx.restore();
}

const PICTURES: Record<PocketId, (ctx: Ctx) => void> = { firework: rocket, bell: handBell, lolly: lollies, flour: flourBag, vane: (ctx) => drawVane(ctx), treats: treatTin };
/** One of them, in a box a hundred across. */
export const drawPocketThing = (ctx: Ctx, id: PocketId) => PICTURES[id](ctx);

/** Whether the button is there. It goes once what was in the pocket has been used. */
export const hasPocket = (g: Game) => pocketLeft(g.pocket) > 0;

/** The lane it is at the end of. */
export const pocketRow = (l: Layout) => Math.floor((l.pocket.y + l.pocket.h / 2 - l.fy) / CELL);

/** The button, over the hedge where a thumb can reach and well clear of anything else that is tapped. */
export function pocketButton(ctx: Ctx, l: Layout, g: Game, on: boolean, keys: boolean) {
  const r = l.pocket;
  const x = r.x + r.w / 2, y = r.y + r.h / 2;
  const no = whyNotPocket(g) !== "";
  oval(ctx, x, y + 4, r.w / 2, r.h / 2, "rgba(20,8,2,0.45)");
  oval(ctx, x, y, r.w / 2, r.h / 2, on ? STRAW : "#3f2316");
  // A vane is the colour the button goes, so it keeps some of the dark behind it.
  if (on && g.pocket!.id === "vane") oval(ctx, x, y, r.w / 2 - 6, r.h / 2 - 6, "#3f2316");
  ctx.save();
  ctx.globalAlpha = no && !on ? 0.5 : 1;
  ctx.translate(x - 32, y - 43);
  ctx.scale(0.64, 0.64);
  drawPocketThing(ctx, g.pocket!.id);
  ctx.restore();
  fillRound(ctx, x - 43, y + 21, 86, 25, 12.5, on ? INK : CREAM);
  text(ctx, on ? "Back" : "Pocket", x, y + 40, 20, on ? CREAM : INK, "center", 700, 0);
  if (keys) cardKey(ctx, r.x + 6, r.y + 8, "K");
  // How many goes are left, of what has more than one in it.
  if (!POCKETS[g.pocket!.id].goes) return;
  oval(ctx, r.x + r.w - 10, r.y + 12, 15, 15, INK);
  oval(ctx, r.x + r.w - 10, r.y + 12, 12.5, 12.5, CREAM);
  text(ctx, String(pocketLeft(g.pocket)), r.x + r.w - 10, r.y + 19, 20, INK, "center", 700, 0);
}

/** With it in hand: the lanes a firework could go down, and the one pointed at more so, or, for what is meant for everybody, the whole yard. */
export function markPocket(ctx: Ctx, g: Game, l: Layout, over: number, clock: number) {
  const id = g.pocket!.id;
  // The boards are over the grass, and nothing on it is to be tapped: see vane.ts.
  if (id === "vane") return;
  const from = l.fx - 106;
  const glow = lively() ? Math.sin(clock * 0.1) * 0.05 : 0;
  for (let row = 0; row < l.rows; row++) {
    const why = whyNotPocket(g, row);
    const lit = id === "firework" ? row === over : over >= 0;
    if (why && !lit) continue;
    ctx.fillStyle = why ? "rgba(181,57,44,0.32)" : `rgba(255,232,150,${lit ? 0.42 : 0.18 + glow})`;
    ctx.fillRect(from, l.fy + row * CELL, l.fx + COLS * CELL - from, CELL);
  }
}

/** A firework going by, low over everybody's heads, with its sparks behind it. */
export function drawFirework(ctx: Ctx, g: Game, l: Layout, row: number, clock: number) {
  const f = g.pocket?.fly;
  if (!f || f.row !== row) return;
  const x = l.fx + f.at * CELL, y = l.fy + row * CELL + 44;
  if (lively()) {
    for (let i = 1; i < 9; i++) {
      const far = Math.min(i * 24, (f.at - FIREWORK.from) * CELL);
      oval(ctx, x - 24 - far, y + Math.sin(clock * 1.3 + i * 2.4) * i * 1.5, 11 - i, 7 - i * 0.6, i % 2 ? STRAW : "#ee8f3b");
    }
  } else fillRound(ctx, l.fx + FIREWORK.from * CELL, y - 4, (f.at - FIREWORK.from) * CELL, 8, 4, STRAW);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 2);
  fillRound(ctx, -2, 12, 4, 34, 2, "#8a6238");
  fillRound(ctx, -10, -16, 20, 34, 4, BARN);
  fillRound(ctx, -10, -6, 20, 7, 0, CREAM);
  ctx.fillStyle = BARN_DEEP;
  ctx.beginPath();
  for (const [dx, dy] of [[-14, -14], [0, -36], [14, -14]]) ctx.lineTo(dx, dy);
  ctx.fill();
  ctx.restore();
}
