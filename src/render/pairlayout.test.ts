import { describe, expect, it } from "vitest";
import { ACROSS, PADDOCK, ROWS } from "../game/core/grid";
import { beltLayout } from "./hud/belt";
import { CELL, makeLayout, type Rect } from "./layout";
import { forPair } from "./pairlayout";

const SIZES = [[844, 390], [800, 360], [667, 375], [1024, 768], [1366, 768]] as const;
const past = (a: Rect, b: Rect) => a.x + a.w <= b.x + 0.01;

describe("the tray for two", () => {
  for (const [w, h] of SIZES) for (const tools of [0, 1, 2]) it(`has the flag and the plate in it over six lanes, at ${w} by ${h} with ${tools} tools`, () => {
    const l = forPair(makeLayout(w, h, 4, tools, true, PADDOCK + 1));
    const row = [l.corn, ...l.cards, ...(l.tools ?? []), l.shoo, l.look!, l.give!, l.early, l.speed];
    row.slice(1).forEach((r, i) => expect(past(row[i], r), `${i}`).toBe(true));
    for (const r of [l.look!, l.give!, ...l.cards]) {
      expect(r.w * l.u).toBeGreaterThanOrEqual(35);
      // At 800 by 360 Shoo is no taller, for one or for two.
      expect(r.h * l.u).toBeGreaterThanOrEqual(39.6);
    }
    expect(l.give!.w * l.u).toBeGreaterThanOrEqual(62);
    // Drawn where it is tapped.
    const z = l.signs!.u / l.u;
    for (const k of ["look", "give"] as const) expect(l.signs![k]!.x * z).toBeCloseTo(l[k]!.x);
    expect(l.rows).toBeGreaterThan(ROWS);
  });

  for (const [w, h] of SIZES) it(`has room for the flag beside a belt of six at ${w} by ${h}`, () => {
    const l = forPair(beltLayout(makeLayout(w, h, 0, 0, false), 6));
    expect([past(l.belt!, l.shoo), past(l.shoo, l.look!), past(l.look!, l.early), l.give]).toEqual([true, true, true, undefined]);
  });

  for (const [w, h] of SIZES) for (const tools of [0, 1, 2]) it(`has the flag and the way through the henhouse in it with an end each, and the plate at the foot, at ${w} by ${h} with ${tools} tools`, () => {
    const l = forPair(makeLayout(w, h, 4, tools, true, ACROSS + ROWS, true));
    const row = [l.corn, ...l.cards, ...(l.tools ?? []), l.shoo, l.look!, l.pass!, l.early, l.speed];
    row.slice(1).forEach((r, i) => expect(past(row[i], r), `${i}`).toBe(true));
    for (const r of [l.look!, l.pass!, l.give!, ...l.cards]) {
      expect(r.w * l.u).toBeGreaterThanOrEqual(35);
      expect(r.h * l.u).toBeGreaterThanOrEqual(39.6);
    }
    // Under the henhouse, off the grass and on the screen.
    expect(l.give!.y).toBeGreaterThanOrEqual(l.fy + ROWS * CELL - 0.01);
    expect(l.give!.y + l.give!.h).toBeLessThanOrEqual(l.sh + 0.01);
    expect(l.give!.x + l.give!.w / 2).toBeCloseTo(l.mid!);
    // Drawn where they are tapped, whichever end is asked.
    const z = l.signs!.u / l.u;
    for (const o of [l, l.far!, l.whole!]) for (const k of ["look", "pass", "give"] as const) expect([o[k]!.x, o.signs![k]!.x * z].map((x) => +x.toFixed(3))).toEqual([l[k]!.x, l[k]!.x].map((x) => +x.toFixed(3)));
  });

  it("leaves five lanes as they were but for the flag", () => {
    const l = makeLayout(844, 390, 4, 2, true);
    expect(forPair(l)).toEqual({ ...l, look: { ...l.shoo, x: l.shoo.x + l.shoo.w + 8 } });
  });
});
