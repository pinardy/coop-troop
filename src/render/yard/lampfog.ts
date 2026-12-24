import type { Game } from "../../game/core/types";
import { LAMP, glow } from "../../game/nights/lamp";
import { CELL, standX, type Layout } from "../layout";
import type { Layer } from "./field";

// The fog on a night with a lantern in it: the same picture, with a hole in it as wide as the light goes. It is painted
// again only when that has changed enough to see, which is once in a second or two.

/** How far the light goes before the hole is painted again, in pixels. */
const STEP = 3;

export class LampFog {
  private canvas: HTMLCanvasElement | null = null;
  private shown = "";
  private of: HTMLCanvasElement | null = null;

  /** `k` is pixels to a unit. */
  layer(g: Game, l: Layout, fog: Layer, k: number): Layer {
    if (g.aim?.kind !== "lantern") return fog;
    const { width, height } = fog.canvas;
    const r = Math.round((glow(g.aim.oil) * CELL * k) / STEP) * STEP;
    const out = g.aim.oil <= 0;
    const now = `${r} ${width} ${height} ${k} ${out}`;
    this.canvas ??= document.createElement("canvas");
    if (now !== this.shown || this.of !== fog.canvas) {
      this.shown = now;
      this.of = fog.canvas;
      const pen = this.canvas.getContext("2d")!;
      this.canvas.width = width;
      this.canvas.height = height;
      pen.drawImage(fog.canvas, 0, 0);
      if (!out) {
        const x = standX(l, LAMP.col) * k - fog.x;
        const y = (l.fy + (LAMP.row + 0.5) * CELL) * k - fog.y;
        const hole = pen.createRadialGradient(x, y, r * 0.7, x, y, r * 1.08);
        hole.addColorStop(0, "rgba(0,0,0,1)");
        hole.addColorStop(1, "rgba(0,0,0,0)");
        pen.globalCompositeOperation = "destination-out";
        pen.fillStyle = hole;
        pen.fillRect(0, 0, width, height);
      }
    }
    return { canvas: this.canvas, x: fog.x, y: fog.y };
  }
}
