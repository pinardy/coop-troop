import { describe, expect, it } from "vitest";
import {
  BOONS, ENDLESS, FLOCK, FLOCK_ORDER, HZ, LEVELS, THROWS, birdAt, boonUseful, cobValue, costOf, modsFor, newGame, promote, promotePrice, rechargeOf, spawn, step, takeBoon,
  type BoonId, type FlockId, type Game, type Level,
} from "../index";
import { put, raider, run } from "../testkit";
import { shareLines, type DailyResult } from "../../ui/battle/share";

const ALL = Object.keys(BOONS) as BoonId[];
/** Endless, with nothing coming and no corn from the sky. */
const STILL: Level = { ...ENDLESS, startCorn: 5000, sky: 0, lull: 99999, gap: 99999, terrain: undefined };

const yard = (...boons: BoonId[]): Game => {
  const g = newGame(STILL, 1);
  g.boons.push(...boons);
  return g;
};

/** An endless night at the end of wave `wave`, with every raider so far cleared away and the next wave due. */
function due(wave: number, seed = 1): Game {
  const g = newGame(ENDLESS, seed);
  g.wave = wave;
  g.waveClock = ENDLESS.gap * HZ;
  return g;
}

describe("when boons are offered", () => {
  it("after waves 5, 10, 15 and so on, once each, and at no other time", () => {
    const g = newGame(ENDLESS, 7);
    const at: number[] = [];
    while (g.wave < 21) {
      step(g);
      g.raiders.length = 0;
      if (g.offer) {
        at.push(g.wave);
        takeBoon(g, g.offer[0]);
      }
    }
    expect(at).toEqual([5, 10, 15, 20]);
  });

  it("not on an ordinary night", () => {
    const g = newGame(LEVELS[9], 7);
    while (g.wave < 11) {
      step(g);
      g.raiders.length = 0;
      expect(g.offer).toBeNull();
    }
  });

  it("holds the yard still until one is taken, then sends the wave that was due", () => {
    const g = due(5);
    raider(g, "fox", 0, 6);
    const coming = g.upcoming!;
    step(g);
    expect(g.offer).toHaveLength(3);
    const still = JSON.stringify([g.raiders, g.tick, g.wave, g.waveClock]);
    run(g, 5);
    expect(JSON.stringify([g.raiders, g.tick, g.wave, g.waveClock])).toBe(still);
    const wanted = ALL.find((id) => !g.offer!.includes(id))!;
    expect(takeBoon(g, wanted)).toBe(false);
    g.offer = ["quick", "cobs", "sack"];
    expect(takeBoon(g, "quick")).toBe(true);
    step(g);
    expect(g.offer).toBeNull();
    expect(g.wave).toBe(6);
    expect(g.queue.length + g.raiders.length - 1).toBe(coming.spawns.length);
    expect(takeBoon(g, "cobs")).toBe(false);
    expect(g.boons).toEqual(["quick"]);
  });

  it("is the same from the same seed, and not always the same", () => {
    const offerOf = (seed: number) => {
      const g = due(5, seed);
      step(g);
      return g.offer!.join();
    };
    expect(offerOf(3)).toBe(offerOf(3));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(offerOf)).size).toBeGreaterThan(3);
  });
});

describe("what is offered", () => {
  it("is always three different boons that would do something, however long the night", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = newGame(ENDLESS, seed);
      g.tally.used.push(...FLOCK_ORDER.filter((_, i) => (seed >> i % 6) & 1));
      if (seed % 3 === 0) g.bales[seed % 5].state = "gone";
      for (let wave = 5; wave <= 100; wave += 5) {
        g.wave = wave;
        g.waveClock = ENDLESS.gap * HZ;
        step(g);
        expect(new Set(g.offer).size).toBe(3);
        for (const id of g.offer!) expect(boonUseful(g, id), `${id} at wave ${wave}`).toBe(true);
        takeBoon(g, g.offer![wave % 3]);
        g.corn = 0;
      }
    }
  });

  it("leaves out boons for birds that have not been called out", () => {
    const g = yard();
    const needs: [BoonId, FlockId][] = [["chilli", "pepper"], ["spade", "shelly"], ["brambles", "tom"], ["honey", "clover"], ["laces", "duke"], ["yolks", "pip"]];
    for (const [id, bird] of needs) {
      expect(boonUseful(g, id), id).toBe(false);
      g.tally.used.push(bird);
      expect(boonUseful(g, id), id).toBe(true);
    }
  });

  it("leaves out what is used up, a bale when none is spent, and a sack for the rich", () => {
    const g = yard();
    g.tally.used.push(...FLOCK_ORDER);
    expect(boonUseful(g, "bale")).toBe(false);
    g.bales[2].state = "rolling";
    expect(boonUseful(g, "bale")).toBe(false);
    g.bales[2].state = "gone";
    expect(boonUseful(g, "bale")).toBe(true);
    expect(boonUseful(g, "sack")).toBe(false);
    g.corn = 200;
    for (const id of ALL) expect(boonUseful(g, id), id).toBe(true);
    g.boons.push(...ALL);
    expect(ALL.filter((id) => boonUseful(g, id))).toEqual(["feathers", "cobs", "sack", "lull", "bale", "ribbons"]);
    g.boons.push("feathers", "ribbons");
    expect(boonUseful(g, "feathers")).toBe(false);
    expect(boonUseful(g, "ribbons")).toBe(false);
  });

  it("still makes three when only two would be any use", () => {
    const g = due(50);
    g.boons.push("quick", "feathers", "feathers");
    g.corn = 9000;
    step(g);
    expect([...g.offer!].sort()).toEqual(["cobs", "lull", "sack"]);
  });
});

