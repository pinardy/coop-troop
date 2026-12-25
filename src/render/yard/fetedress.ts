import type { Level } from "../../game/core/types";
import type { FeteId } from "../../game/nights/fete";
import { COLS, ROWS } from "../../game/core/grid";
import { BARN, CREAM, STRAW, STRAW_DEEP } from "../../palette";
import { BAR_H, CELL, type Layout } from "../layout";
import type { Backdrop } from "./field";
import { oval } from "./things";
import {
  BULBS, RIBBONS, TREE_LIGHTS, at, basket, bat, bow, drum, firTree, flower, harvestMoon, horn, lantern, lemon, maypole, noise, paintedEgg, pan, pancake, paperStar, parcel, patch,
  pumpkin, rocketBox, sheaf, stocking, stone, sunFace, telescope, web, woodpile, wreath,
} from "./feteprops";

// How the yard is done up for a night that comes round with the calendar. There is something strung along the fence,
// something hung over each pop-hole, something at the ends of the lanes, and something in the hedge, all of it painted once
// with the ground. On a phone the sky is behind the tray, so none of it counts on there being any.

type Ctx = CanvasRenderingContext2D;

/** Where the string along the fence is held up, how far it is between two of those, and how much it hangs. */
const SPAN = 124;
const SAG = 17;
/** The hedge starts here, and the last posts of the fence are behind it. */
const hedgeAt = (l: Layout) => l.fx + COLS * CELL + 92;

/** A place on the string: `n` to a span, counted from the left. */
export function onString(l: Layout, i: number, n: number) {
  const u = (i + 0.5) / n, part = u % 1;
  return { x: l.fx - 96 + u * SPAN, y: l.fy - 31 + 4 * SAG * part * (1 - part) };
}
/** How many of them there are as far as the hedge. */
export const stringOf = (l: Layout, n: number) => Math.floor(((hedgeAt(l) + 30 - l.fx + 96) / SPAN) * n);

function string(ctx: Ctx, l: Layout, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < stringOf(l, 1) + 1; i++) {
    const x = l.fx - 96 + i * SPAN;
    ctx.moveTo(x, l.fy - 31);
    ctx.quadraticCurveTo(x + SPAN / 2, l.fy - 31 + 2 * SAG, x + SPAN, l.fy - 31);
  }
  ctx.stroke();
}

/** Has something hung at each place along the string. */
function strung(l: Layout, n: number, hang: (x: number, y: number, i: number) => void) {
  for (let i = 0; i < stringOf(l, n); i++) {
    const { x, y } = onString(l, i, n);
    hang(x, y, i);
  }
}

/** Over each pop-hole in the henhouse wall, by the nail it hangs from. */
function onWall(l: Layout, hang: (x: number, y: number, row: number) => void) {
  if (l.far) return;
  for (let row = 0; row < ROWS; row++) hang(Math.max(26, l.fx - 134), l.fy + row * CELL - (row ? 16 : 26), row);
}

/** Further along the wall, on a screen wide enough to have any more of it. */
function onWideWall(l: Layout, hang: (x: number, y: number, i: number) => void) {
  const x = (l.fx - 180) / 2;
  if (x < 34) return;
  for (let i = 0; i < 2; i++) hang(x, l.fy + 90 + i * 230, i);
}

/** Where the lanes end, on the lines between them: the six places a raider walks between. */
function atEnds(l: Layout, stand: (x: number, y: number, i: number) => void) {
  for (let i = 0; i <= ROWS; i++) stand(l.fx + COLS * CELL + 44, l.fy + i * CELL + 6, i);
}

/** Along the foot of the yard, clear of the meter and the name of the night. */
function alongFoot(l: Layout, gap: number, stand: (x: number, y: number, i: number) => void) {
  for (let i = 0, x = l.fx - 60; x < l.meter.x - 190; x += gap, i++) stand(x + noise(i + 70) * gap * 0.3, l.fy + ROWS * CELL + 33, i);
}

function leaves(ctx: Ctx, l: Layout, colors: readonly string[], many: number) {
  for (let i = 0; i < many; i++) {
    const [x, y, a] = [l.fx + noise(i) * COLS * CELL, l.fy + noise(i + 300) * ROWS * CELL, noise(i + 600) * 6];
    oval(ctx, x, y, 6, 2.8, colors[i % colors.length], a);
    oval(ctx, x + Math.cos(a + 0.9) * 3, y + Math.sin(a + 0.9) * 3, 3.6, 2, colors[i % colors.length], a + 0.9);
  }
}

