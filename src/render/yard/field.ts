import type { Daylight, Terrain } from "../../game/core/types";
import { COLS } from "../../game/core/grid";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, STRAW } from "../../palette";
import { railOf } from "../../game/nights/barrow";
import { bendAt } from "../../game/nights/crossing";
import { paintRail } from "./barrow";
import { paintCoop, popHole } from "./coop";
import { paintGateway, paintLowFence, paintPaddock } from "./gate";
import { CELL, type Layout } from "../layout";
import { STUBBLE, paintSheaves, paintStubble } from "./harvest";
import { paintDrifts, paintFrozen, paintIce } from "./snow";
import { LUSH, paintBlossom, paintDaffodils, paintMay, paintPetals } from "./blossom";
import { PARCHED, paintParched, paintPoppies, paintRoses, paintSunflowers } from "./sunflowers";
import { oval } from "./things";

// The yard itself, painted once for each screen size and time of day: sky, hills and a fence
// behind; the henhouse on the left; the grass in the middle; and the hedge the raiders come
// through on the right. The hills, clouds, fence and pines are Cluck & Cover's barnyard backdrop.

type Ctx = CanvasRenderingContext2D;

/** The part of the stage a layer paints, in units. */
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Sky {
  stops: [number, string][];
  far: string;
  near: string;
  /** Multiplied over everything on the ground, to take the colour out of it as the light goes. */
  wash: string | null;
  cloud: string;
  pine: string;
  pineCap: string;
  /** The hedge: its shade, its bushes, and the leaves that catch the light. */
  hedge: [dark: string, light: string, tip: string];
}