describe("what each boon does", () => {
  it("chilli season: Pepper costs half, and nobody else does", () => {
    const g = yard("chilli");
    expect(costOf(g, "pepper")).toBe(75);
    expect(costOf(g, "goldie")).toBe(FLOCK.goldie.cost);
  });

  it("sharp spade: Shelly is dug in at once", () => {
    const g = yard("spade");
    const b = put(g, "shelly", 0, 3);
    step(g);
    expect(b.armed).toBe(true);
  });

  it("brambles: a bite of Tom costs the biter, and a bite of anyone else does not", () => {
    const g = yard("brambles");
    put(g, "tom", 0, 3);
    put(g, "goldie", 1, 3);
    const pricked = raider(g, "badger", 0, 3.6);
    const not = raider(g, "badger", 1, 3.6);
    run(g, 2);
    expect(pricked.hp).toBeLessThan(pricked.maxHp);
    expect((pricked.maxHp - pricked.hp) % 30).toBe(0);
    expect(not.hp).toBe(not.maxHp);
  });

  it("runny honey: sticks to raiders round the one it hits, but not to one further off or underground", () => {
    for (const has of [false, true]) {
      const g = yard(...(has ? ["honey" as const] : []));
      put(g, "clover", 1, 0);
      const hit = raider(g, "badger", 1, 5);
      const beside = raider(g, "badger", 2, 5.5);
      const far = raider(g, "badger", 1, 7);
      const mole = raider(g, "mole", 0, 5);
      for (let i = 0; i < 10 * HZ && !hit.slow; i++) step(g);
      expect([hit.slow > 0, beside.slow > 0, far.slow > 0, mole.slow > 0]).toEqual([true, has, false, false]);
    }
  });

  it("loose laces: a boot jolts a square further", () => {
    const joltAt = (...boons: BoonId[]) => {
      const g = yard(...boons);
      put(g, "duke", 1, 0);
      // Both stand still, so the boot lands where it was aimed.
      const hit = raider(g, "badger", 1, 5);
      const near = raider(g, "badger", 1, 6.5);
      hit.daze = near.daze = 9999;
      for (let i = 0; i < 10 * HZ && hit.hp === hit.maxHp; i++) step(g);
      return near.hp < near.maxHp;
    };
    expect(joltAt()).toBe(false);
    expect(joltAt("laces")).toBe(true);
  });

  it("double yolks: eggs hit for half as much again, and Goldies lay half as often", () => {
    const g = yard("yolks");
    put(g, "henrietta", 0, 0);
    const r = raider(g, "badger", 0, 5);
    for (let i = 0; i < 10 * HZ && r.hp === r.maxHp; i++) step(g);
    expect(r.maxHp - r.hp).toBe(30);
    const laid = (...boons: BoonId[]) => {
      const h = yard(...boons);
      put(h, "goldie", 0, 0);
      let n = 0;
      for (let i = 0; i < 200 * HZ; i++) {
        step(h);
        n += h.events.filter((e) => e.type === "lay").length;
      }
      return n;
    };
    expect([laid(), laid("yolks")]).toEqual([9, 5]);
  });

  it("short naps: every card is ready a third sooner", () => {
    const g = yard("quick");
    for (const k of FLOCK_ORDER) expect(rechargeOf(g, k)).toBeCloseTo((FLOCK[k].recharge * 2) / 3);
  });

  it("second wind: the first lost each wave gets up, the second does not, and two of them save two", () => {
    for (const [boons, saved] of [[[], 0], [["feathers"], 1], [["feathers", "feathers"], 2]] as [BoonId[], number][]) {
      const g = yard(...boons);
      const birds = [0, 1, 2].map((row) => put(g, "goldie", row, 3));
      for (const b of birds) b.hp = 0;
      step(g);
      expect(g.birds.length).toBe(saved);
      expect(g.tally.lost).toBe(3 - saved);
      for (const b of g.birds) expect(b.hp).toBe(b.maxHp);
      // Another wave, another chance.
      put(g, "goldie", 4, 3).hp = 0;
      g.wave++;
      step(g);
      expect(!!birdAt(g, 4, 3)).toBe(saved > 0);
    }
  });

  it("cheap ribbons: a promotion costs a quarter less, and half with two of them", () => {
    const price = (...boons: BoonId[]) => {
      const g = yard(...boons);
      const b = put(g, "henrietta", 0, 0);
      const before = g.corn;
      const asked = promotePrice(g, b);
      expect(promote(g, 0, 0)).toBe(true);
      expect([before - g.corn, b.paid]).toEqual([asked, FLOCK.henrietta.cost + asked]);
      return asked;
    };
    expect([price(), price("ribbons"), price("ribbons", "ribbons")]).toEqual([200, 150, 100]);
    // On the fives, like every other price.
    const g = yard("ribbons");
    for (const k of FLOCK_ORDER) expect(promotePrice(g, put(g, k, FLOCK_ORDER.indexOf(k) % 5, FLOCK_ORDER.indexOf(k) % 7)) % 5).toBe(0);
    // Calling her out costs what it did.
    expect(costOf(g, "henrietta")).toBe(FLOCK.henrietta.cost);
  });

  it("cheap ribbons and limber wings: only once somebody who can be promoted, or who throws, has been called out", () => {
    const g = yard();
    g.tally.used.push("pepper", "shelly");
    expect([boonUseful(g, "ribbons"), boonUseful(g, "wings")]).toEqual([false, false]);
    g.tally.used.push("tom");
    expect([boonUseful(g, "ribbons"), boonUseful(g, "wings")]).toEqual([true, false]);
    g.tally.used.push("clover");
    expect(boonUseful(g, "wings")).toBe(true);
  });

  it("limber wings: everyone who throws does it a sixth faster, and nobody else changes", () => {
    const [plain, quick] = [yard(), yard("wings")];
    for (const k of FLOCK_ORDER) expect(modsFor(plain, k).pace / modsFor(quick, k).pace, k).toBeCloseTo(THROWS[k] ? 7 / 6 : 1);
    const thrown = (g: Game) => {
      put(g, "henrietta", 0, 0);
      raider(g, "badger", 0, 6, { daze: 1e6, hp: 1e6, maxHp: 1e6 });
      let n = 0;
      run(g, 70, () => void (n += g.events.filter((e) => e.type === "throw").length));
      return n;
    };
    expect(thrown(quick) / thrown(plain)).toBeCloseTo(7 / 6, 1);
  });

  it("fat cobs: ten more corn a cob, each time it is taken", () => {
    expect([cobValue(yard()), cobValue(yard("cobs")), cobValue(yard("cobs", "cobs"))]).toEqual([25, 35, 45]);
  });

  it("a full sack: corn at once", () => {
    const g = yard();
    const before = g.corn;
    g.offer = ["sack"];
    takeBoon(g, "sack");
    expect(g.corn).toBe(before + 500);
  });

  it("a quiet spell: half a minute before the wave that was due, and no second offer", () => {
    const g = due(5);
    g.called = true;
    step(g);
    g.offer = ["lull"];
    takeBoon(g, "lull");
    run(g, 29.5);
    expect([g.wave, g.offer]).toEqual([5, null]);
    run(g, 1);
    expect(g.wave).toBe(6);
  });

  it("fresh straw: the spent bale in the lane with raiders nearest is put back, and works again", () => {
    const g = yard();
    g.bales[0].state = g.bales[3].state = "gone";
    spawn(g, "fox", 0);
    raider(g, "fox", 3, 2);
    g.offer = ["bale"];
    takeBoon(g, "bale");
    expect(g.bales.map((b) => b.state)).toEqual(["gone", "ready", "ready", "ready", "ready"]);
    g.raiders = [];
    const r = raider(g, "fox", 3, 0.2);
    run(g, 6);
    expect(r.hp).toBeLessThan(0);
    expect([g.status, g.bales[3].state]).toEqual(["playing", "gone"]);
  });
});