/** The light there is over everything, from up behind the hedge. */
function lightFrom(ctx: Ctx, l: Layout, color: string, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, l.fy - 34, l.sw, l.sh);
}

/** Flags on a string, each with whatever is on it. */
function flags(ctx: Ctx, l: Layout, colors: readonly string[]) {
  strung(l, 5, (x, y, i) => patch(ctx, colors[i % colors.length], () => {
    ctx.moveTo(x - 10, y - 1);
    ctx.lineTo(x + 10, y - 1);
    ctx.lineTo(x, y + 20);
  }));
}

/** Where a tree stands in the hedge, or a fire is lit in front of it, if there is the room. */
export function besideHedge(l: Layout): { x: number; y: number; h: number } | null {
  const x0 = hedgeAt(l), wide = l.sw - x0;
  return wide < 130 || l.far ? null : { x: x0 + wide * 0.52, y: l.fy + 312, h: Math.min(230, wide * 1.35) };
}

/** The small fires there are between the ways in on bonfire night. */
export function smallFires(l: Layout): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  atEnds(l, (x, y, i) => i % 5 && out.push({ x, y }));
  return out;
}

/** Where the lights go in the hedge: down it in a zigzag. */
export function hedgeLights(l: Layout): { x: number; y: number }[] {
  const x0 = hedgeAt(l) + 14, wide = Math.min(l.sw - x0 - 14, 150);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 34; i++) {
    const u = (i / 8) % 2;
    out.push({ x: x0 + (u > 1 ? 2 - u : u) * wide, y: l.fy - 12 + i * 15.5 });
  }
  return out;
}

// ---- On the ground ----

