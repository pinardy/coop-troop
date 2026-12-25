import { describe, expect, it } from "vitest";
import { PADDOCK, ROWS } from "../game/core/grid";
import { beltLayout } from "./hud/belt";
import { makeLayout, type Rect } from "./layout";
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

  it("leaves five lanes as they were but for the flag", () => {
    const l = makeLayout(844, 390, 4, 2, true);
    expect(forPair(l)).toEqual({ ...l, look: { ...l.shoo, x: l.shoo.x + l.shoo.w + 8 } });
  });
});
