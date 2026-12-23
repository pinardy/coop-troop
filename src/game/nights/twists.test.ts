import { describe, expect, it } from "vitest";
import { ROWS, TWISTS, TWIST_FROM, TWIST_ORDER, botStep, dailyLevel, dealtLevel, makePlan, newGame, twistWords, withTwist, type TwistId } from "../index";
import { shareText } from "../../ui/battle/share";
import { playOut } from "../testkit";

const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));
const year = days(TWIST_FROM, 365);
const first = (id: TwistId) => year.map(dailyLevel).find((l) => l.twist === id)!;

describe("the daily yard's twist", () => {
  it("leaves the yards before there were any as they were, raids and all", () => {
    // Worked out before there were twists, from the first of October to the day before the first.
    let h = 0;
    for (const key of days("2026-10-01", 86)) {
      const l = dailyLevel(key);
      expect(l.twist).toBeUndefined();
      for (const c of JSON.stringify([l, makePlan(l, 1)])) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
    }
    expect(h).toBe(-628686562);
  });

  it("is there every day from then on, the same whenever it is asked for, and never the same two days running", () => {
    const seen = year.map((k) => dailyLevel(k).twist);
    expect(seen.every((t) => t && TWIST_ORDER.includes(t))).toBe(true);
    expect(year.map((k) => dailyLevel(k))).toEqual(year.map((k) => dailyLevel(k)));
    expect(seen.filter((t, i) => i && t === seen[i - 1]).length).toBeLessThan(5);
    for (const t of TWIST_ORDER) expect(seen.filter((s) => s === t).length, t).toBeGreaterThan(25);
  });

  it("makes sense in the yard it is in, changes something there, and has words to say what", () => {
    for (const key of year) {
      const plain = dealtLevel(key), l = dailyLevel(key), id = l.twist!;
      expect(TWISTS[id].fits(plain)).toBe(true);
      expect({ ...l, twist: undefined }).not.toEqual({ ...plain, twist: undefined });
      expect(twistWords(l)!.name && twistWords(l)!.line).toBeTruthy();
      expect(l.given).toHaveLength(6);
      expect(new Set(l.given).size).toBe(6);
      if (l.terrain?.pond) expect(l.given).toContain("puddles");
    }
    expect(twistWords(dailyLevel("2026-12-25"))).toBeNull();
  });

  it("leaves nobody like Henrietta on a day without her, and somebody who throws", () => {
    for (const l of year.map((k) => withTwist(dealtLevel(k), "nohen"))) {
      expect(l.given).not.toContain("henrietta");
      expect(l.given).not.toContain("pip");
      expect(l.given!.some((k) => ["puddles", "ziggy", "duke"].includes(k))).toBe(true);
    }
  });

  it("sends one kind of raider and says which, or half the corn, or no bales", () => {
    const alone = first("alone");
    expect(new Set(makePlan(alone, 1).flatMap((w) => w.spawns.map((s) => s.kind)))).toEqual(new Set(Object.keys(alone.pool)));
    expect(Object.keys(alone.pool)).toHaveLength(1);
    expect(twistWords(alone)!.name).toMatch(/^Only (bucket foxes|weasels|hawks|badgers)$/);
    expect(newGame(first("lean"), 1).corn).toBe(90);
    expect(newGame(first("bare"), 1).bales.filter((b) => b.state === "gone")).toHaveLength(ROWS);
  });

  it("goes with the result, and a day with no bales says nothing of them", () => {
    const end = (id: TwistId) => { const l = first(id), g = newGame(l, 1); g.status = "won"; return shareText(l.daily!, g).split("\n"); };
    expect(end("rain")[1]).toBe("Today: Rain");
    expect(end("rain")[3]).toMatch(/^Bales ●●●●●, wave/);
    expect(end("bare").slice(1)).toEqual(["Today: No bales", expect.stringMatching(/^Held, score/), expect.stringMatching(/^Wave /)]);
    const old = dailyLevel("2026-12-25");
    expect(shareText(old.daily!, newGame(old, 1)).split("\n")).toHaveLength(3);
  });

  it("is never one that most days cannot be held with", () => {
    for (const id of TWIST_ORDER) {
      const yards = days("2027-01-01", 24).map(dealtLevel).filter((l) => TWISTS[id].fits(l)).map((l, i) => withTwist(l, id, i));
      const won = yards.filter((l) => playOut(newGame(l, 1), (g) => botStep(g, l.given!)).status === "won").length;
      console.log(`${id}: held ${won} of ${yards.length}`);
      expect(won / yards.length, id).toBeGreaterThan(0.5);
    }
  }, 240000);
});