const DRESS: Readonly<Record<FeteId, (ctx: Ctx, l: Layout) => void>> = {
  snowmen(ctx, l) {
    // A rope of fir, red bows where it is tied, and lights in it that show on the snow underneath.
    strung(l, 4, (x, _, i) => oval(ctx, x, l.fy + 5, 20, 6, ["rgba(255,214,120,0.3)", "rgba(240,120,90,0.24)", "rgba(130,205,240,0.3)", "rgba(160,225,130,0.26)"][i % 4]));
    string(ctx, l, "#234f3b", 9);
    strung(l, 13, (x, y, i) => oval(ctx, x, y + (i % 3) - 1, 7, 3.4, i % 2 ? "#2f6b4d" : "#438a62", i * 1.9));
    strung(l, 4, (x, y, i) => {
      oval(ctx, x, y + 6, 4.6, 5.6, BULBS[i % BULBS.length]);
      oval(ctx, x - 1.2, y + 4, 1.4, 1.8, "rgba(255,255,255,0.8)");
    });
    for (let i = 0; i <= stringOf(l, 1); i++) bow(ctx, l.fx - 96 + i * SPAN, l.fy - 29, 12, BARN);
    onWall(l, (x, y, row) => at(ctx, x, y, 0.98, () => stocking(ctx, row % 2 ? "#3f7fb0" : "#d8472f", [STRAW, "#e98ab0", "#8fd06f"][row % 3])));
    // A small one with its lights on each side of every way in.
    atEnds(l, (x, y) => {
      oval(ctx, x, y - 6, 34, 13, "rgba(255,226,140,0.22)");
      at(ctx, x, y + 4, 1, () => firTree(ctx, 66));
    });
    onWideWall(l, (x, y, i) => at(ctx, x, y, i ? 2 : 1, () => (i ? stocking(ctx, "#d8472f", STRAW) : wreath(ctx, 27))));
    alongFoot(l, 68, (x, y, i) => at(ctx, x, y, 1, () => parcel(ctx, 20 + noise(i) * 13, 15 + noise(i + 9) * 9, i)));
  },
  pancakes(ctx, l) {
    string(ctx, l, CREAM, 2.4);
    flags(ctx, l, ["#f3d469", CREAM, "#5fa9d6", "#e5703f"]);
    onWall(l, (x, y) => at(ctx, x, y, 1, () => pan(ctx, 14)));
    onWideWall(l, (x, y) => at(ctx, x, y, 1, () => pan(ctx, 26)));
    atEnds(l, (x, y, i) => [...Array(3 + (i % 3)).keys()].reverse().forEach((n) => at(ctx, x, y - 24 + n * 5, 1, () => pancake(ctx, 21))));
    alongFoot(l, 82, (x, y, i) => (i % 3 === 1
      ? [3, 2, 1, 0].forEach((n) => at(ctx, x, y - 14 + n * 4, 1, () => pancake(ctx, 18)))
      : at(ctx, x, y - 8, 1, () => lemon(ctx, 9))));
  },
  eggs(ctx, l) {
    string(ctx, l, "#9fd08a", 3);
    strung(l, 3, (x, y, i) => {
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 6);
      ctx.stroke();
      at(ctx, x, y + 16, 1, () => paintedEgg(ctx, 11, i));
    });
    for (let i = 0; i <= stringOf(l, 1); i++) bow(ctx, l.fx - 96 + i * SPAN, l.fy - 29, 11, ["#f59ab5", "#f3d469", "#7fc4e2"][i % 3], CREAM);
    onWall(l, (x, y, row) => at(ctx, x, y + 38, 0.88, () => basket(ctx, row)));
    onWideWall(l, (x, y, i) => at(ctx, x, y + 40, 1.7, () => basket(ctx, i + 2)));
    atEnds(l, (x, y, i) => at(ctx, x, y, 1.15, () => basket(ctx, i)));
  },
  band(ctx, l) {
    string(ctx, l, "#4f9a48", 6);
    strung(l, 7, (x, y, i) => (i % 2 ? flower(ctx, x, y, 7.4, i) : oval(ctx, x, y + 2, 7, 3, "#6fb75a", i)));
    for (let i = 0; i <= stringOf(l, 1); i++) for (const [n, dx] of [[0, -5], [1, 0], [2, 5]]) {
      ctx.strokeStyle = RIBBONS[(i + n * 2) % RIBBONS.length];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(l.fx - 96 + i * SPAN, l.fy - 29);
      ctx.quadraticCurveTo(l.fx - 96 + i * SPAN + dx * 2, l.fy - 14, l.fx - 96 + i * SPAN + dx, l.fy + 3 + (n % 2) * 4);
      ctx.stroke();
    }
    onWall(l, (x, y, row) => at(ctx, x, y + (row % 2 ? 14 : 40), 1, () => (row % 2 ? horn(ctx, 14) : drum(ctx, 14))));
    onWideWall(l, (x, y, i) => at(ctx, x, y + 40, 1, () => (i ? horn(ctx, 26) : drum(ctx, 24))));
    atEnds(l, (x, y) => at(ctx, x, y + 4, 1, () => maypole(ctx, 74)));
    leaves(ctx, l, ["rgba(245,154,181,0.75)", "rgba(255,246,227,0.8)", "rgba(243,212,105,0.8)"], 46);
  },
  sun(ctx, l) {
    lightFrom(ctx, l, "rgba(255,196,96,0.34)", l.fx + 960, l.fy + 60, 760);
    string(ctx, l, "#5f9f4c", 3);
    strung(l, 6, (x, y, i) => flower(ctx, x, y + 2, 6.4, i % 3 ? 1 : 2));
    onWall(l, (x, y) => at(ctx, x, y + 15, 1, () => sunFace(ctx, 11)));
    onWideWall(l, (x, y, i) => !i && at(ctx, x, y, 1, () => sunFace(ctx, 26)));
    atEnds(l, (x, y, i) => at(ctx, x, y, 1, () => stone(ctx, 78, i)));
  },
  stars(ctx, l) {
    string(ctx, l, "#5a6aa8", 2.4);
    strung(l, 3, (x, y, i) => {
      oval(ctx, x, y + 12, 17, 17, "rgba(255,226,140,0.16)");
      at(ctx, x, y + 13, 1, () => paperStar(ctx, 12, i), (noise(i) - 0.5) * 0.5);
    });
    onWall(l, (x, y, row) => at(ctx, x, y + (row % 2 ? 17 : 38), 1, () => (row % 2 ? paperStar(ctx, 14, 0) : telescope(ctx, 22))));
    onWideWall(l, (x, y) => at(ctx, x, y + 40, 1, () => telescope(ctx, 52)));
    // The Milky Way, for a screen with a sky to put it in.
    if (l.fy - 34 > BAR_H + 30) for (let i = 0; i < 120; i++) {
      const u = noise(i);
      ctx.globalAlpha = 0.3 + noise(i + 3) * 0.6;
      oval(ctx, u * l.sw, (l.fy - 50) * (0.85 - u * 0.65) + (noise(i + 50) - 0.5) * 60, 1.3, 1.3, CREAM);
    }
    ctx.globalAlpha = 1;
  },
  corn(ctx, l) {
    lightFrom(ctx, l, "rgba(255,206,110,0.36)", l.fx + 700, l.fy - 40, 720);
    if (l.fy - 34 > BAR_H + 44) at(ctx, l.fx + 380, (l.fy - 34 + BAR_H) / 2 + 4, 1, () => harvestMoon(ctx, Math.min(74, (l.fy - 34 - BAR_H) * 0.42)));
    string(ctx, l, "#6a4829", 2.4);
    strung(l, 2, (x, y, i) => {
      oval(ctx, x, y + 14, 22, 22, "rgba(255,200,100,0.2)");
      at(ctx, x, y, 1, () => lantern(ctx, 10.5, i));
    });
    onWall(l, (x, y, row) => at(ctx, x, y, 1, () => lantern(ctx, 13.5, row)));
    onWideWall(l, (x, y, i) => at(ctx, x, y + 60, 1, () => (i ? sheaf(ctx, 84) : pumpkin(ctx, 30, 1, false))));
    atEnds(l, (x, y, i) => i % 5 && at(ctx, x, y + 2, 1, () => sheaf(ctx, 50)));
    alongFoot(l, 92, (x, y, i) => at(ctx, x, y, 1, () => (i % 2 ? sheaf(ctx, 34) : pumpkin(ctx, 13, i, false))));
  },
  sheets(ctx, l) {
    leaves(ctx, l, ["#c96a2a", "#a9482a", "#d99a3a"], 60);
    string(ctx, l, "#2b2036", 2.4);
    strung(l, 4, (x, y, i) => (i % 2 ? at(ctx, x, y + 8, 1, () => bat(ctx, 13, "#2b2036")) : patch(ctx, i % 4 ? "#e0742b" : "#7a5aa6", () => {
      ctx.moveTo(x - 11, y - 1);
      ctx.lineTo(x + 11, y - 1);
      ctx.lineTo(x, y + 20);
    })));
    onWall(l, (x, y, row) => at(ctx, x, y + 34, 1, () => pumpkin(ctx, 17, row)));
    onWideWall(l, (x, y, i) => at(ctx, x, y + 40, 1, () => pumpkin(ctx, 34, i + 1)));
    if (!l.far) at(ctx, 0, l.fy - 36, 1, () => web(ctx, Math.min(70, l.fx - 100), 1));
    atEnds(l, (x, y, i) => {
      oval(ctx, x, y - 8, 46, 20, "rgba(255,170,70,0.18)");
      at(ctx, x, y + 4, 1, () => pumpkin(ctx, 19, i));
    });
    alongFoot(l, 86, (x, y, i) => at(ctx, x, y, 1, () => pumpkin(ctx, 11 + noise(i) * 5, i)));
  },
  rockets(ctx, l) {
    lightFrom(ctx, l, "rgba(255,150,60,0.42)", l.fx + 1060, l.fy + 260, 620);
    leaves(ctx, l, ["#b5652e", "#8f4a2c"], 36);
    string(ctx, l, "#6a4829", 2.4);
    strung(l, 3, (x, y, i) => {
      // Jars with a candle in.
      oval(ctx, x, y + 12, 17, 17, "rgba(255,190,90,0.22)");
      patch(ctx, "rgba(220,235,240,0.55)", () => ctx.rect(x - 6, y + 4, 12, 15));
      patch(ctx, STRAW_DEEP, () => ctx.rect(x - 6.5, y + 1, 13, 4));
      oval(ctx, x, y + 13, 2.8, 5, i % 2 ? "#ffd86a" : "#ffb347");
    });
    onWall(l, (x, y, row) => row % 2 === 0 && at(ctx, x, y + 40, 0.68, () => rocketBox(ctx, 46)));
    onWideWall(l, (x, y) => at(ctx, x, y + 50, 1, () => rocketBox(ctx, 70)));
    for (const { x, y } of smallFires(l)) at(ctx, x, y, 1, () => woodpile(ctx, 30));
    alongFoot(l, 128, (x, y) => at(ctx, x, y + 2, 0.62, () => rocketBox(ctx, 46)));
  },
};

