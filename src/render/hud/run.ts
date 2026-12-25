import type { Game } from "../../game/core/types";
import { runOf } from "../../game/nights/earlyrun";
import { BARN, CREAM, INK } from "../../palette";
import type { Layout, Rect } from "../layout";
import { text } from "../text";
import { fillRound, roundRect } from "../yard/things";

// How many waves in a row have been sent for early, on a tag at the corner of the button that sends them. What the next
// one pays, the run's share and all, is on the button itself.

type Ctx = CanvasRenderingContext2D;

const H = 27;

/** One wave is no run yet, and has no tag. */
export const tagFor = (g: Game): number => {
  const n = g.status === "playing" ? runOf(g)?.n ?? 0 : 0;
  return n > 1 ? n : 0;
};

/** The button and the tag that hangs over the corner of it. */
export const withTag = (r: Rect): Rect => ({ x: r.x, y: r.y - 13, w: r.w + 9, h: r.h + 13 });
const tagAt = ({ early: e }: Layout, n: number): Rect => {
  const w = n > 9 ? 54 : 42;
  return { x: e.x + e.w + 8 - w, y: e.y - 12, w, h: H };
};

export function drawTag(pen: Ctx, l: Layout, n: number) {
  const r = tagAt(l, n);
  fillRound(pen, r.x - 2, r.y - 2, r.w + 4, r.h + 4, H / 2 + 2, INK);
  fillRound(pen, r.x, r.y, r.w, r.h, H / 2, BARN);
  text(pen, `×${n}`, r.x + r.w / 2, r.y + 21, 21, CREAM, "center", 700, 0);
}

/** Sees to the ring that goes out from the tag when there is one more in the run. */
export class RunTag {
  private had = 0;
  private pop = 0;

  step() {
    this.pop = Math.max(0, this.pop - 0.035);
  }

  draw(ctx: Ctx, g: Game, l: Layout) {
    const n = tagFor(g);
    if (n > this.had && n > 1) this.pop = 1;
    this.had = n;
    if (!this.pop || !n) return;
    const r = tagAt(l, n);
    const out = (1 - this.pop) * 9;
    ctx.globalAlpha = this.pop;
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 4;
    roundRect(ctx, r.x - out, r.y - out, r.w + out * 2, r.h + out * 2, H / 2 + out);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
