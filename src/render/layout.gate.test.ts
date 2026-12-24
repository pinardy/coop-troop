import { describe, expect, it } from "vitest";
import { COLS, PADDOCK, ROWS } from "../game/core/grid";
import { cellAt, makeLayout, signsOf, type Layout, type Rect } from "./layout";

type Numbers = readonly number[];
type Asked = readonly [w: number, h: number, cards: number, tools: number, two: boolean];
/** Five-lane yards as they were laid out before there was ever a sixth: how big, and where everything in the tray went. */
const BEFORE: [Asked, Numbers, Numbers[]][] = [
  [[844,390,6,0,false],[580.4,1454.3,672,265.2,136],
    [[125.2, 8, 112, 88], [245.2, 6, 96, 92], [755.2, 6, 96, 92], [861.2, 14, 70, 76], [1091.5, 18, 148, 64], [1251.5, 20, 60, 60],
      [1317.5, 20, 60, 60], [885.2, 648, 280, 14], [1189.2, 564, 90, 90]]],
  [[667,375,6,1,false],[558,1195.3,672,156.4,136],
    [[16.4, 8, 112, 88], [136.4, 6, 94.5, 92], [638.8, 6, 94.5, 92], [821.3, 14, 70, 74], [899.3, 18, 148, 64], [1059.3, 20, 60, 60],
      [1125.3, 20, 60, 60], [776.4, 648, 280, 14], [1080.4, 564, 90, 90]]],
  [[568,320,6,2,false],[476.2,1192.8,672,155.4,136],
    [[15.4, 8, 112, 88], [135.4, 6, 81.2, 92], [571.6, 6, 81.2, 92], [818.8, 14, 70, 74], [896.8, 18, 148, 64], [1056.8, 20, 60, 60],
      [1122.8, 20, 60, 60], [775.4, 648, 280, 14], [1079.4, 564, 90, 90]]],
  [[1366,768,6,2,false],[1142.9,1195.3,672,156.4,136],
    [[16.4, 8, 112, 88], [136.4, 6, 81.5, 92], [573.8, 6, 81.5, 92], [821.3, 14, 70, 74], [899.3, 18, 148, 64], [1059.3, 20, 60, 60],
      [1125.3, 20, 60, 60], [776.4, 648, 280, 14], [1080.4, 564, 90, 90]]],
  [[1024,768,4,2,true],[867.8,1180,885,150,289.4],
    [[10, 8, 112, 88], [130, 6, 96, 92], [436, 6, 96, 92], [698, 14, 70, 74], [884, 18, 148, 64], [1044, 20, 60, 60], [1110, 20, 60, 60], [770, 801.4, 280, 14], [1074, 717.4, 90, 90]]],
];
const near = (n: number) => Math.round(n * 10) / 10;
const flat = ({ x, y, w, h }: Rect) => [x, y, w, h].map(near);

describe("a yard with five lanes", () => {
  for (const [[w, h, cards, tools, two], size, tray] of BEFORE) it(`is laid out at ${w} by ${h} just as it was`, () => {
    const l = makeLayout(w, h, cards, tools, two);
    expect([l.u * 1000, l.sw, l.sh, l.fx, l.fy].map(near)).toEqual(size);
    expect([l.corn, l.cards[0], l.cards[cards - 1], l.shoo, l.early, l.speed, l.pause, l.meter, l.gold].map(flat)).toEqual(tray);
    expect(l).toMatchObject({ rows: ROWS, cell: 100, bar: 104 });
    expect([l.gate, l.signs]).toEqual([undefined, undefined]);
    expect(signsOf(l)).toEqual({ signs: l, z: 1 });
  });
});

const apart = (a: Rect, b: Rect) => a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01;
const onStage = (l: Layout, r: Rect) => r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= l.sw + 0.01 && r.y + r.h <= l.sh + 0.01;

describe("a yard with six", () => {
  for (const [w, h, tools] of [[844, 390, 1], [844, 390, 0], [667, 375, 1], [568, 320, 2], [800, 360, 1], [1024, 768, 1], [1366, 768, 1], [1920, 1080, 0]]) {
    it(`fits at ${w} by ${h} with ${tools} tools, with squares and a gate a finger can hit`, () => {
      const l = makeLayout(w, h, 6, tools, false, ROWS + 1);
      const five = makeLayout(w, h, 6, tools);
      expect(l.rows).toBe(ROWS + 1);
      expect(l.fx).toBeGreaterThan(0);
      expect(l.fx + COLS * 100).toBeLessThan(l.sw);
      expect(l.fy + l.rows * 100).toBeLessThanOrEqual(l.sh + 0.01);
      expect(100 * l.u).toBeGreaterThanOrEqual(40);
      expect(l.u).toBeLessThanOrEqual(five.u + 1e-9);
      expect(l.gate!.w * l.u).toBeGreaterThanOrEqual(40);
      expect(l.gate!.h * l.u).toBeGreaterThanOrEqual(40);
      expect(onStage(l, l.gate!)).toBe(true);
      // It begins past the last square of the paddock, and nothing else that can be tapped is on it.
      expect(l.gate!.x).toBeGreaterThanOrEqual(l.fx + COLS * 100);
      for (const r of [l.gold, l.meter, l.early, l.pause]) expect(apart(r, l.gate!)).toBe(true);
    });

    it(`keeps its tray and signs as big as ever at ${w} by ${h} with ${tools} tools`, () => {
      const l = makeLayout(w, h, 6, tools, false, ROWS + 1);
      const five = makeLayout(w, h, 6, tools);
      for (const k of ["shoo", "early", "speed", "pause"] as const) {
        expect(l[k].h * l.u).toBeCloseTo(five[k].h * five.u, 3);
        expect(l[k].w * l.u).toBeCloseTo(five[k].w * five.u, 3);
      }
      expect(signsOf(l).signs.u).toBeCloseTo(five.u, 6);
      expect(signsOf(l).z).toBeCloseTo(five.u / l.u, 6);
    });
  }

  it("knows a tap in the paddock from one on the ground below five lanes", () => {
    const six = makeLayout(844, 390, 6, 0, false, ROWS + 1), five = makeLayout(844, 390, 6);
    const at = (l: Layout) => cellAt(l, l.fx + 250, l.fy + ROWS * 100 + 20);
    expect(at(six)).toEqual({ row: PADDOCK, col: 2 });
    expect(at(five)).toBe(null);
  });
});
