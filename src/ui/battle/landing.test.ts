import { describe, expect, it } from "vitest";
import { falls, landsAt, lastWord, newsAt, opens, toldBy } from "./landing";

describe("how a win is told", () => {
  it("lands the stars one after another, and then the news", () => {
    expect(landsAt(1)).toBeLessThan(landsAt(2));
    expect(landsAt(2)).toBeLessThan(landsAt(3));
    for (const n of [1, 2, 3]) expect(newsAt(n)).toBeGreaterThan(landsAt(n));
  });

  it("does not wait for stars there are none of", () => {
    expect(newsAt(0)).toBeLessThan(newsAt(1));
    expect(newsAt(1)).toBeLessThan(newsAt(3));
  });

  it("is over in two and a half seconds, however much there is", () => {
    for (const n of [0, 1, 2, 3]) expect(toldBy(n)).toBeLessThanOrEqual(2500);
  });

  it("cut short, has only the last star's note still to sound", () => {
    expect([1, 2, 3].map((n) => lastWord(n, 100))).toEqual(["star1", "star2", "star3"]);
    // Two of three are down, and the third is still to come.
    expect(lastWord(3, landsAt(2) + 1)).toBe("star3");
    expect(lastWord(3, landsAt(3))).toBe(null);
    expect(lastWord(0, 0)).toBe(null);
  });

  it("tells the stylesheet when, with a star on its way before it lands", () => {
    expect(falls(1)).toEqual({ "--at": `${landsAt(1) - 190}ms` });
    expect(opens(2)).toMatchObject({ "--from": `${newsAt(2)}ms` });
  });
});
