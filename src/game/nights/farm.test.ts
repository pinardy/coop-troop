import { describe, expect, it } from "vitest";
import {
  BARN_MOST, ENDLESS, FLOCK_ORDER, HZ, LEVELS, LOADOUT, PERKS, PERK_ORDER, SPECIALS, WHOLE_FARM,
  atDifficulty, bellRings, botStep, dailyLevel, farmCost, farmSteps, farmed, handicapped, intoBarn, loftOff, morePerches, newGame, nextStep, panPays, pickLoadout, readFarm, ribbonBox, step, takesFarm,
  type Farm, type Game, type Level,
} from "..";

const night = LEVELS[7];
const market = SPECIALS.find((l) => l.belt)!;
const run = (level: Level, seed: number, ticks: number, play = true) => {
  const g = newGame(level, seed);
  const cards = pickLoadout(FLOCK_ORDER, level);
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    if (play) botStep(g, cards, { promote: true, popcorn: true });
    step(g);
  }
  return g;
};

describe("a night with the farm", () => {
  it("is the night as it was with nothing built", () => {
    expect(farmed(night, undefined)).toBe(night);
    expect(farmed(night, {})).toBe(night);
  });

  it("counts on Easy and Normal, for one playing alone", () => {
    for (const l of [...LEVELS, ...SPECIALS, ENDLESS]) expect(farmed(l, WHOLE_FARM).farm).toBe(WHOLE_FARM);
    expect(takesFarm(atDifficulty(night, "easy"))).toBe(true);
    const none: Level[] = [
      atDifficulty(night, "hard"), handicapped(night, ["lean"]), dailyLevel("2026-03-04"),
      { ...night, pair: true }, { ...night, versus: true }, { ...night, own: true }, { ...night, draft: 3 }, { ...night, sandbox: true },
    ] as Level[];
    for (const l of none) expect(farmed(l, WHOLE_FARM)).toBe(l);
  });

  it("starts with more in the store, and has quicker cards and more from the sky", () => {
    const l = farmed(night, WHOLE_FARM);
    expect(l.startCorn).toBe(night.startCorn + 60);
    expect(l.sky).toBeLessThan(night.sky);
    expect(l.weary).toBeLessThan(1);
    expect(farmed(night, { store: 1 })).toMatchObject({ startCorn: night.startCorn + 20, sky: night.sky, weary: 1 });
    // With a belt there is no corn to start with and no card to wait for.
    const belt = farmed(market, WHOLE_FARM);
    expect(belt.startCorn).toBe(market.startCorn);
    expect(belt.belt!.every).toBeLessThan(market.belt!.every);
  });

  it("changes a price or a perch only where it has been built", () => {
    const plain = newGame(night, 1), g = newGame(farmed(night, WHOLE_FARM), 1);
    expect([panPays(plain), ribbonBox(plain), loftOff(plain, 0), morePerches(plain.level), bellRings(plain)]).toEqual([0, 1, 1, 0, null]);
    expect([panPays(g), ribbonBox(g), loftOff(g, 0), loftOff(g, 1), morePerches(g.level)]).toEqual([50, 0.8, 0.5, 1, 1]);
    expect(pickLoadout(FLOCK_ORDER, night)).toHaveLength(LOADOUT);
    expect(pickLoadout(FLOCK_ORDER, g.level)).toHaveLength(LOADOUT + 1);
  });

  it("rings for the lanes the next raid does come down", () => {
    const g = newGame(farmed(night, { bell: 1 }), 5);
    const said = bellRings(g)!;
    expect(said.reduce((a, b) => a + b)).toBe(g.plan[g.wave].spawns.length);
    g.plan[g.wave].spawns.forEach((s) => expect(said[s.row]).toBeGreaterThan(0));
    while (!g.queue.length) step(g);
    expect(bellRings(g)).toBeNull();
  });

  it("comes out the same every time, and sends the same raiders as without", () => {
    const l = farmed(night, WHOLE_FARM);
    expect(JSON.stringify(run(l, 9, 90 * HZ))).toBe(JSON.stringify(run(l, 9, 90 * HZ)));
    expect(newGame(l, 9).plan).toEqual(newGame(night, 9).plan);
  });

  it("does not hold a night by itself", () => {
    for (const l of LEVELS.slice(7)) expect(run(farmed(l, WHOLE_FARM), 3, 900 * HZ, false).status).toBe("lost");
  });
});

describe("the barn", () => {
  const over = (more: Partial<Game>, level = night, refund = 0) => {
    const g = newGame(level, 1);
    g.tally.refund = refund;
    return intoBarn(Object.assign(g, more));
  };
  it("takes half of what is left when a night is held, and no more than so much", () => {
    expect(over({ status: "won", corn: 90 })).toBe(45);
    expect(over({ status: "won", corn: 0 })).toBe(20);
    expect(over({ status: "won", corn: 5000 })).toBe(BARN_MOST);
    expect(over({ status: "lost", corn: 5000 })).toBe(0);
  });
  it("has nothing for a yard sold at sunrise", () => {
    expect(over({ status: "won", corn: 590 }, night, 500)).toBe(45);
  });
  it("goes by the waves turned back in the endless night", () => {
    expect(over({ status: "lost", corn: 5000, wave: 1 }, ENDLESS)).toBe(0);
    expect(over({ status: "lost", corn: 5000, wave: 11 }, ENDLESS)).toBe(30);
    expect(over({ status: "lost", corn: 5000, wave: 60 }, ENDLESS)).toBe(BARN_MOST);
  });
  it("fills the whole farm in about as many nights as were meant", () => {
    const nights = farmCost(WHOLE_FARM) / BARN_MOST;
    expect(nights).toBeGreaterThanOrEqual(25);
    expect(nights).toBeLessThanOrEqual(40);
  });
});

describe("what has been built", () => {
  it("costs what its steps do", () => {
    expect(farmCost({})).toBe(0);
    expect(farmCost({ store: 2, loft: 1 })).toBe(60 + 90 + 100);
    expect(farmSteps(WHOLE_FARM)).toBe(PERK_ORDER.reduce((n, id) => n + PERKS[id].steps.length, 0));
    expect(nextStep({ store: 1 }, "store")?.cost).toBe(90);
    expect(nextStep(WHOLE_FARM, "store")).toBeUndefined();
  });
  it("is read back as whole steps that there are and that were paid for", () => {
    expect(readFarm(WHOLE_FARM)).toEqual(WHOLE_FARM);
    expect(readFarm({ store: 99, butt: 1.7, pan: -2, bell: "1", loft: NaN, tractor: 3 })).toEqual({ store: 3, butt: 1 });
    for (const no of [null, 7, "farm", [1, 2], undefined]) expect(readFarm(no)).toEqual({});
    const some: Farm = readFarm(WHOLE_FARM, 200);
    expect(farmCost(some)).toBeLessThanOrEqual(200);
    expect(some.store).toBe(2);
  });
});
