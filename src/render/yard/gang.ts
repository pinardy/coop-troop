import type { Game, Raider } from "../../game/core/types";
import { sec } from "../../game/core/grid";
import { HOLE, HOWL, LADDER, isHowling, isRidden, isUp, overBy, partnerOf } from "../../game/raiders/acts";
import { BARN, INK, STRAW } from "../../palette";
import { drawHole, drawLadder, drawRings, saddle } from "../figures/gang";
import { raiderHeight, type RaiderPose } from "../figures/critters";
import { CELL, standX, standY, type Layout } from "../layout";
import { lively } from "./snow";
import { oval } from "./things";

// What raiders who have arranged something look like at it: somebody up on a back, a ladder over two shoulders and then up
// against a chicken, a pair of ears coming along behind a mole, and a wolf sat down with his head back. See
// game/raiders/together.ts.

type Ctx = CanvasRenderingContext2D;

/** How high over a chicken they go. */
const OVER = 128;

/** Where somebody in on it is, other than with its feet on the grass where its nose is. */
export interface Stance {
  up: number;
  along: number;
  lean: number;
  /** Off the grass altogether, so that no shadow is under it. */
  off: boolean;
}

export function stanceOf(g: Game, r: Raider, tick: number): Stance | null {
  if (!r.with) return null;
  if (isUp(r)) {
    const him = partnerOf(g, r);
    if (!him) return null;
    const { along, up } = saddle(him.kind);
    // Up and down as he goes, and not when he is stood there.
    return { along, up: up + (lively() && !him.eating ? Math.abs(Math.sin(tick * 0.16)) * 3 : 0), lean: 0, off: true };
  }
  if (r.with.act !== "ladder" || r.with.t <= LADDER.prop) return null;
  const u = overBy(r.with.t, r.with.lead);
  if (u <= 0 || u >= 1) return null;
  // Up the one side quickly, and down the other quicker.
  return { along: 0, up: Math.sin(Math.pow(u, 0.8) * Math.PI) * OVER, lean: Math.cos(u * Math.PI) * 0.6, off: false };
}

/** Sat down, with his head as far back as he has breath for. */
export const actPose = (r: Raider): Partial<RaiderPose> =>
  (r.with?.act === "howl" && r.with.sat !== undefined ? { howl: Math.max(0, Math.min(1, r.with.t / HOWL.breath)) } : isUp(r) ? { stride: 0.9 } : {});

/** Whether there is somebody where its bar would go, so that it is by its feet instead, and how much higher one has to be for a head that is up. */
export const barUnder = (r: Raider) => isRidden(r);
export const barOver = (r: Raider) => (r.with?.sat !== undefined ? 18 : 0);

/** What is behind whoever goes in front: a ladder once it is up, with them on it. It is drawn as the second of them is, being the first to be. */
export function drawBehind(ctx: Ctx, g: Game, r: Raider, x: number, y: number) {
  if (r.with!.act !== "ladder" || r.with!.lead || !r.with!.t) return;
  const at = g.birds.find((b) => b.id === r.with!.at);
  if (!at) return;
  const him = partnerOf(g, r);
  // From lying over their shoulders to leaning on her.
  const u = Math.min(1, r.with!.t / LADDER.prop), v = u * u * (3 - 2 * u);
  const nose = him && r.with!.t <= LADDER.prop ? x - (r.x - him.x) * CELL : x - (r.x - at.col - RIDER_AT) * CELL;
  const mix = (a: number, b: number) => a + (b - a) * v;
  drawLadder(ctx, mix(nose + 160, nose + 44), mix(y - 27, y - 1), mix(nose + 34, nose - 38), mix(y - 29, y - 116));
}
/** Where the first of them stands to put it up, from the front edge of her square. */
const RIDER_AT = 0.9;

/** And what goes over the two of them: the ladder, on its way. It is drawn with the first, being the last to be. */
export function besideAct(ctx: Ctx, g: Game, r: Raider, x: number, y: number, tick: number) {
  const { act, lead, t } = r.with!;
  if (act !== "ladder" || !lead || t) return;
  const o = partnerOf(g, r);
  if (!o) return;
  const bob = lively() ? Math.sin(tick * 0.2) * 1.6 : 0;
  const back = x + (o.x - r.x) * CELL;
  drawLadder(ctx, back + 74, y - 27 - bob, x + 34, y - 29 + bob);
}

/** A fox under the grass: two ears going along behind a mole, or coming up out of his hole. */
export function drawInHole(ctx: Ctx, g: Game, r: Raider, x: number, y: number, tick: number) {
  const him = partnerOf(g, r);
  ctx.save();
  ctx.translate(x, y);
  if (him && !him.under) {
    const u = Math.min(1, him.with!.t / sec(HOLE.after));
    drawHole(ctx, u + (lively() ? Math.sin(tick * 0.3) * 0.04 * u : 0));
  } else {
    const heave = lively() ? Math.sin(tick * 0.3 + 2) * 2 : 0;
    ctx.fillStyle = "#7a5233";
    ctx.beginPath();
    ctx.ellipse(38, 0, 30, 13 + heave, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // What gives her away.
    for (const [ex, tilt] of [[24, -0.12], [44, 0.12]] as const) {
      ctx.save();
      ctx.translate(ex, -10 - heave);
      ctx.rotate(tilt);
      for (const [hex, w, h] of [["#e2742f", 8, 23], ["#3f2316", 3.6, 10]] as const) {
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.moveTo(-w, w === 8 ? 4 : 10 - 23);
        ctx.lineTo(0, -19);
        ctx.lineTo(w, w === 8 ? 4 : 10 - 23);
        ctx.closePath();
        if (h > 0) ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = "#96703f";
    ctx.beginPath();
    ctx.ellipse(37, 1, 21, 8 + heave, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** What goes over everybody: the rings from a howl, and how long there is before a ladder is up. */
export function overActs(ctx: Ctx, g: Game, l: Layout, clock: number) {
  for (const r of g.raiders) {
    if (!r.with || r.hp <= 0) continue;
    const x = l.fx + r.x * CELL, y = standY(l, r.row);
    if (isHowling(r)) drawRings(ctx, x + 18, y - raiderHeight("wolf") - 2, CELL * (HOWL.lanes + 0.55), lively() ? (clock * 0.011) % 1 : 0.4);
    if (r.with.act !== "ladder" || !r.with.lead || !r.with.t || r.with.t > LADDER.prop) continue;
    const at = g.birds.find((b) => b.id === r.with!.at);
    if (!at) continue;
    // A warning over whoever they mean to go over: it fills as the ladder goes up.
    const bx = standX(l, at.col), by = y - 108;
    oval(ctx, bx, by, 17, 17, INK);
    oval(ctx, bx, by, 13.5, 13.5, STRAW);
    ctx.fillStyle = BARN;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.arc(bx, by, 13.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * r.with.t) / LADDER.prop);
    ctx.closePath();
    ctx.fill();
  }
}

