import { describe, expect, it } from "vitest";
import {
  DEALT, FLOCK, FLOCK_ORDER, GOLDIE_EVERY, HZ, LEVELS, SHELLY_DIG, THROWS, UPGRADES, UPGRADE_COST, costOf, dailyLevel, fitUpgrades, hpOf, modsFor, newGame,
  place, rechargeOf, type FlockId,
} from "../index";
import { QUIET, raider, run } from "../testkit";
import { buyBoth, buyUpgrade, canUpgrade, canUpgradeAny, earned, flockOf, readSave, returnUpgrade, toSpend } from "../../ui/save/save";

const yard = (...upgrades: FlockId[]) => newGame(QUIET, 1, { upgrades });

/** The mean seconds between a bird's goes, with something always in front of her that will not go away. */
function paceOf(kind: FlockId, ...upgrades: FlockId[]) {
  const g = yard(...upgrades);
  place(g, kind, 2, 1);
  const wall = raider(g, "badger", 2, 6, { hp: 1e9, maxHp: 1e9 });
  const at: number[] = [];
  run(g, kind === "goldie" ? 400 : 40, () => {
    wall.x = 6;
    if (g.events.some((e) => e.type === (kind === "goldie" ? "lay" : "throw"))) at.push(g.tick);
  });
  return (at[at.length - 1] - at[0]) / (at.length - 1) / HZ;
}

/** What one hit of hers takes off a raider, and off the one behind it. */
function hitOf(kind: FlockId, ...upgrades: FlockId[]) {
  const g = yard(...upgrades);
  place(g, kind, 2, 1);
  const [a, b] = [raider(g, "badger", 2, 5), raider(g, "badger", 2, 6.4)];
  const thrown = () => g.shots.length > 0;
  run(g, 1, () => {
    if (thrown()) g.birds.length = 0;
  });
  run(g, 3);
  return [800 - a.hp, 800 - b.hp];
}

describe("what there is to spend", () => {
  const save = readSave({ stars: { 1: 3, 2: 2, 3: 3, 101: 2 }, feats: { 1: true, 2: true, 5: true } });

  it("is one for each star and each challenge met, on every kind of night", () => {
    expect(earned(save)).toBe(3 + 2 + 3 + 2 + 2);
    expect(toSpend(save)).toBe(12);
    expect(toSpend(readSave({}))).toBe(0);
  });

  it("falls by the price of an upgrade, and all of it comes back", () => {
    const bought = buyUpgrade(save, "henrietta");
    expect(bought.upgrades).toEqual(["henrietta"]);
    expect(toSpend(bought)).toBe(12 - UPGRADE_COST);
    expect(returnUpgrade(bought, "henrietta")).toEqual(save);
  });

  it("buys nothing twice, nothing for a bird who has not joined, and nothing on tick", () => {
    const bought = buyUpgrade(save, "henrietta");
    expect(buyUpgrade(bought, "henrietta")).toBe(bought);
    expect(flockOf(save)).not.toContain("duke");
    expect(buyUpgrade(save, "duke")).toBe(save);
    const poor = readSave({ stars: { 1: 2 } });
    expect(canUpgrade(poor, "goldie")).toBe(false);
    expect(buyUpgrade(poor, "goldie")).toBe(poor);
    expect(canUpgradeAny(poor)).toBe(false);
    expect(canUpgradeAny(readSave({ stars: { 1: 3 } }))).toBe(true);
    expect(returnUpgrade(poor, "tom")).toBe(poor);
  });

  it("is enough in the end for one each for the whole flock, and then for both for some of them, until there is nothing to offer", () => {
    const all = Object.fromEntries([...LEVELS.map((l) => l.id), 101, 102].map((id) => [id, 3]));
    let s = readSave({ stars: all, feats: Object.fromEntries(LEVELS.map((l) => [l.id, true])) });
    const flock = flockOf(s);
    expect(flock.length).toBeGreaterThanOrEqual(DEALT.length);
    for (const k of flock) s = buyUpgrade(s, k);
    expect(s.upgrades).toHaveLength(flock.length);
    expect(toSpend(s)).toBeGreaterThanOrEqual(0);
    expect(canUpgradeAny(s)).toBe(true);
    for (const k of flock) s = buyBoth(s, k);
    expect(s.both.length).toBeLessThan(flock.length);
    expect(canUpgradeAny(s)).toBe(false);
  });
});

