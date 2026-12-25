import type { Game } from "../../game/core/types";
import { COLS } from "../../game/core/grid";
import { isSpell, spellComing, spellLeft } from "../../game/nights/weather";
import { CREAM, STRAW } from "../../palette";
import { BAR_H, CELL, type Layout } from "../layout";
import { fontOf, text } from "../text";
import { lively } from "./snow";
import { fillRound, oval } from "./things";

// Weather that turns part way through a night. Wind is long streaks over the lanes, with blades of grass all bent the
// one way under everybody's feet and leaves going by. A clear moon is its light, in broad bands across the yard. Each
// goes down in a stroke or two of one path. For anyone who has asked for less motion they are there, but stand still.

type Ctx = CanvasRenderingContext2D;

const NIGHT_BLUE = "#46568f";
const GALE_GREEN = "#2f7f78";
const STREAKS = 26;
const BLADES = 90;
const LEAVES = 14;

/** Repeatable noise, as the rest of the ground has it. */
const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 4) * 43758.5453;
  return s - Math.floor(s);
};
const wrap = (x: number, w: number) => ((x % w) + w) % w;

/** Grass bent over by the wind. `blow` is how hard, from 0 to 1, and which way by its sign. It goes under everybody. */
export function drawBent(ctx: Ctx, g: Game, l: Layout, clock: number, blow: number) {
  if (!blow) return;
  const { terrain, cold, time } = g.level;
  const wet = (row: number, col: number) => !!terrain?.pond?.includes(row) || g.mud.some(([r, c]) => r === row && c === col) || !!terrain?.ice?.some(([r, c]) => r === row && c === col);
  ctx.strokeStyle = cold ? "rgba(120,150,175,0.75)" : g.harvest ? "rgba(140,104,44,0.8)" : g.heat ? "rgba(112,122,48,0.85)" : time === "day" ? "rgba(52,122,58,0.8)" : "rgba(28,70,48,0.8)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < BLADES; i++) {
    const at = noise(i) * COLS, down = noise(i + 400) * l.rows;
    if (wet(Math.floor(down), Math.floor(at))) continue;
    const x = l.fx + at * CELL, y = l.fy + down * CELL;
    // A gust goes along the lanes, and they bow to it one after another.
    const bow = blow * (15 + (lively() ? Math.sin(clock * 0.11 - Math.sign(blow) * at * 1.3) * 5 : 0));
    for (const [dx, tall] of [[-5, 13], [0, 17], [6, 12]]) {
      ctx.moveTo(x + dx, y);
      ctx.quadraticCurveTo(x + dx, y - tall * 0.8, x + dx + bow, y - tall + Math.abs(bow) * 0.35);
    }
  }
  ctx.stroke();
}

