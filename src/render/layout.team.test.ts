import { ROWS } from "../game/core/grid";
import { CELL, makeLayout } from "./layout";
import { describe, expect, it } from "vitest";

describe("the plate at the foot of a yard for two", () => {
  for (const [w, h] of [
    [844, 390], [800, 360], [667, 375], [844, 330], [1024, 768], [1280, 800], [1920, 1080],
  ]) it(`is as big as a thumb wants at ${w} by ${h}, and clear of the grass and the bar`, () => {
    const l = makeLayout(w, h, 4, 2, true), one = makeLayout(w, h, 4, 2);
    const { x, y, w: wide, h: tall } = l.give!;
    expect(tall * l.u).toBeGreaterThanOrEqual(40);
    expect(wide * l.u).toBeGreaterThanOrEqual(70);
    expect(y).toBeGreaterThanOrEqual(l.fy + ROWS * CELL - 0.001);
    expect(y + tall).toBeLessThanOrEqual(l.sh + 0.001);
    expect(x + wide).toBeLessThan(l.meter.x - 4);
    // The room for it comes off a yard that had none, and not much.
    expect(l.u / one.u).toBeGreaterThan(0.91);
    expect(one.give).toBeUndefined();
  });
});