const SKIES: Record<Daylight, Sky> = {
  day: {
    stops: [[0, "#7cc4e8"], [1, "#e4f4e2"]], far: "#a5d39a", near: "#86c47c", wash: null, cloud: "#ffffff",
    pine: "#5fa26a", pineCap: "#7fba80", hedge: ["#2f7a4a", "#3f8a50", "#5fa865"],
  },
  dusk: {
    stops: [[0, "#4d4f8f"], [0.55, "#e8845c"], [1, "#fbd58c"]], far: "#8d6f8f", near: "#6f7a5c", wash: "#ffc9a0", cloud: "#f7b89a",
    pine: "#59566f", pineCap: "#77708a", hedge: ["#3d6248", "#4f7352", "#6b8a5c"],
  },
  night: {
    stops: [[0, "#10142b"], [1, "#2f3f68"]], far: "#26304f", near: "#1f3542", wash: "#8f9edb", cloud: "#39466e",
    pine: "#1d2a44", pineCap: "#26365a", hedge: ["#1c3d46", "#24505a", "#2f6468"],
  },
};
/** Rain, whatever the time of day: overcast, and no sun to be seen. */
const OVERCAST = { stops: [[0, "#5c6b7e"], [1, "#a9b7bd"]], far: "#7b9288", near: "#6a8a72", wash: "#c3cfdc", cloud: "#8593a1" } satisfies Partial<Sky>;
/** Winter: the same light, with snow on the hills, the pines and the hedge. */
const WINTER: Record<Daylight, Partial<Sky>> = {
  day: { stops: [[0, "#8fb4cf"], [1, "#e8f1f4"]], far: "#c9dce4", near: "#dfecf0", cloud: "#f4f8fa", pine: "#4f7f6c", pineCap: "#ffffff", hedge: ["#3c6e58", "#dcebf0", "#ffffff"] },
  dusk: { stops: [[0, "#4a5490"], [0.55, "#d98a86"], [1, "#f9d3b0"]], far: "#a08fb0", near: "#c4b3c6", wash: "#ffd3bd", pineCap: "#e6d3e0", hedge: ["#3b5852", "#cdbccb", "#f3dfe2"] },
  night: { far: "#3a4a74", near: "#4c6089", wash: "#8b9ddb", pineCap: "#8ba0d0", hedge: ["#1c3846", "#6f86b5", "#a9bbe2"] },
};
/** Harvest: the hills are cut fields, and the light is low and gold whatever the time. */
const RIPE: Record<Daylight, Partial<Sky>> = {
  day: { stops: [[0, "#86bfdd"], [1, "#fbeecb"]], far: "#d8c98a", near: "#d9b765", hedge: ["#4c6e35", "#6f8a3c", "#b59a45"] },
  dusk: { stops: [[0, "#5c4a86"], [0.5, "#e2744a"], [1, "#ffd27a"]], far: "#a5745f", near: "#b98a4c", wash: "#ffc68c", hedge: ["#4c5233", "#6b6a38", "#a98645"] },
  night: { stops: [[0, "#181634"], [1, "#5a4a63"]], far: "#3f3a52", near: "#5b4c47", wash: "#b8a2ba", hedge: ["#2c3a35", "#45503f", "#6f6848"] },
};
/** Spring: washed clean, with the hedge just out. */
const FRESH: Record<Daylight, Partial<Sky>> = {
  day: { stops: [[0, "#84cbee"], [1, "#f3f8e2"]], far: "#b9dd92", near: "#97d077", hedge: ["#3a8447", "#57a552", "#92cc62"] },
  dusk: { stops: [[0, "#5b5a9e"], [0.55, "#ec95a0"], [1, "#fde0b0"]], far: "#9d87a0", near: "#86966a", wash: "#ffd3bd", hedge: ["#45704a", "#5f8a57", "#86a863"] },
  night: { stops: [[0, "#121a35"], [1, "#3b5273"]], far: "#2b3f58", near: "#264650", wash: "#93a8dd", hedge: ["#1f4648", "#2d6259", "#437c66"] },
};
/** Summer: a hard blue sky gone white with the heat lower down, and a night that never gets quite dark. */
const HOT: Record<Daylight, Partial<Sky>> = {
  day: { stops: [[0, "#4fa8dc"], [0.6, "#a9dbea"], [1, "#fff6d2"]], far: "#c3cc86", near: "#aebd68", hedge: ["#3f7638", "#5c8f40", "#93b356"] },
  dusk: { stops: [[0, "#6a5796"], [0.45, "#e8795a"], [1, "#ffd884"]], far: "#a58277", near: "#a39055", wash: "#ffcb98", hedge: ["#4b6236", "#677d41", "#97975a"] },
  night: { stops: [[0, "#17204a"], [0.6, "#3d5280"], [1, "#8d93a4"]], far: "#34456a", near: "#33506a", wash: "#9dabdf", hedge: ["#214046", "#2f5a55", "#4c7460"] },
};
/** What the ground is painted in: rough grass, the lanes' two squares, their edge, the grass by the hedge, and tufts on the lanes and off them. */
const GRASS = { rough: "#63ab5e", even: "#70b962", odd: "#7cc46c", edge: "#5c9f58", far: "#5c9f58", tuft: "#5fa457", scrub: "#4c8f4e" };
const SNOWY: typeof GRASS = { rough: "#c4d8dc", even: "#b4cfc8", odd: "#c4dbd3", edge: "#8fb0ab", far: "#bcd2d6", tuft: "#6f9f7c", scrub: "#7da38c" };
const skyFor = (time: Daylight, rain: boolean, snow = false, ripe = false, fresh = false, dry = false): Sky => (rain
  ? { ...SKIES[time], ...OVERCAST }
  : dry ? { ...SKIES[time], ...HOT[time] } : fresh ? { ...SKIES[time], ...FRESH[time] } : ripe ? { ...SKIES[time], ...RIPE[time] } : snow ? { ...SKIES[time], ...WINTER[time] } : SKIES[time]);

/** Cheap repeatable noise so scattered details stay put between repaints. */
export function scatter(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function hills(ctx: Ctx, w: number, y: number, floor: number, amp: number, period: number, phase: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, floor);
  for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, y - Math.sin(x / period + phase) * amp - Math.sin(x / (period * 0.37) + phase * 2) * amp * 0.3);
  ctx.lineTo(w + 8, floor);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx: Ctx, x: number, y: number, s: number, fill: string) {
  oval(ctx, x, y, 26 * s, 10 * s, fill);
  oval(ctx, x - 14 * s, y - 6 * s, 14 * s, 9 * s, fill);
  oval(ctx, x + 8 * s, y - 9 * s, 16 * s, 11 * s, fill);
}