/** Does the yard up for the day it is. */
export function dressYard(ctx: Ctx, l: Layout, level: Level) {
  ctx.save();
  ctx.lineJoin = "round";
  DRESS[level.fete!](ctx, l);
  ctx.restore();
}

// ---- In the hedge ----

/** Has something put here and there in the hedge, from the top of the yard to the bottom. */
function inHedge(l: Layout, gap: number, put: (x: number, y: number, i: number) => void) {
  const x0 = hedgeAt(l) + 24, wide = Math.max(0, l.sw - x0 - 24);
  for (let i = 0, y = l.fy; y < l.sh - 10; y += gap, i++) put(x0 + noise(i + 11) * wide, y, i);
}

const HEDGE: Readonly<Partial<Record<FeteId, (ctx: Ctx, l: Layout) => void>>> = {
  snowmen(ctx, l) {
    inHedge(l, 46, (x, y, i) => {
      for (const [dx, dy] of [[0, 0], [7, 2], [3, 7]]) oval(ctx, x + dx, y + dy, 3.8, 3.8, "#d8472f");
      oval(ctx, x - 6, y - 2, 9, 4.4, "#2f6b4d", -0.5 + (i % 2));
      oval(ctx, x + 13, y - 1, 9, 4.4, "#438a62", 0.5);
    });
    ctx.strokeStyle = "#234f3b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const { x, y } of hedgeLights(l)) ctx.lineTo(x, y);
    ctx.stroke();
    const tree = besideHedge(l);
    if (!tree) return;
    at(ctx, tree.x, tree.y, 1, () => firTree(ctx, tree.h));
    for (const [dx, w, h, i] of [[-58, 34, 26, 0], [54, 38, 24, 1], [-24, 26, 32, 3], [24, 30, 18, 2]]) at(ctx, tree.x + dx, tree.y + 12 + (i % 2) * 5, 1, () => parcel(ctx, w, h, i));
  },
  pancakes: (ctx, l) => inHedge(l, 74, (x, y) => at(ctx, x, y, 1, () => pancake(ctx, 19), 0.3)),
  eggs: (ctx, l) => inHedge(l, 52, (x, y, i) => at(ctx, x, y, 1, () => paintedEgg(ctx, 13, i), (noise(i) - 0.5) * 0.6)),
  band(ctx, l) {
    inHedge(l, 58, (x, y, i) => bow(ctx, x, y, 14, RIBBONS[i % RIBBONS.length], CREAM));
    const pole = besideHedge(l);
    if (pole) at(ctx, pole.x, pole.y + 10, 1, () => maypole(ctx, Math.min(pole.h, (l.sw - pole.x - 8) / 0.38)));
  },
  stars: (ctx, l) => inHedge(l, 66, (x, y, i) => at(ctx, x, y, 1, () => paperStar(ctx, 12, i), i)),
  corn: (ctx, l) => inHedge(l, 88, (x, y, i) => at(ctx, x, y - 10, 1, () => lantern(ctx, 13, i))),
  sheets(ctx, l) {
    inHedge(l, 96, (x, y, i) => (i % 2
      ? at(ctx, x, y, 1, () => bat(ctx, 17))
      // Somebody is in there, looking out.
      : [-6, 6].forEach((dx) => {
        oval(ctx, x + dx, y, 4.6, 5.6, "#ffe07a");
        oval(ctx, x + dx - 1.4, y + 0.6, 1.8, 3.6, "#241c33");
      })));
    at(ctx, l.sw, l.fy - 30, 1, () => web(ctx, 90, -1));
  },
  rockets(ctx, l) {
    const fire = besideHedge(l);
    if (!fire) return;
    lightFrom(ctx, l, "rgba(255,170,70,0.5)", fire.x, fire.y - 40, 190);
    at(ctx, fire.x, fire.y, 1, () => woodpile(ctx, fire.h * 0.6));
  },
};

/** And its hedge, which has a picture of its own to go over whoever is coming out of it. */
export function dressFront({ front }: Backdrop, l: Layout, sharp: number, level: Level) {
  if (l.far) return;
  const ctx = front.canvas.getContext("2d")!, k = l.u * sharp;
  ctx.save();
  ctx.setTransform(k, 0, 0, k, -front.x, -front.y);
  ctx.lineCap = ctx.lineJoin = "round";
  HEDGE[level.fete!]?.(ctx, l);
  ctx.restore();
}

/** The lights that are to twinkle on Midwinter: on the string, in the hedge and on the tree. */
export function twinklers(l: Layout): { x: number; y: number; r: number }[] {
  const tree = besideHedge(l);
  return [
    ...Array.from({ length: stringOf(l, 4) }, (_, i) => ({ x: onString(l, i, 4).x, y: onString(l, i, 4).y + 6, r: 5 })),
    ...hedgeLights(l).map((p) => ({ ...p, r: 4.4 })),
    ...(tree ? TREE_LIGHTS.map(([x, y]) => ({ x: tree.x + x * tree.h, y: tree.y + y * tree.h, r: tree.h * 0.024 })) : []),
  ];
}
