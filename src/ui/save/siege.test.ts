import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, act, botStep, levelById, newGame, pickLoadout, place, step, type Game, type Level } from "../../game";
import { fits } from "./fits";

// A night with dens, kept with somebody half way up a lane.

const level = levelById(111);
const cards = pickLoadout(FLOCK_ORDER, level);
const kept = (g: Game): Record<string, unknown> => JSON.parse(JSON.stringify(g));
const play = (g: Game, n: number) => { for (let i = 0; i < n && g.status === "playing"; i++) { botStep(g, cards); step(g); } };
/** One with a Tom on his way out. */
function halfWay(): Game {
  const g = newGame(level, 7919);
  g.corn = 500;
  place(g, "tom", 2, 3);
  act(g, { k: "sally", id: g.birds[0].id });
  for (let i = 0; i < 4 * HZ; i++) step(g);
  return g;
}

describe("a kept night with dens", () => {
  it("goes on just as it was, with a chicken half way up a lane", () => {
    const g = halfWay();
    expect(g.siege!.out[0].bird.col).toBeGreaterThan(3.5);
    const back = kept(g);
    expect(fits(back, level)).toBe(true);
    const h = { ...back, level: g.level } as unknown as Game;
    play(g, 90 * HZ);
    play(h, 90 * HZ);
    expect(kept(h)).toEqual(kept(g));
    // And later on, when there have been more waves than the night began with a plan for.
    g.wave = g.plan.length - 1;
    step(g);
    expect(g.plan.length).toBeGreaterThan(newGame(level, 1).plan.length);
    expect(fits(kept(g), level)).toBe(true);
  });

  it("is refused when it has been spoilt, and never by falling over", () => {
    const spoil: ((s: any, x: any) => void)[] = [
      (_, x) => delete x.siege, (_, x) => (x.siege = []), (s) => (s.dens = []), (s) => (s.dens[0].row = 4), (s) => (s.dens[1].hp = 1e9), (s) => (s.dens[1].hp = null),
      (s) => (s.dens[0] = null), (s) => (s.out[0].bird = null), (s) => (s.out[0].bird.kind = "yeti"), (s) => (s.out[0].bird.col = 99), (s) => (s.out[0].bird.col = 1),
      (s) => (s.out[0].from = 2.5), (s) => (s.out[0].doing = "lost"), (s) => (s.out[0].bird.row = 9), (s) => (s.out = Array(4).fill(s.out[0])), (s) => (s.tired = ["x"]),
      (s) => (s.seed = 1e99), (s) => (s.trips = -1), (_, x) => (x.plan.length = 3), (_, x) => (x.wave = 500),
    ];
    for (const [i, f] of spoil.entries()) {
      const x = kept(halfWay());
      f(x.siege, x);
      expect([i, fits(x, level)]).toEqual([i, false]);
    }
  });

  it("has no dens in it on any other night, and other nights go by the plan they had", () => {
    const other: Level = levelById(104);
    const x = kept(newGame(other, 1));
    expect(fits(x, other)).toBe(true);
    expect(fits({ ...x, siege: kept(halfWay()).siege }, other)).toBe(false);
    expect(fits({ ...x, plan: [...(x.plan as unknown[]), (x.plan as unknown[])[0]] }, other)).toBe(false);
  });
});