export function fence(ctx: Ctx, x0: number, x1: number, y: number, post: string, rail: string) {
  rect(ctx, x0, y + 7, x1 - x0, 4.5, rail);
  rect(ctx, x0, y + 18, x1 - x0, 4.5, rail);
  for (let x = x0 + 6; x < x1; x += 30) {
    ctx.fillStyle = post;
    ctx.beginPath();
    ctx.moveTo(x, y + 32);
    ctx.lineTo(x, y + 4);
    ctx.lineTo(x + 3.5, y);
    ctx.lineTo(x + 7, y + 4);
    ctx.lineTo(x + 7, y + 32);
    ctx.closePath();
    ctx.fill();
  }
}

function pine(ctx: Ctx, x: number, y: number, s: number, fill: string, cap: string) {
  rect(ctx, x - 1.5 * s, y - 6 * s, 3 * s, 6 * s, "#5a3421");
  for (let i = 0; i < 3; i++) {
    const top = y - (30 - i * 8) * s;
    const half = (7 + i * 4) * s;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, top + 14 * s);
    ctx.lineTo(x - half, top + 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half * 0.45, top + 6 * s);
    ctx.lineTo(x - half * 0.45, top + 6 * s);
    ctx.closePath();
    ctx.fill();
  }
}

/** A barn on the skyline: red boards, a darker roof, a hayloft door. */
function barn(ctx: Ctx, x: number, y: number, s: number) {
  rect(ctx, x - 30 * s, y - 34 * s, 60 * s, 34 * s, BARN);
  ctx.fillStyle = BARN_DEEP;
  ctx.beginPath();
  ctx.moveTo(x - 35 * s, y - 34 * s);
  ctx.lineTo(x - 20 * s, y - 52 * s);
  ctx.lineTo(x + 20 * s, y - 52 * s);
  ctx.lineTo(x + 35 * s, y - 34 * s);
  ctx.closePath();
  ctx.fill();
  rect(ctx, x - 9 * s, y - 22 * s, 18 * s, 22 * s, BARN_DEEP);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.6 * s;
  ctx.strokeRect(x - 9 * s, y - 22 * s, 18 * s, 22 * s);
  ctx.beginPath();
  ctx.moveTo(x - 9 * s, y - 22 * s);
  ctx.lineTo(x + 9 * s, y);
  ctx.moveTo(x + 9 * s, y - 22 * s);
  ctx.lineTo(x - 9 * s, y);
  ctx.stroke();
  rect(ctx, x - 5 * s, y - 46 * s, 10 * s, 8 * s, CREAM_DEEP);
}

/** The henhouse wall down the left of the yard, with a pop-hole and a nest of eggs for each lane. */
function henhouse(ctx: Ctx, l: Layout) {
  const right = l.fx - 100;
  const top = l.fy - 44;
  const bottom = l.fy + l.rows * CELL + 14;
  rect(ctx, 0, top, right, bottom - top, BARN);
  // Boards.
  ctx.fillStyle = BARN_DEEP;
  for (let y = top + 20; y < bottom; y += 20) ctx.fillRect(0, y, right, 1.6);
  for (let x = right - 30, i = 0; x > 0; x -= 46, i++) for (let y = top + (i % 2) * 20; y < bottom; y += 40) ctx.fillRect(x, y, 1.6, 20);
  // The roof's edge along the top, and a cream corner post.
  rect(ctx, 0, top - 16, right + 10, 20, BARN_DEEP);
  rect(ctx, 0, top + 4, right + 10, 4, "#5e1f19");
  rect(ctx, right - 7, top + 8, 7, bottom - top - 8, CREAM_DEEP);
  for (let row = 0; row < l.rows; row++) {
    const y = l.fy + row * CELL + 84;
    const x = Math.max(30, right - 34);
    popHole(ctx, x, y);
  }
}

