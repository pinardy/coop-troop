import { describe, expect, it } from "vitest";
import {
  BOTH_COST, DEALT, FLOCK_ORDER, LEVELS, SECOND, STAND_YARDS, UPGRADES, UPGRADE_COST, branchesOf, costOf, dailyLevel, draftYard, hasSecond, modsFor, newDraft, newGame,
  place, rechargeOf, upgradeOf, upgradesOf, type FlockId, type Mods,
} from "../index";
import { QUIET, raider, run } from "../testkit";
import { STARRED, buyBoth, buyUpgrade, canBoth, earned, flockOf, readSave, returnUpgrade, toSpend, type Save } from "../../ui/save/save";
import { codeOf, readCode } from "../../ui/save/savecode";
import { readNight } from "../../ui/save/resume";
import { healthOf, priceOf, readyOf } from "../../ui/flock/Upgrade";

// The third step: a bird with one of her two upgrades given the other as well.

const yard = (...both: FlockId[]) => newGame(QUIET, 1, { upgrades: both, both });

describe("buying the third step", () => {
  // Eleven stars' worth: one bird with both, and one more with one.
  const save = readSave({ stars: { 1: 3, 2: 3, 3: 3 }, feats: { 1: true, 2: true } });

  it("comes after one or the other, costs more, and adds the one she has not got", () => {
    expect(BOTH_COST).toBeGreaterThan(UPGRADE_COST);
    expect(canBoth(save, "henrietta")).toBe(false);
    expect(buyBoth(save, "henrietta")).toBe(save);
    for (const second of [false, true]) {
      const one = buyUpgrade(save, "henrietta", second);
      const two = buyBoth(one, "henrietta");
      expect(upgradesOf(one, "henrietta")).toHaveLength(1);
      expect(upgradesOf(two, "henrietta")).toEqual(second ? [SECOND.henrietta, UPGRADES.henrietta] : [UPGRADES.henrietta, SECOND.henrietta]);
      expect([hasSecond(one, "henrietta"), hasSecond(two, "henrietta")]).toEqual([second, true]);
      expect(upgradeOf(two, "henrietta")).toBe(upgradeOf(one, "henrietta"));
      expect(toSpend(two)).toBe(11 - UPGRADE_COST - BOTH_COST);
      // There is nothing more to buy her, and nothing to swap.
      expect(buyBoth(two, "henrietta")).toBe(two);
      expect(buyUpgrade(two, "henrietta", !second)).toBe(two);
    }
  });

  it("is not to be had on tick", () => {
    const poor = buyUpgrade(readSave({ stars: { 1: 3, 2: 3 } }), "goldie");
    expect([toSpend(poor), canBoth(poor, "goldie")]).toEqual([3, false]);
    expect(buyBoth(poor, "goldie")).toBe(poor);
  });

  it("comes back for what it cost, whichever of the two is handed back, and then so does the last", () => {
    for (const second of [false, true]) for (const which of [false, true]) {
      const two = buyBoth(buyUpgrade(save, "henrietta", second), "henrietta");
      const left = returnUpgrade(two, "henrietta", which);
      expect(upgradesOf(left, "henrietta")).toEqual([which ? UPGRADES.henrietta : SECOND.henrietta]);
      expect(toSpend(left)).toBe(11 - UPGRADE_COST);
      expect(returnUpgrade(left, "henrietta", !which)).toEqual(save);
      expect(returnUpgrade(two, "henrietta")).toEqual(save);
    }
  });

  it("is not to be had for everybody until every night is held on Hard as well, or near enough", () => {
    const all = Object.fromEntries(STARRED.map((l) => [l.id, 3])), yes = Object.fromEntries(STARRED.map((l) => [l.id, true]));
    const buyAll = (s: Save) => {
      for (const k of flockOf(s)) s = buyUpgrade(s, k);
      for (const k of flockOf(s)) s = buyBoth(s, k);
      expect(s.upgrades).toHaveLength(flockOf(s).length);
      expect(toSpend(s)).toBeGreaterThanOrEqual(0);
      return s;
    };
    // Every star and every challenge, and still not all of them.
    const most = readSave({ stars: all, feats: yes });
    const flock = flockOf(most);
    expect(flock.length).toBeGreaterThanOrEqual(DEALT.length);
    expect(earned(most)).toBeLessThan((UPGRADE_COST + BOTH_COST) * flock.length);
    const both = buyAll(most).both.length;
    expect(both).toBeGreaterThan(2);
    expect(both).toBeLessThan(flock.length);
    // It is what there is to show for all of it.
    expect(buyAll(readSave({ stars: all, feats: yes, hard: yes })).both).toHaveLength(flock.length);
  });

  it("shows in what her card says", () => {
    const s = buyBoth(buyUpgrade(save, "tom"), "tom");
    expect([healthOf("tom", s), readyOf("tom", s)]).toEqual([1960, 14]);
    const g = newGame(QUIET, 1, s);
    for (const k of FLOCK_ORDER) expect([priceOf(k, s), readyOf(k, s)]).toEqual([costOf(g, k), Math.round(rechargeOf(g, k))]);
  });
});

