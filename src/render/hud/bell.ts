import type { Game } from "../../game/core/types";
import { COLS } from "../../game/core/grid";
import { bellRings } from "../../game/nights/farm";
import { BARN, CREAM, INK, STRAW } from "../../palette";
import type { Layout } from "../layout";
import { text } from "../text";
import { oval } from "../yard/things";

type Ctx = CanvasRenderingContext2D;

const R = 19;

/** With a bell on the gate: at the hedge end of each lane that the next raid is coming down, a bell and how many. */
export function drawBell(ctx: Ctx, g: Game, l: Layout) {
  const x = l.fx + COLS * l.cell - 2;
  bellRings(g)?.forEach((n, row) => {
    if (!n) return;
    const y = l.fy + row * l.cell + 0.46 * l.cell;
    oval(ctx, x, y + 3, R, R, "rgba(20,8,2,0.4)");
    oval(ctx, x, y, R, R, INK);
    ctx.fillStyle = STRAW;
    ctx.beginPath();
    ctx.moveTo(x - 11, y + 7);
    ctx.quadraticCurveTo(x - 7, y + 3, x - 7, y - 3);
    ctx.quadraticCurveTo(x - 6, y - 11, x, y - 12);
    ctx.quadraticCurveTo(x + 6, y - 11, x + 7, y - 3);
    ctx.quadraticCurveTo(x + 7, y + 3, x + 11, y + 7);
    ctx.fill();
    oval(ctx, x, y + 9, 3.6, 3.6, STRAW);
    if (n < 2) return;
    oval(ctx, x + 15, y + 13, n > 9 ? 13 : 10.5, 10.5, BARN);
    text(ctx, String(n), x + 15, y + 19.5, 18, CREAM, "center", 700, 0);
  });
}
