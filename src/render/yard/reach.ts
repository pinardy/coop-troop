import type { Bird, FlockId, Game, Rank } from "../../game/core/types";
import { colsOf, isLane, otherEnd, rowsOf } from "../../game/core/grid";
import { BOOT_REACH, THROWS } from "../../game/core/numbers";
import { PEPPER_REACH, RUSTY_REACH } from "../../game/core/engine";
import { EMBER_REACH } from "../../game/nights/cold";
import { dryReach } from "../../game/nights/flood";
import { brollyShade, coolReach } from "../../game/nights/heat";
import { POUR_REACH } from "../../game/birds/minty";
import { SNAP_REACH } from "../../game/birds/brolly";
import { DOLLY_REACH, MAGGIE_REACH, fusses } from "../../game/birds/helpers";
import { fogAt, seesBehind, seesTo } from "../../game/core/sight";
import { modsFor } from "../../game/core/stats";
import { CELL, type Layout } from "../layout";

// Which squares a bird would reach from a square, lit up while she is in hand. It is worked out from
// what the engine goes by, so the squares are never a guess.

type Ctx = CanvasRenderingContext2D;

export interface Reached {
  row: number;
  col: number;
  /** 1 for what she does there in full, 0.5 where only the edge of it, or a jolt, gets to. */
  strength: 1 | 0.5;
  /** Lost in the fog just now, so it has to be drawn over it. */
  fog: boolean;
  /** She does something for whoever stands there, and nothing to raiders. */
  aid?: true;
}

/** The squares `kind` would reach if she stood on this one, or, given a `rank`, if she had been promoted that way. */
export function reachOf(g: Game, kind: FlockId, row: number, col: number, rank: Rank = 0): Reached[] {
  const out: Reached[] = [];
  const mid = col + 0.5;
  const { reach } = modsFor(g, kind, { rank });
  /** Adds the squares of a lane that lie between two points on it, unless they are there already. */
  const lane = (r: number, from: number, to: number, most: 1 | 0.5 = 1) => {
    if (!isLane(g.level, r)) return;
    for (let c = Math.max(0, Math.floor(from)); c < Math.min(colsOf(g.level), to); c++) {
      const part = Math.min(to, c + 1) - Math.max(from, c);
      // A sliver of a square is not worth promising.
      if (part < 0.3 || out.some((o) => o.row === r && o.col === c)) continue;
      out.push({ row: r, col: c, strength: part < 0.75 ? 0.5 : most, fog: c >= fogAt(g, r) });
    }
  };
  if (kind === "pepper") {
    for (const r of [row, row - 1, row + 1]) lane(r, mid - PEPPER_REACH - reach, mid + PEPPER_REACH + reach);
  } else if (kind === "ember") {
    const far = EMBER_REACH + reach;
    for (let r = row - far; r <= row + far; r++) lane(r, col - far, col + 1 + far);
  } else if (kind === "rusty") {
    for (const r of [row, row - 1, row + 1]) lane(r, col + 0.1, mid + RUSTY_REACH + reach);
  } else if (kind === "flo") {
    // All round her, and nothing to raiders.
    for (let r = Math.max(0, row - 1); r <= Math.min(rowsOf(g.level) - 1, row + 1); r++)
      for (let c = Math.max(0, col - 1); c <= Math.min(colsOf(g.level) - 1, col + 1); c++) out.push({ row: r, col: c, strength: 1, fog: c >= fogAt(g, r), aid: true });
  } else if (kind === "brolly") {
    // What she does to raiders is right in front of her, and what she does for the others is all round.
    lane(row, col, mid + SNAP_REACH);
    if (g.flood) for (const o of squaresRound(g, row, col, dryReach(g, { rank }))) if (!out.some((p) => p.row === o.row && p.col === o.col)) out.push(o);
    // And in the sun, whoever is under the umbrella with her.
    if (g.heat) for (let c = col + 1; c <= Math.min(colsOf(g.level) - 1, col + brollyShade(g, { rank })); c++) {
      const was = out.findIndex((o) => o.row === row && o.col === c);
      if (was >= 0) out.splice(was, 1);
      out.push({ row, col: c, strength: 1, fog: c >= fogAt(g, row), aid: true });
    }
  } else if (kind === "minty") {
    // Who she pours for, and in the sun, who she keeps cool.
    lane(row, col, mid + POUR_REACH);
    if (g.heat) for (const o of squaresRound(g, row, col, coolReach(g, { rank }))) if (!out.some((p) => p.row === o.row && p.col === o.col)) out.push(o);
  } else if (kind === "dolly") {
    // Where they come over from, in the lanes beside, and the square they are after.
    lane(row, col, col + 1);
    for (const r of [row - 1, row + 1]) lane(r, col + 1, mid + DOLLY_REACH + reach);
    // And how far off they will stand and stare, once they are in hers.
    if (fusses(g.level)) lane(row, col + 1, mid + DOLLY_REACH + reach, 0.5);
  } else if (kind === "olive") {
    // Back to the henhouse from where she stands, as far as she can see that way.
    for (let c = col; c >= 0; c--) if (seesBehind(g, row, col, c + 0.5)) lane(row, c, c + 1, c === col ? 0.5 : 1);
    // And over the roof, or in front of her, where there is a hedge at either end.
    if (g.ends) for (const [r, from] of [[row, col], [otherEnd(row), 0]]) lane(r, from, colsOf(g.level), 0.5);
  } else if (THROWS[kind]) {
    // Her lantern comes with her, so Dot sees all of a lane that is still dark.
    const far = seesTo(g, row, col, kind === "dot", kind === "duke");
    lane(row, col + 0.15, far);
    // Side eggs go when there is something to be seen in the lanes beside, from where she stands.
    if (kind === "pip" && rank === 2) for (const r of [row - 1, row + 1]) lane(r, col + 0.15, seesTo(g, r, col));
    // Her nails keep to her own lane, and it is only the magnet that gets to the lanes beside.
    if (kind === "maggie") for (const r of [row - 1, row + 1]) lane(r, col + 0.15, Math.min(mid + MAGGIE_REACH + reach, seesTo(g, r, col)), 0.5);
    // A boot lands a little short of what it is thrown at, and jolts either side of where it lands.
    if (kind === "duke") for (const r of [row, row - 1, row + 1]) lane(r, col, far - 0.3 + BOOT_REACH + reach, 0.5);
  } else lane(row, col, col + 1);
  return out;
}

