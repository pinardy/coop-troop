import { hatOn, type HatId, type Worn } from "../../game/birds/hats";
import type { FlockId } from "../../game/core/types";
import { BARN, CREAM, CREAM_DEEP, LEAF, STRAW, STRAW_DEEP } from "../../palette";

// The hats, drawn in the flat shapes the birds are. Each is drawn round a head of radius 1, with the origin where
// the hat rests, y going down and the beak to the right.

type Ctx = CanvasRenderingContext2D;

/** What each bird on this device wears, and what the other player's wear. A setting like the shaking: the same for every yard, card and portrait on the page. */
let mine: Worn = {};
let theirs: Worn = {};
export const setHats = (worn: Worn) => void (mine = worn);
export const setTheirHats = (worn: Worn) => void (theirs = worn);
/** The hat a bird has on. `pal` is for a bird of the other player's. */
export const wornBy = (kind: string, pal = false): HatId | null => hatOn(pal ? theirs : mine, kind as FlockId);

interface Drawn {
  /** How far it stands above where it rests. */
  tall: number;
  /** What becomes of the comb: it is all under the hat, unless the hat goes "round" it and it shows as it is, or it is tucked in and "peeps" out at the front. */
  comb?: "round" | "peeps";
  /** Where on the head it rests, up from the middle, if not where most do. */
  rest?: number;
  /** How far it goes to the left, to the right, and below where it rests. */
  room: [left: number, right: number, below: number];
  draw(ctx: Ctx): void;
}

