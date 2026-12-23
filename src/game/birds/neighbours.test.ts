import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, LEVELS, PAIRINGS, boostsOn, givesTo, linkLine, linksAt, newGame, pairingsOf, place, promote, rolling, sec, shoo, undo, undoLeft, wheel, withNeighbours,
  type Bird, type Game,
} from "../index";
import { QUIET, put, raider, run, ticks, yard } from "../testkit";

/** Something to throw at that will not go down, at the far end of a lane and out of a crow's reach. */
const bag = (g: Game, row: number) => raider(g, "wolf", row, 9, { hp: 99999 });
/** Lets her do her thing once more, and says how long she then waits. */
const wait = (g: Game, b: Bird) => {
  expect(ticks(g, 40 * HZ, () => b.act === 0)).toBe(true);
  return b.cd;
};
/** What her next throws weigh: every shot of hers let go in the next three seconds. */
const weights = (g: Game, b: Bird) => {
  const seen = new Map<number, number>();
  g.shots = [];
  run(g, 3, () => g.shots.forEach((s) => s.from === b.id && !seen.has(s.id) && seen.set(s.id, s.dmg)));
  expect(seen.size).toBeGreaterThan(0);
  return [...new Set(seen.values())];
};
/** What the next bite takes off her. */
const bite = (g: Game, b: Bird) => {
  const before = b.hp;
  expect(ticks(g, 2 * HZ, () => b.hp < before)).toBe(true);
  return before - b.hp;
};
const names = (g: Game, b: Bird) => boostsOn(g, b).map((p) => p.name);
const PLAIN = sec(1.4);
const QUICK = sec(1.4 * 0.87);

describe("the pairings", () => {
  it("are each modest, and each a sentence", () => {
    for (const p of PAIRINGS) {
      for (const n of [p.mods.dmg ?? 1, 1 / (p.mods.pace ?? 1), 1 / (p.guard ?? 1)]) expect(n).toBeGreaterThanOrEqual(1), expect(n).toBeLessThanOrEqual(1.25);
      expect((p.mods.dmg ?? 1) * (p.mods.pace ?? 1) * (p.guard ?? 1)).not.toBe(1);
      expect(p.line).toMatch(/^[A-Z][^.]*\.$/);
    }
  });

  it("Rusty hurries the throwers above and below him, and nobody else", () => {
    const g = yard();
    const h = put(g, "henrietta", 2, 3);
    bag(g, 2);
    expect(wait(g, h)).toBe(PLAIN);
    const r = put(g, "rusty", 1, 3);
    expect(names(g, h)).toEqual(["Wake-up call"]);
    expect(wait(g, h)).toBe(QUICK);
    shoo(g, r.row, r.col);
    // In her lane, or a corner away, he is not next to her.
    for (const [row, col] of [[2, 2], [2, 4], [1, 2], [3, 4], [0, 3]]) {
      const o = put(g, "rusty", row, col);
      expect(names(g, h)).toEqual([]);
      expect(wait(g, h)).toBe(PLAIN);
      shoo(g, o.row, o.col);
    }
    put(g, "rusty", 3, 3);
    expect(wait(g, h)).toBe(QUICK);
    // Goldie throws nothing, so there is nothing of hers to hurry.
    expect(names(g, put(g, "goldie", 4, 3))).toEqual([]);
  });

  it("Tom shields the chickens above and below him, but not another Tom", () => {
    const g = yard();
    const h = put(g, "henrietta", 2, 4);
    raider(g, "fox", 2, 4.6, { hp: 99999 });
    expect(bite(g, h)).toBe(12);
    const tom = put(g, "tom", 1, 4);
    expect(names(g, h)).toEqual(["Under his wing"]);
    expect(bite(g, h)).toBe(10);
    const other = put(g, "tom", 0, 4);
    raider(g, "fox", 0, 4.6, { hp: 99999 });
    expect(names(g, other)).toEqual([]);
    expect(bite(g, other)).toBe(12);
    // The one behind him has him in front of her already.
    expect(names(g, put(g, "pip", 1, 3))).toEqual([]);
    shoo(g, tom.row, tom.col);
    expect(bite(g, h)).toBe(12);
  });

  it("Dot's lantern has the Goldie above or below her scratch sooner", () => {
    const lay = (dot?: [number, number]) => {
      const g = yard();
      const b = put(g, "goldie", 2, 0);
      if (dot) put(g, "dot", ...dot);
      return wait(g, b);
    };
    const alone = lay();
    expect(lay([1, 0]) / alone).toBeCloseTo(0.88, 2);
    expect(lay([3, 0]) / alone).toBeCloseTo(0.88, 2);
    expect(lay([2, 1])).toBe(alone);
    expect(lay([1, 1])).toBe(alone);
  });

  it("Pip hits harder behind Henrietta, with both eggs, and nowhere else", () => {
    const g = yard();
    const pip = put(g, "pip", 2, 2);
    bag(g, 2);
    expect(weights(g, pip)).toEqual([20]);
    const h = put(g, "henrietta", 2, 3);
    expect(names(g, pip)).toEqual(["Mother's eye"]);
    expect(weights(g, pip)).toEqual([24]);
    expect(weights(g, h)).toEqual([20]);
    shoo(g, 2, 3);
    for (const [row, col] of [[2, 1], [1, 2], [3, 2], [2, 4]]) {
      put(g, "henrietta", row, col);
      expect(weights(g, pip)).toEqual([20]);
      shoo(g, row, col);
    }
  });

  it("Ziggy and Duke, one above the other, both hit harder", () => {
    const g = yard();
    const z = put(g, "ziggy", 2, 3);
    bag(g, 2);
    bag(g, 3);
    expect(weights(g, z)).toEqual([18]);
    const d = put(g, "duke", 3, 3);
    expect(weights(g, z)[0]).toBeCloseTo(18 * 1.15);
    run(g, 2);
    expect(weights(g, d)[0]).toBeCloseTo(70 * 1.15);
    shoo(g, 2, 3);
    run(g, 2);
    expect(weights(g, d)).toEqual([70]);
    // In the same lane they only get in each other's way.
    const front = put(g, "ziggy", 3, 4);
    expect(names(g, front)).toEqual([]);
    expect(names(g, d)).toEqual([]);
  });

  it("two of the same count once, and two different ones both count", () => {
    const g = yard();
    const pip = put(g, "pip", 2, 2);
    bag(g, 2);
    put(g, "rusty", 1, 2);
    put(g, "rusty", 3, 2);
    expect(names(g, pip)).toEqual(["Wake-up call"]);
    expect(wait(g, pip)).toBe(QUICK);
    put(g, "henrietta", 2, 3);
    expect(names(g, pip).sort()).toEqual(["Mother's eye", "Wake-up call"]);
    expect(wait(g, pip)).toBe(QUICK);
    expect(weights(g, pip)).toEqual([24]);
  });

  it("come on top of an upgrade and a promotion", () => {
    const g = newGame({ ...QUIET }, 1, { upgrades: ["henrietta"] });
    const h = put(g, "henrietta", 2, 3);
    put(g, "rusty", 1, 3);
    bag(g, 2);
    expect(wait(g, h)).toBe(sec(1.4 * 0.8 * 0.87));
    expect(promote(g, 2, 3, 1)).toBe(true);
    wait(g, h);
    expect(wait(g, h)).toBe(sec(1.4 * 0.8 * 0.59 * 0.87));
    expect(withNeighbours(g, h).pace).toBeCloseTo(0.8 * 0.59 * 0.87);
    // And his own promotion does not take it away.
    expect(promote(g, 1, 3, 2)).toBe(true);
    expect(names(g, h)).toEqual(["Wake-up call"]);
    const heavy = put(g, "henrietta", 0, 3);
    promote(g, 0, 3, 2);
    bag(g, 0);
    expect(weights(g, heavy)[0]).toBeCloseTo(20 * 1.4);
  });
});

