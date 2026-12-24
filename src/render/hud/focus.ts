import type { Bird, Game } from "../../game/core/types";
import { birdAt } from "../../game/core/ground";
import { fogAt } from "../../game/core/sight";
import { doingWords } from "../../game/core/doings";
import { FLOCK } from "../../game/birds/flock";
import { RANKS } from "../../game/birds/ranks";
import { promotePrice, rebuildPrice, whyNotPromote, whyNotRebuild } from "../../game/birds/grow";
import { feetY } from "../yard/barrow";
import { BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../../palette";
import { drawRosette, rosetteOf } from "../figures/chicken";
import { drawnIn } from "../figures/chicks";
import { inRect, signsOf, standX, standY, type Layout, type Rect } from "../layout";
import { fontOf, text } from "../text";
import { drawCorn, fillRound, roundRect } from "../yard/things";

// The bubble by a bird or a spent bale that has been tapped: what more corn would do, and the button
// that spends it. Nothing in here changes the yard.

type Ctx = CanvasRenderingContext2D;
/** A bird or a spent bale that has been tapped. */
export type Focus = { kind: "bird"; row: number; col: number } | { kind: "bale"; row: number };

/** Tall enough for a thumb on the smallest phone. */
const BUTTON_H = 74;
const PAD = 12;
const GAP = 6;
const HEAD = 34;
/** And under a bird's name, a line on what she has done so far. */
const DONE = 20;
const EDGE = 8;

/** Where the bale stands, from the edge of the grass. */
const BALE_X = -0.62;

/**
 * Where the bubble and its buttons go: over the bird, or under her in the top two lanes. It never covers the square
 * that was tapped, so a second tap in the same place cannot land on a button.
 */
export function bubbleAt(l: Layout, f: Focus): { box: Rect; buttons: Rect[]; tip: number; under: boolean } {
  const n = f.kind === "bird" ? 2 : 1;
  const w = n === 2 ? 424 : 284;
  const head = HEAD + (f.kind === "bird" ? DONE : 0);
  const h = head + BUTTON_H * n + GAP * (n - 1) + PAD + 2;
  const tip = f.kind === "bird" ? standX(l, f.col) : l.fx + BALE_X * l.cell;
  const top = l.fy + f.row * l.cell;
  const under = f.row < 2;
  const x = Math.max(EDGE, Math.min(l.sw - EDGE - w, tip - w / 2));
  // Close over her, or from the middle lane it would be under the tray.
  const y = under ? top + l.cell + 10 : top - 10 - h;
  const buttons = Array.from({ length: n }, (_, i) => ({ x: x + PAD, y: y + head + i * (BUTTON_H + GAP), w: w - PAD * 2, h: BUTTON_H }));
  return { box: { x, y, w, h }, buttons, tip, under };
}

/** Whether the bubble is where the signs at the left of the strip go, which then wait until it has gone. */
export function overSigns(l: Layout, f: Focus): boolean {
  const { box } = bubbleAt(l, f);
  return box.y < l.fy + 4 && box.x < l.fx + 60;
}

/** Whether a bale has gone from a lane and one could be built there again, now or when there is the corn and the room for it. */
export const canRebuild = (g: Game, row: number) => ["", "corn", "raider"].includes(whyNotRebuild(g, row));

/** The lane whose spent bale is under a point, or -1. */
export function baleAt(g: Game, l: Layout, x: number, y: number): number {
  const row = Math.floor((y - l.fy) / l.cell);
  return x >= l.fx - 116 && x < l.fx - 6 && canRebuild(g, row) ? row : -1;
}

/** The bubble is one of the signs, and a point is in the yard's units, so they have to be brought together first. */
export function onBubble(l: Layout, f: Focus, x: number, y: number): boolean {
  const { signs, z } = signsOf(l);
  return inRect(bubbleAt(signs, f).box, x / z, y / z);
}

/** Which button is under a point, from 1, or 0 for none. */
export function onButton(l: Layout, f: Focus, x: number, y: number): number {
  const { signs, z } = signsOf(l);
  return bubbleAt(signs, f).buttons.findIndex((b) => inRect(b, x / z, y / z, 3)) + 1;
}

/** Whether what was tapped is still there to do something about: not eaten, not promoted, not rebuilt, and the night still on. */
export function stillThere(g: Game, f: Focus): boolean {
  if (f.kind === "bale") return canRebuild(g, f.row);
  const b = birdAt(g, f.row, f.col);
  return !!b && ["", "corn"].includes(whyNotPromote(g, b));
}

/** The square, or the end of the lane, that the bubble is about. Drawn on the grass, under everyone. */
export function markFocus(ctx: Ctx, l: Layout, f: Focus) {
  ctx.fillStyle = "rgba(255,246,227,0.34)";
  const y = l.fy + f.row * l.cell;
  if (f.kind === "bird") ctx.fillRect(l.fx + f.col * l.cell, y, l.cell, l.cell);
  else ctx.fillRect(l.fx - 1.06 * l.cell, y, 0.98 * l.cell, l.cell);
}

/** Where a bale was: a little loose straw, and what another would cost. Brighter once there is the corn for it. */
export function drawBaleTag(ctx: Ctx, g: Game, l: Layout, row: number) {
  const x = l.fx + BALE_X * l.cell;
  const y = standY(l, row);
  const rich = !whyNotRebuild(g, row);
  ctx.strokeStyle = STRAW_DEEP;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const [dx, dy, len] of [[-26, 2, 16], [-8, 6, 20], [10, 1, 18], [-18, -3, 12], [16, 6, 12]]) {
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx + len, y + dy - (dx % 4) * 1.6);
  }
  ctx.stroke();
  fillRound(ctx, x - 40, y - 52, 80, 34, 12, rich ? "rgba(43,26,18,0.72)" : "rgba(43,26,18,0.42)");
  ctx.globalAlpha = rich ? 1 : 0.7;
  drawCorn(ctx, x - 22, y - 35, 11);
  text(ctx, String(rebuildPrice(g)), x + 12, y - 28, 21, CREAM, "center", 600, 0);
  ctx.globalAlpha = 1;
}

