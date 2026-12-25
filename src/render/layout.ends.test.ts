import { describe, expect, it } from "vitest";
import { ROWS, lanesOf } from "../game/core/grid";
import { levelById } from "../game";
import { bubbleAt } from "./hud/focus";
import { CELL, cellAt, endAt, endOf, makeLayout, signsOf, standX, standY, turnedTo, type Layout, type Rect } from "./layout";
import { laneAt } from "./yard/dog";

const SCREENS = [[844, 390], [667, 375], [568, 320], [1024, 768], [1366, 768], [1920, 1080]] as const;
const level = levelById(112);
const of = (w: number, h: number, tools = 0, two = false) => makeLayout(w, h, 6, tools, two, ROWS, true);
/** Where the middle of a square is on the screen. */
const middle = (l: Layout, row: number, col: number) => {
  const end = endOf(l, row);
  return turnedTo(end, { x: end.fx + (col + 0.5) * CELL, y: end.fy + (row + 0.5) * CELL });
};
const onStage = (l: Layout, r: Rect) => r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= l.sw + 0.01 && r.y + r.h <= l.sh + 0.01;

describe("a yard with a hedge at either end", () => {
  for (const [w, h] of SCREENS) it(`fits at ${w} by ${h}, with squares a finger can hit and the tray as big as ever`, () => {
    for (const [tools, two] of [[0, false], [2, false], [1, true]] as const) {
      const l = of(w, h, tools, two), five = makeLayout(w, h, 6, tools, two);
      const { signs, z } = signsOf(l);
      expect(l.u * z).toBeCloseTo(five.u);
      expect(signs.cards.map((r) => r.w)).toEqual(five.cards.map((r) => r.w));
      expect(l.cell * l.u).toBeGreaterThan(w < 600 ? 38 : 44);
      const all = lanesOf(level).flatMap((row) => [0, 1, 2, 3, 4].map((col) => middle(l, row, col)));
      for (const p of all) expect(onStage(l, { x: p.x - CELL / 2, y: p.y - CELL / 2, w: CELL, h: CELL })).toBe(true);
      expect(Math.min(...all.map((p) => p.y)) - CELL / 2).toBeGreaterThan(l.bar);
      for (const r of [l.meter, l.gold, l.shoo, l.pause, ...l.cards]) expect(onStage(l, r)).toBe(true);
    }
  });

  it("has the henhouse in the middle, and the left as the right in a glass", () => {
    const l = of(844, 390);
    expect(l.mid).toBeCloseTo(l.sw / 2);
    for (const row of [0, 4]) for (const col of [0, 3]) {
      const near = middle(l, row, col), far = middle(l, row + 10, col);
      expect(near.x + far.x).toBeCloseTo(l.sw);
      expect(near.y).toBeCloseTo(far.y);
    }
  });

  it("finds every square, lane and end from a point on the screen", () => {
    const l = of(667, 375);
    for (const row of lanesOf(level)) for (let col = 0; col < 5; col++) {
      const p = middle(l, row, col);
      expect(cellAt(l, p.x, p.y)).toEqual({ row, col });
      expect(laneAt(l, p.x, p.y)).toBe(row);
      const at = endAt(l, p);
      expect([(at.p.x - at.l.fx) / CELL, (at.p.y - at.l.fy) / CELL].map((n) => Math.round(n * 10) / 10)).toEqual([col + 0.5, row + 0.5]);
    }
    expect(cellAt(l, l.mid! + 20, standY(l, 2) - 40)).toBeNull();
    expect(cellAt(l, l.mid! - 20, standY(l, 2) - 40)).toBeNull();
  });

  it("has the bubble by whoever it is about, the right way round and on the screen", () => {
    for (const [w, h] of SCREENS) {
      const { signs } = signsOf(of(w, h));
      for (const row of lanesOf(level)) for (const col of [0, 4]) {
        const { box, tip } = bubbleAt(signs, { kind: "bird", row, col });
        const at = turnedTo(endOf(signs, row), { x: standX(signs, col), y: 0 }).x;
        expect(tip).toBeCloseTo(at);
        expect([w, row, col, onStage(signs, box)]).toEqual([w, row, col, true]);
      }
    }
  });

  it("leaves a yard without one with no more to it than there was", () => {
    const l = makeLayout(844, 390, 6);
    expect([l.far, l.mid, l.turned, l.whole, l.first]).toEqual([undefined, undefined, undefined, undefined, 0]);
    expect(endOf(l, 3)).toBe(l);
    expect(endAt(l, { x: 1, y: 1 })).toEqual({ l, p: { x: 1, y: 1 } });
  });
});
