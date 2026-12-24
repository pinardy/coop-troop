import type { Game, Tool, ToolId } from "../../game/core/types";
import { toolCovers } from "../../game/nights/tools";
import { fogAt } from "../../game/core/sight";
import { BARN, BARN_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../../palette";
import { standX, standY, type Layout } from "../layout";
import type { Reached } from "./reach";
import { drawBar, fillRound, oval } from "./things";

// The tools, standing in the yard, in the hand and on their cards. Each is drawn with its foot at the origin, about
// seventy high, and what it does can be seen on it: a fence has its board, and a sprinkler its spray.

type Ctx = CanvasRenderingContext2D;

const WOOD = "#b98552";
const WOOD_DEEP = "#7a5233";
const STEEL = "#7f8a93";
const STEEL_DEEP = "#56616a";
const WATER = "#bfe3f2";

interface Look {
  /** What is left of it, from 0 to 1, which shows on a fence. */
  whole?: number;
  way?: 1 | -1;
  /** Counts ticks, for whatever moves, or is not there for one that is only a picture. */
  tick?: number;
  /** Ticks since it last did its thing. */
  act?: number;
}

/** A tool with its foot at the origin. */
export function drawTool(ctx: Ctx, kind: ToolId, look: Look = {}) {
  if (kind === "fence") fence(ctx, look);
  else if (kind === "sprinkler") sprinkler(ctx, look);
  else scarecrow(ctx, look);
}

/** Pickets that go one by one, and over them the board that says which lane is next. */
function fence(ctx: Ctx, { whole = 1, way = 1, act = 999 }: Look) {
  const left = Math.max(1, Math.ceil(whole * 5));
  ctx.save();
  if (act < 12) ctx.rotate(Math.sin(act * 1.3) * 0.05 * (1 - act / 12));
  for (const y of [-14, -31]) fillRound(ctx, -36, y - 3, 72, 7, 3, WOOD_DEEP);
  for (let i = 0; i < 5; i++) {
    // The ones at the raiders' side go first.
    if (i >= left) continue;
    const x = -34 + i * 15;
    ctx.fillStyle = i % 2 ? WOOD : "#cf9f69";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, -38);
    ctx.lineTo(x + 5, -45);
    ctx.lineTo(x + 10, -38);
    ctx.lineTo(x + 10, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = WOOD_DEEP;
  ctx.fillRect(-3, -52, 6, 52);
  fillRound(ctx, -20, -83, 40, 38, 8, BARN_DEEP);
  fillRound(ctx, -20, -85, 40, 38, 8, BARN);
  arrow(ctx, 0, -66, way, 13, STRAW);
  ctx.restore();
}

/** An arrow up the yard or down it. */
function arrow(ctx: Ctx, x: number, y: number, way: 1 | -1, z: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + way * z);
  ctx.lineTo(x + z * 0.95, y);
  ctx.lineTo(x + z * 0.35, y);
  ctx.lineTo(x + z * 0.35, y - way * z);
  ctx.lineTo(x - z * 0.35, y - way * z);
  ctx.lineTo(x - z * 0.35, y);
  ctx.lineTo(x - z * 0.95, y);
  ctx.closePath();
  ctx.fill();
}

/** Three legs and a head that turns, throwing water the way the raiders come from. */
function sprinkler(ctx: Ctx, { tick }: Look) {
  ctx.strokeStyle = STEEL_DEEP;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const x of [-19, 1, 19]) {
    ctx.moveTo(0, -27);
    ctx.lineTo(x, 0);
  }
  ctx.stroke();
  fillRound(ctx, -5, -44, 10, 20, 4, STEEL);
  oval(ctx, 0, -46, 13, 9, BARN);
  const swing = tick === undefined ? 0 : Math.sin(tick * 0.09) * 4;
  fillRound(ctx, 4, -54 + swing, 20, 7, 3, STEEL);
  oval(ctx, 25, -50.5 + swing, 4.5, 5.5, STEEL_DEEP);
  // Three jets, in drops that run along them.
  for (let jet = 0; jet < 3; jet++) for (let i = 0; i < 4; i++) {
    const u = (i / 4 + (tick ?? 0) * 0.021 + jet * 0.09) % 1;
    const far = tick === undefined ? 20 : 62 + jet * 42;
    ctx.globalAlpha = 0.9 * (1 - u * 0.6);
    oval(ctx, 29 + u * far, -51 + swing - Math.sin(u * Math.PI) * (16 + jet * 8) + u * u * 44, 3.6, 2.9, WATER);
  }
  ctx.globalAlpha = 1;
}

/** A coat on a cross of wood, with a head of straw. He waves when he has seen something off. */
function scarecrow(ctx: Ctx, { tick, act = 999 }: Look) {
  const wave = act < 45 ? Math.sin(act * 0.55) * 0.3 * (1 - act / 45) : tick === undefined ? 0 : Math.sin(tick * 0.03) * 0.025;
  ctx.fillStyle = WOOD_DEEP;
  ctx.fillRect(-3, -50, 6, 50);
  ctx.save();
  ctx.translate(0, -47);
  ctx.rotate(wave);
  fillRound(ctx, -38, -3, 76, 6, 3, WOOD);
  for (const s of [-1, 1]) {
    // Straw at the cuffs, and then the sleeve.
    ctx.strokeStyle = STRAW;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const y of [-6, 0, 6]) {
      ctx.moveTo(s * 29, 0);
      ctx.lineTo(s * 40, y);
    }
    ctx.stroke();
    fillRound(ctx, s > 0 ? 4 : -31, -7, 27, 14, 5, LEAF);
  }
  ctx.restore();
  ctx.fillStyle = LEAF;
  ctx.beginPath();
  ctx.moveTo(-13, -54);
  ctx.lineTo(13, -54);
  ctx.lineTo(18, -14);
  ctx.lineTo(-18, -14);
  ctx.closePath();
  ctx.fill();
  fillRound(ctx, -12, -27, 10, 10, 2, STRAW_DEEP);
  oval(ctx, 0, -65, 12.5, 12.5, STRAW);
  oval(ctx, 4, -66, 1.9, 2.4, INK);
  oval(ctx, -4, -66, 1.9, 2.4, INK);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5, -59.5);
  ctx.lineTo(5, -59.5);
  ctx.stroke();
  oval(ctx, 0, -74, 20, 4.5, WOOD_DEEP);
  fillRound(ctx, -10, -88, 20, 15, 5, WOOD_DEEP);
  ctx.fillStyle = BARN;
  ctx.fillRect(-10, -79, 20, 4);
}

/** One that is standing in the yard. */
export function standTool(ctx: Ctx, l: Layout, t: Tool, tick: number) {
  const x = standX(l, t.col);
  const y = standY(l, t.row);
  const whole = t.hp / t.maxHp;
  oval(ctx, x, y + 2, 32, 8, "rgba(20,8,2,0.22)");
  ctx.save();
  ctx.translate(x + (t.hurt > 4 ? 2 : 0), y);
  drawTool(ctx, t.kind, { whole, way: t.way, tick, act: t.act });
  ctx.restore();
  if (whole < 1) drawBar(ctx, x, y + 8, 46, whole, whole > 0.4 ? LEAF : BARN);
}

/** The squares a tool in hand would do something for or to, to be lit. */
export const coveredBy = (g: Game, kind: ToolId, row: number, col: number): Reached[] =>
  toolCovers(g, kind, row, col).map(([r, c]) => ({ row: r, col: c, strength: 1, fog: c >= fogAt(g, r) }));

