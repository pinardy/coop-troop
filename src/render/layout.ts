import { COLS, ROWS, colsOf, isFar, otherEnd } from "../game/core/grid";
import { BACK_WALL } from "../game/core/numbers";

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
  /** Lanes there are, the number of the first and the squares to each, how big a square is, and how far down the tray comes. */
  rows: number;
  first: number;
  cols: number;
  cell: number;
  bar: number;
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
  /** What is in the pocket, over them: see yard/pocket.ts. */
  pocket: Rect;
  /** With two playing, the button that plants a flag for the other: see ping.ts. */
  look?: Rect;
  /** On a night with a fence, the button to hand a chicken over it with: see yard/duo.ts. */
  pass?: Rect;
  /** And the bell with two ropes, on the night that has one. */
  bell?: Rect;
  /** And at the foot of the yard, the plate that says what corn the other has, which is tapped to give them some: see hud/team.ts. */
  give?: Rect;
  /** The belt, on a night that has one: see belt.ts. */
  belt?: Rect;
  /** How far left the tab with the next wave on it may come, where that is not as far as Shoo. */
  tab?: number;
  /** The gate at the end of a sixth lane, all of which can be tapped: see yard/gate.ts. */
  gate?: Rect;
  /**
   * With a sixth lane the yard is drawn smaller than the tray, the signs and the bubbles are, or nobody could read those
   * on a phone. This is the same stage in units of theirs, where a square is less than a hundred. Without it they are one size.
   */
  signs?: Layout;
  /**
   * With a hedge at either end (see game/nights/ends.ts) all of this is the end on the right, and this is the other. It is
   * laid out just as the right is, over the top of it, and turned about the middle of the henhouse as it is drawn and
   * tapped, so whoever draws or looks for something there has the hedge on the right as always. `mid` is where that middle
   * is, and `turned` marks the one that is to be turned.
   */
  far?: Layout;
  mid?: number;
  turned?: true;
  /** And the two of them as one, for what goes by the whole of the yard, such as the bars under it. */
  whole?: Layout;
}

/** How far above the golden cobs the pocket is, which leaves a gap that no thumb covers. */
const OVER_GOLD = 106;
/** From one tool to the next in the tray. */
const TOOL = 78;

/** The least room there is under the grass with two holding a yard together, in CSS pixels and in units: what a thumb wants, and what the plate there does. */
const THUMB = 41;
const PLATE = 62;

export function makeLayout(w: number, h: number, cards: number, tools = 0, two = false, rows = ROWS, ends = false): Layout {
  // Over six lanes the plate that two have is up in the tray, so nothing is kept clear for it: see pairlayout.ts. With an end each it is under the henhouse, and only the yard makes room for it.
  const l = fiveLanes(w, h, cards, tools, two && rows <= ROWS);
  if (ends) return twoEnds(l, two);
  return rows > ROWS ? sixLanes(l, rows) : l;
}

function fiveLanes(w: number, h: number, cards: number, tools: number, two: boolean): Layout {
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
  const pocket = { ...gold, y: gold.y - OVER_GOLD };
  const l: Layout = { w, h, u, sw, sh, fx, fy, rows: ROWS, first: 0, cols: COLS, cell: CELL, bar: BAR_H, gold, pocket, corn, cards: list, shoo, early, speed, pause, meter };
  if (two) l.give = { x: fx + 430, y: fy + ROWS * CELL, w: 174, h: Math.min(foot + 12, sh - fy - ROWS * CELL) };
  if (!tools) return l;
  // They and Shoo are a little shorter, so that who is coming can hang below them.
  return { ...l, tools: Array.from({ length: tools }, (_, i) => ({ x: end + i * TOOL, y: 5, w: TOOL - 6, h: BAR_H - 21 })), shoo: { ...shoo, h: BAR_H - 30 }, tab: end };
}

/** The strip for signs over the grass and the bar under it, with six lanes. Both are as tall as they need to be and no more. */
const OVER = 30;
const UNDER = 28;
/** How wide the gate is, with its board and its button. */
const GATE = 118;

/** `l` with more lanes under the tray it has: that keeps its size, and the grass is made to fit what is left. */
function sixLanes(l: Layout, rows: number): Layout {
  const around = BAR_H + OVER + UNDER;
  const u = Math.min(l.w / MIN_W, (l.h - around * l.u) / (rows * CELL));
  /** Units of the yard to one of the tray's. */
  const z = l.u / u;
  const sw = l.w / u;
  const sh = l.h / u;
  const fx = 150 + (sw - MIN_W) * 0.42;
  const fy = (BAR_H + OVER) * z + (sh - rows * CELL - around * z) * 0.72;
  const cell = CELL / z;
  const [x, y] = [fx / z, fy / z];
  const end = x + COLS * cell;
  const signs: Layout = {
    ...l, fx: x, fy: y, rows, cell,
    meter: { ...l.meter, x: end - l.meter.w, y: y + rows * cell + 8 },
    // Over the gate, by the last lane of the yard.
    gold: { ...l.gold, x: Math.min(l.sw - 98, end + 24), y: y + (rows - 1) * cell - l.gold.h - 6 },
    gate: { x: end + 2, y: y + (rows - 1) * cell, w: GATE, h: cell },
  };
  signs.pocket = { ...signs.gold, y: signs.gold.y - OVER_GOLD };
  const big = (r: Rect): Rect => ({ x: r.x * z, y: r.y * z, w: r.w * z, h: r.h * z });
  const { corn, cards, tools, shoo, early, speed, pause, meter, gold, pocket, gate, tab } = signs;
  return {
    w: l.w, h: l.h, u, sw, sh, fx, fy, rows, first: 0, cols: COLS, cell: CELL, bar: BAR_H * z, signs,
    corn: big(corn), cards: cards.map(big), shoo: big(shoo), early: big(early), speed: big(speed), pause: big(pause), meter: big(meter), gold: big(gold), pocket: big(pocket), gate: big(gate!),
    ...(tools && { tools: tools.map(big) }), ...(tab !== undefined && { tab: tab * z }),
  };
}