/** A flat shape. Its path is still there afterwards, to clip a pattern to. */
function shape(ctx: Ctx, color: string, path: () => void) {
  ctx.fillStyle = color;
  ctx.beginPath();
  path();
  ctx.closePath();
  ctx.fill();
}
const oval = (ctx: Ctx, color: string, x: number, y: number, rx: number, ry: number, turn = 0) => shape(ctx, color, () => ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2));
function poly(ctx: Ctx, color: string, ...points: [number, number][]) {
  shape(ctx, color, () => points.forEach(([x, y]) => ctx.lineTo(x, y)));
}
/** A strip that follows the head: `y0` to `y1` at its sides, bowed down by `sag` in the middle. */
function band(ctx: Ctx, color: string, half: number, y0: number, y1: number, sag: number) {
  shape(ctx, color, () => {
    ctx.moveTo(-half, y0);
    ctx.quadraticCurveTo(0, y0 + sag, half, y0);
    ctx.lineTo(half, y1);
    ctx.quadraticCurveTo(0, y1 + sag, -half, y1);
  });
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

const NIGHT = "#3b4a8c";
const NIGHT_DEEP = "#2c376b";
/** Paler than the cap and darker than a white hen. */
const CLOTH = "#bdd4e6";
const TIN = "#9aa3ab";
const TIN_PALE = "#c3cad0";
const TIN_DEEP = "#6d767e";
const BARK = "#8f6a3f";
const BARK_PALE = "#a9824f";
const BARK_DEEP = "#6b4c2c";
const LEAF_DEEP = "#4f8a45";
const POT = "#c9704a";
const POT_PALE = "#dc8a61";
const POT_DEEP = "#a4553a";

const DRAWN: Record<HatId, Drawn> = {
  straw: {
    tall: 0.75,
    room: [-1.15, 1.15, 0.22],
    comb: "peeps",
    rest: 0.86,
    draw(ctx) {
      oval(ctx, "#e6c668", 0, 0, 1.15, 0.22);
      shape(ctx, "#d9b44a", () => {
        ctx.moveTo(-0.55, 0);
        ctx.quadraticCurveTo(-0.5, -0.75, 0, -0.75);
        ctx.quadraticCurveTo(0.5, -0.75, 0.55, 0);
      });
      shape(ctx, BARN, () => ctx.rect(-0.55, -0.22, 1.1, 0.16));
    },
  },
  cap: {
    tall: 0.6,
    room: [-1.0, 1.42, 0.16],
    draw(ctx) {
      // The peak first, out over the beak, and the crown pulled forward on to it.
      shape(ctx, "#4d5a52", () => {
        ctx.moveTo(0.4, -0.14);
        ctx.quadraticCurveTo(1.1, -0.2, 1.42, 0.16);
        ctx.quadraticCurveTo(0.95, 0.16, 0.4, 0.16);
      });
      shape(ctx, "#74857a", () => {
        ctx.moveTo(-0.86, 0.14);
        ctx.quadraticCurveTo(-1.12, -0.5, -0.3, -0.58);
        ctx.quadraticCurveTo(0.55, -0.62, 1.08, -0.06);
        ctx.quadraticCurveTo(0.3, 0.12, -0.86, 0.14);
      });
      shape(ctx, "#62726a", () => {
        ctx.moveTo(-0.86, 0.14);
        ctx.quadraticCurveTo(-1.12, -0.5, -0.3, -0.58);
        ctx.quadraticCurveTo(-0.62, -0.3, -0.4, 0.12);
      });
      oval(ctx, "#4d5a52", -0.24, -0.58, 0.13, 0.07);
    },
  },
  bobble: {
    tall: 1.2,
    room: [-0.88, 0.88, 0.2],
    draw(ctx) {
      // Two colours of wool, one for each of them.
      shape(ctx, BARN, () => {
        ctx.moveTo(-0.82, 0);
        ctx.bezierCurveTo(-0.86, -1.05, 0.86, -1.05, 0.82, 0);
      });
      ctx.save();
      ctx.clip();
      shape(ctx, STRAW, () => ctx.rect(-1, -0.52, 2, 0.2));
      ctx.restore();
      band(ctx, CREAM_DEEP, 0.88, -0.2, 0.08, 0.12);
      ctx.strokeStyle = "#cdb88d";
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) {
        ctx.moveTo(x, -0.08);
        ctx.lineTo(x, 0.05);
      }
      ctx.stroke();
      oval(ctx, CREAM_DEEP, 0, -0.93, 0.27, 0.26);
      oval(ctx, CREAM, 0.03, -0.97, 0.22, 0.21);
    },
  },
  daisies: {
    tall: 0.3,
    room: [-1.05, 1.1, 0.52],
    comb: "round",
    rest: 0.82,
    draw(ctx) {
      ctx.strokeStyle = LEAF;
      ctx.lineWidth = 0.13;
      ctx.beginPath();
      ctx.moveTo(-0.84, 0.16);
      ctx.quadraticCurveTo(0.05, 0.36, 0.9, 0.06);
      ctx.stroke();
      // Leaves between the flowers, so that it shows on a white bird too.
      for (const [x, y, t] of [[-0.6, 0.02, -0.9], [-0.2, 0.42, 1], [0.3, 0.02, -0.7], [0.66, 0.34, 0.8]]) oval(ctx, LEAF, x, y, 0.2, 0.1, t);
      for (const [x, y, r] of [[-0.82, 0.14, 0.23], [-0.38, 0.21, 0.26], [0.08, 0.24, 0.27], [0.52, 0.16, 0.26], [0.88, 0.02, 0.21]] as const) {
        shape(ctx, "#ffffff", () => {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            const px = x + Math.cos(a) * r * 0.62, py = y + Math.sin(a) * r * 0.62;
            ctx.moveTo(px + r * 0.42, py);
            ctx.arc(px, py, r * 0.42, 0, Math.PI * 2);
          }
        });
        oval(ctx, STRAW, x, y, r * 0.42, r * 0.42);
      }
    },
  },
  nightcap: {
    tall: 1.05,
    room: [-1.83, 0.88, 0.6],
    draw(ctx) {
      // It has flopped over behind her, and the bobble hangs.
      shape(ctx, "#5f8db8", () => {
        ctx.moveTo(0.8, 0);
        ctx.bezierCurveTo(0.72, -0.75, 0.1, -1.12, -0.5, -0.98);
        ctx.bezierCurveTo(-1.15, -0.85, -1.5, -0.35, -1.6, 0.28);
        ctx.quadraticCurveTo(-1.2, -0.25, -0.8, 0);
      });
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = CLOTH;
      ctx.lineWidth = 0.17;
      ctx.beginPath();
      for (const [x0, y0, x1, y1] of [[0.62, -0.95, 0.28, 0.1], [0.05, -1.15, -0.2, 0.1], [-0.6, -1.1, -0.62, 0.1], [-1.35, -0.85, -0.95, -0.05]]) {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
      ctx.restore();
      oval(ctx, CLOTH, -1.6, 0.36, 0.23, 0.23);
      band(ctx, CLOTH, 0.88, -0.17, 0.1, 0.12);
    },
  },
  party: {
    tall: 1.5,
    room: [-0.6, 0.6, 0.2],
    draw(ctx) {
      shape(ctx, "#d9578f", () => {
        ctx.moveTo(-0.56, 0.06);
        ctx.quadraticCurveTo(0, 0.22, 0.56, 0.06);
        ctx.lineTo(0, -1.3);
      });
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "#ffd24a";
      ctx.lineWidth = 0.17;
      ctx.beginPath();
      for (const y of [0.02, -0.42, -0.86]) {
        ctx.moveTo(-0.7, y + 0.16);
        ctx.lineTo(0.7, y - 0.2);
      }
      ctx.stroke();
      ctx.restore();
      shape(ctx, CREAM, () => {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          ctx.moveTo(0, -1.3);
          ctx.lineTo(Math.cos(a) * 0.25, -1.3 + Math.sin(a) * 0.25);
          ctx.lineTo(Math.cos(a + 0.5) * 0.25, -1.3 + Math.sin(a + 0.5) * 0.25);
        }
      });
    },
  },
  nest: {
    tall: 0.82,
    room: [-1.12, 1.12, 0.34],
    draw(ctx) {
      for (const [x, y, t, c] of [[-0.4, -0.4, -0.3, CREAM_DEEP], [0.4, -0.4, 0.3, "#bcdcd3"], [0, -0.46, 0, CREAM]] as const) oval(ctx, c, x, y, 0.28, 0.36, t);
      shape(ctx, "#a97b45", () => {
        ctx.moveTo(-0.98, -0.32);
        ctx.quadraticCurveTo(0, -0.02, 0.98, -0.32);
        ctx.quadraticCurveTo(0.9, 0.3, 0, 0.34);
        ctx.quadraticCurveTo(-0.9, 0.3, -0.98, -0.32);
      });
      // Twigs, and a few that would not lie flat.
      const twigs = (color: string, list: number[][]) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.085;
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of list) {
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
        }
        ctx.stroke();
      };
      twigs("#d9b06a", [[-1.12, -0.22, -0.2, 0.02], [-0.5, 0.14, 0.35, -0.08], [0.1, 0.1, 1.12, -0.24], [-0.9, -0.38, -0.55, -0.12]]);
      twigs("#7a5430", [[-0.85, -0.02, 0, -0.06], [0.25, 0.15, 0.85, -0.1], [0.72, -0.12, 1.1, -0.44]]);
    },
  },
  ears: {
    tall: 1.05,
    room: [-1.04, 1.08, 0.3],
    comb: "round",
    draw(ctx) {
      // The far ear and the near one, each with a dark tip, on a band.
      for (const [x, lean] of [[-0.62, -0.16], [0.66, 0.16]] as const) {
        const tip = x + lean;
        const at = (side: number, t: number): [number, number] => [x + side + (tip - x - side) * t, 0.12 - 1.14 * t];
        poly(ctx, "#d9703a", at(-0.42, 0), at(0, 1), at(0.42, 0));
        poly(ctx, "#38211a", at(-0.42, 0.68), at(0, 1), at(0.42, 0.68));
        poly(ctx, CREAM, at(-0.17, 0.06), at(0, 0.56), at(0.19, 0.06));
      }
      ctx.strokeStyle = "#38211a";
      ctx.lineWidth = 0.15;
      ctx.beginPath();
      ctx.moveTo(-0.96, 0.3);
      ctx.quadraticCurveTo(0, -0.4, 0.94, 0.24);
      ctx.stroke();
    },
  },
  wizard: {
    tall: 1.62,
    room: [-1.2, 1.2, 0.24],
    draw(ctx) {
      oval(ctx, NIGHT_DEEP, 0, 0.02, 1.2, 0.22);
      shape(ctx, NIGHT, () => {
        ctx.moveTo(-0.66, 0);
        ctx.quadraticCurveTo(-0.42, -0.9, -0.5, -1.2);
        ctx.quadraticCurveTo(-0.6, -1.5, -0.95, -1.5);
        ctx.quadraticCurveTo(-0.3, -1.85, 0.06, -1.25);
        ctx.quadraticCurveTo(0.36, -0.7, 0.66, 0);
        ctx.quadraticCurveTo(0, 0.16, -0.66, 0);
      });
      shape(ctx, STRAW, () => {
        ctx.moveTo(-0.66, -0.02);
        ctx.quadraticCurveTo(0, 0.14, 0.66, -0.02);
        ctx.lineTo(0.58, -0.2);
        ctx.quadraticCurveTo(0, -0.06, -0.6, -0.2);
      });
      star(ctx, STRAW, 0.08, -0.6, 0.25);
      star(ctx, CREAM, -0.24, -1.16, 0.15);
    },
  },
  topper: {
    tall: 1.2,
    room: [-1.06, 1.06, 0.2],
    draw(ctx) {
      oval(ctx, "#2a2333", 0, 0, 1.06, 0.2);
      shape(ctx, "#41374e", () => {
        ctx.moveTo(-0.58, 0);
        ctx.quadraticCurveTo(-0.5, -0.5, -0.68, -1.1);
        ctx.quadraticCurveTo(0, -1.28, 0.68, -1.1);
        ctx.quadraticCurveTo(0.5, -0.5, 0.58, 0);
        ctx.quadraticCurveTo(0, 0.14, -0.58, 0);
      });
      oval(ctx, "#564966", 0, -1.1, 0.68, 0.11);
      shape(ctx, BARN, () => {
        ctx.moveTo(-0.58, -0.02);
        ctx.quadraticCurveTo(0, 0.12, 0.58, -0.02);
        ctx.lineTo(0.55, -0.27);
        ctx.quadraticCurveTo(0, -0.13, -0.55, -0.27);
      });
    },
  },
  crown: {
    tall: 0.72,
    room: [-1.07, 1.07, 0.32],
    comb: "round",
    draw(ctx) {
      // The far side of it shows between the points, and her comb comes up through the middle.
      shape(ctx, "#ffd24a", () => {
        ctx.moveTo(-0.78, 0.16);
        ctx.lineTo(-0.94, -0.56);
        ctx.lineTo(-0.5, -0.2);
        ctx.lineTo(0, -0.66);
        ctx.lineTo(0.5, -0.2);
        ctx.lineTo(0.94, -0.56);
        ctx.lineTo(0.78, 0.16);
        ctx.quadraticCurveTo(0, 0.36, -0.78, 0.16);
      });
      shape(ctx, STRAW_DEEP, () => {
        ctx.moveTo(-0.78, 0.17);
        ctx.quadraticCurveTo(0, 0.37, 0.78, 0.17);
        ctx.lineTo(0.81, 0.03);
        ctx.quadraticCurveTo(0, 0.22, -0.81, 0.03);
      });
      for (const [x, y] of [[-0.94, -0.58], [0, -0.68], [0.94, -0.58]]) oval(ctx, "#ffd24a", x, y, 0.13, 0.13);
      oval(ctx, BARN, 0, -0.13, 0.14, 0.18);
      oval(ctx, "#3a6ea5", -0.5, -0.02, 0.1, 0.12);
      oval(ctx, LEAF, 0.5, -0.02, 0.1, 0.12);
    },
  },
  bucket: {
    tall: 1.12,
    room: [-1.3, 0.98, 1.0],
    draw(ctx) {
      // Upside down, as the foxes wear it, with the handle swung down behind.
      ctx.strokeStyle = TIN_DEEP;
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.moveTo(-0.86, 0.02);
      ctx.quadraticCurveTo(-1.5, 0.5, -0.92, 0.98);
      ctx.stroke();
      shape(ctx, TIN, () => {
        ctx.moveTo(-0.92, 0.08);
        ctx.lineTo(-0.64, -1.02);
        ctx.quadraticCurveTo(0, -1.2, 0.64, -1.02);
        ctx.lineTo(0.92, 0.08);
        ctx.quadraticCurveTo(0, 0.3, -0.92, 0.08);
      });
      shape(ctx, TIN_PALE, () => {
        ctx.moveTo(0.3, 0.17);
        ctx.lineTo(0.24, -0.96);
        ctx.lineTo(0.46, -0.99);
        ctx.lineTo(0.66, 0.13);
      });
      oval(ctx, TIN_PALE, 0, -1.02, 0.64, 0.12);
      band(ctx, TIN_DEEP, 0.98, -0.02, 0.13, 0.2);
      oval(ctx, TIN_DEEP, -0.86, 0.02, 0.1, 0.1);
    },
  },
  acorn: {
    tall: 0.98,
    room: [-0.98, 0.98, 0.24],
    draw(ctx) {
      // The cup off an acorn, stalk and all, the way up it never is on the tree.
      ctx.strokeStyle = BARK_DEEP;
      ctx.lineWidth = 0.14;
      ctx.beginPath();
      ctx.moveTo(0.02, -0.6);
      ctx.quadraticCurveTo(0.02, -0.86, 0.2, -0.93);
      ctx.stroke();
      shape(ctx, BARK, () => {
        ctx.moveTo(-0.96, 0.06);
        ctx.bezierCurveTo(-0.94, -0.92, 0.94, -0.92, 0.96, 0.06);
        ctx.quadraticCurveTo(0, 0.34, -0.96, 0.06);
      });
      // Its scales, each row lying over the one below.
      ctx.save();
      ctx.clip();
      for (let row = 0; row < 4; row++) for (let i = -4; i <= 4; i++) {
        const x = (i + (row % 2) * 0.5) * 0.27;
        oval(ctx, (i + row) % 2 ? BARK_PALE : BARK_DEEP, x, -0.5 + row * 0.18 - Math.abs(x) * -0.06, 0.11, 0.07);
      }
      ctx.restore();
      band(ctx, BARK_DEEP, 0.98, 0, 0.13, 0.24);
    },
  },
  sapling: {
    tall: 1.95,
    room: [-0.9, 0.95, 0.2],
    draw(ctx) {
      // What the acorn comes to in a year, given a pot.
      ctx.strokeStyle = BARK_DEEP;
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.moveTo(0, -0.7);
      ctx.quadraticCurveTo(-0.08, -1.1, 0.04, -1.5);
      ctx.moveTo(-0.03, -1.02);
      ctx.lineTo(0.3, -1.25);
      ctx.moveTo(-0.03, -1.1);
      ctx.lineTo(-0.3, -1.35);
      ctx.stroke();
      oval(ctx, LEAF_DEEP, -0.4, -1.42, 0.24, 0.13, 0.7);
      oval(ctx, LEAF, 0.42, -1.32, 0.25, 0.13, -0.6);
      oval(ctx, LEAF_DEEP, 0.18, -1.64, 0.13, 0.26, 0.5);
      oval(ctx, LEAF, -0.1, -1.68, 0.13, 0.26, -0.35);
      shape(ctx, POT, () => {
        ctx.moveTo(-0.7, -0.52);
        ctx.lineTo(0.7, -0.52);
        ctx.lineTo(0.52, 0.12);
        ctx.quadraticCurveTo(0, 0.24, -0.52, 0.12);
      });
      shape(ctx, POT_PALE, () => ctx.rect(-0.82, -0.74, 1.64, 0.26));
      shape(ctx, POT_DEEP, () => ctx.rect(-0.7, -0.48, 1.4, 0.07));
    },
  },
  pumpkin: {
    tall: 1.05,
    room: [-1.05, 1.05, 0.24],
    draw(ctx) {
      // The top half of one, scooped out, with the edge left in points and the stalk still on.
      for (const [x, w, fill] of [[-0.62, 0.42, "#c9591f"], [0.62, 0.42, "#c9591f"], [-0.32, 0.46, "#e0742b"], [0.32, 0.46, "#e0742b"], [0, 0.42, "#f08a38"]] as const) shape(ctx, fill, () => {
        ctx.ellipse(x, 0.04, w, 0.82, 0, Math.PI, 0);
        ctx.lineTo(x + w * 0.5, 0.22);
        ctx.lineTo(x, 0.02);
        ctx.lineTo(x - w * 0.5, 0.22);
      });
      ctx.strokeStyle = "#5f7a3a";
      ctx.lineWidth = 0.17;
      ctx.beginPath();
      ctx.moveTo(0, -0.74);
      ctx.quadraticCurveTo(-0.02, -0.96, -0.2, -1.0);
      ctx.stroke();
      oval(ctx, "#7fa04a", 0.3, -0.76, 0.28, 0.12);
    },
  },
};

