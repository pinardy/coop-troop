import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, LEVELS, LONG_ID, botStep, longNight, makePlan, newGame, nightLabel, pickLoadout } from "../index";
import { playOut } from "../testkit";

describe("one long night", () => {
  // What some of them asked before they were made harder.
  const was = [150, 100, 100, 100, 125, 150, 175, 225, 250, 275].map((startCorn, n) => ({ startCorn, to: [3.2, 5.5, 7, 9, 14, 12, 11, 22, 12.5, 24][n] }));

  it("is the ten nights as they were when it began, one after another, with nothing to win on the way", () => {
    LEVELS.forEach((now, n) => {
      const level = longNight(n), night = { ...now, ...was[n] };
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
