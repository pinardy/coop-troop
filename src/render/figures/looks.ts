import type { ChickenDef, FlockDef, FlockId, Palette } from "../../game/core/types";
import { FLOCK, FLOCK_ORDER } from "../../game/birds/flock";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";

// A look of her own, for each of the flock: other feathers, and one thing to wear that nobody else has. She keeps her shape
// and whatever she carries, which is what she is known by across a busy yard. A bird with her look on is drawn from another
// description of her, so the rest of the drawing never asks who is dressed up, and what is kept by description is kept apart.

type Ctx = CanvasRenderingContext2D;

/** What there is to hang clothes on: the middle of her body and how far it goes each way, and where her head is and its size. */
export interface Build {
  rx: number;
  ry: number;
  by: number;
  hx: number;
  hy: number;
  R: number;
}

export interface Dress {
  colors: Partial<Palette>;
  spots?: string;
  /** Behind all of her but her legs and her tail. */
  back?(ctx: Ctx, b: Build): void;
  /** On her body, under her neck and her wing. */
  body?(ctx: Ctx, b: Build): void;
  /** Round her neck, under her chin. */
  neck?(ctx: Ctx, b: Build): void;
  /** On top of her head, under any hat, with the head's middle at the origin. */
  crown?(ctx: Ctx, R: number): void;
  /** Over everything else, her wing as well. */
  over?(ctx: Ctx, b: Build): void;
}

/** Which of the flock have theirs on, on this device and on the other player's. A setting, as the hats are: see hats.ts. */
let mine: readonly FlockId[] = [];
let theirs: readonly FlockId[] = [];
export const setLooks = (on: readonly FlockId[]) => void (mine = on);
/** Whatever they sent may be anything at all. */
export const setTheirLooks = (on: unknown) => void (theirs = Array.isArray(on) ? FLOCK_ORDER.filter((k) => on.includes(k)) : []);
/** Whether a bird has her own look on. `pal` is for a bird of the other player's. */
export const lookOn = (kind: string, pal = false): boolean => (pal ? theirs : mine).includes(kind as FlockId);

function shape(ctx: Ctx, color: string, path: () => void) {
  ctx.fillStyle = color;
  ctx.beginPath();
  path();
  ctx.closePath();
  ctx.fill();
}
const oval = (ctx: Ctx, color: string, x: number, y: number, rx: number, ry: number, turn = 0) => shape(ctx, color, () => ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2));
function line(ctx: Ctx, color: string, width: number, path: () => void) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  path();
  ctx.stroke();
}
/** Something cut to the shape of her body. */
function onBody(ctx: Ctx, { rx, ry, by }: Build, draw: () => void) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, by, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  draw();
  ctx.restore();
}
/** Whatever goes on below a line round her, bowed as it goes round: `at` is how far down her body it is, from -1 to 1. */
function skirt(ctx: Ctx, { rx, ry, by }: Build, color: string, at: number, bow = 0.16) {
  shape(ctx, color, () => {
    ctx.moveTo(-rx * 1.1, by + ry * at);
    ctx.quadraticCurveTo(0, by + ry * (at + bow * 2), rx * 1.1, by + ry * at);
    ctx.lineTo(rx * 1.1, by + ry * 1.1);
    ctx.lineTo(-rx * 1.1, by + ry * 1.1);
  });
}
/** A band round her, as deep as `deep`. */
function hoop(ctx: Ctx, { rx, ry, by }: Build, color: string, at: number, deep: number, bow = 0.16) {
  line(ctx, color, ry * deep, () => {
    ctx.moveTo(-rx * 1.1, by + ry * at);
    ctx.quadraticCurveTo(0, by + ry * (at + bow * 2), rx * 1.1, by + ry * at);
  });
}
/** A wrap round her neck, from one side to the other, with her shoulders under it. */
function wrap(ctx: Ctx, { hx, hy, R }: Build, color: string, thick: number) {
  line(ctx, color, R * thick, () => {
    ctx.moveTo(hx - R * 0.92, hy + R * 0.86);
    ctx.quadraticCurveTo(hx - R * 0.05, hy + R * 1.42, hx + R * 0.72, hy + R * 0.92);
  });
}
/** A cape that opens at the front: over her shoulders and down her back. */
function cape(ctx: Ctx, { rx, ry, by, hx, hy, R }: Build, color: string, long: number) {
  shape(ctx, color, () => {
    ctx.moveTo(hx + R * 0.7, hy + R * 0.8);
    ctx.quadraticCurveTo(rx * 0.72, by - ry * 0.35, rx * 0.5, by + ry * (long - 0.35));
    ctx.quadraticCurveTo(-rx * 0.2, by + ry * long, -rx * 1.08, by + ry * (long - 0.15));
    ctx.quadraticCurveTo(-rx * 1.1, by - ry * 0.62, hx - R * 0.95, hy + R * 0.72);
  });
}
const NAVY = "#2f4169";
const BRASS = "#e9b93f";

