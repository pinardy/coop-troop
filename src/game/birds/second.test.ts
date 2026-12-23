import { describe, expect, it } from "vitest";
import {
  ENDLESS, FLOCK, FLOCK_ORDER, LEVELS, SECOND, UPGRADES, UPGRADE_COST, botStep, branchesOf, costOf, dailyLevel, hasSecond, modsFor, newGame, pickLoadout,
  place, rechargeOf, upgradeOf, type FlockId,
} from "../index";
import { QUIET, playOut, raider, run } from "../testkit";
import { buyUpgrade, canUpgrade, readSave, returnUpgrade, toSpend } from "../../ui/save/save";
import { codeOf, readCode } from "../../ui/save/savecode";
import { readNight } from "../../ui/save/resume";
import { doesWhat } from "../../render/hud/detail";

// The second of each bird's two upgrades: that she has one or the other, and that each does what it says.

/** A yard where these have the second of their two. */
const yard = (...second: FlockId[]) => newGame(QUIET, 1, { upgrades: second, second });

/** What one throw of hers takes off each of three badgers down her lane. */
function hitsOf(kind: FlockId, g = yard(kind)) {
  place(g, kind, 2, 1);
  const three = [raider(g, "badger", 2, 5), raider(g, "badger", 2, 6.4), raider(g, "badger", 2, 7.8)];
  run(g, 1, () => {
    if (g.shots.length > 0) g.birds.length = 0;
  });
  run(g, 3);
  return three.map((r) => 800 - r.hp);
}

