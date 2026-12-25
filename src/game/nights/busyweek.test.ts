import { describe, expect, it } from "vitest";
import {
  DAY_NAMES, FLOCK_ORDER, GOLDIE_OFF, LEVELS, LOADOUT, RAIDER_ORDER, ROAD, ROWS, SPECIALS, WEEK_ID, WEEK_NIGHTS, afterWeekNight, botStep, dayOf, greedyHand, isAsleep, newGame, newWeek,
  nightsOn, nightsWorked, plannedHand, readWeek, step, takeHand, weekNight, weekRaids, weekSorts, weekYard, type FlockId, type Week,
} from "..";

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);
const TEN: FlockId[] = ["goldie", "henrietta", "tom", "shelly", "pepper", "clover", "puddles", "rusty", "pip", "ziggy", "duke", "ember"];
/** The week, with these hands having worked its first nights. */
const after = (...hands: FlockId[][]) => hands.reduce((w, h) => afterWeekNight(takeHand(w, h), ROWS), newWeek(99));

describe("the nights of a busy week", () => {
  it("are every sort there is from Monday to Friday, in an order that goes by the seed, and then the weekend", () => {
    const orders = SEEDS.map((s) => weekSorts(s));
    for (const o of orders) {
      expect([...o.slice(0, 5)].sort()).toEqual(["badgers", "fog", "hawks", "moles", "wet"]);
      expect(o.slice(5)).toEqual(["crowd", "boss"]);
    }
    expect(new Set(orders.map(String)).size).toBeGreaterThan(20);
    // Every sort turns up on every day.
    for (let d = 0; d < 5; d++) expect(new Set(orders.map((o) => o[d])).size).toBe(5);
  });

  it("are the same ones whenever they are looked at, and make sense as nights", () => {
    const bosses = new Set<string>();
    for (const s of SEEDS) {
      for (let d = 0; d < WEEK_NIGHTS; d++) {
        const l = weekNight(s, d);
        expect(weekNight(s, d)).toEqual(l);
        expect(l.id).toBe(WEEK_ID);
        expect(Object.keys(l.pool).every((k) => (RAIDER_ORDER as string[]).includes(k))).toBe(true);
        for (const [row, col] of l.terrain?.mud ?? []) expect([row >= 0 && row < ROWS, col >= 3 && col <= 6]).toEqual([true, true]);
        expect(!!l.boss).toBe(d === WEEK_NIGHTS - 1);
        if (l.boss) bosses.add(l.boss);
        // Whoever makes a day what it is does come.
        const who = { hawks: "hawk", moles: "mole", badgers: "badger" }[weekSorts(s)[d] as string];
        if (who) expect(l.pool).toHaveProperty(who);
      }
    }
    expect([...bosses].sort()).toEqual(["bruin", "reynard"]);
  });

  it("are off the road, and have no stars", () => {
    expect([...ROAD, ...SPECIALS, ...LEVELS].some((l) => l.id === WEEK_ID)).toBe(false);
  });

  it("have raids that go by the week and the day, whatever seed they are begun with", () => {
    const w = takeHand(newWeek(5), TEN.slice(0, 6));
    expect(newGame(weekYard(w), 1).plan).toEqual(newGame(weekYard(w), 2).plan);
    expect(weekRaids(w)).not.toBe(weekRaids({ ...w, held: 1 }));
    expect(weekRaids(w)).not.toBe(weekRaids({ ...w, seed: 6 }));
  });
});

describe("a night without Goldie", () => {
  it("has more corn to begin with and more from the sky, and one with her has neither", () => {
    const w = newWeek(12), plain = weekNight(12, 0);
    expect(weekYard(takeHand(w, ["tom", "pepper"]))).toMatchObject({ startCorn: plain.startCorn + GOLDIE_OFF.corn, sky: plain.sky * GOLDIE_OFF.sky });
    for (const x of [w, takeHand(w, ["goldie", "tom"])]) expect(weekYard(x)).toMatchObject({ startCorn: plain.startCorn, sky: plain.sky });
  });

  it("can be played: the stand-in holds most Mondays without her", () => {
    const held = [1, 2, 3, 4, 5].filter((s) => {
      const w = takeHand(newWeek(s), ["pepper", "clover", "tom", "puddles", "shelly", "rusty"]);
      const g = newGame(weekYard(w), s);
      while (g.status === "playing") {
        if (g.tick % 6 === 0) botStep(g, w.tonight!);
        step(g);
      }
      return g.status === "won";
    });
    expect(held.length).toBeGreaterThanOrEqual(3);
  });
});

