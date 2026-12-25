import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, LEVELS, RAIDER_ORDER, makeRaider, newGame, type FlockId, type Game, type Level, type RaiderId } from "../../game";
import { cardAt, dealWith, doesWhat, raiderAt } from "./detail";
import { CELL, makeLayout, standY } from "../layout";
import type { Ui } from "../scene";

const QUIET: Level = { ...LEVELS[0], id: 99, sky: 0, lull: 99999 };
const l = makeLayout(844, 390, 6);
const send = (g: Game, kind: RaiderId, row: number, x: number) => {
  const r = makeRaider(g, kind, row, x);
  g.raiders.push(r);
  return r;
};

describe("what to do about a raider", () => {
  it("is one or two short lines for all of them, whoever is in hand", () => {
    const g = newGame(QUIET, 1);
    for (const kind of RAIDER_ORDER) for (const hand of [[], ["henrietta"], ["tom", "dot"], [...FLOCK_ORDER]] as FlockId[][]) {
      const lines = dealWith(send(g, kind, 0, 5), hand);
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.length).toBeLessThan(3);
      for (const s of lines) expect(s.length).toBeLessThan(62);
    }
  });

  it("speaks only of birds there are cards for", () => {
    const g = newGame(QUIET, 1);
    const bucket = send(g, "bucket", 0, 5);
    expect(dealWith(bucket, ["henrietta", "ziggy"]).join()).toContain("Ziggy");
    expect(dealWith(bucket, ["henrietta"]).join()).not.toMatch(/Ziggy|Tom/);
  });

  it("goes by how it is just now", () => {
    const g = newGame(QUIET, 1);
    const mole = send(g, "mole", 0, 5);
    expect(dealWith(mole, [])[0]).toContain("Nothing thrown");
    mole.under = false;
    expect(dealWith(mole, [])[0]).toContain("behind your throwers");
    const pie = Object.assign(send(g, "magpie", 0, 5), { fleeing: true, loot: 25 });
    expect(dealWith(pie, [])).toEqual(["It has your corn. Knock it down to get it back."]);
  });
});

describe("what a bird does", () => {
  it("counts her upgrade in", () => {
    expect(doesWhat(newGame(QUIET, 1), "goldie")).toBe("25 corn every 24 seconds.");
    expect(doesWhat(newGame(QUIET, 1, { upgrades: ["goldie"] }), "goldie")).toBe("25 corn every 19 seconds.");
    expect(doesWhat(newGame(QUIET, 1), "dolly")).toBe("Throws do half as much again to raiders staring at her.");
    expect(doesWhat(newGame({ ...QUIET, rush: true }, 1), "dolly")).toBe("Throws nothing.");
    expect(doesWhat(newGame(QUIET, 1), "pip")).toBe("Two eggs every 1.4 seconds, 20 each.");
  });
});

describe("what is under a tap", () => {
  it("finds a raider where it is drawn, and the nearer of two", () => {
    const g = newGame(QUIET, 1);
    const fox = send(g, "fox", 2, 5);
    const hawk = send(g, "hawk", 3, 5);
    const x = l.fx + 5 * CELL + 45;
    expect(raiderAt(g, l, x, standY(l, 2) - 20)).toBe(fox);
    // In the air it is well up from its shadow.
    expect(raiderAt(g, l, x, standY(l, 3) - 75)).toBe(hawk);
    expect(raiderAt(g, l, x, standY(l, 0))).toBeNull();
    expect(raiderAt(g, l, x + 260, standY(l, 2) - 20)).toBeNull();
  });

  it("does not give away who is in the fog", () => {
    const g = newGame({ ...QUIET, terrain: { fog: 6 } }, 1);
    send(g, "fox", 2, 7);
    expect(raiderAt(g, l, l.fx + 7 * CELL + 45, standY(l, 2) - 20)).toBeNull();
    g.clear[2] = 60;
    expect(raiderAt(g, l, l.fx + 7 * CELL + 45, standY(l, 2) - 20)).not.toBeNull();
  });

  it("finds the card, and none for an empty place", () => {
    const g = newGame(QUIET, 1);
    const ui = { flock: ["goldie", "tom"] } as unknown as Ui;
    const at = (i: number) => cardAt(g, l, ui, l.cards[i].x + 10, 50);
    expect(at(1)).toMatchObject({ key: "tom", bird: "tom" });
    expect(at(4)).toBeNull();
    expect(cardAt(g, l, ui, l.cards[1].x + 10, 300)).toBeNull();
  });
});
