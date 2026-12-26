import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLOCK, FLOCK_ORDER } from "../../game";
import { drawnAt, drawnIn } from "./chicks";
import { dressOf, dressed, lookOn, setLooks, setTheirLooks } from "./looks";

describe("a look of her own", () => {
  it("is other feathers and something to wear, for every one of them, on the same bird", () => {
    for (const k of FLOCK_ORDER) {
      const def = dressed(k), { colors, spots: _, ...worn } = dressOf(def)!;
      expect(colors.body, k).not.toBe(FLOCK[k].colors.body);
      expect(Object.keys(worn).length, k).toBeGreaterThan(0);
      expect({ ...def.look, spots: 0 }).toEqual({ ...FLOCK[k].look, spots: 0 });
      expect([def.size, def.breed]).toEqual([FLOCK[k].size, FLOCK[k].breed]);
    }
    expect(new Set(FLOCK_ORDER.map((k) => dressed(k).colors.body)).size).toBe(FLOCK_ORDER.length);
  });

  it("is on whoever has it on, and a chick wears it too", () => {
    const g = { chicks: {} };
    expect(drawnIn(g, "dot")).toBe(FLOCK.dot);
    setLooks(["dot"]);
    expect(drawnIn(g, "dot")).toBe(dressed("dot"));
    expect(drawnIn(g, "tom")).toBe(FLOCK.tom);
    const chick = drawnAt("dot", 1);
    expect(chick.young).toBeGreaterThan(0);
    expect(dressOf(chick)).toBe(dressOf(dressed("dot")));
    setLooks([]);
    expect(drawnAt("dot", 1)).not.toBe(chick);
    expect(dressOf(drawnAt("dot", 1))).toBeUndefined();
  });

  it("is kept apart for two, and whatever comes over the link that is not one of the flock is dropped", () => {
    setLooks(["pip"]);
    setTheirLooks(["fox", "dolly", 4, "dolly"]);
    expect([lookOn("pip"), lookOn("pip", true), lookOn("dolly"), lookOn("dolly", true)]).toEqual([true, false, false, true]);
    for (const junk of [undefined, null, "dolly", { dolly: true }]) {
      setTheirLooks(junk);
      expect(FLOCK_ORDER.some((k) => lookOn(k, true))).toBe(false);
    }
    setLooks([]);
  });

  it("changes nothing about a night: no rule knows there are looks", () => {
    const dir = new URL("../../game", import.meta.url).pathname + "/";
    const rules = readdirSync(dir, { encoding: "utf8", recursive: true }).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    expect(rules.filter((f) => /\/looks["']|\blookOn\b|\blooksWon\b/.test(readFileSync(dir + f, "utf8")))).toEqual([]);
  });
});