describe("who is tired", () => {
  it("is whoever has worked two nights running, for one night", () => {
    const one = after(["goldie", "tom"]), two = after(["goldie", "tom"], ["goldie", "pepper"]), three = after(["goldie", "tom"], ["goldie", "pepper"], ["tom"]);
    expect([nightsOn(newWeek(1), "goldie"), nightsOn(one, "goldie"), nightsOn(two, "goldie"), nightsOn(three, "goldie")]).toEqual([0, 1, 2, 0]);
    expect([one, two, three].map((w) => isAsleep(w, "goldie"))).toEqual([false, true, false]);
    // Not two running for these: one was off between, and one has only the night before.
    expect([nightsOn(two, "tom"), nightsOn(two, "pepper"), nightsOn(three, "tom")]).toEqual([0, 1, 1]);
    expect([nightsWorked(three, "goldie"), nightsWorked(three, "tom"), nightsWorked(three, "duke")]).toEqual([2, 2, 0]);
  });

  it("cannot be taken, and neither can nobody, too many or the same one twice", () => {
    const w = after(["goldie"], ["goldie"]);
    for (const hand of [["goldie", "tom"], [], TEN.slice(1, LOADOUT + 2), ["tom", "tom"], ["nobody"]]) expect(takeHand(w, hand as FlockId[]), String(hand)).toBe(w);
    expect(takeHand(w, ["tom", "henrietta"]).tonight).toEqual(FLOCK_ORDER.filter((k) => k === "tom" || k === "henrietta"));
    expect(takeHand(w, ["tom"]).tonight).toEqual(["tom"]);
  });

  it("leaves enough awake for any night of a flock of ten nights", () => {
    for (const s of SEEDS) {
      for (const pick of [greedyHand, plannedHand]) {
        let w = newWeek(s);
        while (w.held < WEEK_NIGHTS) {
          const hand = pick(w, TEN);
          expect(hand).toHaveLength(LOADOUT);
          const to = takeHand(w, hand);
          expect(to).not.toBe(w);
          w = afterWeekNight(to, 3);
        }
        expect([w.bales, w.hands.length]).toEqual([21, 7]);
      }
    }
  });
});

describe("a week kept", () => {
  const w: Week = takeHand(after(["goldie", "tom"], ["goldie", "pepper"], ["tom"]), ["goldie", "duke"]);
  const kept = (more: object = {}) => ({ ...JSON.parse(JSON.stringify(w)), ...more });

  it("is read back as it was, with a hand for tonight or without", () => {
    expect(readWeek(kept())).toEqual(w);
    const { tonight, ...rest } = w;
    expect(tonight).toEqual(["goldie", "duke"]);
    expect(readWeek(JSON.parse(JSON.stringify(rest)))).toEqual(rest);
    expect(readWeek(newWeek(0))).toEqual(newWeek(0));
    expect([dayOf(w), DAY_NAMES.length]).toEqual(["Thursday", WEEK_NIGHTS]);
  });

  it("is refused if it could not have been played", () => {
    const bad: object[] = [
      { seed: -1 }, { seed: 1.5 }, { seed: "x" }, { seed: 2 ** 31 }, { bales: 16 }, { bales: -1 }, { bales: 1.5 }, { bales: null }, { hands: null }, { hands: "goldie" }, { hands: [["goldie"], 4] },
      { hands: [["goldie"], []] }, { hands: [["goldie"], ["goldie"], ["goldie"]] }, { hands: Array.from({ length: 8 }, (_, i) => [i % 2 ? "tom" : "duke"]) }, { hands: [["gertrude"]], bales: 0 },
      { tonight: [] }, { tonight: null }, { tonight: ["gertrude"] }, { hands: [["duke"], ["duke"]], bales: 0 }, { tonight: TEN.slice(0, 7) },
    ];
    for (const more of bad) expect(readWeek(kept(more)), JSON.stringify(more)).toBeNull();
    for (const x of [null, undefined, 4, "week", [], {}]) expect(readWeek(x)).toBeNull();
  });

  it("moves on only by a night that was played, with no more bales than there are", () => {
    const fresh = newWeek(3);
    expect(afterWeekNight(fresh, 5)).toBe(fresh);
    for (const bales of [-1, ROWS + 1, 1.5, NaN]) expect(afterWeekNight(w, bales)).toBe(w);
    expect(afterWeekNight(w, 4)).toEqual({ seed: 99, held: 4, hands: [...w.hands, ["goldie", "duke"]], bales: 19 });
  });
});
