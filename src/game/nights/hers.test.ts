import { describe, expect, it } from "vitest";
import {
  FLOCK, FLOCK_ORDER, HERS_ID, HER_NIGHTS, ROAD, SPECIALS, UPGRADES, botStep, easyLevel, herHeld, herOf, levelById, newGame, setOf, step, takesAgain, takesFarm, takesMarks, takesPocket,
  takesTools, takesTraits, tonight, type FlockId, type Level,
} from "..";
import { fusses } from "../birds/helpers";

const nights = HER_NIGHTS.map((l) => [l.name, l] as const);

describe("a night of their own", () => {
  it("is one for each of the flock, in the order they are in, and on no list but its own", () => {
    expect(HER_NIGHTS.map(herOf)).toEqual(FLOCK_ORDER);
    expect(HER_NIGHTS.map((l) => l.id)).toEqual(FLOCK_ORDER.map((_, i) => HERS_ID + i + 1));
    expect(new Set(HER_NIGHTS.map((l) => l.name)).size).toBe(FLOCK_ORDER.length);
    for (const l of HER_NIGHTS) {
      expect([levelById(l.id), setOf(l)]).toEqual([l, "hers"]);
      expect([...ROAD, ...SPECIALS]).not.toContain(l);
    }
  });

  it.each(nights)("%s is short, with her first in a small hand, and says who she is", (_, l) => {
    const her = herOf(l);
    expect(l.given![0]).toBe(her);
    expect(l.given!.length).toBeGreaterThan(1);
    expect(l.given!.length).toBeLessThan(5);
    expect(new Set(l.given).size).toBe(l.given!.length);
    expect(l.waves).toBeGreaterThan(4);
    expect(l.waves).toBeLessThan(8);
    expect(l.line).toContain(FLOCK[her].name);
    for (const words of [l.name, l.line, herHeld(l)]) expect(words).not.toMatch(/[\u2014\u2013]/);
  });

  it("is the same for everybody, whatever they have bought, built or picked up", () => {
    for (const l of HER_NIGHTS) {
      const g = newGame(l, 5, { upgrades: Object.keys(UPGRADES) as FlockId[], second: Object.keys(UPGRADES) as FlockId[] });
      expect([g.upgrades, g.second, g.both]).toEqual([[], [], []]);
      expect([takesFarm(l), takesMarks(l), takesTools(l), takesTraits(l), takesPocket(l), takesAgain(l)], l.name).toEqual([false, false, false, false, false, false]);
      // Flo and Dolly do all that they do anywhere.
      expect(fusses(l)).toBe(true);
    }
  });

  it("has an Easy of its own, and no Hard", () => {
    for (const l of HER_NIGHTS) expect([tonight(l, { diff: "easy" }), tonight(l, { diff: "hard" }).hard]).toEqual([easyLevel(l), undefined]);
  });
});

/** How many of a few yards the stand-in holds with these cards. */
function holds(l: Level, hand: readonly FlockId[], seeds: number) {
  let won = 0;
  for (let s = 0; s < seeds; s++) {
    const g = newGame(l, s * 101 + 7);
    while (g.status === "playing") {
      if (g.tick % 6 === 0) botStep(g, hand);
      step(g);
    }
    won += Number(g.status === "won");
  }
  return won;
}

// The rest of them want somebody who has read her card, which the stand-in has not: it will not put a Tom by itself in the fog, or a Dolly by the mud.
const PLAIN: readonly FlockId[] = ["goldie", "henrietta", "shelly", "clover", "puddles", "pip", "ziggy", "duke", "ember", "olive", "minty"];
describe("who holds it", () => {
  it.each(HER_NIGHTS.filter((l) => PLAIN.includes(herOf(l))).map((l) => [FLOCK[herOf(l)].name, l] as const))("%s does", (_, l) => {
    expect(holds(l, l.given!, 3)).toBeGreaterThan(1);
    expect(holds(l, l.given!.slice(1), 3)).toBeLessThan(2);
  });
});
