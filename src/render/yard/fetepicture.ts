import type { FeteId } from "../../game/nights/fete";
import type { Daylight } from "../../game/core/types";
import { CREAM } from "../../palette";
import { drawStar, oval } from "./things";
import {
  at, bat, bedsheet, firTree, flames, hiddenEgg, harvestMoon, lantern, lemon, maypole, noise, pan, pancake, paperStar, parcel, pumpkin, rocket, rocketBox, sheaf, snowman, stone,
  sunFace, telescope, wheel, woodpile,
} from "./feteprops";

// A picture of each of the nights that come round with the calendar, for its card. It is as wide as it is given room for and
// PICTURE_H high, and what matters is in the middle PICTURE_W of it.

type Ctx = CanvasRenderingContext2D;

export const PICTURE_H = 130;
export const PICTURE_W = 220;

/** The sky from the top down, and the ground. */
const PLACE: Readonly<Record<FeteId, readonly [top: string, foot: string, ground: string]>> = {
  snowmen: ["#1b2550", "#4a5f97", "#dce9f3"], pancakes: ["#8cc7e4", "#eaf5e6", "#7cc46c"], eggs: ["#84cbee", "#f3f8e2", "#8fd56b"], band: ["#84cbee", "#f3f8e2", "#7fc95d"],
  sun: ["#6a5796", "#ffc06a", "#a3a24f"], stars: ["#141b44", "#3d5280", "#33605a"], corn: ["#5c4a86", "#f0935a", "#c9a24a"], sheets: ["#1d1733", "#5b3f6e", "#4b5a3f"],
  rockets: ["#121a35", "#4a3a5a", "#3f5a44"],
};

const WHAT: Readonly<Record<FeteId, (ctx: Ctx, put: (x: number, y: number, size: number, draw: () => void, turn?: number) => void) => void>> = {
  snowmen(ctx, put) {
    put(48, 104, 1, () => firTree(ctx, 98));
    put(20, 112, 1, () => parcel(ctx, 26, 20, 1));
    put(78, 114, 1, () => parcel(ctx, 22, 25, 0));
    put(124, 118, 1.04, () => snowman(ctx, 0));
    put(186, 114, 0.84, () => snowman(ctx, 1));
  },
  pancakes(ctx, put) {
    for (let i = 5; i >= 0; i--) put(70, 80 + i * 6, 1, () => pancake(ctx, 40));
    put(140, 36, 1, () => pancake(ctx, 30), -0.35);
    put(184, 76, 1, () => pan(ctx, 21), 0.95);
    put(118, 108, 1, () => lemon(ctx, 11));
  },
  eggs(ctx, put) {
    put(34, 92, 1.3, () => hiddenEgg(ctx, 0, false));
    put(96, 86, 2, () => hiddenEgg(ctx, 1, false));
    put(156, 98, 1.3, () => hiddenEgg(ctx, 0, true));
    put(200, 92, 1.2, () => hiddenEgg(ctx, 2, false));
  },
  band(ctx, put) {
    put(108, 118, 1, () => maypole(ctx, 112));
  },
  sun(ctx, put) {
    put(110, 62, 1, () => sunFace(ctx, 25));
    [18, 62, 158, 204].forEach((x, i) => put(x, 114 + (i % 2) * 4, 1, () => stone(ctx, 72 + noise(i) * 14, i)));
  },
  stars(ctx, put) {
    put(56, 118, 1, () => telescope(ctx, 56));
    [[118, 30, 13], [162, 62, 17], [198, 26, 11]].forEach(([x, y, r], i) => {
      for (let k = 1; k < 7; k++) oval(ctx, x + k * 6, y - k * 7, 5 - k * 0.7, 5 - k * 0.7, `rgba(255,226,140,${0.5 - k * 0.07})`);
      put(x, y, 1, () => paperStar(ctx, r, i));
    });
  },
  corn(ctx, put) {
    put(112, 56, 1, () => harvestMoon(ctx, 38));
    put(34, 118, 1, () => sheaf(ctx, 76));
    put(192, 118, 1, () => sheaf(ctx, 66));
    put(146, 118, 1, () => pumpkin(ctx, 19, 0, false));
    put(66, 4, 1, () => lantern(ctx, 13, 0));
    put(168, 0, 1, () => lantern(ctx, 13, 1));
  },
  sheets(ctx, put) {
    put(52, 116, 1, () => pumpkin(ctx, 32, 0));
    put(100, 120, 1.25, () => bedsheet(ctx, 74, 68, 4));
    put(204, 118, 1, () => pumpkin(ctx, 17, 1));
    put(126, 20, 1, () => bat(ctx, 15, "#0f0b1c"));
    put(182, 34, 1, () => bat(ctx, 10, "#0f0b1c"));
  },
  rockets(ctx, put) {
    put(56, 114, 1, () => woodpile(ctx, 62));
    put(56, 114, 1, () => flames(ctx, 78, 3));
    put(150, 118, 1, () => rocketBox(ctx, 58));
    put(196, 60, 1, () => wheel(ctx, 17, 0.4));
    put(126, 44, 0.8, () => rocket(ctx, 2), 0.5);
  },
};

/** Paints one, `w` wide. */
export function paintFete(ctx: Ctx, fete: FeteId, time: Daylight, w: number) {
  const [top, foot, ground] = PLACE[fete];
  const sky = ctx.createLinearGradient(0, 0, 0, 100);
  sky.addColorStop(0, top);
  sky.addColorStop(1, foot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, PICTURE_H);
  if (time === "night") for (let i = 0; i < 26; i++) oval(ctx, noise(i) * w, noise(i + 40) * 74, 1, 1, CREAM);
  if (fete === "rockets") for (const [x, y, r] of [[0.36, 26, 17], [0.72, 22, 13]]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    drawStar(ctx, x * w + Math.cos(a) * r, y + Math.sin(a) * r, 3, i % 2 ? "#ffd86a" : "#ff8a6a");
  }
  oval(ctx, w * 0.3, 128, w * 0.62, 34, ground);
  oval(ctx, w * 0.8, 128, w * 0.5, 27, ground);
  const left = (w - PICTURE_W) / 2;
  if (fete === "snowmen") {
    for (let i = 0; i < 30; i++) oval(ctx, noise(i + 7) * w, noise(i + 90) * 116, 1.8, 1.8, "rgba(255,255,255,0.85)");
    oval(ctx, left + 48, 110, 46, 9, "rgba(255,214,120,0.35)");
  }
  WHAT[fete](ctx, (x, y, size, draw, turn) => at(ctx, left + x, y, size, draw, turn));
}