describe("a save with the third step", () => {
  const stars = { 1: 3, 2: 3, 3: 3 };
  it("loads without it from before there was one, and comes back as it was written", () => {
    const old = readSave({ stars, upgrades: ["tom", "goldie"], second: ["goldie"] });
    expect([old.upgrades, old.second, old.both, toSpend(old)]).toEqual([["tom", "goldie"], ["goldie"], [], 3]);
    const s = readSave({ stars, upgrades: ["tom"], second: ["tom"], both: ["tom"] });
    expect([s.both, toSpend(s)]).toEqual([["tom"], 9 - UPGRADE_COST - BOTH_COST]);
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("is read warily: everybody's first comes before anybody's both, and only for a bird with a first", () => {
    const s = readSave({ stars, upgrades: ["tom", "goldie", "henrietta"], both: ["tom"] });
    expect([s.upgrades, s.both, toSpend(s)]).toEqual([["tom", "goldie", "henrietta"], [], 0]);
    expect(readSave({ stars, upgrades: ["tom"], both: ["goldie", "duke", "gertrude", 7, null, "tom", "tom"] }).both).toEqual(["tom"]);
    expect(readSave({ stars, upgrades: ["tom"], both: "tom" }).both).toEqual([]);
    expect(readSave({ stars: { 1: 3 }, upgrades: ["tom"], both: ["tom"] }).both).toEqual([]);
  });

  it("goes with the save's code", async () => {
    const s = readSave({ stars, upgrades: ["tom"], both: ["tom"] });
    expect(await readCode(await codeOf(s), readSave({}))).toEqual(s);
  });

  it("is in a kept night, and one kept from before has nobody with both", () => {
    const g = newGame(LEVELS[1], 4242, { upgrades: ["henrietta"], both: ["henrietta"] });
    const kept = (yard: object) => JSON.stringify({ v: 1, yard: { level: 2, go: 1 }, hard: false, loadout: ["henrietta"], met: [], g: { ...yard, level: undefined, events: [] } });
    expect(readNight(kept(g))?.g.both).toEqual(["henrietta"]);
    expect(readNight(kept({ ...g, both: undefined }))?.g.both).toEqual([]);
    expect(readNight(kept({ ...g, both: ["gertrude"] }))).toBe(null);
  });
});

describe("a yard with the third step", () => {
  it("has all that each of the two gives, and the two never add to the same number", () => {
    for (const k of FLOCK_ORDER) {
      const [a, b] = branchesOf(k);
      expect(Object.keys(a.mods).filter((f) => f in b.mods), k).toEqual([]);
      const m = modsFor(yard(k), k);
      for (const u of [a, b]) for (const [f, n] of Object.entries(u.mods)) expect(m[f as keyof Mods], `${k} ${f}`).toBeCloseTo(n);
      for (const other of FLOCK_ORDER) if (other !== k) expect(modsFor(yard(k), other)).toEqual(modsFor(yard(), other));
    }
  });

  it("has the parts that are not numbers too, whichever she had first", () => {
    for (const second of [[], ["puddles"]] as FlockId[][]) {
      const g = newGame(QUIET, 1, { upgrades: ["puddles"], second, both: ["puddles"] });
      place(g, "puddles", 2, 1);
      const three = [5, 6.4, 7.8].map((x) => raider(g, "badger", 2, x));
      run(g, 1, () => void (g.shots.length > 0 && (g.birds.length = 0)));
      run(g, 3);
      // Heavy stones, which are flat as well.
      [26, 20.8, 16.64].forEach((n, i) => expect(800 - three[i].hp).toBeCloseTo(n));
    }
  });

  it("takes it only from a bird with an upgrade", () => {
    const g = newGame(QUIET, 1, { upgrades: ["tom"], both: ["henrietta", "tom"] });
    expect(g.both).toEqual(["tom"]);
    expect(upgradesOf(g, "henrietta")).toEqual([]);
  });

  it("has none in the daily yard, a last stand or a scratch flock", () => {
    const all = { upgrades: FLOCK_ORDER, second: FLOCK_ORDER, both: FLOCK_ORDER };
    for (const level of [dailyLevel("2027-01-01"), STAND_YARDS[0], draftYard(newDraft(3))]) expect(newGame(level, 1, all)).toEqual(newGame(level, 1));
  });
});
