import type { Bird, Game } from "../../game/core/types";
import { powerOf, powerUp, whyNotPower } from "../../game/birds/powers";
import { birdAt } from "../../game/core/ground";
import { drawnIn } from "../figures/chicks";
import { INK, STRAW } from "../../palette";
import { feetY } from "../yard/barrow";
import { drawReach, gainOf, reachOf } from "../yard/reach";
import { standX, turnedTo, type Layout } from "../layout";
import { oval } from "../yard/things";
import { onButton, stillThere, type Focus } from "./focus";

// What the yard shows of promotions beyond the rosette: on a promoted bird, how near her power is, and by one who
// is being asked about, what each of her two promotions would let her reach.

type Ctx = CanvasRenderingContext2D;

/** The same yellow as a golden cob, whose small relation a power is. */
const GOLD = "#ffd24a";

/** A bolt, for a power, to fit a circle of this size. */
export function drawBolt(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [dx, dy] of [[0.22, -0.78], [-0.48, 0.14], [-0.06, 0.14], [-0.22, 0.78], [0.48, -0.16], [0.06, -0.16]]) ctx.lineTo(x + dx * r, y + dy * r);
  ctx.closePath();
  ctx.fill();
}

/**
 * The mark by a promoted bird's tail: small and dark while her power comes back, filling up like a clock, with a bolt on it
 * once it is there. While there is somebody to use it on it is bigger, and nods. Drawn over the fog, and over her neighbours.
 */
export function drawPower(ctx: Ctx, g: Game, l: Layout, b: Bird, clock: number) {
  if (!powerOf(b) || b.hp <= 0) return;
  const x = standX(l, b.col) - 34;
  const y = feetY(g, l, b) - 64 * Math.min(1, drawnIn(g, b.kind).size);
  if (b.power > 0) {
    oval(ctx, x, y, 11, 11, "rgba(43,26,18,0.6)");
    ctx.fillStyle = "rgba(240,194,79,0.75)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 8, -Math.PI / 2, -Math.PI / 2 + powerUp(b, g) * Math.PI * 2);
    ctx.fill();
    return;
  }
  const nod = whyNotPower(g, b) ? 0 : Math.abs(Math.sin(clock * 0.09 + b.id)) * 7;
  const r = nod ? 18 : 15;
  oval(ctx, x, y - nod, r, r, INK);
  oval(ctx, x, y - nod, r - 3, r - 3, nod ? GOLD : STRAW);
  drawBolt(ctx, x, y - nod, r - 3, INK);
}

/** Light round the feet of a bird whose power is there to be used, under everybody. */
export function glowPower(ctx: Ctx, g: Game, l: Layout, b: Bird, clock: number) {
  if (!b.rank || b.power > 0 || whyNotPower(g, b)) return;
  oval(ctx, standX(l, b.col), feetY(g, l, b) - 8, 46, 22, `rgba(255,210,74,${0.42 + Math.sin(clock * 0.12) * 0.14})`);
}

/** Red for the first promotion and blue for the second, as their rosettes are. */
const INKS = { 1: "214,72,54", 2: "72,136,204" } as const;

/**
 * On the grass while her two promotions are up: what she reaches now, in cream, and what either would add, in the colour of its
 * rosette. With a button under the pointer, whether that is a mouse or a finger that has yet to lift, only that one's.
 */
export function drawPreview(ctx: Ctx, g: Game, l: Layout, f: Focus, pointer: { x: number; y: number } | null, fog: boolean) {
  const b = f.kind === "bird" && stillThere(g, f) ? birdAt(g, f.row, f.col) : undefined;
  if (!b) return;
  drawReach(ctx, l, reachOf(g, b.kind, b.row, b.col), fog);
  // The bubble is never turned round, whichever end of the yard she is at.
  const at = pointer && turnedTo(l, pointer);
  const over = at ? onButton(l, f, at.x, at.y) : 0;
  // The second first, because a rallying cry covers so much that it would hide the other.
  for (const rank of [2, 1] as const) if (!over || over === rank) drawReach(ctx, l, gainOf(g, b, rank), fog, INKS[rank]);
}
