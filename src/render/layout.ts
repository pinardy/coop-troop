import { COLS, ROWS } from "../game/nights/levels";

// Where everything goes. The yard is laid out in units of its own, a hundred to a cell, and
// scaled to whatever screen it is given: wider screens get more yard either side, taller ones
// more sky.

export const CELL = 100;
export const BAR_H = 104;
const MIN_W = 150 + COLS * CELL + 130;
const MIN_H = BAR_H + 32 + ROWS * CELL + 36;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  /** The canvas, in CSS pixels, and how many of those a unit is. */
  w: number;
  h: number;
  u: number;
  /** The stage in units. */
  sw: number;
  sh: number;
  /** The top left corner of the grass. */
  fx: number;
  fy: number;
  corn: Rect;
  cards: Rect[];
  /** The tools, on a night that some have been taken into: they come after the cards. */
  tools?: Rect[];
  shoo: Rect;
  /** Send for the next wave. */
  early: Rect;
  speed: Rect;
  pause: Rect;
  meter: Rect;
  /** The golden cobs in hand, down by the hedge where a thumb can reach. */
  gold: Rect;
  /** With two playing, the button that plants a flag for the other: see ping.ts. */
  look?: Rect;
  /** And at the foot of the yard, the plate that says what corn the other has, which is tapped to give them some: see hud/team.ts. */
  give?: Rect;
  /** The belt, on a night that has one: see belt.ts. */
  belt?: Rect;
  /** How far left the tab with the next wave on it may come, where that is not as far as Shoo. */
  tab?: number;
}

/** From one tool to the next in the tray. */
const TOOL = 78;

/** The least room there is under the grass with two holding a yard together, in CSS pixels and in units: what a thumb wants, and what the plate there does. */
const THUMB = 41;
const PLATE = 62;

export function makeLayout(w: number, h: number, cards: number, tools = 0, two = false): Layout {
  const all = MIN_H - 36;
  const u = Math.min(w / MIN_W, h / MIN_H, two ? Math.min((h - THUMB) / all, h / (all + PLATE)) : Infinity);
  const foot = Math.max(THUMB / u, PLATE);
  const sw = w / u;
  const sh = h / u;
  const fx = 150 + (sw - MIN_W) * 0.42;
  const fy = Math.min(BAR_H + 32 + (sh - MIN_H) * 0.72, two ? sh - ROWS * CELL - foot : Infinity);
  // The tray starts level with the coop, so on a wide screen it sits over the yard, not in the corner.
  const x0 = Math.max(10, fx - 140);
  const corn = { x: x0, y: 8, w: 112, h: BAR_H - 16 };
  const right = Math.min(sw - 10, fx + COLS * CELL + 130 + (sw - MIN_W) * 0.3);
  const pause = { x: right - 60, y: 20, w: 60, h: 60 };
  const speed = { x: right - 126, y: 20, w: 60, h: 60 };
  const early = { x: right - 126 - 12 - 148, y: 18, w: 148, h: 64 };
  // Six cards always have the room they want. A seventh, or tools after them, on a stage no wider than it must be, has them all stand closer.
  const pitch = Math.min(102, (early.x - 82 - tools * TOOL - x0 - 120) / Math.max(1, cards));
  const list: Rect[] = [];
  for (let i = 0; i < cards; i++) list.push({ x: x0 + 120 + i * pitch, y: 6, w: pitch - 6, h: BAR_H - 12 });
  const end = x0 + 120 + cards * pitch;
  const shoo = { x: end + tools * TOOL + 4, y: 14, w: 70, h: BAR_H - 28 };
  const meter = { x: fx + COLS * CELL - 280, y: fy + ROWS * CELL + 12, w: 280, h: 14 };
  const gold = { x: Math.min(sw - 98, fx + COLS * CELL + 24), y: fy + ROWS * CELL - 72, w: 90, h: 90 };
  const l: Layout = { w, h, u, sw, sh, fx, fy, gold, corn, cards: list, shoo, early, speed, pause, meter };
  if (two) l.give = { x: fx + 430, y: fy + ROWS * CELL, w: 174, h: Math.min(foot + 12, sh - fy - ROWS * CELL) };
  if (!tools) return l;
  // They and Shoo are a little shorter, so that who is coming can hang below them.
  return { ...l, tools: Array.from({ length: tools }, (_, i) => ({ x: end + i * TOOL, y: 5, w: TOOL - 6, h: BAR_H - 21 })), shoo: { ...shoo, h: BAR_H - 30 }, tab: end };
}

export const inRect = (r: Rect, x: number, y: number, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** The cell under a point, or null off the grass. */
export function cellAt(l: Layout, x: number, y: number): { row: number; col: number } | null {
  const col = Math.floor((x - l.fx) / CELL);
  const row = Math.floor((y - l.fy) / CELL);
  return row >= 0 && row < ROWS && col >= 0 && col < COLS ? { row, col } : null;
}

/** Where a bird in a cell stands: the middle of the cell, feet a little above its bottom edge. */
export const standX = (l: Layout, col: number) => l.fx + (col + 0.5) * CELL;
export const standY = (l: Layout, row: number) => l.fy + row * CELL + 84;
