import { describe, expect, it } from "vitest";
import { LOOK_MS, Looks, lookRect } from "./ping";
import { inRect, makeLayout } from "../layout";

const at = (who: 0 | 1, t: number, row = 2) => ({ who, name: "Pin", row, col: 4, at: t });

describe("flags for the other player", () => {
  it("come down by themselves, and a second takes the place of the first", () => {
    const l = new Looks(0);
    expect(l.add(at(0, 0, 1))).toBe(true);
    expect(l.add(at(0, 1000, 3))).toBe(true);
    expect(l.live(1100).map((x) => x.row)).toEqual([3]);
    expect(l.add(at(1, 1200, 0))).toBe(true);
    expect(l.live(1300)).toHaveLength(2);
    expect(l.live(1000 + LOOK_MS).map((x) => x.who)).toEqual([1]);
    expect(l.live(1200 + LOOK_MS)).toEqual([]);
  });

  it("cannot be planted without end, by this player or by the other", () => {
    const l = new Looks(0);
    const planted = (who: 0 | 1) => {
      let n = 0;
      for (let t = 0; t < 60_000; t += 50) if (l.add(at(who, t))) n++;
      return n;
    };
    expect(planted(0)).toBeLessThanOrEqual(24);
    expect(planted(1)).toBeLessThanOrEqual(48);
    expect(planted(0)).toBe(0);
  });

  it("have a button clear of everything else in the tray, on any shape of screen", () => {
    for (const [w, h] of [[844, 390], [667, 375], [932, 430], [1024, 768], [1600, 900], [640, 492]]) {
      for (const cards of [1, 4]) {
        const l = makeLayout(w, h, cards);
        const r = lookRect(l);
        expect(r.x + r.w).toBeLessThan(l.early.x - 6);
        for (const o of [l.shoo, l.early, l.speed, l.pause, ...l.cards]) expect(inRect(o, r.x + r.w / 2, r.y + r.h / 2, 6)).toBe(false);
        expect(r.x).toBeGreaterThan(l.shoo.x + l.shoo.w + 4);
      }
    }
  });
});
