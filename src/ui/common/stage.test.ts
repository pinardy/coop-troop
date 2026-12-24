import { describe, expect, it } from "vitest";
import { lettering } from "./stage";

const PHONES = [[844, 390], [932, 430], [800, 360], [740, 360], [667, 375]] as const;

describe("the size of the words", () => {
  it("is never under eleven pixels on a phone, but for the smallest there is", () => {
    for (const [w, h] of PHONES) expect(lettering(w, h).least).toBe(11);
    expect(lettering(568, 320).least).toBe(10.5);
  });

  it("goes by the room there is, up to what is easy to read", () => {
    expect(lettering(844, 390).size).toBeCloseTo(12.48);
    expect(lettering(568, 320).size).toBe(11);
    expect(lettering(1920, 1080).size).toBe(20);
  });

  it("is about a sixth larger where that is asked for, small print and all", () => {
    for (const [w, h] of [...PHONES, [568, 320], [1366, 768]] as const) {
      const plain = lettering(w, h), large = lettering(w, h, true);
      expect(large.size / plain.size).toBeCloseTo(1.17);
      expect(large.least / plain.least).toBeCloseTo(1.17);
    }
  });
});