/** A lane under water from end to end, with reeds where it meets the hedge. */
function pond(ctx: Ctx, l: Layout, row: number) {
  const rnd = scatter(900 + row);
  const y = l.fy + row * CELL;
  const w = l.sw - l.fx;
  rect(ctx, l.fx, y + 4, w, CELL - 8, "#4f9cbd");
  rect(ctx, l.fx, y + 4, w, 5, "#3f86a6");
  rect(ctx, l.fx, y + 9, w, 3, "#7dbfd8");
  for (let col = 0; col < COLS; col++) if (col % 2) rect(ctx, l.fx + col * CELL, y + 12, CELL, CELL - 20, "#58a7c7");
  // The bank this side, and ripples.
  rect(ctx, l.fx, y + CELL - 8, w, 4, "#3f86a6");
  ctx.strokeStyle = "rgba(230,245,251,0.55)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const x = l.fx + 20 + rnd() * (COLS * CELL - 40);
    const yy = y + 24 + rnd() * (CELL - 44);
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.quadraticCurveTo(x + 9, yy - 4, x + 18, yy);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const x = l.fx + COLS * CELL + 30 + rnd() * 50;
    const h = 30 + rnd() * 26;
    ctx.strokeStyle = "#3f7f5a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + CELL - 10);
    ctx.quadraticCurveTo(x + 4, y + CELL - 10 - h * 0.6, x + 2 + rnd() * 6, y + CELL - 10 - h);
    ctx.stroke();
    oval(ctx, x + 4, y + CELL - 14 - h, 3, 7, "#6a4829", 0.1);
  }
}

/** A square of mud: too soft to stand a chicken on. A low, wet, uneven patch that fills its square. */
export function mud(ctx: Ctx, l: Layout, row: number, col: number) {
  const rnd = scatter(300 + row * 31 + col * 7);
  const x = l.fx + (col + 0.5) * CELL;
  const y = l.fy + (row + 0.5) * CELL + 8;
  const lobes: [number, number, number, number][] = [];
  for (let i = 0; i < 7; i++) lobes.push([x - 26 + rnd() * 52, y - 16 + rnd() * 32, 20 + rnd() * 12, 13 + rnd() * 8]);
  for (const [lx, ly, rx, ry] of lobes) oval(ctx, lx, ly + 3, rx + 3, ry + 3, "#5f4228");
  for (const [lx, ly, rx, ry] of lobes) oval(ctx, lx, ly, rx, ry, "#80593a");
  for (let i = 0; i < 4; i++) oval(ctx, x - 26 + rnd() * 52, y - 14 + rnd() * 28, 9 + rnd() * 8, 4 + rnd() * 3, "#946c47");
  // Wet: a shine or two, and a bubble.
  oval(ctx, x - 14, y - 10, 11, 3.2, "rgba(255,246,227,0.3)", -0.2);
  oval(ctx, x + 16, y + 6, 6, 2, "rgba(255,246,227,0.22)", -0.2);
  ctx.strokeStyle = "rgba(255,246,227,0.4)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x + 8 + rnd() * 10, y - 4, 3.2, 0, Math.PI * 2);
  ctx.stroke();
}

/** The two earths the paths of a crossing are made of, so that each can be told from the other on both sides of it: edge, middle and wheel marks. */
const EARTH = [["#a97f4c", "#d3aa72", "#bd9058"], ["#6f4d33", "#97704c", "#7d5a3b"]] as const;