/** How much is left to see of a comb of this height under a hat, or of a chick's fluff, whose comb is 0. */
export function combUnder(hat: HatId, comb: number): number | null {
  const how = DRAWN[hat].comb;
  return how === "round" ? comb : how === "peeps" && comb ? Math.min(0.9, comb) : null;
}

/** How much higher a hat goes over an eggshell. */
const SHELL = 0.12;
/** Where on the head it rests, up from the middle, in head radiuses. */
const rest = (hat: HatId, shell: boolean) => (shell ? SHELL : 0) + (DRAWN[hat].rest ?? (DRAWN[hat].comb === "round" ? 0.68 : 0.76));
/** How far above the middle of the head a hat goes, in head radiuses, for a picture that has to leave room for it. */
export const hatTop = (hat: HatId, shell = false) => rest(hat, shell) + DRAWN[hat].tall + 0.05;

/** The room a hat takes up, for a picture of it alone. */
export function hatBox(hat: HatId): { x: number; y: number; w: number; h: number } {
  const [x, right, below] = DRAWN[hat].room;
  const { tall } = DRAWN[hat];
  return { x, y: -tall, w: right - x, h: tall + below };
}

/** The hat by itself, resting on the origin, for a head of radius `R`. */
export function drawHatAlone(ctx: Ctx, hat: HatId, R: number) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.scale(R, R);
  DRAWN[hat].draw(ctx);
  ctx.restore();
}

/** On a head of radius `R` whose middle is the origin: a little back, and a little tipped. */
export function drawHat(ctx: Ctx, hat: HatId, R: number, shell: boolean) {
  ctx.save();
  ctx.translate((shell ? 0 : -0.1) * R, -rest(hat, shell) * R);
  ctx.rotate(-0.12);
  drawHatAlone(ctx, hat, R);
  ctx.restore();
}
