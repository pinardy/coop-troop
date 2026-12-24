import { describe, expect, it } from "vitest";
import {
  EASY, FLOCK_ORDER, HARD, HZ, LEVELS, SPECIALS, atDifficulty, botStep, costOf, dailyLevel, easyLevel, handicapped, handicapsFor, hardLevel, hasDifficulty, keptBales, levelById,
  longNight, newGame, pickLoadout, place, promotePrice, rebuild, rebuildPrice, stars, type Level,
} from "../index";
import { playOut, put, raider, run, ticks, yard } from "../testkit";

const NIGHTS = [...LEVELS, ...SPECIALS];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n * 7919);

describe("easy, normal and hard", () => {
  it("are for the ten nights and those off the main road, played alone, and leave the rest alone", () => {
    for (const l of NIGHTS) expect(hasDifficulty(l)).toBe(true);
    for (const l of [levelById(0), dailyLevel("2027-01-01"), levelById(204), levelById(304), longNight(2), { ...LEVELS[2], pair: true }, { ...LEVELS[2], own: true }]) {
      expect(hasDifficulty(l)).toBe(false);
      for (const d of ["easy", "normal", "hard"] as const) expect(atDifficulty(l, d)).toBe(l);
    }
    for (const l of NIGHTS) expect(atDifficulty(l, "normal")).toBe(l);
  });

  it("change what there is to spend, on the fives, for everyone who asks a price", () => {
    const [easy, normal, hard] = (["easy", "normal", "hard"] as const).map((d) => newGame(atDifficulty(LEVELS[0], d), 1));
    expect([easy.corn, normal.corn, hard.corn]).toEqual([225, 150, 115]);
    expect([easy, normal, hard].map((g) => costOf(g, "henrietta"))).toEqual([80, 100, 110]);
    for (const g of [easy, hard]) for (const k of FLOCK_ORDER) expect(costOf(g, k) % 5).toBe(0);
    for (const g of [easy, normal, hard]) {
      const price = costOf(g, "goldie"), had = (g.corn = 500);
      expect(place(g, "goldie", 2, 0)).toBe(true);
      expect(had - g.corn).toBe(price);
      expect(promotePrice(g, g.birds[0])).toBe(price * 2);
    }
  });

  it("change how quick the belt is, where there is no corn to change", () => {
    const [market] = SPECIALS, every = market.belt!.every;
    expect(easyLevel(market).belt!.every).toBeCloseTo(every * EASY.belt);
    expect(hardLevel(market).belt!.every).toBeCloseTo(every * HARD.belt);
    expect(easyLevel(market)).toMatchObject({ startCorn: 0 });
  });

  it("take handicaps, but for Easy", () => {
    expect(handicapsFor(easyLevel(LEVELS[3]))).toEqual([]);
    expect(handicapped(easyLevel(LEVELS[3]), ["swift"]).handicaps).toBeUndefined();
    expect(handicapped(hardLevel(LEVELS[3]), ["swift"])).toMatchObject({ hard: true, handicaps: ["swift"] });
  });
});

describe("a bale on Easy", () => {
  /** Lets a fox in down lane 2, and says whether it was seen off. */
  const through = (g: ReturnType<typeof yard>) => {
    raider(g, "fox", 2, -0.3);
    ticks(g, 4 * HZ);
    return g.status === "playing" && !g.raiders.length;
  };

  it("is put back once in each lane, and after that the lane is open", () => {
    const g = yard({ easy: true });
    expect(through(g)).toBe(true);
    expect(g.bales[2]).toMatchObject({ state: "ready", rebuilt: 1 });
    expect(keptBales(g)).toBe(4);
    expect(through(g)).toBe(true);
    expect(g.bales[2].state).toBe("gone");
    // One to be paid for costs what a first one does, and is not followed by another for nothing.
    expect(rebuildPrice(g)).toBe(rebuildPrice(yard()));
    expect(rebuild(g, 2)).toBe(true);
    expect(rebuildPrice(g)).toBeGreaterThan(rebuildPrice(yard()));
    expect(through(g)).toBe(true);
    expect(g.bales[2].state).toBe("gone");
    expect(through(g)).toBe(false);
    expect(g.status).toBe("lost");
  });

  it("stays gone on Normal", () => {
    const g = yard();
    expect(through(g)).toBe(true);
    run(g, 5);
    expect(g.bales[2].state).toBe("gone");
  });

  it("is worth no more than the one star there is", () => {
    const g = yard({ easy: true });
    put(g, "goldie", 0, 0);
    expect(stars(g)).toBe(1);
    expect(stars(yard())).toBe(3);
  });
});

// The birds a player has on reaching a night, and the seeds the other nights are tried from.
const flockAt = (level: Level) => FLOCK_ORDER.slice(0, level.special ? level.after! + 2 : level.id + 1);
const holds = (level: Level, seed: number, upgrades: number) => {
  const flock = flockAt(level), cards = pickLoadout(flock, level);
  return playOut(newGame(level, seed, { upgrades: flock.slice(0, upgrades) }), (g) => botStep(g, cards)).status === "won";
};

describe("the stand-in player", () => {
  it("holds every night on Easy", () => {
    for (const l of NIGHTS) for (const seed of SEEDS.slice(0, 3)) expect(holds(easyLevel(l), seed, 0), `${l.name}, ${seed}`).toBe(true);
  }, 240000);

  it("can hold every night on Hard, with two upgrades for the last ones", () => {
    for (const l of NIGHTS) expect(SEEDS.some((seed) => holds(hardLevel(l), seed, l.id === 9 || l.id === 10 || l.id === 109 ? 2 : 0)), l.name).toBe(true);
  }, 240000);
});
