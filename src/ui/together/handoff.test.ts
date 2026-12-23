import { describe, expect, it } from "vitest";
import { whoseNight, type Has } from "./handoff";

describe("whose night it is, when the link is back", () => {
  const nights: (Has | null)[] = [null, { seed: 5, seat: 0 }, { seed: 5, seat: 1 }, { seed: 9, seat: 0 }, { seed: 9, seat: 1 }];

  it("comes out the same on both devices", () => {
    for (const a of nights) for (const b of nights) {
      const here = whoseNight(a, b, true);
      const there = whoseNight(b, a, false);
      expect([here, there]).toEqual(here === "mine" ? ["mine", "theirs"] : here === "theirs" ? ["theirs", "mine"] : ["", ""]);
      if (here === "mine") expect(a).not.toBeNull();
      if (here === "theirs") expect(b).not.toBeNull();
    }
  });

  it("is the host's if both have it, whoever made the invite, and whoever has it if only one does", () => {
    expect(whoseNight({ seed: 5, seat: 0 }, { seed: 5, seat: 1 }, false)).toBe("mine");
    expect(whoseNight({ seed: 5, seat: 1 }, { seed: 5, seat: 0 }, true)).toBe("theirs");
    expect(whoseNight({ seed: 5, seat: 1 }, null, false)).toBe("mine");
    expect(whoseNight(null, { seed: 5, seat: 0 }, true)).toBe("theirs");
    expect(whoseNight(null, null, true)).toBe("");
  });
});