/** Her rosette again, over the fog, or a promoted bird out there would look like any other. */
export function rosetteInFog(ctx: Ctx, g: Game, l: Layout, b: Bird, scale: number) {
  if (!b.rank || b.col + 0.9 < fogAt(g, b.row)) return;
  const at = rosetteOf(drawnIn(g, b.kind));
  ctx.globalAlpha = 0.85;
  drawRosette(ctx, standX(l, b.col) + at.x * scale, feetY(g, l, b) + at.y * scale, at.r * scale, b.rank);
  ctx.globalAlpha = 1;
}

export function drawFocus(ctx: Ctx, g: Game, l: Layout, f: Focus) {
  if (!stillThere(g, f)) return;
  const b = f.kind === "bird" ? birdAt(g, f.row, f.col)! : null;
  const why = b ? whyNotPromote(g, b) : whyNotRebuild(g, f.row);
  const price = b ? promotePrice(g, b) : rebuildPrice(g);
  const { box, buttons, tip, under } = bubbleAt(l, f);

  // The bubble, on a flat shadow, with its tail towards whoever it is about.
  const tx = Math.max(box.x + 26, Math.min(box.x + box.w - 26, tip));
  for (const [dy, fill] of [[5, "rgba(20,8,2,0.3)"], [0, CREAM]] as const) {
    ctx.fillStyle = fill;
    roundRect(ctx, box.x, box.y + dy, box.w, box.h, 18);
    const edge = (under ? box.y + 1 : box.y + box.h - 1) + dy;
    ctx.moveTo(tx - 13, edge);
    ctx.lineTo(tx, edge + (under ? -14 : 10));
    ctx.lineTo(tx + 13, edge);
    ctx.closePath();
    ctx.fill();
  }
  const ready = why === "";
  const ink = ready ? INK : "#8b7660";
  const button = (r: Rect) => {
    fillRound(ctx, r.x, r.y + 4, r.w, r.h - 4, 16, ready ? STRAW_DEEP : "#cdbb95");
    fillRound(ctx, r.x, r.y, r.w, r.h - 4, 16, ready ? STRAW : CREAM_DEEP);
  };
  /** The price, with its right-hand edge here. Only being poor turns it red, as on the cards. */
  const cost = (right: number, y: number, size: number) => {
    text(ctx, String(price), right, y + size * 0.36, size, why === "corn" ? BARN_DEEP : ink, "right", 700, 0);
    drawCorn(ctx, right - String(price).length * size * 0.6 - size * 0.62, y, size * 0.54);
  };
  if (b) {
    text(ctx, `Promote ${FLOCK[b.kind].name}`, box.x + PAD + 6, box.y + 25, 20, INK, "left", 600, 0);
    cost(box.x + box.w - PAD - 6, box.y + 18, 22);
    text(ctx, doingWords(g, b.kind, b.did) || "Nothing done yet", box.x + PAD + 6, box.y + 46, 19.5, "#6d5642", "left", 500, 0);
    buttons.forEach((r, i) => {
      const way = RANKS[b.kind]![i];
      button(r);
      drawRosette(ctx, r.x + 30, r.y + 29, 15, (i + 1) as 1 | 2);
      text(ctx, way.name, r.x + 58, r.y + 31, 25, ink, "left", 700, 0);
      // The longest of them are a little smaller, to stay on the button.
      ctx.font = fontOf(500, 19.5);
      const size = Math.min(19.5, (19.5 * (r.w - 68)) / ctx.measureText(way.line).width);
      text(ctx, way.line, r.x + 58, r.y + 56, size, ink, "left", 500, 0);
    });
    return;
  }
  const line = why === "raider" ? "A raider is in the way" : g.level.endless || g.sand || g.rush ? "Guards the lane again" : "Guards the lane, but no star";
  text(ctx, line, box.x + box.w / 2, box.y + 25, 20, INK, "center", 600, 0);
  const [r] = buttons;
  button(r);
  text(ctx, "Rebuild", r.x + 20, r.y + 45, 28, ink, "left", 700, 0);
  cost(r.x + r.w - 18, r.y + 35, 28);
}