/** The squares so far off, all round, where she does something for whoever is there. */
function squaresRound(g: Game, row: number, col: number, far: number): Reached[] {
  const out: Reached[] = [];
  for (let r = Math.max(0, row - far); r <= Math.min(rowsOf(g.level) - 1, row + far); r++)
    for (let c = Math.max(0, col - far); c <= Math.min(colsOf(g.level) - 1, col + far); c++) out.push({ row: r, col: c, strength: 1, fog: c >= fogAt(g, r), aid: true });
  return out;
}

/** The squares where a promoted bird does something for the others: heals them, hurries them, or lights the fog for them. */
export function helpsOf(g: Game, kind: FlockId, row: number, col: number, rank: Rank): Reached[] {
  if (rank !== 2) return [];
  const out: Reached[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(rowsOf(g.level) - 1, row + 1); r++) for (let c = 0; c < colsOf(g.level); c++) {
    const fog = c >= fogAt(g, r);
    // A mother hen does for the squares all round her, and so do banked coals. A rallying cry is heard from end to end of three lanes, and a big lantern lights them as far as they are dark.
    if (["goldie", "ember", "flo", "brolly"].includes(kind) ? Math.abs(c - col) <= 1 : kind === "rusty" || (kind === "dot" && fog)) out.push({ row: r, col: c, strength: 1, fog, aid: true });
  }
  return out;
}

/** What one of her two promotions would add for a bird where she stands: squares she does not reach now, or reaches only in part, and squares she would help. */
export function gainOf(g: Game, b: Pick<Bird, "kind" | "row" | "col">, rank: 1 | 2): Reached[] {
  const now = reachOf(g, b.kind, b.row, b.col);
  const helps = helpsOf(g, b.kind, b.row, b.col, rank);
  const more = reachOf(g, b.kind, b.row, b.col, rank).filter((o) => !now.some((n) => n.row === o.row && n.col === o.col && n.strength >= o.strength));
  return [...helps, ...more.filter((o) => !helps.some((h) => h.row === o.row && h.col === o.col))];
}

const EDGE = 3;

/** Lights the squares, with a line round the outside of them. `fog` picks which: those on the grass go under the birds, and those in the fog over it. `ink` is a colour of their own, as "r,g,b". */
export function drawReach(ctx: Ctx, l: Layout, cells: readonly Reached[], fog: boolean, ink?: string) {
  const has = (row: number, col: number) => cells.some((c) => c.row === row && c.col === col && c.strength === 1);
  const mine = cells.filter((c) => c.fog === fog);
  if (!mine.length) return;
  // Cream shows up on grass, mud and water. Fog is nearly as pale, so there it is straw.
  const [full, part] = ink ? [`rgba(${ink},0.46)`, `rgba(${ink},0.26)`] : fog ? ["rgba(240,194,79,0.42)", "rgba(240,194,79,0.2)"] : ["rgba(255,246,227,0.26)", "rgba(255,246,227,0.17)"];
  for (const c of mine) {
    ctx.fillStyle = c.strength === 1 && !c.aid ? full : part;
    ctx.fillRect(l.fx + c.col * CELL, l.fy + c.row * CELL, CELL, CELL);
  }
  ctx.beginPath();
  for (const c of mine) {
    if (c.strength !== 1) continue;
    const x0 = l.fx + c.col * CELL + EDGE / 2;
    const y0 = l.fy + c.row * CELL + EDGE / 2;
    const x1 = x0 + CELL - EDGE;
    const y1 = y0 + CELL - EDGE;
    // Joined to its neighbour, a side has no line and those next to it run right up to the edge.
    const left = has(c.row, c.col - 1) ? x0 - EDGE / 2 : x0;
    const right = has(c.row, c.col + 1) ? x1 + EDGE / 2 : x1;
    if (left === x0) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
    if (right === x1) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
    if (!has(c.row - 1, c.col)) { ctx.moveTo(left, y0); ctx.lineTo(right, y0); }
    if (!has(c.row + 1, c.col)) { ctx.moveTo(left, y1); ctx.lineTo(right, y1); }
  }
  ctx.strokeStyle = ink ? `rgba(${ink},0.95)` : fog ? "rgba(255,246,227,0.85)" : "rgba(255,246,227,0.7)";
  ctx.lineWidth = EDGE;
  ctx.stroke();
}
