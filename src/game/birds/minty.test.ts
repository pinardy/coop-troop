import { describe, expect, it } from "vitest";
import {
  DEALT, FLOCK, FLOCK_ORDER, HZ, LEVELS, POUR_EVERY, SIP, doPower, isSipping, levelById, modsFor, newGame, pickLoadout, step, whyNotPower, type Game,
} from "../index";
import { put, raider, run, yard } from "../testkit";

/** Glasses poured over so many seconds. */
const pours = (g: Game, seconds: number) => {
  let n = 0;
  run(g, seconds, () => void (n += g.events.filter((e) => e.type === "pour").length));
  return n;
};

describe("Minty", () => {
  it("is last of the flock, and is never dealt to anybody", () => {
    expect(FLOCK_ORDER[FLOCK_ORDER.length - 1]).toBe("minty");
    expect(DEALT).not.toContain("minty");
    expect(FLOCK.minty.cost).toBe(75);
  });

  it("stops each raider in her lane for a glass, once", () => {
    const g = yard({});
    put(g, "minty", 2, 3);
    const r = raider(g, "badger", 2, 6), other = raider(g, "fox", 1, 6.4);
    expect(pours(g, 2)).toBe(1);
    expect([isSipping(r), other.sip]).toEqual([true, undefined]);
    const at = r.x;
    run(g, SIP - 2.5);
    expect(r.x).toBe(at);
    expect(pours(g, 8)).toBe(0);
    expect([isSipping(r), r.x < at]).toEqual([false, true]);
  });

  it("sees to the nearest first, one at a time", () => {
    const g = yard({});
    put(g, "minty", 2, 2);
    const [near, far] = [raider(g, "bucket", 2, 4.2), raider(g, "bucket", 2, 4.9)];
    run(g, 1.5);
    expect([near.sip === undefined, far.sip === undefined]).toEqual([false, true]);
    run(g, POUR_EVERY + 1);
    expect(far.sip).toBeDefined();
  });

  it("has nothing for a boss, a hawk or a mole that is still under", () => {
    for (const [kind, over] of [["tusker", {}], ["hawk", { flying: true }], ["mole", { under: true }], ["magpie", {}]] as const) {
      const g = yard({});
      put(g, "minty", 2, 3);
      const r = raider(g, kind, 2, 5.4, over);
      run(g, 1.2);
      expect(r.sip, kind).toBeUndefined();
    }
  });

  it("reaches further with a bigger jug, is quicker with spare glasses, and has two ways to be promoted", () => {
    const g = yard({});
    const with1 = newGame(LEVELS[7], 1, { upgrades: ["minty"] });
    expect(modsFor(with1, "minty").reach).toBe(modsFor(g, "minty").reach + 1);
    expect(modsFor(g, "minty", { rank: 1 }).pace).toBeLessThan(1);
    // Pips and all: it takes something off whoever drinks it.
    const b = put(g, "minty", 2, 3);
    b.rank = 2;
    const r = raider(g, "badger", 2, 5);
    run(g, 1.5);
    expect(r.hp).toBeLessThan(r.maxHp);
  });

  it("gives three lanes a glass on the house, once she has been promoted", () => {
    const g = yard({});
    const b = put(g, "minty", 2, 3);
    b.rank = 1;
    const all = [1, 2, 3, 4].map((row) => raider(g, "badger", row, 8));
    b.power = 0;
    for (let i = 0; i < 60 * HZ && whyNotPower(g, b); i++) step(g);
    expect(whyNotPower(g, b)).toBe("");
    for (const r of all) Object.assign(r, { x: 7, hp: r.maxHp, sip: undefined, daze: 0 });
    g.raiders = all;
    expect(doPower(g, b.row, b.col)).toBe(true);
    expect(all.map(isSipping)).toEqual([true, true, true, false]);
  });

  it("is taken where it is hot, and is somebody the stand-in player can use anywhere", () => {
    expect(pickLoadout(FLOCK_ORDER, levelById(28))).toContain("minty");
    expect(pickLoadout(FLOCK_ORDER, levelById(8))).not.toContain("minty");
  });
});