/** Two worn paths that change lanes. Each is the line raiders walk, so it is traced from what the engine goes by. */
function crossing(ctx: Ctx, l: Layout, upper: number, x: number) {
  const cross: Terrain = { cross: [[upper, x]] };
  const rnd = scatter(700 + upper);
  const left = l.fx - 4;
  /** The path that starts in lane `row` by the hedge, in units, a little below the middle of the lane, where feet go. */
  const line = (row: number, lift = 0) => {
    ctx.beginPath();
    for (let px = l.sw; px >= left; px -= 5) {
      const c = (px - l.fx) / CELL;
      const now = c > x ? row : upper * 2 + 1 - row;
      ctx.lineTo(px, l.fy + (now + bendAt(cross, now, c)) * CELL + 80 + lift);
    }
  };
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  for (const [i, [edge, middle, mark]] of EARTH.entries()) {
    const row = upper + i;
    for (const [w, color] of [[44, edge], [36, middle]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(row);
      ctx.stroke();
    }
    // Ruts, broken here and there.
    ctx.strokeStyle = mark;
    ctx.lineWidth = 3;
    ctx.setLineDash([46, 14, 22, 18]);
    for (const lift of [-8, 9]) {
      line(row, lift);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  for (let i = 0; i < 26; i++) {
    const c = rnd() * COLS;
    const row = upper + (i % 2);
    const which = EARTH[c > x ? i % 2 : 1 - (i % 2)];
    oval(ctx, l.fx + c * CELL, l.fy + (row + bendAt(cross, row, c)) * CELL + 66 + rnd() * 28, 2 + rnd() * 3, 1.4 + rnd() * 1.4, which[i % 4 < 2 ? 0 : 2]);
  }
  // A signpost in the angle between them, with a board for each.
  const px = l.fx + (x + 0.06) * CELL;
  const py = l.fy + (upper + 1) * CELL - 4;
  oval(ctx, px + 2, py + 1, 11, 4, "rgba(20,8,2,0.22)");
  rect(ctx, px - 3, py - 62, 6, 62, "#6a4829");
  rect(ctx, px - 3, py - 62, 2, 62, "#8a6238");
  for (const [y, tilt, fill] of [[-54, -0.2, EARTH[1][1]], [-38, 0.2, EARTH[0][1]]] as const) {
    ctx.save();
    ctx.translate(px, py + y);
    ctx.rotate(tilt);
    ctx.fillStyle = "#4a321e";
    ctx.beginPath();
    for (const [bx, by] of [[12, -7], [-24, -7], [-34, 0], [-24, 7], [12, 7]]) ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [bx, by] of [[10, -5], [-23, -5], [-30, 0], [-23, 5], [10, 5]]) ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** How far the fog drifts to either side, in units. */
export const FOG_DRIFT = 14;

/** What paintFog covers: its puffs are up to 144 by 57.6 from their middles, and it goes on past the edge by its drift. */
const fogBox = (l: Layout, from: number): Box => ({
  x0: l.fx + from * CELL - 144,
  y0: l.fy - 30 - 58,
  x1: l.sw + FOG_DRIFT,
  y1: l.fy + l.rows * CELL + 30 + 58,
});

/** A bank of fog over the far columns, soft at its near edge. Drawn over everything on the grass. */
function paintFog(ctx: Ctx, l: Layout, from: number) {
  const rnd = scatter(4242);
  const x0 = l.fx + from * CELL;
  const top = l.fy - 30;
  const h = l.rows * CELL + 60;
  const g = ctx.createLinearGradient(x0 - 40, 0, x0 + 90, 0);
  g.addColorStop(0, "rgba(176,188,216,0)");
  g.addColorStop(1, "rgba(176,188,216,0.9)");
  rect(ctx, x0 - 40, top, l.sw - x0 + 80, h, g);
  for (let i = 0; i < 26; i++) {
    const x = x0 + rnd() * (l.sw - x0 + 40);
    const y = top + rnd() * h;
    const r = 46 + rnd() * 50;
    oval(ctx, x, y, r * 1.5, r * 0.6, i % 3 ? "rgba(205,214,236,0.4)" : "rgba(150,164,198,0.3)");
  }
  for (let i = 0; i < 9; i++) oval(ctx, x0 - 10 + rnd() * 40, top + rnd() * h, 50 + rnd() * 30, 24 + rnd() * 12, "rgba(190,200,226,0.45)");
}

/** A bank of fog on a layer of its own, for one that comes down part way through a night: see vane.ts. `k` is pixels to a unit. */
export function fogLayer(l: Layout, k: number, from: number): Layer {
  const { x0, y0, x1, y1 } = fogBox(l, from);
  const x = Math.max(0, Math.floor(x0 * k)), y = Math.max(0, Math.floor(y0 * k));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(x1 * k) - x);
  canvas.height = Math.max(1, Math.ceil(Math.min(l.sh, y1) * k) - y);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, -x, -y);
  paintFog(ctx, l, from);
  return { canvas, x, y };
}

/** Paints something the other way about, as if in a glass stood on end at `x`. */
function turnedAbout(ctx: Ctx, x: number, paint: () => void) {
  ctx.save();
  ctx.translate(2 * x, 0);
  ctx.scale(-1, 1);
  paint();
  ctx.restore();
}

/** The grass, the yard round it, and everything behind. */
function paintBack(ctx: Ctx, l: Layout, time: Daylight, terrain: Terrain, rain: boolean, snow: boolean, ripe: boolean, fresh: boolean, dry: boolean) {
  const sky = skyFor(time, rain, snow, ripe, fresh, dry);
  const grass = snow ? SNOWY : ripe ? STUBBLE : fresh ? LUSH : dry ? PARCHED : GRASS;
  const right = l.fx + l.cols * CELL;
  const bottom = l.fy + l.rows * CELL;
  const horizon = l.fy - 34;
  const rnd = scatter(77);

  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  for (const [at, color] of sky.stops) g.addColorStop(at, color);
  // Down past the top of the grass, or the picture has a hairline of nothing where the near hill dips.
  rect(ctx, 0, 0, l.sw, horizon + 12, g);
  if (time === "night") {
    ctx.fillStyle = CREAM;
    for (let i = 0; i < 70; i++) {
      const x = rnd() * l.sw;
      const y = rnd() * horizon * 0.9;
      const r = 0.7 + rnd() * 1.3;
      ctx.globalAlpha = 0.4 + rnd() * 0.6;
      ctx.fillRect(x, y, r, r);
    }
    ctx.globalAlpha = 1;
    oval(ctx, l.sw * 0.8, Math.max(40, horizon * 0.42), 22, 22, "#f6efd4");
    oval(ctx, l.sw * 0.8 + 9, Math.max(40, horizon * 0.42) - 6, 19, 19, sky.stops[0][1]);
  } else if (!rain) {
    // The sun: high by day, and low and orange at dusk.
    const day = time === "day";
    const x = l.sw * (day ? 0.82 : 0.7);
    const y = day ? Math.max(30, horizon * 0.35) : horizon - 16;
    oval(ctx, x, y, 44, 44, day ? "rgba(255,246,200,0.35)" : "rgba(255,220,150,0.3)");
    oval(ctx, x, y, 26, 26, day ? "#fff3b8" : "#ffd98a");
  }
  cloud(ctx, l.sw * 0.14, horizon * 0.5 + 8, 1.5, sky.cloud);
  cloud(ctx, l.sw * 0.5, horizon * 0.3 + 12, 1.1, sky.cloud);
  cloud(ctx, l.sw * 0.93, horizon * 0.62 + 6, 1.3, sky.cloud);

  const floor = l.sh + 4;
  hills(ctx, l.sw, horizon - 16, floor, 16, 190, 0.6, sky.far);
  for (let i = 0; i < 9; i++) pine(ctx, (i + 0.3 + rnd() * 0.5) * (l.sw / 9), horizon - 6 - rnd() * 10, 0.7 + rnd() * 0.4, sky.pine, sky.pineCap);
  barn(ctx, l.fx + l.cols * CELL * 0.66, horizon + 2, 1.05);
  hills(ctx, l.sw, horizon + 4, floor, 6, 260, 2.2, sky.near);
  if (ripe) paintSheaves(ctx, l, horizon);
  if (fresh) paintBlossom(ctx, l, horizon);
  if (dry) paintSunflowers(ctx, l, horizon);

  // From here down it is all ground: the rough grass round the yard first.
  rect(ctx, 0, horizon + 10, l.sw, floor, grass.rough);
  // Everything on the ground is painted for one side of the henhouse and, where there is a yard at the other, turned about for that.
  const asItIs = (paint: () => void) => paint();
  const sides = l.far ? [asItIs, (paint: () => void) => turnedAbout(ctx, l.mid!, paint)] : [asItIs];
  for (const turn of sides) turn(() => {
    // The lanes: two greens, and a lighter square on every other cell.
    for (let row = 0; row < l.rows; row++) for (let col = 0; col < l.cols; col++) {
      rect(ctx, l.fx + col * CELL, l.fy + row * CELL, CELL, CELL, (row + col) % 2 ? grass.odd : grass.even);
    }
    if (l.gate) paintPaddock(ctx, l);
    // Worn earth where the raiders come in, and in front of the henhouse.
    rect(ctx, right, l.fy - 4, l.sw - right, l.rows * CELL + 8, grass.far);
    rect(ctx, l.fx - 106, l.fy - 8, 106, l.rows * CELL + 22, "#c9a06c");
    rect(ctx, l.fx - 8, l.fy - 8, 8, l.rows * CELL + 22, "#b98a5a");
    for (let i = 0; i < 26; i++) oval(ctx, l.fx - 100 + rnd() * 90, l.fy + rnd() * l.rows * CELL, 3 + rnd() * 5, 1.6 + rnd() * 2, rnd() > 0.5 ? "#b98a5a" : "#d8b582");
    // Tufts and daisies, so the grass is not a tablecloth.
    for (let i = 0; i < 90; i++) {
      const x = l.fx + rnd() * (l.sw - l.fx);
      const y = l.fy + 6 + rnd() * (l.rows * CELL + 20);
      if (rnd() < 0.2 && x < right) {
        oval(ctx, x, y, 2.6, 2.6, CREAM);
        oval(ctx, x, y, 1.1, 1.1, STRAW);
        continue;
      }
      ctx.strokeStyle = x < right ? grass.tuft : grass.scrub;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 5);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 3, y - 6);
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 7);
      ctx.stroke();
    }
  });
  if (snow) paintDrifts(ctx, l, terrain);
  if (ripe) paintStubble(ctx, l, terrain);
  if (fresh) paintPetals(ctx, l, terrain);
  if (dry) paintParched(ctx, l, terrain);
  for (const row of terrain.pond ?? []) (terrain.frozen ? paintFrozen : pond)(ctx, l, row);
  if (terrain.ice?.length) paintIce(ctx, l, terrain.ice);
  for (const [row, col] of terrain.mud ?? []) mud(ctx, l, row, col);
  for (const [upper, x] of terrain.cross ?? []) crossing(ctx, l, upper, x);
  if (railOf(terrain) >= 0) paintRail(ctx, l, railOf(terrain));
  // A darker edge under the far fence and along the near side.
  for (const turn of sides) turn(() => {
    rect(ctx, l.fx, l.fy - 3, l.cols * CELL, 3, grass.edge);
    rect(ctx, l.fx, bottom, l.cols * CELL, 4, grass.edge);
  });
  if (l.gate) paintLowFence(ctx, l);
  fence(ctx, l.far ? -4 : l.fx - 100, l.sw + 10, l.fy - 34, CREAM, CREAM_DEEP);
  if (fresh) paintDaffodils(ctx, l);
  if (dry) paintPoppies(ctx, l);
  if (l.far) paintCoop(ctx, l);
  else henhouse(ctx, l);

  if (sky.wash) {
    ctx.globalCompositeOperation = "multiply";
    rect(ctx, 0, horizon + 10, l.sw, floor, sky.wash);
    ctx.globalCompositeOperation = "source-over";
  }
}

