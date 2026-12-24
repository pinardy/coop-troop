import { describe, expect, it } from "vitest";
import {
  CROWD, FLOCK, FLOCK_ORDER, HANDICAPS, HANDICAP_ORDER, LEAN, LEVELS, NO_GOLDIE_SKY, SPECIALS, SWIFT, WEARY, botStep, dailyLevel, handicapMost, handicapPoints, handicapped,
  handicapsFor, hardLevel, levelById, longNight, makePlan, newGame, ownRules, pickLoadout, readHandicaps, rechargeOf, seesTo, stars, takesHandicaps, type HandicapId, type Level,
} from "../index";
import { QUIET, playOut, raider, run } from "../testkit";

// The nights with a rule all their own (105 and on) take none: see ownRules.
const NIGHTS = [...LEVELS, ...SPECIALS.filter((l) => !ownRules(l))];
const [MARKET, , BARROW] = SPECIALS;
const one = (level: Level, id: HandicapId) => handicapped(level, [id]);
const raiders = (level: Level) => makePlan(level, 77).reduce((n, w) => n + w.spawns.length, 0);

describe("handicaps", () => {
  it("are for the ten nights and the four off the main road, played alone", () => {
    for (const l of NIGHTS) expect(takesHandicaps(l)).toBe(true);
    for (const l of SPECIALS.filter(ownRules)) expect(takesHandicaps(l)).toBe(false);
    for (const l of [levelById(0), dailyLevel("2027-01-01"), levelById(204), levelById(304), longNight(2), { ...LEVELS[2], pair: true }, { ...LEVELS[2], own: true }]) {
      expect(handicapsFor(l)).toEqual([]);
      expect(handicapped(l, HANDICAP_ORDER)).toBe(l);
    }
  });

  it("leave a night alone when there are none, and never touch the night they are made from", () => {
    const was = JSON.stringify(NIGHTS);
    for (const l of NIGHTS) {
      expect(handicapped(l, [])).toBe(l);
      expect(handicapped(l, undefined)).toBe(l);
      handicapped(l, HANDICAP_ORDER);
    }
    expect(JSON.stringify(NIGHTS)).toBe(was);
  });

  it("each do one thing to a night", () => {
    const night = LEVELS[3];
    const only = (id: HandicapId, changed: Partial<Level>) => expect(one(night, id)).toEqual({ ...night, ...changed, handicaps: [id] });
    only("lean", { startCorn: 50, sky: night.sky * LEAN.sky });
    only("fog", { terrain: { ...night.terrain, fog: 6 } });
    only("weary", { weary: WEARY.cards });
    only("swift", { haste: SWIFT });
    only("crowd", { from: night.from * CROWD, to: night.to * CROWD });
    only("goldie", { barred: ["goldie"], sky: NO_GOLDIE_SKY });
  });

  it("keep the ground a night has, and bring fog that is there already a square closer", () => {
    expect(one(LEVELS[2], "fog").terrain).toEqual({ ...LEVELS[2].terrain, fog: 6 });
    expect(one(LEVELS[8], "fog").terrain).toEqual({ ...LEVELS[8].terrain, fog: 5 });
  });

  it("are not to be had where they would change nothing, or be more than a night can bear", () => {
    // No corn and no Goldie on a belt, so neither can be taken away. The belt is what is slow.
    expect(handicapsFor(MARKET)).toEqual(["fog", "weary", "swift", "crowd"]);
    expect(one(MARKET, "weary").belt!.every).toBeCloseTo(MARKET.belt!.every * WEARY.belt);
    expect(one(MARKET, "weary").weary).toBeUndefined();
    expect(handicapped(MARKET, ["lean", "goldie"])).toBe(MARKET);
    // And no fog over a wheelbarrow.
    expect(handicapsFor(BARROW)).toEqual(["weary", "lean", "swift", "crowd", "goldie"]);
    for (const l of NIGHTS) if (l !== MARKET && l !== BARROW) expect(handicapsFor(l)).toEqual(HANDICAP_ORDER);
  });

  it("come out the same whatever order they are asked for in, with corn falling slower still when Goldie stays in", () => {
    const night = LEVELS[5];
    const all = handicapped(night, HANDICAP_ORDER);
    expect(handicapped(night, [...HANDICAP_ORDER].reverse())).toEqual(all);
    expect(all.handicaps).toEqual(HANDICAP_ORDER);
    expect(all.sky).toBeCloseTo(NO_GOLDIE_SKY * LEAN.sky);
    expect(all).toMatchObject({ startCorn: 75, haste: SWIFT, weary: WEARY.cards, barred: ["goldie"], terrain: { pond: [2], fog: 6 } });
  });

  it("go with Hard, either way round", () => {
    const night = LEVELS[1];
    const both = handicapped(hardLevel(night), ["crowd", "swift"]);
    expect(both).toMatchObject({ hard: true, haste: SWIFT, handicaps: ["swift", "crowd"] });
    expect(both.to).toBeCloseTo(hardLevel(night).to * CROWD);
    expect(hardLevel(handicapped(night, ["crowd", "swift"]))).toEqual(both);
  });

  it("are read warily", () => {
    expect(readHandicaps(["swift", "fog", "swift", "nonsense", 3, null], LEVELS[0])).toEqual(["fog", "swift"]);
    for (const bad of [undefined, null, "swift", { 0: "swift" }, 7]) expect(readHandicaps(bad, LEVELS[0])).toEqual([]);
    expect(readHandicaps(["goldie", "lean", "crowd"], MARKET)).toEqual(["crowd"]);
  });

  it("score the sum of their points", () => {
    expect(HANDICAP_ORDER.map((id) => HANDICAPS[id].points)).toEqual([1, 1, 2, 2, 2, 3]);
    expect(handicapPoints()).toBe(0);
    expect(handicapPoints(["fog", "goldie"])).toBe(4);
    expect(handicapPoints(handicapped(LEVELS[0], HANDICAP_ORDER).handicaps)).toBe(11);
    expect(NIGHTS.map(handicapMost)).toEqual([11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 6, 11, 10, 11]);
  });
});