describe("one or the other", () => {
  const save = readSave({ stars: { 1: 3, 2: 3 } });

  it("is the first for whoever had hers before there were two", () => {
    const old = readSave({ stars: { 1: 3, 2: 3 }, upgrades: ["henrietta", "goldie"] });
    expect(old.second).toEqual([]);
    expect(upgradeOf(old, "henrietta")).toBe(UPGRADES.henrietta);
    expect(upgradeOf(old, "tom")).toBe(null);
  });

  it("is bought for the same price, and all of it comes back", () => {
    const bought = buyUpgrade(save, "henrietta", true);
    expect([bought.upgrades, bought.second]).toEqual([["henrietta"], ["henrietta"]]);
    expect(upgradeOf(bought, "henrietta")).toBe(SECOND.henrietta);
    expect(toSpend(bought)).toBe(6 - UPGRADE_COST);
    expect(returnUpgrade(bought, "henrietta")).toEqual(save);
  });

  it("is swapped for the other at no cost, with nothing to spend, and never both", () => {
    const spent = buyUpgrade(buyUpgrade(save, "henrietta", true), "goldie");
    expect(toSpend(spent)).toBe(0);
    expect(canUpgrade(spent, "henrietta")).toBe(false);
    const swapped = buyUpgrade(spent, "henrietta");
    expect([swapped.upgrades, swapped.second]).toEqual([["henrietta", "goldie"], []]);
    expect(toSpend(swapped)).toBe(0);
    expect(buyUpgrade(swapped, "henrietta")).toBe(swapped);
    const back = buyUpgrade(buyUpgrade(swapped, "goldie", true), "henrietta", true);
    expect([back.upgrades, back.second]).toEqual([["henrietta", "goldie"], ["goldie", "henrietta"]]);
    expect(buyUpgrade(back, "goldie", true)).toBe(back);
    // Tom has neither, and there is nothing left to buy him one with.
    expect(buyUpgrade(back, "tom", true)).toBe(back);
  });

  it("is read warily: only for a bird with an upgrade, and once", () => {
    const s = readSave({ stars: { 1: 3, 2: 3 }, upgrades: ["tom", "goldie", "henrietta"], second: ["henrietta", "goldie", "goldie", "duke", "gertrude", 7, null] });
    expect(s.upgrades).toEqual(["tom", "goldie"]);
    expect(s.second).toEqual(["goldie"]);
    expect(readSave({ stars: { 1: 3 }, upgrades: ["tom"], second: "tom" }).second).toEqual([]);
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("goes with the save's code", async () => {
    const s = readSave({ stars: { 1: 3, 2: 3 }, upgrades: ["tom", "goldie"], second: ["goldie"] });
    expect(await readCode(await codeOf(s), readSave({}))).toEqual(s);
  });

  it("is the first in a night kept from before there were two", () => {
    const g = newGame(LEVELS[1], 4242, { upgrades: ["henrietta"], second: ["henrietta"] });
    const kept = (yard: object) => JSON.stringify({ v: 1, yard: { level: 2, go: 1 }, hard: false, loadout: ["henrietta"], met: [], g: { ...yard, level: undefined, events: [] } });
    expect(readNight(kept(g))?.g.second).toEqual(["henrietta"]);
    const back = readNight(kept({ ...g, second: undefined }));
    expect(back?.g.upgrades).toEqual(["henrietta"]);
    expect(back?.g.second).toEqual([]);
    expect(readNight(kept({ ...g, second: ["gertrude"] }))).toBe(null);
  });

  it("is two different things for every bird", () => {
    for (const k of FLOCK_ORDER) {
      const [a, b] = branchesOf(k);
      expect(a).toBe(UPGRADES[k]);
      expect(b.name).not.toBe(a.name);
      expect(b.mods).not.toEqual(a.mods);
      expect(b.line.endsWith(".")).toBe(true);
    }
  });
});

describe("a yard", () => {
  it("takes the second only from a bird with an upgrade", () => {
    const g = newGame(QUIET, 1, { upgrades: ["tom"], second: ["henrietta", "tom", "tom"] });
    expect(g.second).toEqual(["tom"]);
    expect(hasSecond(g, "henrietta")).toBe(false);
    expect(hitsOf("henrietta", newGame(QUIET, 1, { second: ["henrietta"] }))).toEqual([20, 0, 0]);
  });

  it("changes nobody else", () => {
    for (const k of FLOCK_ORDER) {
      const g = yard(k);
      for (const other of FLOCK_ORDER) if (other !== k) expect(modsFor(g, other)).toEqual(modsFor(yard(), other));
    }
  });

  it("has none in the daily yard", () => {
    const daily = dailyLevel("2027-01-01");
    expect(newGame(daily, 1, { upgrades: FLOCK_ORDER, second: FLOCK_ORDER })).toEqual(newGame(daily, 1));
  });

  it("plays out the same way twice, and the night that does not end still ends", () => {
    const cards = pickLoadout(FLOCK_ORDER, LEVELS[9]);
    const play = () => playOut(newGame(LEVELS[9], 7919, { upgrades: FLOCK_ORDER, second: FLOCK_ORDER }), (y) => botStep(y, cards, { promote: true }));
    expect(play()).toEqual(play());
    const hand = pickLoadout(FLOCK_ORDER, ENDLESS);
    const g = playOut(newGame(ENDLESS, 7919, { upgrades: FLOCK_ORDER, second: FLOCK_ORDER }), (y) => botStep(y, hand, { promote: true }));
    console.log(`endless, every second upgrade: wave ${g.wave}, ${Math.round(g.tick / 3600)} minutes`);
    expect(g.status).toBe("lost");
  }, 60000);
});

describe("each second upgrade does what it says", () => {
  it("Goldie and Ziggy cost less, on the card and in the till", () => {
    for (const [k, now] of [["goldie", 35], ["ziggy", 175]] as const) {
      const g = yard(k);
      expect(costOf(g, k)).toBe(now);
      place(g, k, 0, 4);
      expect(g.corn).toBe(5000 - now);
    }
  });

  it("Henrietta's eggs go through the first raider, hit the one behind half as hard, and stop there", () => {
    expect(hitsOf("henrietta", yard())).toEqual([20, 0, 0]);
    expect(hitsOf("henrietta")).toEqual([20, 10, 0]);
    // Pip's are eggs too, and do not.
    expect(hitsOf("pip", newGame(QUIET, 1, { upgrades: ["henrietta", "pip"], second: ["henrietta"] }))[1]).toBe(0);
  });

  it("Tom and Pepper are ready again sooner", () => {
    expect(rechargeOf(yard("tom"), "tom")).toBeCloseTo(14);
    expect(rechargeOf(yard("pepper"), "pepper")).toBeCloseTo(25);
    expect(rechargeOf(yard(), "tom")).toBe(FLOCK.tom.recharge);
  });

  it("Shelly's blast reaches half a square further", () => {
    for (const has of [false, true]) {
      const g = has ? yard("shelly") : yard();
      place(g, "shelly", 2, 4);
      g.birds[0].armed = true;
      const on = raider(g, "fox", 2, 4.9);
      const near = raider(g, "badger", 2, 6);
      const far = raider(g, "badger", 2, 6.4);
      run(g, 0.1);
      expect(on.hp).toBeLessThan(0);
      expect(near.hp < 800).toBe(has);
      expect(far.hp).toBe(800);
    }
  });

  it("Clover's honey stings, Pip's eggs hit a quarter harder and Dot's clods a third", () => {
    expect(hitsOf("clover")[0]).toBe(24);
    expect(hitsOf("clover", yard())[0]).toBe(12);
    expect(hitsOf("pip")[0]).toBe(25);
    expect(hitsOf("dot")[0] / hitsOf("dot", yard())[0]).toBeCloseTo(4 / 3);
    expect(doesWhat(yard("clover"), "clover")).toBe("A pot of honey every 1.5 seconds, 24 each.");
  });

  it("Puddles' stones skip on to a third raider, and lose a fifth each skip", () => {
    expect(hitsOf("puddles", yard())).toEqual([20, 12, 0]);
    const [a, b, c] = hitsOf("puddles");
    expect(a).toBe(20);
    expect(b).toBeCloseTo(16);
    expect(c).toBeCloseTo(12.8);
  });

  it("Rusty's crow is slower to wear off on those who have heard it", () => {
    const shove = (has: boolean) => {
      const g = has ? yard("rusty") : yard();
      place(g, "rusty", 2, 1);
      const [fresh, used] = [raider(g, "fox", 1, 3.5), raider(g, "fox", 3, 3.5, { heard: 2 })];
      run(g, 1.1, () => used.push > 0);
      return [fresh.push, used.push];
    };
    const [plain, tune] = [shove(false), shove(true)];
    expect(tune[0]).toBeCloseTo(plain[0]);
    expect(plain[1] / plain[0]).toBeCloseTo(0.75 ** 2, 1);
    expect(tune[1] / tune[0]).toBeCloseTo(0.85 ** 2, 1);
  });

  it("Duke's boot jolts half a square further", () => {
    for (const has of [false, true]) {
      const g = has ? yard("duke") : yard();
      place(g, "duke", 2, 1);
      const under = raider(g, "badger", 2, 5, { hp: 1e6, maxHp: 1e6 });
      const beside = raider(g, "badger", 1, 6.1);
      const far = raider(g, "badger", 1, 7);
      run(g, 2.5, () => {
        under.x = 5;
        beside.x = 6.1;
        far.x = 7;
      });
      expect(under.hp).toBeLessThan(1e6);
      expect(beside.hp < 800).toBe(has);
      expect(far.hp).toBe(800);
    }
  });
});
