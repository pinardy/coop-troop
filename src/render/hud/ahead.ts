import type { Level } from "../../game/core/types";
import { isFar, lanesOf } from "../../game/core/grid";
import { boardOf } from "../../game/puzzles/stand";
import { CREAM, INK, STRAW } from "../../palette";
import { face } from "./coming";
import type { Layout } from "../layout";
import { text } from "../text";
import { fillRound, oval } from "../yard/things";
import { Kept } from "./tray";

// Who will come down each lane of a last stand, on a board at the hedge end of it, while the yard is being set
// out. It is one picture, painted once: nothing on it changes until the boards come down. With a hedge at either
// end there are boards at both. Where it matters when they come as well, the number of the raid is over each face.

type Ctx = CanvasRenderingContext2D;
type Board = ReturnType<typeof boardOf>;

const H = 50;
const PITCH = 50;
const PAD = 8;
/** How much taller a board is with the numbers on it. */
const TAB = 24;
/** How far past the grass the boards reach, over the hedge. */
const OVER = 96;

/** The number of a raid, as it is on the boards and, where there is shade, on the lines on the grass. */
export function raidTab(ctx: Ctx, words: string, x: number, y: number) {
  const w = words.length > 1 ? 40 : 26;
  fillRound(ctx, x - w / 2, y - 12, w, 24, 8, STRAW);
  text(ctx, words, x, y + 7, 20, INK, "center", 700, 0);
}

export class Ahead {
  private ends = [new Kept(), new Kept()];

  draw(ctx: Ctx, level: Level, l: Layout, k: number) {
    this.at(ctx, level, l, k, false);
    if (level.ends) this.at(ctx, level, l, k, true);
  }

  /** The boards at one end or the other. Those on the left hang from their left ends, over that hedge. */
  private at(ctx: Ctx, level: Level, l: Layout, k: number, far: boolean) {
    const boards = lanesOf(level).filter((row) => isFar(row) === far).map((row) => boardOf(level, row));
    const right = Math.min(l.sw - 6, l.fx + l.cols * l.cell + OVER);
    const most = Math.max(...boards.map(wide));
    const picture = this.ends[Number(far)];
    const x = Math.floor((far ? 2 * l.mid! - right : right - most) * k);
    if (picture.stale(String(level.id), l, k)) {
      picture.wipe(most * k + 1, l.rows * l.cell * k, k);
      boards.forEach((who, i) => paint(picture.pen, who, far ? 0 : most - wide(who), (i + 0.48) * l.cell, !!level.stand!.timed));
    }
    picture.show(ctx, x, Math.floor(l.fy * k));
  }
}

const wide = (who: Board) => (who.length ? who.length * PITCH + PAD * 2 : 92);

/** One board, with its left end at `x`. */
function paint(pen: Ctx, who: Board, x: number, mid: number, timed: boolean) {
  const w = wide(who), up = timed && who.length ? TAB : 0;
  fillRound(pen, x, mid - (H + up) / 2, w, H + up, 14, "rgba(43,26,18,0.82)");
  if (!who.length) return text(pen, "Nobody", x + w / 2, mid + 7, 20, CREAM, "center", 600, 0);
  who.forEach(({ kind, n, raid }, i) => {
    const cx = x + PAD + PITCH * (i + 0.5), cy = mid + up / 2;
    face(pen, kind, cx - 2, cy);
    if (raid) raidTab(pen, String(raid), cx - 2, cy - H / 2 - 7);
    if (n < 2) return;
    oval(pen, cx + 15, cy + 13, n > 9 ? 14 : 11, 11, INK);
    text(pen, String(n), cx + 15, cy + 20, 19, CREAM, "center", 700, 0);
  });
}