describe("when the yard changes", () => {
  it("a neighbour shooed or eaten takes it with her", () => {
    const g = yard();
    const h = put(g, "henrietta", 2, 3);
    bag(g, 2);
    const r = put(g, "rusty", 1, 3);
    expect(wait(g, h)).toBe(QUICK);
    expect(shoo(g, 1, 3)).toBe(true);
    expect(wait(g, h)).toBe(PLAIN);
    const again = put(g, "rusty", 3, 3);
    expect(wait(g, h)).toBe(QUICK);
    again.hp = 0;
    expect(names(g, h)).toEqual([]);
    expect(wait(g, h)).toBe(PLAIN);
    expect(g.birds).not.toContain(again);
    expect(g.birds).not.toContain(r);
  });

  it("the one who gets it can go, and the next to stand there gets it", () => {
    const g = yard();
    put(g, "rusty", 1, 3);
    bag(g, 2);
    put(g, "henrietta", 2, 3);
    shoo(g, 2, 3);
    expect(names(g, put(g, "tom", 2, 3))).toEqual([]);
    shoo(g, 2, 3);
    const z = put(g, "ziggy", 2, 3);
    expect(wait(g, z)).toBe(sec(1.45 * 0.87));
  });

  it("a neighbour taken back gives nothing, and one whose help was used cannot be taken back", () => {
    const g = yard();
    const h = put(g, "henrietta", 2, 3);
    expect(place(g, "rusty", 1, 3)).toBe(true);
    run(g, 1);
    // Nobody to throw at, so nothing has come of it yet.
    expect(undoLeft(g)).toBeGreaterThan(0);
    expect(undo(g)).toBe(true);
    expect(names(g, h)).toEqual([]);
    bag(g, 2);
    expect(wait(g, h)).toBe(PLAIN);
    g.recharge.rusty = 0;
    expect(place(g, "rusty", 1, 3)).toBe(true);
    expect(wait(g, h)).toBe(QUICK);
    expect(undoLeft(g)).toBe(0);
  });

  it("a Tom put down beside her is there to stay once she is bitten, and not before", () => {
    const g = yard();
    const h = put(g, "henrietta", 2, 4);
    bag(g, 2);
    expect(place(g, "tom", 3, 4)).toBe(true);
    // Her throwing owes him nothing.
    wait(g, h);
    expect(undoLeft(g)).toBeGreaterThan(0);
    raider(g, "fox", 2, 4.6, { hp: 99999 });
    expect(bite(g, h)).toBe(10);
    expect(undoLeft(g)).toBe(0);
  });

  it("the barrow brings it to a lane and takes it away, and gives nothing on the way past", () => {
    const g = yard({ terrain: { barrow: 3 } });
    expect(place(g, "henrietta", 2, 3)).toBe(true);
    const far = put(g, "pip", 0, 2);
    const mid = put(g, "pip", 1, 2);
    bag(g, 0);
    expect(names(g, far)).toEqual([]);
    expect(weights(g, far)).toEqual([20]);
    expect(wheel(g, 0)).toBe(true);
    ticks(g, 1);
    expect(rolling(g)).toBe(true);
    // Through the lane between, nobody gets anything.
    ticks(g, 10 * HZ, () => {
      if (!rolling(g)) return true;
      expect(names(g, mid)).toEqual([]);
      expect(names(g, far)).toEqual([]);
    });
    expect(g.barrow!.row).toBe(0);
    expect(names(g, far)).toEqual(["Mother's eye"]);
    expect(names(g, mid)).toEqual([]);
    run(g, 1);
    expect(weights(g, far)).toEqual([24]);
    expect(wheel(g, 1)).toBe(true);
    ticks(g, 10 * HZ, () => rolling(g));
    expect(names(g, far)).toEqual([]);
    ticks(g, 10 * HZ, () => !rolling(g));
    expect(names(g, mid)).toEqual(["Mother's eye"]);
    run(g, 1);
    expect(weights(g, far)).toEqual([20]);
  });

  it("is the same on two devices", () => {
    const play = () => {
      const g = newGame(LEVELS[8], 5);
      g.corn = 5000;
      const all = [...FLOCK_ORDER];
      for (let i = 0; i < 40 * HZ; i++) {
        if (i % 30 === 0) {
          const k = all[(i / 30) % all.length];
          g.recharge[k] = 0;
          place(g, k, (i / 30) % 5, 1 + ((i / 30) % 4));
        }
        ticks(g, 1);
      }
      return JSON.stringify({ ...g, events: [] });
    };
    expect(play()).toBe(play());
  });
});

