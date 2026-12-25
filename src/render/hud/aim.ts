import type { Game } from "../../game/core/types";
import { ROWS } from "../../game/core/grid";
import { BASKETS } from "../../game/nights/basket";
import { CHICKS } from "../../game/nights/chickline";
import { LAMP_BRIGHT, LAMP_FULL, LAMP_LOW } from "../../game/nights/lamp";
import { BARN, CREAM, INK, LEAF, STRAW } from "../../palette";
import { REST } from "../figures/chicken";
import { CELL, type Layout } from "../layout";
import { chick, drawBasket, drawLamp } from "../yard/aims";
import { drawStar, fillRound } from "../yard/things";
import { Kept } from "./tray";

// How the aim of the night stands, on a sign under the grass beside the one for the challenge. Each chick or basket has a
// place on it, and the lantern has a gauge, with a star where each of its stars would go.

type Ctx = CanvasRenderingContext2D;

const H = 34;
/** From one chick or basket to the next. */
const EACH = 30;
const PAD = 9;
const GAUGE = 190;
const LEAD = 38;

const wide = (g: Game) => (g.aim!.kind === "lantern" ? LEAD + GAUGE + 14 : PAD * 2 + EACH * (g.aim!.kind === "chicks" ? CHICKS : BASKETS));

export class AimSign {
  private picture = new Kept();

  draw(ctx: Ctx, g: Game, l: Layout, k: number) {
    const a = g.aim!;
    const says = a.kind === "chicks" ? `${a.home} ${a.lost} ${a.out.length}` : a.kind === "lantern" ? `${Math.ceil(a.oil)} ${Math.ceil(a.low)}` : `${a.home} ${a.lost} ${!!a.at}`;
    if (this.picture.stale(says, l, k)) this.paint(g, k);
    const x = l.fx + 36;
    const y = Math.min(l.sh - H - 1, l.fy + ROWS * CELL + 4);
    this.picture.show(ctx, Math.round(x * k), Math.round(y * k));
  }

  private paint(g: Game, k: number) {
    const a = g.aim!;
    const { pen } = this.picture;
    const w = wide(g);
    this.picture.wipe(w * k, H * k, k);
    fillRound(pen, 0, 0, w, H, H / 2, "rgba(43,26,18,0.82)");
    if (a.kind === "lantern") return gauge(pen, a.oil / LAMP_FULL, a.low, !g.again);
    const n = a.kind === "chicks" ? CHICKS : BASKETS;
    // Those that are safe from the left, those that are gone from the right, and whoever is out in between.
    for (let i = 0; i < n; i++) {
      const x = PAD + EACH * (i + 0.5);
      const safe = i < a.home;
      const gone = i >= n - a.lost;
      const out = !safe && !gone && i < a.home + (a.kind === "chicks" ? a.out.length : a.at ? 1 : 0);
      if (safe) fillRound(pen, x - 14, 3, 28, H - 6, 9, LEAF);
      if (out) fillRound(pen, x - 14, 3, 28, H - 6, 9, STRAW);
      pen.globalAlpha = safe || out ? 1 : 0.42;
      if (a.kind === "chicks") chick(pen, x + 2, H - 7, REST, 0.34);
      else drawBasket(pen, x, H - 8, 0.4);
      pen.globalAlpha = 1;
      if (safe) tick(pen, x + 6, H - 9);
      if (gone) cross(pen, x, H / 2);
    }
  }
}

/** How much oil there is, with a star at each mark that it is worth one not to go under. One that has gone is only a hole. On a night gone back to they are not to be had. */
function gauge(pen: Ctx, full: number, low: number, starred: boolean) {
  drawLampSmall(pen, full);
  fillRound(pen, LEAD, H / 2 - 6, GAUGE, 12, 6, "rgba(255,246,227,0.25)");
  if (full > 0) fillRound(pen, LEAD, H / 2 - 6, Math.max(12, GAUGE * full), 12, 6, full * LAMP_FULL < LAMP_LOW ? BARN : STRAW);
  if (starred) for (const at of [LAMP_LOW, LAMP_BRIGHT]) {
    const x = LEAD + (GAUGE * at) / LAMP_FULL;
    drawStar(pen, x, H / 2, 13, INK);
    drawStar(pen, x, H / 2, 9, low >= at ? CREAM : "#7a6a5c");
    if (low < at) cross(pen, x, H / 2, 6);
  }
}

function drawLampSmall(pen: Ctx, full: number) {
  pen.save();
  pen.translate(20, H - 4);
  pen.scale(0.32, 0.32);
  drawLamp(pen, 0, 0, full, 0);
  pen.restore();
}

function tick(pen: Ctx, x: number, y: number) {
  for (const [color, width] of [[INK, 6.5], [CREAM, 3.4]] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(x - 6, y - 1);
    pen.lineTo(x - 2, y + 3.5);
    pen.lineTo(x + 6, y - 5.5);
    pen.stroke();
  }
}

function cross(pen: Ctx, x: number, y: number, r = 9) {
  for (const [color, width] of [[INK, 7], ["#ff8a6b", 3.8]] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    for (const s of [-1, 1]) {
      pen.moveTo(x - r * s, y - r);
      pen.lineTo(x + r * s, y + r);
    }
    pen.stroke();
  }
}
