import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, act, botStep, levelById, makeRaider, newGame, pickLoadout, place, step, type Game } from "../../game";
import { fits } from "./fits";
import { broughtUpToDate } from "./older";

// A night with a hedge at either end, kept with as much going on at both as there can be.

const level = levelById(113);
const cards = pickLoadout(FLOCK_ORDER, level);
const kept = (g: Game): Record<string, unknown> => JSON.parse(JSON.stringify(g));
const play = (g: Game, n: number) => { for (let i = 0; i < n && g.status === "playing"; i++) { if (g.tick % 6 === 0) botStep(g, cards); step(g); } };

/** An olive on its way over the roof, a badger on its way round, and Fern in the henhouse. */
function busy(): Game {
  const g = newGame(level, 7919);
  g.corn = 5000;
  play(g, 100 * HZ);
  Object.assign(g, { wave: 5, queue: [] });
  step(g);
  g.birds.length = 0;
  g.recharge.olive = 0;
  place(g, "olive", 2, 1);
  const r = makeRaider(g, "badger", 11, 4);
  r.hp = r.maxHp / 2 - 1;
  g.raiders = [r, makeRaider(g, "fox", 12, 3)];
  for (let i = 0; i < 4 * HZ && !g.shots.some((s) => s.over); i++) step(g);
  act(g, { k: "dog", row: 12 });
  for (let i = 0; i < HZ && g.dog!.x >= -1; i++) step(g);
  return g;
}

describe("a kept night with two ends", () => {
  it("goes on just as it was, with somebody half way between them", () => {
    const g = busy();
    expect([g.raiders[0].round, g.dog!.x < -1, g.shots.some((s) => s.over), g.ends]).toEqual(["going", true, true, { round: true }]);
    const back = kept(g);
    expect(fits(back, level)).toBe(true);
    expect(fits(broughtUpToDate(back, level), level)).toBe(true);
    const h = { ...back, level: g.level } as unknown as Game;
    play(g, 60 * HZ);
    play(h, 60 * HZ);
    expect(kept(h)).toEqual(kept(g));
    expect(fits(kept(g), level)).toBe(true);
  });

  it("is refused when it has been spoilt, and never by falling over", () => {
    const spoil: ((x: any) => void)[] = [
      (x) => delete x.ends, (x) => (x.ends = []), (x) => (x.ends = { round: 3 }), (x) => (x.ends.round = false), (x) => (x.raiders[0].round = "lost"), (x) => (x.raiders[1].round = "been"),
      (x) => (x.raiders[0].row = 7), (x) => (x.raiders[0].row = 15), (x) => (x.birds[0].row = 5), (x) => (x.birds[0].col = 5), (x) => (x.shots[0].over = "yes"),
      (x) => (x.bales.length = 5), (x) => (x.dog.row = 8), (x) => (x.dog.x = -2), (x) => (x.queue = [{ at: 0, kind: "fox", row: 9 }]),
    ];
    for (const [i, f] of spoil.entries()) {
      const x = kept(busy());
      f(x);
      expect([i, fits(x, level)]).toEqual([i, false]);
    }
  });

  it("is no other night's, and no other night is one", () => {
    expect(fits(kept(busy()), levelById(20))).toBe(false);
    const g = kept(newGame(levelById(20), 1));
    expect(fits(g, levelById(20))).toBe(true);
    expect(fits(g, level)).toBe(false);
    expect(fits({ ...g, ends: { round: false } }, levelById(20))).toBe(false);
  });
});