describe("what the player is shown", () => {
  it("the squares a bird in hand would pair on, and with whom", () => {
    const g = yard();
    put(g, "rusty", 2, 3);
    put(g, "tom", 0, 3);
    expect(linksAt(g, "henrietta", 1, 3).map((l) => [l.row, l.col, l.pairing.name, l.gives])).toEqual([
      [2, 3, "Wake-up call", false],
      [0, 3, "Under his wing", false],
    ]);
    expect(linksAt(g, "henrietta", 1, 4)).toEqual([]);
    expect(linksAt(g, "tom", 3, 3).map((l) => [l.row, l.col, l.gives, l.other])).toEqual([[2, 3, true, "rusty"]]);
    expect(linkLine(g, "henrietta", 3, 3)).toBe("Henrietta throws 15% faster here, beside Rusty.");
    expect(linkLine(g, "tom", 3, 3)).toBe("Rusty takes 20% less from bites with Tom here.");
    expect(linkLine(g, "goldie", 4, 0)).toBe("");
    put(g, "henrietta", 4, 5);
    expect(linkLine(g, "pip", 4, 4)).toBe("Pip hits 20% harder here, behind Henrietta.");
    expect(linkLine(g, "pip", 4, 6)).toBe("");
  });

  it("the shape of what each gives", () => {
    expect(givesTo("rusty", 2, 3)).toEqual([[1, 3], [3, 3]]);
    expect(givesTo("henrietta", 2, 3)).toEqual([[2, 2]]);
    expect(givesTo("goldie", 2, 3)).toEqual([]);
  });

  it("each bird's pairings for her page, once each", () => {
    expect(pairingsOf("ziggy").map((p) => p.name)).toEqual(["Wake-up call", "Showing off"]);
    expect(pairingsOf("duke").map((p) => p.name)).toEqual(["Wake-up call", "Showing off"]);
    expect(pairingsOf("tom").map((p) => p.name)).toEqual(["Under his wing"]);
    expect(pairingsOf("goldie").map((p) => p.name)).toEqual(["By lantern light"]);
    expect(pairingsOf("pepper")).toEqual([]);
  });
});