const DRESSES: Readonly<Record<FlockId, Dress>> = {
  // Dungarees, with a pocket for whatever she digs up.
  goldie: {
    colors: { body: "#f6dfae", belly: "#e6c27c", wing: "#c98a44", tail: "#a8672e" },
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, b, () => {
        skirt(ctx, b, "#4d78a8", 0.16);
        shape(ctx, "#4d78a8", () => ctx.rect(-rx * 0.06, by - ry * 0.28, rx * 0.8, ry * 0.7));
        line(ctx, "#365a85", 3.4, () => {
          for (const x of [0.02, 0.66]) {
            ctx.moveTo(rx * x, by - ry * 0.24);
            ctx.lineTo(rx * (x * 0.7 - 0.04), by - ry * 1.02);
          }
        });
        line(ctx, "#dfe8f0", 1.6, () => ctx.rect(rx * 0.1, by + ry * 0.36, rx * 0.44, ry * 0.32));
      });
      for (const x of [0.03, 0.65]) oval(ctx, BRASS, rx * x, by - ry * 0.2, 2.6, 2.6);
    },
  },
  // A spotted neckerchief, tied at the back.
  henrietta: {
    colors: { body: "#fbeedd", belly: "#f0d3b4", wing: "#b9653c", tail: "#8f4527" },
    neck(ctx, b) {
      const { hx, hy, R } = b;
      shape(ctx, BARN_DEEP, () => {
        ctx.moveTo(hx - R * 0.8, hy + R * 0.92);
        ctx.lineTo(hx - R * 1.72, hy + R * 0.72);
        ctx.lineTo(hx - R * 1.5, hy + R * 1.42);
      });
      shape(ctx, BARN, () => {
        ctx.moveTo(hx - R * 1.02, hy + R * 0.62);
        ctx.quadraticCurveTo(hx, hy + R * 1.2, hx + R * 0.86, hy + R * 0.7);
        ctx.quadraticCurveTo(hx + R * 0.7, hy + R * 1.9, hx + R * 0.02, hy + R * 2.42);
        ctx.quadraticCurveTo(hx - R * 0.7, hy + R * 1.7, hx - R * 1.02, hy + R * 0.62);
      });
      for (const [x, y] of [[-0.5, 1.24], [0.1, 1.38], [0.52, 1.18], [-0.08, 1.88]]) oval(ctx, CREAM, hx + R * x, hy + R * y, 2, 2);
    },
  },
  // A tartan waistcoat. It took two sheep.
  tom: {
    colors: { body: "#ece7dc", belly: "#cfc7b8", wing: "#47403d", tail: "#38322f", leg: "#c98a7a" },
    spots: "#47403d",
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, b, () => {
        shape(ctx, "#2f6b57", () => ctx.rect(-rx * 1.1, by - ry * 0.55, rx * 2.2, ry * 1.4));
        line(ctx, "#1f4d40", ry * 0.17, () => {
          for (const y of [-0.3, 0.16, 0.62]) {
            ctx.moveTo(-rx, by + ry * y);
            ctx.lineTo(rx, by + ry * y);
          }
          for (const x of [-0.6, -0.12, 0.84]) {
            ctx.moveTo(rx * x, by - ry);
            ctx.lineTo(rx * x, by + ry);
          }
        });
        line(ctx, STRAW, 1.6, () => {
          for (const y of [-0.08, 0.4]) {
            ctx.moveTo(-rx, by + ry * y);
            ctx.lineTo(rx, by + ry * y);
          }
          for (const x of [-0.36, 0.64]) {
            ctx.moveTo(rx * x, by - ry);
            ctx.lineTo(rx * x, by + ry);
          }
        });
        shape(ctx, "#ece7dc", () => {
          ctx.moveTo(rx * 0.02, by - ry * 0.62);
          ctx.lineTo(rx * 0.36, by + ry * 0.06);
          ctx.lineTo(rx * 0.86, by - ry * 0.62);
        });
      });
      for (const y of [0.18, 0.42, 0.66]) oval(ctx, BRASS, rx * 0.36, by + ry * y, 2.5, 2.5);
    },
  },
  // Her half of the egg, painted: it is all there is to see of her once she has dug in.
  shelly: {
    colors: { body: "#cfe4f0", belly: "#a9cbe0", wing: "#8fb8d4", comb: "#8fb8d4", tail: "#a9cbe0" },
    crown(ctx, R) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.1, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.clip();
      line(ctx, "#d8527a", R * 0.24, () => {
        ctx.moveTo(-R * 1.1, -R * 0.62);
        ctx.quadraticCurveTo(0, -R * 0.42, R * 1.1, -R * 0.62);
      });
      line(ctx, "#4a86bf", R * 0.2, () => {
        ctx.moveTo(-R * 0.9, -R * 1);
        ctx.quadraticCurveTo(0, -R * 0.82, R * 0.9, -R * 1);
      });
      for (const x of [-0.66, -0.24, 0.2, 0.64]) oval(ctx, STRAW, R * x, -R * 0.52 + Math.abs(x) * -R * 0.06, R * 0.09, R * 0.09);
      ctx.restore();
    },
    neck(ctx, { hx, hy, R }) {
      bow(ctx, hx + R * 0.34, hy + R * 1.12, R * 0.46, "#d8527a", "#a93558");
    },
  },
  // A daredevil's cape, with a star on it. She has done this before.
  pepper: {
    colors: { body: "#8d2436", belly: "#f08c32", wing: "#6f1a2a", comb: STRAW, tail: "#6f1a2a" },
    back(ctx, b) {
      const { rx, ry, by, hx, hy, R } = b;
      shape(ctx, "#e9eef2", () => {
        ctx.moveTo(hx + R * 0.3, hy + R * 0.72);
        ctx.quadraticCurveTo(-rx * 1.1, by - ry * 1.1, -rx * 2.05, by + ry * 0.5);
        ctx.quadraticCurveTo(-rx * 1.5, by + ry * 0.55, -rx * 1.35, by + ry * 1.05);
        ctx.quadraticCurveTo(-rx * 0.8, by + ry * 0.8, -rx * 0.2, by + ry * 0.9);
      });
      star(ctx, "#3f6fb0", -rx * 1.22, by + ry * 0.12, R * 0.42);
    },
    neck(ctx, b) {
      wrap(ctx, b, "#e9eef2", 0.3);
      oval(ctx, BRASS, b.hx + b.R * 0.44, b.hy + b.R * 1.14, b.R * 0.2, b.R * 0.2);
    },
  },
  // Dressed as one of her own bees, and they are being very nice about it.
  clover: {
    colors: { body: "#efbd45", belly: "#f7dc8c", wing: "#4a3524", tail: "#4a3524" },
    spots: "#efbd45",
    back(ctx, { rx, ry, by }) {
      oval(ctx, "#dcecf2", -rx * 0.92, by - ry * 1.12, rx * 0.68, ry * 0.36, 0.72);
      oval(ctx, "#c3dbe6", -rx * 1.16, by - ry * 0.52, rx * 0.56, ry * 0.28, 0.24);
    },
    body(ctx, b) {
      onBody(ctx, b, () => [-0.38, 0.14, 0.64].forEach((at) => hoop(ctx, b, "#4a3524", at, 0.24, 0.1)));
    },
  },
  // A rubber ring. She does not need it, but it goes with the rest.
  puddles: {
    colors: { body: "#ffdd63", belly: "#f6c63e", wing: "#eab531", comb: "#eab531", tail: "#eab531" },
    body(ctx, { rx, ry, by }) {
      const ring = (color: string, from: number, to: number) => line(ctx, color, ry * 0.36, () => ctx.ellipse(0, by + ry * 0.4, rx * 1.04, ry * 0.3, 0, from, to));
      ctx.save();
      ctx.lineCap = "butt";
      ring(CREAM, -0.35, Math.PI + 0.35);
      for (const at of [0.05, 0.85, 1.65, 2.45]) ring("#d84a3a", at, at + 0.42);
      ctx.restore();
    },
  },
  // The town crier's coat, and a bell in case he is not heard.
  rusty: {
    colors: { body: "#c4482c", belly: "#a33620", wing: "#24345a", tail: LEAF },
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, b, () => {
        shape(ctx, NAVY, () => {
          ctx.moveTo(-rx * 1.1, by - ry * 1.1);
          ctx.lineTo(rx * 0.1, by - ry * 1.1);
          ctx.quadraticCurveTo(rx * 0.34, by, rx * 0.1, by + ry * 1.1);
          ctx.lineTo(-rx * 1.1, by + ry * 1.1);
        });
        line(ctx, BRASS, 2.6, () => {
          ctx.moveTo(rx * 0.12, by - ry * 1.1);
          ctx.quadraticCurveTo(rx * 0.36, by, rx * 0.12, by + ry * 1.1);
        });
      });
    },
    neck(ctx, { hx, hy, R }) {
      for (const [x, y, w] of [[0.16, 1.98, 0.36], [0.2, 1.52, 0.48], [0.16, 1.06, 0.62]]) oval(ctx, y === 1.52 ? CREAM_DEEP : CREAM, hx + R * x, hy + R * y, R * w, R * 0.33);
    },
    over(ctx, { rx, ry, by }) {
      const [x, y] = [rx * 0.98, by + ry * 0.2];
      line(ctx, "#6a4829", 3, () => {
        ctx.moveTo(x - 2, y - 13);
        ctx.lineTo(x, y - 4);
      });
      shape(ctx, BRASS, () => {
        ctx.moveTo(x - 4, y - 5);
        ctx.quadraticCurveTo(x - 5, y + 4, x - 10, y + 9);
        ctx.lineTo(x + 10, y + 9);
        ctx.quadraticCurveTo(x + 5, y + 4, x + 4, y - 5);
      });
      oval(ctx, STRAW_DEEP, x, y + 11, 3, 3);
    },
  },
  // Henrietta's old jumper. There is room in it for two of her.
  pip: {
    colors: { body: "#ffc9a4", belly: "#f7ab7c", wing: "#f09b68", comb: "#e27a48", tail: "#f7ab7c" },
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, { ...b, rx: rx * 1.07, ry: ry * 1.06 }, () => {
        skirt(ctx, b, "#3f73ad", -0.5);
        for (const at of [-0.08, 0.42]) hoop(ctx, b, CREAM, at, 0.2);
      });
      line(ctx, "#2f5a8c", ry * 0.2, () => {
        ctx.moveTo(-rx * 0.62, by + ry * 0.92);
        ctx.quadraticCurveTo(0, by + ry * 1.16, rx * 0.62, by + ry * 0.92);
      });
    },
    neck(ctx, b) {
      wrap(ctx, b, "#2f5a8c", 0.36);
    },
  },
  // A leather jacket with studs in, and his name on the back of it.
  ziggy: {
    colors: { body: "#ece3f4", belly: "#cbbcdc", wing: "#2f2b3a", comb: "#e0407f", tail: "#e0407f" },
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, b, () => {
        shape(ctx, "#3d384a", () => {
          ctx.moveTo(-rx * 1.1, by - ry * 1.1);
          ctx.lineTo(rx * 0.2, by - ry * 0.9);
          ctx.lineTo(rx * 0.44, by + ry * 0.62);
          ctx.lineTo(-rx * 1.1, by + ry * 0.7);
        });
        shape(ctx, "#211e2a", () => {
          ctx.moveTo(-rx * 0.1, by - ry * 0.95);
          ctx.lineTo(rx * 0.66, by - ry * 0.28);
          ctx.lineTo(rx * 0.24, by + ry * 0.04);
        });
        line(ctx, "#c9ced6", 2, () => {
          ctx.moveTo(rx * 0.32, by + ry * 0.02);
          ctx.lineTo(rx * 0.44, by + ry * 0.62);
        });
      });
    },
    over(ctx, { rx, ry, by }) {
      for (const [x, y] of [[-0.62, -0.5], [-0.38, -0.62], [-0.14, -0.66]]) oval(ctx, "#dfe3e8", rx * x, by + ry * y, 2.5, 2.5);
    },
  },
  // The belt he won for it. Nobody has come to ask for it back.
  duke: {
    colors: { body: "#33524a", belly: "#243d37", wing: "#7d2a35", tail: "#e2b04a" },
    body(ctx, b) {
      onBody(ctx, b, () => hoop(ctx, b, "#7a2430", 0.32, 0.36, 0.1));
    },
    over(ctx, { rx, ry, by }) {
      const y = by + ry * 0.46;
      oval(ctx, STRAW_DEEP, rx * 0.3, y, 11.5, 10);
      oval(ctx, "#f6d873", rx * 0.3, y - 0.6, 9.4, 8);
      star(ctx, BARN, rx * 0.3, y - 0.4, 6);
      oval(ctx, BRASS, -rx * 0.3, y - 1, 4.4, 4.6);
    },
  },
  // A lighthouse keeper's oilskin, since she is one, as near as makes no odds.
  dot: {
    colors: { body: "#f6f2e8", belly: "#dcd5c6", wing: "#3d3a45", tail: "#3d3a45", comb: "#cf5d4f" },
    spots: "#3d3a45",
    over(ctx, b) {
      const { rx, ry, by, hx, hy, R } = b;
      cape(ctx, b, "#f2c230", 0.42);
      line(ctx, "#c4921a", 2.2, () => {
        ctx.moveTo(hx + R * 0.5, hy + R * 1.1);
        ctx.quadraticCurveTo(rx * 0.44, by - ry * 0.4, rx * 0.36, by + ry * 0.12);
      });
      for (const y of [-0.5, -0.22, 0.05]) oval(ctx, "#5a4326", rx * 0.34, by + ry * y, 3.4, 2);
    },
  },
  // A scarf she knitted by her own fire, and did not know how to stop.
  ember: {
    colors: { body: "#5b4c4b", belly: "#d9662c", wing: "#43373a", tail: "#2f2629" },
    neck(ctx, b) {
      const { hx, hy, R } = b;
      const end = () => {
        ctx.moveTo(hx - R * 0.7, hy + R * 1.05);
        ctx.quadraticCurveTo(hx - R * 1.9, hy + R * 0.8, hx - R * 2.7, hy + R * 1.35);
      };
      line(ctx, "#f1e4cb", R * 0.62, end);
      ctx.save();
      ctx.setLineDash([R * 0.36, R * 0.44]);
      ctx.lineCap = "butt";
      line(ctx, "#e07b32", R * 0.62, end);
      ctx.restore();
      wrap(ctx, b, "#f1e4cb", 0.7);
      ctx.save();
      ctx.setLineDash([R * 0.36, R * 0.44]);
      ctx.lineCap = "butt";
      wrap(ctx, b, "#e07b32", 0.7);
      ctx.restore();
    },
  },
  // Matron's cape, with the red side in, and her watch pinned to it.
  flo: {
    colors: { body: "#b7cdea", belly: "#93b0d6", wing: "#7f9fca", tail: "#6b8bb8" },
    over(ctx, b) {
      const { rx, ry, by } = b;
      cape(ctx, b, "#b5392c", 0.5);
      ctx.save();
      ctx.translate(-rx * 0.08, -ry * 0.06);
      cape(ctx, b, "#28365c", 0.47);
      ctx.restore();
      line(ctx, "#e6ebf0", 1.6, () => {
        ctx.moveTo(rx * 0.12, by - ry * 0.5);
        ctx.lineTo(rx * 0.12, by - ry * 0.24);
      });
      oval(ctx, "#cfd6dd", rx * 0.12, by - ry * 0.12, 5.2, 5.2);
      oval(ctx, "#ffffff", rx * 0.12, by - ry * 0.12, 3.6, 3.6);
    },
  },
  // As black and white as a magpie, with a belt for her tools, most of which were somebody else's.
  maggie: {
    colors: { body: "#383644", belly: "#f6f3ec", wing: "#2f6590", tail: "#24476a", comb: "#d9662a" },
    body(ctx, b) {
      const { rx, ry, by } = b;
      oval(ctx, "#f6f3ec", rx * 0.1, by + ry * 0.3, rx * 0.74, ry * 0.6);
      onBody(ctx, b, () => hoop(ctx, b, "#7a4f2a", 0.36, 0.24, 0.1));
    },
    over(ctx, { rx, ry, by }) {
      const y = by + ry * 0.5;
      // A spanner, and a hammer beside it, in their loops.
      line(ctx, "#aeb7bf", 4, () => {
        ctx.moveTo(-rx * 0.12, y + 14);
        ctx.lineTo(-rx * 0.12, y - 6);
      });
      line(ctx, "#aeb7bf", 3.4, () => ctx.arc(-rx * 0.12, y - 10, 4.6, Math.PI * 0.8, Math.PI * 2.2, true));
      line(ctx, "#b98a52", 4, () => {
        ctx.moveTo(rx * 0.22, y + 15);
        ctx.lineTo(rx * 0.22, y - 6);
      });
      shape(ctx, "#5f6a73", () => ctx.rect(rx * 0.22 - 8, y - 12, 16, 7));
      shape(ctx, BRASS, () => ctx.rect(rx * 0.44, y - 5, 8, 9));
    },
  },
  // A feather boa. She has not said whose feathers.
  dolly: {
    colors: { body: "#fdf1ea", belly: "#f3d6cb", wing: "#e3b84e", tail: "#e3b84e" },
    spots: "#f0c9d2",
    over(ctx, b) {
      const { rx, ry, by, hx, hy, R } = b;
      // Once round her neck, and down the front of her further than it need go.
      const puffs = [[-1.1, 0.78], [-0.72, 1.12], [-0.28, 1.32], [0.18, 1.32], [0.6, 1.1], [0.9, 0.74]].map(([x, y]) => [hx + R * x, hy + R * y]);
      const tail = [[0.22, -0.22], [0.14, 0.08], [0.2, 0.36], [0.12, 0.62], [0.2, 0.86]].map(([x, y]) => [rx * x, by + ry * y]);
      for (const [i, [x, y]] of [...tail, ...puffs].entries()) oval(ctx, i % 2 ? "#c22f6d" : "#dc4a86", x, y, R * 0.36, R * 0.36);
    },
  },
  // A mirror, so that she need not turn round.
  olive: {
    colors: { body: "#8a5a70", belly: "#6d4257", wing: "#4d2d3e", tail: "#4d2d3e" },
    neck(ctx, b) {
      wrap(ctx, b, "#e9dcae", 0.34);
    },
    over(ctx, { rx, ry, by, hx, hy, R }) {
      const [x, y] = [hx + R * 2, hy - R * 0.5];
      line(ctx, "#59636c", 2.8, () => {
        ctx.moveTo(rx * 0.72, by - ry * 0.18);
        ctx.quadraticCurveTo(x + R * 0.2, by - ry * 0.4, x, y + R * 0.6);
      });
      oval(ctx, "#59636c", x, y, R * 0.52, R * 0.72, 0.2);
      oval(ctx, "#cfe6f2", x, y, R * 0.38, R * 0.57, 0.2);
      line(ctx, "#ffffff", 2, () => {
        ctx.moveTo(x - R * 0.12, y + R * 0.1);
        ctx.lineTo(x + R * 0.14, y - R * 0.26);
      });
    },
  },
  // Number one, on the front and on the back, and in her own opinion.
  fidget: {
    colors: { body: "#c9df5a", belly: "#a9c23c", wing: "#87a22c", tail: "#6d8622", comb: "#e2542f" },
    body(ctx, b) {
      onBody(ctx, b, () => hoop(ctx, b, "#dfe6ea", -0.5, 0.16, 0.2));
    },
    over(ctx, { rx, ry, by }) {
      ctx.save();
      ctx.translate(rx * 0.3, by + ry * 0.26);
      ctx.rotate(-0.06);
      shape(ctx, "#ffffff", () => ctx.rect(-11, -12, 22, 23));
      shape(ctx, BARN, () => ctx.rect(-11, -12, 22, 5));
      line(ctx, INK, 3.6, () => {
        ctx.moveTo(-3.4, -2);
        ctx.lineTo(0.8, -4.4);
        ctx.lineTo(0.8, 8);
      });
      ctx.restore();
    },
  },
  // Off to the office: a pinstripe waistcoat, a collar, and a tie to go with her boots.
  brolly: {
    colors: { body: "#cdbba2", belly: "#e8dcc8", wing: "#a48f74", tail: "#8a765c" },
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, b, () => {
        skirt(ctx, b, "#343d57", -0.62);
        line(ctx, "#7b86a6", 1.5, () => {
          for (const x of [-0.8, -0.56, -0.32, -0.08, 0.64, 0.86]) {
            ctx.moveTo(rx * x, by - ry);
            ctx.lineTo(rx * x, by + ry);
          }
        });
        shape(ctx, "#ffffff", () => {
          ctx.moveTo(rx * 0.0, by - ry * 1.1);
          ctx.lineTo(rx * 0.36, by + ry * 0.36);
          ctx.lineTo(rx * 0.8, by - ry * 0.7);
        });
      });
    },
    neck(ctx, b) {
      const { rx, ry, by, hx, hy, R } = b;
      wrap(ctx, b, "#ffffff", 0.34);
      shape(ctx, LEAF, () => {
        ctx.moveTo(hx + R * 0.02, hy + R * 1.2);
        ctx.lineTo(hx + R * 0.42, hy + R * 1.16);
        ctx.lineTo(rx * 0.48, by + ry * 0.06);
        ctx.lineTo(rx * 0.34, by + ry * 0.32);
        ctx.lineTo(rx * 0.2, by + ry * 0.06);
      });
    },
  },
  // The pinny from the ice cream parlour, stripes and all.
  minty: {
    colors: { body: "#f8f0a2", belly: "#ecdd74", wing: "#d6c455", tail: "#a9bf55" },
    body(ctx, b) {
      const { rx, ry, by } = b;
      onBody(ctx, b, () => {
        skirt(ctx, b, "#ffffff", -0.02, 0.12);
        line(ctx, "#e4607a", rx * 0.13, () => {
          for (const x of [-0.78, -0.5, -0.22, 0.06, 0.34, 0.62, 0.9]) {
            ctx.moveTo(rx * x, by + ry * 0.12);
            ctx.lineTo(rx * x * 1.06, by + ry * 1.1);
          }
        });
        hoop(ctx, b, "#e4607a", -0.02, 0.15, 0.12);
      });
    },
    neck(ctx, { hx, hy, R }) {
      bow(ctx, hx + R * 0.16, hy + R * 1.28, R * 0.5, "#e4607a", "#b8405a");
    },
  },
};

