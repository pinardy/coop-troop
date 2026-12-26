import type { FlockId, Game } from "../../game/core/types";
import { FLOCK } from "../../game/birds/flock";
import { challengeStands, type Standing } from "../../game/core/engine";
import { BARN, BARN_DEEP, CREAM, INK, LEAF, STRAW } from "../../palette";
import { drawChicken, rigOf } from "../figures/chicken";
import { drawnAt } from "../figures/chicks";
import { idlePose } from "../figures/pose";
import type { Layout } from "../layout";
import { fontOf, text } from "../text";
import { drawStar, fillRound, roundRect } from "../yard/things";
import { Kept } from "./tray";

// How the night's challenge stands, on a small sign at the bottom left, under the henhouse, where there is nothing else.
// On a night taken up again from a flag there is none to be had, and it says what the night is worth instead.
// It is a picture, painted again when there is something new to say.

type Ctx = CanvasRenderingContext2D;

const H = 32;
const SIZE = 22;
/** Room for the sign at the front, and for each face. */
const LEAD = 32;
const FACE = 31;
const PAD = 11;

/** What it says after its sign, where that is not a face: 2 of 4, or 9 and the most there may be. */
function wordsOf(g: Game, { state, back, now, of }: Standing): string {
  if (back) return "Undo?";
  if (state !== "on") return state === "met" ? "Met" : "Missed";
  if (now === undefined) return g.level.challenge!.kind === "noLoss" ? "None lost" : g.level.challenge!.kind === "unbarred" ? "No bars" : "";
  return g.level.challenge!.kind === "maxBirds" ? `${now}, max ${of}` : `${now} of ${of}`;
}

/** One who is to be left at home: her face, struck through. */
function notHer(pen: Ctx, kind: FlockId, x: number, y: number) {
  pen.save();
  pen.beginPath();
  pen.arc(x, y, 13, 0, Math.PI * 2);
  pen.fillStyle = CREAM;
  pen.fill();
  pen.clip();
  // Whatever her build, her head is in the middle of it.
  const { hipY, bodyUp, headX, headUp } = rigOf(FLOCK[kind]);
  pen.translate(x - (headX + 3) * 0.62, y + (hipY + bodyUp + headUp - 3) * 0.62);
  pen.scale(0.62, 0.62);
  drawChicken(pen, drawnAt(kind), idlePose(0, 1), undefined, 0, null);
  pen.restore();
  for (const [color, wide] of [[CREAM, 6.4], [BARN_DEEP, 3.4]] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(x - 10, y + 10);
    pen.lineTo(x + 10, y - 10);
    pen.stroke();
  }
}

/** The sign at the front: a star to play for, a tick, or a cross. They differ in shape, and not only in colour. */
function sign(pen: Ctx, { state, back }: Standing, x: number, y: number, ink: string) {
  if (state === "on") return drawStar(pen, x, y, 10, STRAW);
  pen.strokeStyle = ink;
  pen.lineWidth = 4.4;
  pen.beginPath();
  if (state === "met") {
    pen.moveTo(x - 7.5, y + 0.5);
    pen.lineTo(x - 2, y + 6.5);
    pen.lineTo(x + 8, y - 6.5);
  } else if (back) {
    // The arrow that is on the button.
    pen.moveTo(x - 6, y - 5);
    pen.lineTo(x + 2, y - 5);
    pen.arc(x + 2, y + 1, 6, -Math.PI / 2, Math.PI / 2);
    pen.lineTo(x - 4, y + 7);
    pen.moveTo(x - 3, y - 10);
    pen.lineTo(x - 8, y - 5);
    pen.lineTo(x - 3, y);
  } else for (const s of [-1, 1]) {
    pen.moveTo(x - 6.5 * s, y - 6.5);
    pen.lineTo(x + 6.5 * s, y + 6.5);
  }
  pen.stroke();
}

/** What there is to say on a night that has been gone back to. */
const AGAIN: Standing = { state: "on" };

export class Feat {
  private picture = new Kept();
  private w = 0;
  /** What it said last, and for how much longer it is swollen for having changed. */
  private said = "";
  private pop = 0;

  step() {
    this.pop = Math.max(0, this.pop - 0.04);
  }

  /** `done` is that it was met on some night before this, and then it keeps quieter. */
  draw(ctx: Ctx, g: Game, l: Layout, k: number, done: boolean) {
    const at = g.status === "lost" ? null : g.again ? AGAIN : challengeStands(g);
    if (!at) return;
    const words = g.again ? "1 at most" : wordsOf(g, at);
    if (this.picture.stale(`${at.state} ${words}`, l, k)) this.paint(g, at, words, k);
    if (at.state !== this.said) {
      if (this.said && !done) this.pop = 1;
      this.said = at.state;
    }
    // Clear of the bar a boss has, which starts where the grass does.
    // With the henhouse in the middle the bar is on the right of it, so this goes under the grass on the left.
    const x = l.whole ? l.whole.fx : Math.max(4, Math.min(l.fx - 140, l.fx - 8 - this.w));
    const y = Math.min(l.sh - H - 1, l.fy + l.rows * l.cell + 5);
    ctx.globalAlpha = (done && !g.again) || (at.state === "missed" && !at.back && !this.pop) ? 0.66 : 1;
    this.picture.show(ctx, Math.round(x * k), Math.round(y * k));
    ctx.globalAlpha = 1;
    if (!this.pop) return;
    ctx.globalAlpha = this.pop;
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 4;
    roundRect(ctx, x, y, this.w, H, H / 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private paint(g: Game, at: Standing, words: string, k: number) {
    const c = g.level.challenge;
    const faces = !g.again && at.state === "on" && c?.kind === "without" ? c.birds : [];
    const { pen } = this.picture;
    pen.font = fontOf(600, SIZE);
    this.w = LEAD + faces.length * FACE + (words ? pen.measureText(words).width : -6) + PAD;
    this.picture.wipe(this.w * k, H * k, k);
    // Its one chance to be put right is said on straw, like whatever else is there to be pressed.
    const [plate, ink] = at.back ? [STRAW, INK] : at.state === "met" ? [LEAF, CREAM] : at.state === "missed" ? [BARN, CREAM] : ["rgba(43,26,18,0.82)", CREAM];
    fillRound(pen, 0, 0, this.w, H, H / 2, plate);
    sign(pen, at, 18, H / 2, ink);
    faces.forEach((kind, i) => notHer(pen, kind, LEAD + FACE * i + 12, H / 2));
    if (words) text(pen, words, LEAD, 23.5, SIZE, ink, "left", 600, 0);
  }
}
