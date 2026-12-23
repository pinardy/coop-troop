import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, LEVELS, LONG_ID, botStep, longNight, makePlan, newGame, nightLabel, pickLoadout } from "../index";
import { playOut } from "../testkit";

describe("one long night", () => {
  it("is the ten nights as they are, one after another, with nothing to win on the way", () => {
    LEVELS.forEach((night, n) => {
      const level = longNight(n);
      expect(makePlan(level, 9)).toEqual(makePlan(night, 9));
      expect([level.id, level.leg, level.startCorn, level.boss]).toEqual([LONG_ID, n + 1, night.startCorn, night.boss]);
      expect([level.unlock, level.challenge]).toEqual([undefined, undefined]);
      expect(nightLabel(level)).toBe(`Long night ${n + 1}`);
    });
    expect(longNight(99).leg).toBe(LEVELS.length);
  });

  it("can be held from end to end by a sensible player with the whole flock", () => {
    const run = (seed: number) => LEVELS.findIndex((_, n) => {
      const level = longNight(n);
      const cards = pickLoadout(FLOCK_ORDER, level);
      return playOut(newGame(level, seed + n * 7919), (g) => botStep(g, cards, { promote: true })).status !== "won";
    });
    expect([1, 2].map(run)).toContain(-1);
  });
});