/** A bow, tied across. */
function bow(ctx: Ctx, x: number, y: number, r: number, color: string, deep: string) {
  for (const s of [-1, 1]) {
    shape(ctx, color, () => {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + s * r * 0.7, y - r * 1.1, x + s * r * 1.4, y - r * 0.6);
      ctx.lineTo(x + s * r * 1.4, y + r * 0.6);
      ctx.quadraticCurveTo(x + s * r * 0.7, y + r * 1.1, x, y);
    });
  }
  oval(ctx, deep, x, y, r * 0.38, r * 0.44);
}

/** A star of five points. */
function star(ctx: Ctx, color: string, x: number, y: number, r: number) {
  shape(ctx, color, () => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const d = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
  });
}

const DRESSED = new Map<FlockId, FlockDef>();
const WORN = new WeakMap<ChickenDef, Dress>();

/** One of the flock with her own look on. It is made once, since colours are kept by who they belong to. */
export function dressed(kind: FlockId): FlockDef {
  let def = DRESSED.get(kind);
  if (!def) {
    const plain = FLOCK[kind], dress = DRESSES[kind];
    def = { ...plain, colors: { ...plain.colors, ...dress.colors }, look: { ...plain.look, ...(dress.spots && { spots: dress.spots }) } };
    DRESSED.set(kind, def);
    WORN.set(def, dress);
  }
  return def;
}
/** Another description of somebody, a smaller one, goes about in the same clothes. */
export function sameDress(from: ChickenDef, to: ChickenDef) {
  const dress = WORN.get(from);
  if (dress) WORN.set(to, dress);
}
/** What there is to put on whoever is being drawn, if anything. */
export const dressOf = (def: ChickenDef): Dress | undefined => WORN.get(def);