/** The wind itself, over everything in the yard: streaks with a curl to them, and leaves. */
export function drawWind(ctx: Ctx, g: Game, l: Layout, clock: number, blow: number) {
  if (!blow) return;
  const way = Math.sign(blow), hard = Math.abs(blow);
  const from = l.fx - 110, wide = l.sw - from + 160;
  const go = lively() ? clock * way : 0;
  ctx.lineCap = "round";
  for (const [part, color, thick] of [[0, "rgba(255,255,255,0.62)", 3], [1, "rgba(255,255,255,0.4)", 2]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.globalAlpha = hard;
    ctx.beginPath();
    for (let i = part; i < STREAKS; i += 2) {
      const x = from - 80 + wrap(noise(i + 60) * wide + go * (13 + (i % 5) * 2), wide);
      const y = l.fy + ((i + 0.2 + noise(i + 90) * 0.6) / STREAKS) * l.rows * CELL;
      const len = (70 + (i % 4) * 34) * way;
      ctx.moveTo(x - len, y);
      ctx.bezierCurveTo(x - len * 0.6, y - 7, x - len * 0.3, y + 6, x, y);
      // The end of every third one turns back on itself, which says at a glance which way it is going.
      if (i % 3 === 0) ctx.bezierCurveTo(x + 17 * way, y - 3, x + 17 * way, y - 19, x + 3 * way, y - 15);
    }
    ctx.stroke();
  }
  const [light, dark] = g.level.cold ? ["#ffffff", "#dcebf5"] : g.harvest ? [STRAW, "#a9692c"] : ["#b9cf6a", "#7f9a3c"];
  for (let i = 0; i < LEAVES; i++) {
    const x = from - 80 + wrap(noise(i + 200) * wide + go * (6.5 + (i % 4) * 1.6), wide);
    const bob = lively() ? Math.sin(clock * 0.07 + i * 2) * 16 : 0;
    const y = l.fy + noise(i + 230) * l.rows * CELL + bob;
    oval(ctx, x, y, 7.5, 3.4, i % 2 ? light : dark, lively() ? clock * 0.11 * way + i : i);
  }
  ctx.globalAlpha = 1;
}

/** The light of a clear moon, from 0 to 1: paler everywhere, with bands of it slanting down over the lanes, and the moon itself where there is sky enough to see it. */
export function drawMoonlight(ctx: Ctx, l: Layout, clock: number, light: number) {
  if (light <= 0) return;
  const top = l.fy - 34;
  ctx.save();
  ctx.globalAlpha = light;
  // Clear of the words in the strip under the tray, and of the tab with the next wave on it.
  if (top - BAR_H > 40) moon(ctx, l.sw * 0.26, Math.max(BAR_H + 30, top * 0.42), 26);
  ctx.beginPath();
  ctx.rect(0, Math.max(BAR_H, top), l.sw, l.sh);
  ctx.clip();
  ctx.fillStyle = "rgba(206,222,255,0.12)";
  ctx.fillRect(0, top, l.sw, l.sh);
  ctx.fillStyle = "rgba(232,240,255,0.17)";
  ctx.beginPath();
  const drift = lively() ? Math.sin(clock * 0.006) * 26 : 0;
  for (const [at, wide] of [[0.2, 150], [0.47, 230], [0.8, 170]]) {
    const x = l.fx + at * COLS * CELL + 190 + drift;
    ctx.moveTo(x, top);
    ctx.lineTo(x + wide * 0.7, top);
    ctx.lineTo(x + wide - 330, l.sh);
    ctx.lineTo(x - 330, l.sh);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function moon(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r * 2, r * 2, "rgba(246,239,212,0.16)");
  oval(ctx, x, y, r * 1.4, r * 1.4, "rgba(246,239,212,0.28)");
  drawMoon(ctx, x, y, r);
}

/** A full moon, for the sky, the sign and the picture in How to play. */
export function drawMoon(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r, "#f6efd4");
  for (const [dx, dy, z] of [[-0.35, -0.2, 0.22], [0.3, 0.3, 0.27], [0.25, -0.42, 0.15]]) oval(ctx, x + dx * r, y + dy * r, z * r, z * r, "#ddd2ab");
}

/** Three lines with a curl at the end, going one way or the other. */
export function drawGust(ctx: Ctx, x: number, y: number, r: number, way: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.24);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [dy, len, curl] of [[-0.45, 0.7, 1], [0.1, 1, -1], [0.62, 0.35, 0]]) {
    const end = x + len * r * 0.6 * way;
    ctx.moveTo(x - r * way, y + dy * r);
    ctx.lineTo(end, y + dy * r);
    if (curl) ctx.bezierCurveTo(end + r * 0.6 * way, y + dy * r, end + r * 0.55 * way, y + (dy - 0.62 * curl) * r, end, y + (dy - 0.5 * curl) * r);
  }
  ctx.stroke();
}

/** The sign that says what is coming, or how much of it is left, in the strip under the tray after whatever else is there. Returns where it ends. */
export function drawWeatherSign(ctx: Ctx, g: Game, l: Layout, clock: number, from: number): number {
  const on = isSpell(g);
  if (g.status !== "playing" || (!on && !spellComing(g))) return from;
  const wind = g.level.weather === "wind";
  const name = wind ? "Wind" : "Moon";
  const left = Math.ceil(spellLeft(g));
  const y = Math.min(BAR_H + 30, l.fy - 6);
  const x = Math.max(6, l.fx - 140, from && from + 8);
  ctx.font = fontOf(600, 22);
  const w = ctx.measureText(`${name} in 8`).width + 50;
  const lit = on || !lively() || clock % 40 < 24;
  fillRound(ctx, x, y - 23, w, 32, 16, lit ? (wind ? GALE_GREEN : NIGHT_BLUE) : "rgba(43,26,18,0.82)");
  if (wind) drawGust(ctx, x + 20, y - 7, 10, g.weather!.way, CREAM);
  else drawMoon(ctx, x + 20, y - 7, 10);
  text(ctx, on ? `${name}, ${left}` : `${name} in ${left}`, x + 38, y, 22, CREAM, "left", 600, 0);
  return x + w;
}
