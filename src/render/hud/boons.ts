import { FLOCK } from "../../game/birds/flock";
import { boonsHeld } from "../../game/nights/boons";
import { ROWS } from "../../game/nights/levels";
import type { BoonId, FlockId } from "../../game/core/types";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { REST, drawChicken, drawRosette, type Pose } from "../figures/chicken";
import { CELL, type Layout } from "../layout";
import { text } from "../text";
import { drawBale, drawCorn, drawMound, drawShot, oval } from "../yard/things";
import { Kept } from "./tray";

// A small picture for each boon, for its card and for the row of them under the yard.

type Ctx = CanvasRenderingContext2D;

/** Darker than straw, so it shows on the white. */
const YOLK = "#f2a03d";

function bird(ctx: Ctx, kind: FlockId, x: number, y: number, z: number, pose: Partial<Pose> = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  drawChicken(ctx, FLOCK[kind], { ...REST, ...pose });
  ctx.restore();
}

function shot(ctx: Ctx, kind: "honey" | "boot", x: number, y: number, z: number, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  drawShot(ctx, kind, z, t);
  ctx.restore();
}

function line(ctx: Ctx, color: string, width: number, ...points: [number, number][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

const PICTURES: Record<BoonId, (ctx: Ctx) => void> = {
  chilli(ctx) {
    // Pepper, among her own.
    for (const [x, tilt] of [[17, -0.35], [84, 0.35]] as const) {
      ctx.save();
      ctx.translate(x, 62);
      ctx.rotate(tilt);
      ctx.fillStyle = "#dc5038";
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.quadraticCurveTo(-9, 10, 3, 24);
      ctx.quadraticCurveTo(9, 6, 8, -14);
      ctx.closePath();
      ctx.fill();
      oval(ctx, 0, -14, 9, 5, LEAF);
      line(ctx, LEAF, 4, [0, -15], [3, -26]);
      ctx.restore();
    }
    bird(ctx, "pepper", 48, 90, 1.25);
  },
  spade(ctx) {
    ctx.save();
    ctx.translate(79, 48);
    ctx.rotate(0.22);
    line(ctx, "#8a5f3a", 6, [0, -32], [0, 10]);
    line(ctx, "#8a5f3a", 6, [-9, -33], [9, -33]);
    ctx.fillStyle = "#9aa3ab";
    ctx.beginPath();
    ctx.moveTo(-11, 6);
    ctx.lineTo(11, 6);
    ctx.quadraticCurveTo(12, 28, 0, 38);
    ctx.quadraticCurveTo(-12, 28, -11, 6);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 100, 90);
    ctx.clip();
    bird(ctx, "shelly", 42, 98, 1.25);
    ctx.restore();
    drawMound(ctx, 45, 88, true, 0);
  },
  brambles(ctx) {
    bird(ctx, "tom", 51, 92, 0.72);
    // A stem across the front of him, with thorns.
    ctx.strokeStyle = LEAF;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(6, 88);
    ctx.bezierCurveTo(30, 58, 56, 104, 94, 66);
    ctx.stroke();
    ctx.fillStyle = BARN_DEEP;
    for (const [x, y, a] of [[16, 78, -0.5], [31, 76, 0.3], [46, 82, 2.6], [61, 83, 0], [76, 77, 2.4], [88, 69, -0.4]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(0, -13);
      ctx.lineTo(4.5, 0);
      ctx.fill();
      ctx.restore();
    }
  },
  honey(ctx) {
    oval(ctx, 50, 84, 40, 9, "#f0b840");
    for (const [x, y, r] of [[14, 60, 6], [88, 62, 7], [80, 40, 4.5], [22, 40, 4]]) oval(ctx, x, y, r, r * 1.25, "#f0b840");
    shot(ctx, "honey", 50, 54, 25);
  },
  laces(ctx) {
    ctx.strokeStyle = STRAW_DEEP;
    ctx.lineWidth = 4;
    for (const [w, h] of [[26, 6], [42, 11]]) {
      ctx.beginPath();
      ctx.ellipse(50, 82, w, h, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    shot(ctx, "boot", 44, 48, 22);
  },
  yolks(ctx) {
    // One egg, broken, with two in it.
    oval(ctx, 50, 70, 42, 20, CREAM_DEEP);
    oval(ctx, 50, 68, 38, 16, "#fffdf6");
    for (const x of [35, 63]) {
      oval(ctx, x, 65, 12, 10, YOLK);
      oval(ctx, x - 4, 61, 3.6, 2.6, "#fbe08a");
    }
    ctx.save();
    ctx.translate(50, 34);
    ctx.fillStyle = "#d9a873";
    ctx.beginPath();
    ctx.moveTo(-23, 4);
    ctx.bezierCurveTo(-22, -34, 22, -34, 23, 4);
    for (const [x, y] of [[14, -5], [7, 5], [-1, -4], [-9, 5], [-16, -4]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },
  quick(ctx) {
    bird(ctx, "henrietta", 40, 92, 0.86, { eye: "closed" });
    // Letters nobody has to read: three short strokes that say she is asleep.
    for (const [x, y, s] of [[73, 38, 7], [84, 20, 5]]) line(ctx, INK, s * 0.55, [x - s, y - s], [x + s, y - s], [x - s, y + s], [x + s, y + s]);
  },
  feathers(ctx) {
    ctx.save();
    ctx.translate(52, 50);
    ctx.rotate(0.5);
    ctx.fillStyle = STRAW;
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(-26, 14, -20, -26, 0, -42);
    ctx.bezierCurveTo(20, -26, 26, 14, 0, 30);
    ctx.fill();
    ctx.fillStyle = STRAW_DEEP;
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(20, 14, 18, -24, 0, -42);
    ctx.fill();
    line(ctx, BARN_DEEP, 4, [0, -28], [0, 46]);
    line(ctx, CREAM, 4, [-17, 6], [-5, 13]);
    line(ctx, CREAM, 4, [18, -2], [6, 6]);
    ctx.restore();
  },
  cobs(ctx) {
    drawCorn(ctx, 50, 50, 40);
  },
  sack(ctx) {
    for (const [x, tilt] of [[36, -0.4], [64, 0.4], [50, 0]] as const) drawCorn(ctx, x, 32, 20, tilt);
    ctx.fillStyle = "#c49a63";
    ctx.beginPath();
    ctx.moveTo(26, 40);
    ctx.bezierCurveTo(6, 62, 12, 92, 24, 92);
    ctx.lineTo(76, 92);
    ctx.bezierCurveTo(88, 92, 94, 62, 74, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a87d48";
    ctx.beginPath();
    ctx.ellipse(50, 41, 27, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    oval(ctx, 50, 70, 13, 13, "#dcb987");
    drawCorn(ctx, 50, 70, 10);
  },
  lull(ctx) {
    // A moon over an empty yard.
    oval(ctx, 50, 50, 40, 40, "#2f3f68");
    oval(ctx, 54, 42, 20, 20, CREAM);
    oval(ctx, 62, 36, 17, 17, "#2f3f68");
    for (const [x, y] of [[26, 40], [34, 22], [76, 58]]) oval(ctx, x, y, 2.4, 2.4, CREAM);
    ctx.fillStyle = "#3d6f5c";
    ctx.beginPath();
    ctx.ellipse(50, 50, 40, 40, 0, 0.42, Math.PI - 0.42);
    ctx.fill();
  },
  bale(ctx) {
    drawBale(ctx, 50, 88, 38, -0.25);
  },
  ribbons(ctx) {
    drawRosette(ctx, 36, 34, 25, 1);
    drawRosette(ctx, 70, 46, 21, 2);
  },
  wings(ctx) {
    // Pip, in full swing, with three eggs hard on the heels of one another.
    bird(ctx, "pip", 27, 90, 1.15, { wing: 1, beak: 0.5 });
    for (const [x, y] of [[88, 26], [70, 46], [86, 66]]) {
      oval(ctx, x, y, 9, 7, "#d9a873");
      for (const dy of [-3.5, 3.5]) line(ctx, STRAW_DEEP, 3, [x - 14, y + dy], [x - 21, y + dy]);
    }
  },
};

/** Draws a boon's picture in a square a hundred on a side, from its top left corner. */
export function drawBoon(ctx: Ctx, id: BoonId) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  PICTURES[id](ctx);
}

const SIDE = 30;
const STEP = SIDE + 7;

/** The boons held, in a row under the grass on the left. They change once in five waves, so the row is painted then and copied after that. */
export class BoonRow {
  private picture = new Kept();

  show(ctx: Ctx, boons: readonly BoonId[], l: Layout, k: number) {
    const held = boonsHeld(boons);
    if (!held.length) return;
    if (this.picture.stale(boons.join(), l, k)) {
      // With two there is the plate for giving corn at the end of the row, so a long one closes up.
      const step = l.give ? Math.min(STEP, (l.give.x - l.fx - 40) / held.length) : STEP;
      this.picture.wipe((held.length * step + 12) * k, (SIDE + 4) * k, k);
      const { pen } = this.picture;
      held.forEach(({ id, n }, i) => {
        pen.setTransform(k, 0, 0, k, (i * step + 2) * k, 2 * k);
        oval(pen, SIDE / 2, SIDE / 2, SIDE / 2, SIDE / 2, CREAM_DEEP);
        pen.save();
        pen.translate(SIDE * 0.12, SIDE * 0.12);
        pen.scale((SIDE * 0.76) / 100, (SIDE * 0.76) / 100);
        drawBoon(pen, id);
        pen.restore();
        if (n < 2) return;
        oval(pen, SIDE - 4, SIDE - 6, 8, 8, BARN);
        text(pen, String(n), SIDE - 4, SIDE - 1.5, 13, CREAM, "center", 700, 0);
      });
    }
    this.picture.show(ctx, Math.round(l.fx * k), Math.round((l.fy + ROWS * CELL + 2) * k));
  }
}
