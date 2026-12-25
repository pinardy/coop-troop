import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, ROAD, SECOND_YEAR, SPECIALS, YEAR_TWO, atDifficulty, botStep, handicapsFor, hasDifficulty, hasHard, isCold, isHarvest, isHarvestYard, isSpring, isSummer,
  isSummerYard, isWinter, levelById, memoryWords, newGame, nightLabel, packMemory, pickLoadout, railOf, readMemory, step, takesAgain, takesDog, takesPocket, takesRun,
  takesTools, takesTraits, tonight, wasNight, type FlockId, type Level,
} from "..";
import { hasPost } from "./owl";

const of = (n: number) => levelById(YEAR_TWO + n);
const kinds = SECOND_YEAR.map((l) => l.second!.kind);
/** What is not the same as it was, leaving out what is different about all of them and how big the raids are. */
const changed = (l: Level) => {
  const was = ROAD[l.second!.was - 1];
  const all = new Set([...Object.keys(l), ...Object.keys(was)]) as Set<keyof Level>;
  return [...all].filter((k) => !["id", "line", "second", "to", "unlock", "meet", "challenge"].includes(k) && JSON.stringify(l[k]) !== JSON.stringify(was[k]));
};

describe("the second year", () => {
  it("is the thirty nights again, each by its own name and number", () => {
    expect(SECOND_YEAR.map((l) => [l.id, l.name, l.time])).toEqual(ROAD.map((l) => [YEAR_TWO + l.id, l.name, l.time]));
    expect(SECOND_YEAR.map((l) => wasNight(l.id))).toEqual(ROAD.map((l) => l.id));
    expect(ROAD.map((l) => wasNight(l.id))).toEqual(ROAD.map((l) => l.id));
    // Nothing else is anybody's second time.
    expect([0, 101, 113, 600, 631, 640].map(wasNight)).toEqual([0, 101, 113, 600, 631, 640]);
    expect([...ROAD, ...SPECIALS].some((l) => l.second)).toBe(false);
    expect(nightLabel(of(7))).toBe("Second year, night 7");
  });

  it("has one thing about each night that is not as it was, and never the same sort of thing twice running", () => {
    for (const [i, l] of SECOND_YEAR.entries()) {
      expect(changed(l).length, l.name).toBeGreaterThan(0);
      if (i) expect(kinds[i], l.name).not.toBe(kinds[i - 1]);
    }
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(12);
  });

  it("says what it is, in a line of its own", () => {
    const lines = SECOND_YEAR.map((l) => l.line);
    expect(new Set([...lines, ...ROAD.map((l) => l.line)]).size).toBe(ROAD.length * 2);
    for (const l of SECOND_YEAR) {
      expect(l.second!.what, l.name).toMatch(/^[A-Z].*\.$/);
      expect(`${l.line}${l.second!.what}`, l.name).not.toMatch(/[\u2013\u2014!]/);
    }
  });

  it("brings nobody to the flock, and has no challenge, no handicaps and no Hard", () => {
    for (const l of SECOND_YEAR) {
      expect([l.unlock, l.meet, l.challenge, handicapsFor(l).length, hasDifficulty(l), hasHard(l)], l.name).toEqual([undefined, undefined, undefined, 0, true, false]);
      expect(atDifficulty(l, "hard")).toBe(l);
      expect(atDifficulty(l, "easy").easy).toBe(true);
    }
  });

  it("has the tools, the dog, the traits, the pocket, runs of waves sent early and another go from a flag", () => {
    for (const l of SECOND_YEAR) expect([takesTools(l), takesDog(l), takesTraits(l), takesPocket(l), takesRun(l), takesAgain(l)], l.name).toEqual([true, true, true, true, true, true]);
  });

  it("puts nothing together that does not go together", () => {
    for (const l of SECOND_YEAR) {
      const { fog, mud, barrow, frozen, cross } = l.terrain ?? {};
      if (l.weather === "wind") expect(fog, l.name).toBeUndefined();
      if (l.weather === "moon") expect([l.time === "day", fog === undefined], l.name).toEqual([false, false]);
      if (l.storm) expect([!!mud?.length, l.heat, l.cold], l.name).toEqual([true, undefined, undefined]);
      if (l.cold) expect([l.heat, l.flood, l.fires], l.name).toEqual([undefined, undefined, undefined]);
      if (l.visitor === "cow") expect([l.time === "night", cross], l.name).toEqual([false, undefined]);
      if (l.visitor === "owl") expect([l.time === "day", hasPost(l)], l.name).toEqual([false, true]);
      if (barrow !== undefined) expect(railOf(l.terrain), l.name).toBe(barrow);
      if (frozen) expect(!!l.cold, l.name).toBe(true);
      if (l.pool.sledge) expect(!!l.cold, l.name).toBe(true);
    }
  });

  it("goes by what is on the ground for how it looks, and by the month for which tab it is on", () => {
    const look = (l: Level) => [isCold(l), isHarvestYard(l), !!l.flood, isSummerYard(l)].map(Number).join("");
    // Snow in the first ten, a river at the turn of the winter, and snow in July.
    expect([3, 11, 12, 18, 28, 29, 30].map((n) => look(of(n)))).toEqual(["1000", "0010", "1000", "0101", "0001", "0001", "1000"]);
    for (const l of ROAD) expect([isWinter, isHarvest, isSpring, isSummer].map((is) => is(YEAR_TWO + l.id)), l.name).toEqual([isWinter, isHarvest, isSpring, isSummer].map((is) => is(l.id)));
  });

  it("keeps what is fixed about a night whatever else is asked for", () => {
    const asked = { diff: "normal", weather: "wind", visitor: "cow", pedlar: true, rival: { plan: "mask", row: 0 } } as const;
    for (const l of SECOND_YEAR) {
      const on = tonight(l, asked);
      expect([on.weather, on.visitor, on.pedlar, on.rival], l.name).toEqual([l.weather, l.visitor, l.pedlar, l.rival]);
    }
  });

  it("is remembered as a night of the second year", () => {
    const m = readMemory({ goldie: { nights: 3, did: 900, best: 400, at: YEAR_TWO + 12 } });
    expect(m.goldie!.at).toBe(YEAR_TWO + 12);
    expect(readMemory(packMemory(m))).toEqual(m);
    expect(memoryWords("goldie", m.goldie)[1]).toContain("night 12 of the second year");
  });

  it("can be played, all of it, by somebody with the first year behind them", () => {
    for (const l of SECOND_YEAR) {
      const hand = pickLoadout(FLOCK_ORDER.filter((k) => !l.barred?.includes(k)), l) as FlockId[];
      const g = newGame(l, 77);
      expect(g.plan).toHaveLength(l.waves);
      for (let i = 0; i < 90 * HZ && g.status === "playing"; i++) {
        if (i % 6 === 0) botStep(g, hand);
        step(g);
      }
      expect([g.status, g.wave > 0], l.name).toEqual(["playing", true]);
    }
  });
});
