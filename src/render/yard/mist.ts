import type { Game } from "../../game/core/types";
import { COLS, HZ, fogFrom, rowsOf } from "../../game/core/grid";
import { fogAt } from "../../game/core/sight";
import type { Layer } from "./field";
import { CELL, type Layout } from "../layout";

// The fog is one picture, painted once (see field.ts). Lanes clear and mist over one at a time, so it
// is put on the screen in slices, each as thick as its lane's fog is just now.

type Ctx = CanvasRenderingContext2D;

/** How long a lane takes to clear or to mist over, in ticks. */
const EASE = HZ / 2;
/** Where one lane's fog meets the next: a little above the line between them, since heads stick up over it, and softened by this much either way. */
const LIFT = 14;
const SOFT = 14;
const STEPS = 13;

export class Mist {
  /** How far each lane has got: 0 all fog, 1 clear. */
  private gone: number[] = [];

  /** Once a tick. */
  step(g: Game) {
    if (fogFrom(g.level) >= COLS) return;
    for (let row = 0; row < rowsOf(g.level); row++) {
      const d = fogAt(g, row) >= COLS ? 1 : -1;
      this.gone[row] = Math.max(0, Math.min(1, (this.gone[row] ?? 0) + d / EASE));
    }
  }

  /** `k` is pixels to a unit and `x` where the picture goes. Everything here is in whole pixels, so slices meet without a seam. */
  draw(ctx: Ctx, l: Layout, k: number, fog: Layer, x: number) {
    const thick = Array.from({ length: l.rows }, (_, row) => this.gone[row] ?? 0).map((u) => 1 - u * u * (3 - 2 * u));
    const { width, height } = fog.canvas;
    let from = 0;
    let alpha = thick[0];
    const slice = (to: number) => {
      const end = Math.max(from, Math.min(height, to));
      if (end > from && alpha > 0.004) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(fog.canvas, 0, from, width, end - from, x, fog.y + from, width, end - from);
      }
      from = end;
    };
    for (let row = 1; row < l.rows; row++) {
      // Lanes as foggy as each other go in one slice: with nothing cleared, that is all of them.
      if (thick[row] === thick[row - 1]) continue;
      for (let i = 0; i <= STEPS; i++) {
        slice(Math.round((l.fy + row * CELL - LIFT + ((i / STEPS) * 2 - 1) * SOFT) * k) - fog.y);
        alpha = thick[row - 1] + ((thick[row] - thick[row - 1]) * (i + 1)) / (STEPS + 1);
      }
    }
    slice(height);
    ctx.globalAlpha = 1;
  }
}