describe("a night with handicaps", () => {
  it("is the same night every time, with more raiders in a bigger raid and the same number of waves", () => {
    for (const night of NIGHTS) {
      const big = one(night, "crowd");
      expect(makePlan(big, 77)).toEqual(makePlan(one(night, "crowd"), 77));
      expect(makePlan(big, 77)).toHaveLength(night.waves);
      expect(raiders(big)).toBeGreaterThan(raiders(night));
    }
  });

  it("starts with half the corn", () => {
    expect(newGame(one(LEVELS[0], "lean"), 1).corn).toBe(75);
    expect(newGame(one(BARROW, "lean"), 1).corn).toBe(25);
  });

  it("has raiders that walk a fifth further in the same time", () => {
    const walked = (level: Level) => {
      const g = newGame(level, 1);
      const fox = raider(g, "fox", 2, 9);
      run(g, 5);
      return 9 - fox.x;
    };
    expect(walked({ ...QUIET, haste: SWIFT }) / walked(QUIET)).toBeCloseTo(SWIFT);
    // Handicapped or not, a night with nobody quick is as it always was.
    expect(walked({ ...QUIET, weary: WEARY.cards })).toBe(walked(QUIET));
  });

  it("has cards that take half as long again to come back", () => {
    const g = newGame({ ...QUIET, weary: WEARY.cards }, 1);
    for (const k of FLOCK_ORDER) expect(rechargeOf(g, k)).toBeCloseTo(FLOCK[k].recharge * WEARY.cards);
    expect(rechargeOf(newGame(QUIET, 1), "pepper")).toBe(FLOCK.pepper.recharge);
  });

  it("has fog that throwers cannot see into", () => {
    expect(seesTo(newGame(LEVELS[0], 1), 2, 0)).toBeGreaterThan(9);
    expect(seesTo(newGame(one(LEVELS[0], "fog"), 1), 2, 0)).toBe(6);
    expect(seesTo(newGame(one(LEVELS[7], "fog"), 1), 2, 0)).toBe(5);
  });
});

// The stand-in player has every bird there is, as someone coming back to a night they have held would, and leaves at home whoever must stay there.
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => seed * 7919);
function play(level: Level, seed: number) {
  const loadout = pickLoadout(FLOCK_ORDER, level, level.barred ?? []);
  expect(loadout.some((k) => level.barred?.includes(k))).toBe(false);
  return playOut(newGame(level, seed), (g) => botStep(g, loadout));
}
/** The first of the seeds the night is held from, or -1. */
const heldFrom = (level: Level) => SEEDS.findIndex((seed) => play(level, seed).status === "won");

describe("the stand-in player and handicaps", () => {
  for (const night of NIGHTS) {
    it(`night ${night.id} can be held with any one handicap`, () => {
      for (const id of handicapsFor(night)) expect(heldFrom(one(night, id)), `${night.name} with ${id}`).toBeGreaterThanOrEqual(0);
    }, 240000);
  }

  // Seeds picked out of the eight: all of them are tried in the notes for the feature, and these say the same in less time.
  for (const [id, wins, loses] of [[1, 7919, 5 * 7919], [2, 4 * 7919, 7919], [3, 3 * 7919, 2 * 7919]] as const) {
    it(`night ${id} with every handicap at once is very hard, and can be held`, () => {
      const all = handicapped(levelById(id), HANDICAP_ORDER);
      const held = play(all, wins);
      expect(held.status).toBe("won");
      expect(held.tally.calls.goldie).toBeUndefined();
      expect(play(all, loses).status).toBe("lost");
      // Without them it is held with every bale, from the same seeds.
      for (const seed of [wins, loses]) expect(stars(play(levelById(id), seed))).toBe(3);
    }, 240000);
  }
});