/** Squares from the middle of the henhouse to the grass, and what room a hedge wants past it, in the yard's units. */
const INDOORS = -BACK_WALL;
const HEDGE = 122;
/** How wide the plate under the henhouse is, in the tray's. */
const GIVE = 174;

/** `l` with a hedge at either end: the tray keeps its size, and the two ends and the henhouse between them are made to fit across. */
function twoEnds(l: Layout, two: boolean): Layout {
  const cols = colsOf({ ends: { from: 1 } });
  const around = BAR_H + OVER + UNDER;
  const half = (INDOORS + cols) * CELL;
  const foot = two ? Math.max(PLATE, THUMB / l.u) - UNDER : 0;
  const u = Math.min(l.u, l.w / (2 * (half + HEDGE)), (l.h - (around + foot) * l.u) / (ROWS * CELL));
  const z = l.u / u;
  const sw = l.w / u, sh = l.h / u;
  const mid = sw / 2;
  const fx = mid + INDOORS * CELL;
  const fy = (BAR_H + OVER) * z + (sh - ROWS * CELL - (around + foot) * z) * 0.6;
  const cell = CELL / z;
  const at = { rows: ROWS, first: 0, cols };
  const end = (fx + cols * CELL) / z, bottom = (fy + ROWS * CELL) / z;
  const signs = ends({
    ...l, ...at, fx: fx / z, fy: fy / z, mid: mid / z, cell,
    meter: { ...l.meter, x: end - l.meter.w, y: bottom + 8 },
    gold: { ...l.gold, x: Math.min(l.sw - 98, end + 14), y: bottom - l.gold.h + 6 },
    ...(two && { give: { x: mid / z - GIVE / 2, y: bottom, w: GIVE, h: Math.min(foot + UNDER, l.sh - bottom) } }),
  });
  signs.pocket = { ...signs.gold, y: signs.gold.y - OVER_GOLD };
  const big = (r: Rect): Rect => ({ x: r.x * z, y: r.y * z, w: r.w * z, h: r.h * z });
  const { corn, cards, tools, shoo, early, speed, pause, meter, gold, pocket, look, give, tab } = signs;
  return ends({
    w: l.w, h: l.h, u, sw, sh, fx, fy, mid, ...at, cell: CELL, bar: BAR_H * z, signs,
    corn: big(corn), cards: cards.map(big), shoo: big(shoo), early: big(early), speed: big(speed), pause: big(pause), meter: big(meter), gold: big(gold), pocket: big(pocket),
    ...(tools && { tools: tools.map(big) }), ...(tab !== undefined && { tab: tab * z }), ...(look && { look: big(look) }), ...(give && { give: big(give) }),
  });
}

/** Has a layout of one end know of the other, and of the whole. */
export function ends(l: Layout): Layout {
  const first = otherEnd(0);
  const left = 2 * l.mid! - l.fx - l.cols * l.cell;
  return {
    ...l, whole: { ...l, fx: left, cols: (2 * (l.mid! - left)) / l.cell },
    far: { ...l, first, fy: l.fy - first * l.cell, turned: true, ...(l.signs && { signs: l.signs.far }) },
  };
}

/** The end of the yard that a lane is at, which is all there is of most of them. */
export const endOf = (l: Layout, row: number): Layout => (l.far && isFar(row) ? l.far : l);
/** The end that a point on the screen is at, and where the point is there. Everything on the grass is looked for with these. */
export const endAt = <P extends { x: number; y: number }>(l: Layout, p: P): { l: Layout; p: P } => (l.far && p.x < l.mid! ? { l: l.far, p: turnedTo(l.far, p) } : { l, p });
/** Where a point on the screen is to one end of the yard, or the other way about. */
export const turnedTo = <P extends { x: number; y: number }>(l: Layout, p: P): P => (l.turned ? { ...p, x: 2 * l.mid! - p.x } : p);

/** The stage as the signs have it, and how many of the yard's units go to one of theirs. */
export const signsOf = (l: Layout): { signs: Layout; z: number } => (l.signs ? { signs: l.signs, z: l.signs.u / l.u } : { signs: l, z: 1 });

export const inRect = (r: Rect, x: number, y: number, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** The cell under a point, or null off the grass. */
export function cellAt(l: Layout, x: number, y: number): { row: number; col: number } | null {
  if (l.far && x < l.mid!) return cellAt(l.far, 2 * l.mid! - x, y);
  const col = Math.floor((x - l.fx) / CELL);
  const row = Math.floor((y - l.fy) / CELL);
  return row >= l.first && row < l.first + l.rows && col >= 0 && col < l.cols ? { row, col } : null;
}

/** The numbers of the lanes in a layout, from the top, and how far down the top of the grass is. */
export const rowsIn = (l: Layout): number[] => Array.from({ length: l.rows }, (_, i) => l.first + i);
export const grassTop = (l: Layout) => l.fy + l.first * l.cell;

/** Where a bird in a cell stands: the middle of the cell, feet a little above its bottom edge. */
export const standX = (l: Layout, col: number) => l.fx + (col + 0.5) * l.cell;
export const standY = (l: Layout, row: number) => l.fy + row * l.cell + 0.84 * l.cell;