/** What paintFront covers: the furthest bush reaches 12 units left of x0, and the hedge is the full height. */
const frontBox = (l: Layout): Box => ({ x0: l.fx + l.cols * CELL + 92 - 12, y0: 0, x1: l.sw, y1: l.sh });

/** The hedge down the right-hand side, drawn over the raiders so they come out of it. */
function paintFront(ctx: Ctx, l: Layout, time: Daylight, snow: boolean, ripe: boolean, fresh: boolean, dry: boolean) {
  const rnd = scatter(1234);
  const x0 = l.fx + l.cols * CELL + 92;
  const [dark, light, tip] = skyFor(time, false, snow, ripe, fresh, dry).hedge;
  rect(ctx, x0 + 30, 0, l.sw - x0, l.sh, dark);
  // Two rows of bushes, the nearer one lighter, with a few leaves catching the light.
  for (let y = l.fy - 40; y < l.sh + 30; y += 30) oval(ctx, x0 + 30 + rnd() * 10, y, 34 + rnd() * 8, 27 + rnd() * 6, dark);
  for (let y = l.fy - 26; y < l.sh + 30; y += 34) {
    const x = x0 + 58 + rnd() * 26;
    const r = 26 + rnd() * 10;
    oval(ctx, x, y, r, r * 0.82, light);
    oval(ctx, x - r * 0.3, y - r * 0.36, r * 0.34, r * 0.2, tip, -0.5);
  }
  for (let i = 0; i < 16; i++) oval(ctx, x0 + 8 + rnd() * 30, l.fy - 30 + rnd() * (l.rows * CELL + 60), 5, 2.6, tip, -0.6 + rnd() * 0.5);
  if (l.gate) paintGateway(ctx, l);
  if (fresh) paintMay(ctx, l, x0);
  if (dry) paintRoses(ctx, l, x0);
}

