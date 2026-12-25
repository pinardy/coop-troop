import { describe, expect, it } from "vitest";
import { FLOCK, FLOCK_ORDER, RAIDER_ORDER, type FlockId } from "../../game";
import { adviceOn, goodAgainst } from "./advice";

describe("advice on a raider that has yet to come", () => {
  it("names only chickens there are to be had", () => {
    for (const kind of RAIDER_ORDER) for (const hand of [[], ["henrietta", "goldie"], ["tom", "rusty", "ziggy"], [...FLOCK_ORDER]] as FlockId[][]) {
      const { lines, good, also } = adviceOn(kind, hand);
      expect(good.every((k) => hand.includes(k))).toBe(true);
      expect(new Set(good).size).toBe(good.length);
      const said = [...lines, ...also.map((k) => FLOCK[k].name)].join(" ");
      // Everybody who is marked is in the words too, one way or the other, and once will do.
      for (const k of good) expect(said, kind).toContain(FLOCK[k].name);
      for (const k of also) expect(lines.join(" ")).not.toContain(FLOCK[k].name);
    }
  });

  it("is of a raider as it sets out", () => {
    expect(adviceOn("mole", []).lines[0]).toBe("Nothing thrown can reach it down there.");
    expect(adviceOn("hawk", ["tom"]).lines).toEqual(["Flies over one chicken and lands behind her.", "It cannot fly over Tom."]);
  });

  it("puts the same chicken first as the yard would", () => {
    expect(goodAgainst("bucket", FLOCK_ORDER)).toEqual(["ziggy", "maggie", "tom"]);
    expect(adviceOn("bucket", FLOCK_ORDER)).toMatchObject({ lines: ["The eggs have to break the bucket first.", "Ziggy's quills go straight through it."], also: ["maggie", "tom"] });
    expect(goodAgainst("rat", FLOCK_ORDER)).toEqual([]);
  });

  it("has a line more on a boss that has something new to do tonight once it is half beaten", () => {
    for (const kind of ["reynard", "bruin", "boreas", "tusker", "stilts"] as const) {
      const [before, now] = [false, true].map((halfway) => adviceOn(kind, FLOCK_ORDER, halfway).lines);
      expect(now.slice(0, -1)).toEqual(before);
      expect(now[now.length - 1]).toMatch(/^Half beaten, /);
    }
    expect(adviceOn("fox", FLOCK_ORDER, true)).toEqual(adviceOn("fox", FLOCK_ORDER));
  });
});
