import { describe, expect, it } from "vitest";
import { makeLayout } from "./layout";

describe("the tray with a seventh card", () => {
  for (const [w, h] of [[844, 390], [800, 360], [1280, 800], [1024, 768], [667, 375]]) it(`fits ${w} by ${h}`, () => {
    const six = makeLayout(w, h, 6), l = makeLayout(w, h, 7);
    expect(six.cards.every((c) => c.w === 96)).toBe(true);
    expect(l.cards).toHaveLength(7);
    l.cards.forEach((c, i) => i && expect(c.x).toBeGreaterThanOrEqual(l.cards[i - 1].x + l.cards[i - 1].w));
    expect(l.shoo.x).toBeGreaterThanOrEqual(l.cards[6].x + l.cards[6].w);
    expect(l.shoo.x + l.shoo.w).toBeLessThanOrEqual(l.early.x);
  });
});
