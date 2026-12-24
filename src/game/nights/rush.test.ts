import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, RAIDERS, ROUNDS, RUSH, RUSH_ID, botStep, clockWords, levelById, makePlan, newGame, pickLoadout, roundsDown, rushTime, sec, step,
  takesHandicaps, hasDifficulty, type Game,
} from "../index";
import { playOut, run, ticks } from "../testkit";

/** Sees off whoever is in the yard. */
const clear = (g: Game) => g.raiders.forEach((r) => (r.hp = 0));
const begin = (over = {}) => {
  const g = newGame({ ...RUSH, ...over }, 5);
  ticks(g, sec(RUSH.lull) + 5, () => g.wave === 1);
  return g;
};

describe("a boss rush", () => {
  it("brings the same raiders at the same times whatever the seed, down lanes that change", () => {
    expect(levelById(RUSH_ID)).toBe(RUSH);
    const plan = (seed: number) => makePlan(RUSH, seed);
    const who = (seed: number) => plan(seed).map((w) => w.spawns.map((s) => s.kind).sort());
    expect(plan(1)).toEqual(plan(1));
    expect(who(1)).toEqual(who(2));
    expect(JSON.stringify(plan(1))).not.toBe(JSON.stringify(plan(2)));
    ROUNDS.forEach((round, i) => {
      const { spawns } = plan(3)[i];
      const bosses = spawns.filter((s) => round.bosses.includes(s.kind));
      expect(bosses.map((s) => s.kind)).toEqual(round.bosses);
      expect(new Set(bosses.map((s) => s.row)).size).toBe(bosses.length);
      expect(spawns.length).toBe(round.bosses.length + Object.values(round.crowd).reduce((a, b) => a + b, 0));
      expect(spawns.every((s) => RAIDERS[s.kind] && s.at < sec(30))).toBe(true);
    });
  });

  it("starts the clock with the first round, and not before", () => {
    const g = newGame(RUSH, 5);
    run(g, RUSH.lull - 1);
    expect([g.wave, rushTime(g)]).toEqual([0, 0]);
    ticks(g, sec(2), () => g.wave === 1);
    run(g, 10);
    expect(rushTime(g)).toBeGreaterThanOrEqual(10 * HZ - 1);
    expect(rushTime(g)).toBeLessThanOrEqual(10 * HZ);
  });

  it("sends the next round once the last has been seen off", () => {
    const g = begin();
    while (g.queue.length) step(g);
    expect([g.wave, roundsDown(g)]).toEqual([1, 0]);
    clear(g);
    ticks(g, 4);
    expect([g.wave, roundsDown(g)]).toEqual([2, 1]);
  });

  it("sends it after a time even so, and then neither counts until both are gone", () => {
    const g = begin();
    ticks(g, sec(RUSH.gap) + 5, () => {
      for (const r of g.raiders) r.x = 6;
      return g.wave === 2;
    });
    expect([g.wave, roundsDown(g)]).toEqual([2, 0]);
    expect(rushTime(g)).toBeGreaterThan(sec(RUSH.gap - 1));
  });

  it("is won with the last of them, and the clock stops there", () => {
    const g = begin();
    playOut(g, clear);
    expect([g.status, roundsDown(g)]).toEqual(["won", ROUNDS.length]);
    const t = rushTime(g);
    ticks(g, 100);
    step(g);
    expect(rushTime(g)).toBe(t);
  });

  it("has no difficulty and takes no handicaps", () => expect([hasDifficulty(RUSH), takesHandicaps(RUSH)]).toEqual([false, false]));

  it("can be won or lost by a sensible player with the whole flock, and is lost by doing nothing", () => {
    const cards = pickLoadout(FLOCK_ORDER, RUSH);
    const out = Array.from({ length: 16 }, (_, i) => playOut(newGame(RUSH, (i + 1) * 7919), (g) => botStep(g, cards)));
    const won = out.filter((g) => g.status === "won");
    console.log(`boss rush: won ${won.length}/16, times ${won.map((g) => clockWords(rushTime(g))).join(" ")}, rounds ${out.map(roundsDown).join("")}`);
    expect(won.length).toBeGreaterThanOrEqual(4);
    expect(won.length).toBeLessThanOrEqual(13);
    expect(playOut(newGame(RUSH, 9)).status).toBe("lost");
  });
});

it("says a time without ever rounding it up", () => {
  expect(clockWords(0)).toBe("0:00");
  expect(clockWords(187 * HZ + 59)).toBe("3:07");
  expect(clockWords(187 * HZ + 59, true)).toBe("3:07.9");
  expect(clockWords(600 * HZ, true)).toBe("10:00.0");
});
