import { describe, expect, it } from "vitest";
import { FLOCK, HZ, POKE, SNAP_EVERY, birdAt, doPower, gild, isKeptDry, newGame, promote, whyNotPower, type Game } from "../index";
import { put, raider, run, ticks, yard } from "../testkit";

/** One promoted, one way or the other, with her power ready. */
function risen(g: Game, rank: 1 | 2, row = 2, col = 4) {
  const b = put(g, "brolly", row, col);
  g.corn = 5000;
  expect(promote(g, row, col, rank)).toBe(true);
  b.power = 0;
  return b;
}
const snaps = (g: Game, seconds: number) => {
  let n = 0;
  run(g, seconds, () => void (n += g.events.filter((e) => e.type === "brolly").length));
  return n;
};

describe("Brolly", () => {
  it("opens her umbrella in the face of whoever walks up, and back they go", () => {
    const g = yard();
    put(g, "brolly", 2, 4);
    const fox = raider(g, "badger", 2, 7);
    expect(ticks(g, 20 * HZ, () => g.events.some((e) => e.type === "brolly"))).toBe(true);
    const [at, hp] = [fox.x, fox.hp];
    expect(fox.maxHp - hp).toBe(POKE);
    run(g, 1);
    expect(fox.x).toBeGreaterThan(at + 0.3);
  });

  it("leaves alone what is over her head, in another lane or out of reach", () => {
    const g = yard();
    put(g, "brolly", 2, 4);
    raider(g, "badger", 1, 5, { daze: 1e6 });
    raider(g, "badger", 2, 7, { daze: 1e6 });
    raider(g, "hawk", 2, 5);
    expect(snaps(g, 4)).toBe(0);
  });

  it("does it again so many seconds later, and sooner once promoted for that", () => {
    const count = (rank: 0 | 1) => {
      const g = yard();
      const b = rank ? risen(g, 1) : put(g, "brolly", 2, 4);
      const r = raider(g, "badger", 2, 5.2, { hp: 1e7, daze: 1e7 });
      let times = 0;
      run(g, 60, () => {
        times += g.events.filter((e) => e.type === "brolly").length;
        Object.assign(r, { x: 5.2, push: 0, daze: 1e7 });
        b.hp = b.maxHp;
      });
      return times;
    };
    expect(count(0)).toBeCloseTo(60 / SNAP_EVERY, -1);
    expect(count(1)).toBeGreaterThan(count(0) * 1.4);
  });

  it("with the big umbrella, takes a quarter off bites for those round her and nobody else", () => {
    const bitten = (rank: 0 | 2, col: number) => {
      const g = yard();
      if (rank) risen(g, 2, 1, 4);
      const b = put(g, "tom", 2, col);
      raider(g, "fox", 2, col + 0.7);
      run(g, 5);
      return b.maxHp - b.hp;
    };
    expect(bitten(2, 5) / bitten(0, 5)).toBeCloseTo(0.75, 1);
    expect(bitten(2, 7)).toBe(bitten(0, 7));
  });

  it("gets everyone near her under for three seconds, when there is somebody about", () => {
    const g = yard();
    const b = risen(g, 1);
    const tom = put(g, "tom", 2, 5);
    expect(whyNotPower(g, b)).toBe("nobody");
    raider(g, "bruin", 2, 5.7, { shift: 1e6, roar: 1e6 });
    expect(doPower(g, 2, 4)).toBe(true);
    run(g, 2.8);
    expect(tom.hp).toBe(tom.maxHp);
    run(g, 6);
    expect(tom.hp).toBeLessThan(tom.maxHp);
  });

  it("with a golden cob washes everybody back, and the river down", () => {
    const g = yard({ flood: { lanes: [1], every: 9999, lasts: 9999 } });
    Object.assign(g.flood!, { under: [1], clock: 9999 * HZ });
    put(g, "brolly", 2, 1);
    const all = [0, 1, 4].map((row) => raider(g, "badger", row, 5));
    g.gold = 1;
    expect(gild(g, 2, 1)).toBe(true);
    run(g, 1);
    for (const r of all) expect([r.x > 6, r.hp < r.maxHp]).toEqual([true, true]);
    expect(g.flood!.under).toEqual([]);
  });

  it("keeps two squares dry each way with the golfing umbrella", () => {
    const g = newGame({ ...yard({ flood: { lanes: [2], every: 99, lasts: 9 } }).level }, 1, { upgrades: ["brolly"] });
    expect(isKeptDry(g, 2, 2)).toBe(false);
    put(g, "brolly", 2, 4);
    expect([isKeptDry(g, 2, 2), isKeptDry(g, 2, 1)]).toEqual([true, false]);
    expect(birdAt(g, 2, 4)!.maxHp).toBe(FLOCK.brolly.hp);
  });
});