describe("saves", () => {
  it("lose the last upgrades bought when there are more than were earned", () => {
    const s = readSave({ stars: { 1: 3, 2: 3 }, upgrades: ["shelly", "goldie", "tom"] });
    expect(s.upgrades).toEqual(["shelly", "goldie"]);
    expect(toSpend(s)).toBe(0);
  });

  it("lose upgrades for birds who have not joined or do not exist, without paying for them", () => {
    const s = readSave({ stars: { 1: 3 }, upgrades: ["duke", "gertrude", 7, null, "tom", "tom"] });
    expect(s.upgrades).toEqual(["tom"]);
    expect(toSpend(s)).toBe(0);
  });

  it("load with none from before there were any, and come back as they were written", () => {
    expect(readSave({ stars: { 1: 3 } }).upgrades).toEqual([]);
    expect(readSave({ stars: { 1: 3 }, upgrades: "tom" }).upgrades).toEqual([]);
    const s = readSave({ stars: { 1: 3, 2: 3 }, upgrades: ["tom", "goldie"] });
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("never fit into less than nothing", () => expect(fitUpgrades(["tom"], ["tom"], -4)).toEqual([]));
});

describe("each upgrade does what it says", () => {
  it("Goldie scratches every 19 seconds, not every 24", () => {
    expect(paceOf("goldie")).toBeGreaterThan(GOLDIE_EVERY * 0.95);
    expect(paceOf("goldie", "goldie")).toBeCloseTo(19.2, 0);
  });

  it("Henrietta throws a quarter faster, and Duke a third", () => {
    expect(paceOf("henrietta") / paceOf("henrietta", "henrietta")).toBeCloseTo(1.25, 1);
    expect(paceOf("duke")).toBeCloseTo(THROWS.duke!.every, 1);
    expect(paceOf("duke", "duke")).toBeCloseTo(2.25, 1);
  });

  it("Tom takes 40% more eating", () => {
    const g = yard("tom");
    place(g, "tom", 0, 4);
    expect(g.birds[0].hp).toBe(1960);
    expect(g.birds[0].maxHp).toBe(g.birds[0].hp);
  });

  it("Shelly digs in within 3 seconds", () => {
    const g = yard("shelly");
    place(g, "shelly", 0, 4);
    run(g, SHELLY_DIG / 2 - 0.1);
    expect(g.birds[0].armed).toBe(false);
    run(g, 0.2);
    expect(g.birds[0].armed).toBe(true);
  });

  it("Pepper's blast reaches half a square further", () => {
    for (const has of [false, true]) {
      const g = yard(...(has ? (["pepper"] as const) : []));
      place(g, "pepper", 2, 4);
      const near = raider(g, "badger", 1, 6.3);
      const far = raider(g, "badger", 1, 7.2);
      run(g, 1);
      expect(near.hp < 800).toBe(has);
      expect(far.hp).toBe(800);
    }
  });

  it("Clover's honey slows what is within a square of what it hits, in that lane", () => {
    for (const has of [false, true]) {
      const g = yard(...(has ? (["clover"] as const) : []));
      place(g, "clover", 2, 1);
      const [front, behind, back, beside] = [raider(g, "badger", 2, 5), raider(g, "badger", 2, 5.7), raider(g, "badger", 2, 7), raider(g, "badger", 1, 5)];
      run(g, 1.6);
      expect(front.slow).toBeGreaterThan(0);
      expect(behind.slow > 0).toBe(has);
      expect(back.slow + beside.slow).toBe(0);
      expect(behind.hp).toBe(800);
    }
  });

  it("Puddles' stones and Ziggy's quills hit 30% harder", () => {
    expect(hitOf("puddles")).toEqual([20, 12]);
    expect(hitOf("puddles", "puddles")[0]).toBeCloseTo(26);
    expect(hitOf("puddles", "puddles")[1]).toBeCloseTo(15.6);
    expect(hitOf("ziggy", "ziggy")[0] / hitOf("ziggy")[0]).toBeCloseTo(1.3);
  });

  it("Rusty's crow carries to nearly five squares", () => {
    for (const has of [false, true]) {
      const g = yard(...(has ? (["rusty"] as const) : []));
      place(g, "rusty", 2, 1);
      const far = raider(g, "badger", 3, 6.4);
      run(g, 1.5);
      expect(far.hp < 800).toBe(has);
    }
  });

  it("Pip and Dot cost less, on the card and in the till", () => {
    for (const [k, now] of [["pip", 150], ["dot", 50]] as const) {
      const g = yard(k);
      expect(costOf(yard(), k)).toBe(FLOCK[k].cost);
      expect(costOf(g, k)).toBe(now);
      place(g, k, 0, 4);
      expect(g.corn).toBe(5000 - now);
    }
  });

  it("changes nobody else, and every bird has one", () => {
    for (const k of FLOCK_ORDER) {
      expect(Object.keys(UPGRADES[k].mods).length).toBeGreaterThan(0);
      const g = yard(k);
      for (const other of FLOCK_ORDER) if (other !== k) expect(modsFor(g, other)).toEqual(modsFor(yard(), other));
    }
  });
});

describe("a yard without upgrades", () => {
  it("is as it always was", () => {
    const g = yard();
    for (const k of FLOCK_ORDER) {
      expect(modsFor(g, k)).toEqual({ dmg: 1, pace: 1, hp: 1, cost: 1, recharge: 1, reach: 0 });
      expect([costOf(g, k), hpOf(g, k), rechargeOf(g, k)]).toEqual([FLOCK[k].cost, FLOCK[k].hp, FLOCK[k].recharge]);
    }
  });

  it("is what the daily yard always is", () => {
    const daily = dailyLevel("2027-01-01");
    const g = newGame(daily, 1, { upgrades: FLOCK_ORDER });
    expect(g.upgrades).toEqual([]);
    expect(g).toEqual(newGame(daily, 1));
  });
});