/** What a plain bit of country is painted in at a time of day: its grass, the hill behind it, and the wash that goes over them. */
export const plainOf = (time: Daylight) => ({ grass: GRASS, near: SKIES[time].near, wash: SKIES[time].wash });

/** What the hedge is painted in: see Sky. */
export const hedgeOf = (time: Daylight, snow: boolean, ripe: boolean, fresh = false, dry = false) => skyFor(time, false, snow, ripe, fresh, dry).hedge;

/** Whether it is snowy, ripe, fresh or dry, in that order. */
export type Season = readonly [snow?: boolean, ripe?: boolean, fresh?: boolean, dry?: boolean];

/** A canvas only as big as what is on it, and where it goes, in whole device pixels. */
export interface Layer {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
}

export interface Backdrop {
  back: HTMLCanvasElement;
  front: Layer;
  /** The fog, when there is any: drawn last, and drifted a little from side to side. */
  fog: Layer | null;
  /** How many squares of mud are painted on the back. */
  muds: number;
}

/**
 * Paints the squares that have turned to mud since the back was painted, each on its own. Returns false
 * when there is more mud on the picture than in the yard, which is a new night, and wants a new picture.
 */
export function soak(b: Backdrop, l: Layout, sharp: number, mudNow: readonly (readonly [number, number])[], time: Daylight, rain: boolean, ...season: Season): boolean {
  if (b.muds > mudNow.length) return false;
  const k = l.u * sharp;
  const wash = skyFor(time, rain, ...season).wash;
  const side = Math.ceil(CELL * 1.5 * k);
  const blank = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    return canvas.getContext("2d")!;
  };
  const back = b.back.getContext("2d")!;
  back.setTransform(1, 0, 0, 1, 0, 0);
  for (; b.muds < mudNow.length; b.muds++) {
    const [row, col] = mudNow[b.muds];
    // Off to one side first, so the wash that is over the rest of the ground goes over the mud and nothing else.
    const x = Math.floor((l.fx + (col - 0.25) * CELL) * k);
    const y = Math.floor((l.fy + (row - 0.25) * CELL) * k);
    const pen = blank();
    pen.setTransform(k, 0, 0, k, -x, -y);
    mud(pen, l, row, col);
    if (wash) {
      const washed = blank();
      washed.drawImage(pen.canvas, 0, 0);
      washed.globalCompositeOperation = "multiply";
      rect(washed, 0, 0, side, side, wash);
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.globalCompositeOperation = "source-atop";
      pen.drawImage(washed.canvas, 0, 0);
    }
    back.drawImage(pen.canvas, x, y);
  }
  return true;
}

