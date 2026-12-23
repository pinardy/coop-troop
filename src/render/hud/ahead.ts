import type { Level, RaiderId } from "../../game/core/types";
import { COLS, ROWS } from "../../game/nights/levels";
import { laneAhead } from "../../game/puzzles/stand";
import { CREAM, INK } from "../../palette";
import { face } from "./coming";
import { CELL, type Layout } from "../layout";
import { text } from "../text";
import { fillRound, oval } from "../yard/things";
import { Kept } from "./tray";

// Who will come down each lane of a last stand, on a board at the hedge end of it, while the yard is being set
// out. It is one picture, painted once: nothing on it changes until the boards come down.

type Ctx = CanvasRenderingContext2D;

const H = 50;
const PITCH = 50;
const PAD = 8;
/** How far past the grass the boards reach, over the hedge. */
const OVER = 96;

export class Ahead {
  private picture = new Kept();
  private x = 0;
  private y = 0;

  draw(ctx: Ctx, level: Level, l: Layout, k: number) {
    if (this.picture.stale(String(level.id), l, k)) this.paint(Array.from({ length: ROWS }, (_, row) => laneAhead(level, row)), l, k);
    this.picture.show(ctx, this.x, this.y);
  }

  private paint(lanes: { kind: RaiderId; n: number }[][], l: Layout, k: number) {
    const right = Math.min(l.sw - 6, l.fx + COLS * CELL + OVER);
    const most = Math.max(...lanes.map((who) => who.length)) * PITCH + PAD * 2;
    this.x = Math.floor((right - most) * k);
    this.y = Math.floor(l.fy * k);
    // Drawn leftwards from the right-hand end of the boards.
    this.picture.wipe(right * k - this.x, ROWS * CELL * k, k, right * k - this.x);
    const { pen } = this.picture;
    lanes.forEach((who, row) => {
      const mid = row * CELL + 48;
      const w = who.length ? who.length * PITCH + PAD * 2 : 92;
      fillRound(pen, -w, mid - H / 2, w, H, 14, "rgba(43,26,18,0.82)");
      if (!who.length) return text(pen, "Nobody", -w / 2, mid + 7, 20, CREAM, "center", 600, 0);
      who.forEach(({ kind, n }, i) => {
        const x = PAD - w + PITCH * (i + 0.5);
        face(pen, kind, x - 2, mid);
        if (n < 2) return;
        oval(pen, x + 15, mid + 13, n > 9 ? 14 : 11, 11, INK);
        text(pen, String(n), x + 15, mid + 20, 19, CREAM, "center", 700, 0);
      });
    });
  }
}