describe("the daily result as text", () => {
  const base: DailyResult = { key: "2026-12-23", won: true, stars: 2, score: 2340, bales: 4, wave: 11, waves: 11 };

  it("held", () => {
    expect(shareLines(base)).toBe("Coop Troop, daily yard, 23 December 2026\n★★☆, score 2,340\nBales ●●●●○, wave 11 of 11");
  });

  it("not held, with no stars to its name", () => {
    expect(shareLines({ ...base, won: false, stars: 1, score: 610, bales: 0, wave: 7 })).toBe("Coop Troop, daily yard, 23 December 2026\nNot held, score 610\nBales ○○○○○, wave 7 of 11");
  });

  it("odd numbers and dates", () => {
    const line = (o: Partial<DailyResult>, n: number) => shareLines({ ...base, ...o }).split("\n")[n];
    expect(line({ score: 1234567.8 }, 1)).toBe("★★☆, score 1,234,567");
    expect(line({ score: 0 }, 1)).toBe("★★☆, score 0");
    expect(line({ score: NaN, stars: 9 }, 1)).toBe("★★★, score 0");
    expect(line({ score: -5, stars: -1 }, 1)).toBe("☆☆☆, score 0");
    expect(line({ bales: 12, wave: 30 }, 2)).toBe("Bales ●●●●●, wave 11 of 11");
    expect(line({ key: "soon" }, 0)).toBe("Coop Troop, daily yard, soon");
  });
});