/**
 * Paints the layers at the screen's own resolution. `snow` is for a winter night: see snow.ts, `ripe` for a harvest one: see harvest.ts,
 * `fresh` for one in the spring: see blossom.ts, and `dry` for one in the summer: see sunflowers.ts.
 */
export function buildBackdrop(
  l: Layout, time: Daylight, sharp: number, terrain: Terrain = {}, rain = false, snow = false, ripe = false, fresh = false, dry = false, more?: (ctx: Ctx) => void,
): Backdrop {
  const k = l.u * sharp;
  const w = Math.max(1, Math.round(l.w * sharp));
  const h = Math.max(1, Math.round(l.h * sharp));
  // Full-size layers are slow to draw and heavy to keep, so each is painted straight into a canvas that just fits it.
  const make = (box: Box, paint: (ctx: Ctx) => void): Layer => {
    const x = Math.max(0, Math.floor(box.x0 * k));
    const y = Math.max(0, Math.floor(box.y0 * k));
    // Only the fog asks for more than the stage, to have some to spare when it drifts left.
    const right = w + Math.max(0, Math.ceil((box.x1 - l.sw) * k));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, right - x);
    canvas.height = Math.max(1, Math.min(h, Math.ceil(box.y1 * k)) - y);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(k, 0, 0, k, -x, -y);
    paint(ctx);
    return { canvas, x, y };
  };
  return {
    back: make({ x0: 0, y0: 0, x1: l.sw, y1: l.sh }, (ctx) => {
      paintBack(ctx, l, time, terrain, rain, snow, ripe, fresh, dry);
      more?.(ctx);
    }).canvas,
    front: make(frontBox(l), (ctx) => paintFront(ctx, l, time, snow, ripe, fresh, dry)),
    fog: terrain.fog !== undefined ? make(fogBox(l, terrain.fog), (ctx) => paintFog(ctx, l, terrain.fog!)) : null,
    muds: terrain.mud?.length ?? 0,
  };
}
