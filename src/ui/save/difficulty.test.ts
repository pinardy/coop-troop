import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EASY, FLOCK_ORDER, HZ, LEVELS, atDifficulty, botStep, levelById, newGame, pickLoadout, step } from "../../game";
import type { Outcome } from "../battle/outcome";
import { forgetNight, keepNight, nightText, nightWords, readNight } from "./resume";
import { afterNight, earned, flockOf, held, medalsOf, readSave, reach, type Save } from "./save";
import { codeOf, compare, readCode } from "./savecode";

const none = readSave({});
const after = (s: Save, id: number, more: Partial<Outcome>) =>
  afterNight(s, levelById(id), { won: true, stars: 1, bales: 3, waves: 7, met: ["fox"], feat: false, hard: false, corn: 0, score: 900, loadout: [], ...more }, 0, 0);
const won = (s: Save, id: number) => { const m = medalsOf(s, id); return [m.easy, m.normal, m.hard]; };

describe("a night held on Easy", () => {
  it("is held: one star, whoever joins, what comes next, and the bronze medal alone", () => {
    const s = after(none, 1, { easy: true });
    expect(s).toMatchObject({ stars: { 1: 1 }, easy: { 1: true }, hard: {}, diff: "easy" });
    expect(won(s, 1)).toEqual([true, false, false]);
    expect([held(s), reach(s), earned(s)]).toEqual([1, 2, 1]);
    expect(flockOf(s)).toContain("tom");
    // However often.
    expect(after(s, 1, { easy: true })).toEqual(s);
  });

  it("lowers nothing that was won before", () => {
    const best = after(none, 1, { stars: 3, feat: true });
    const s = after(best, 1, { easy: true });
    expect(s).toMatchObject({ stars: { 1: 3 }, feats: { 1: true } });
    expect(won(s, 1)).toEqual([true, true, false]);
  });

  it("has the silver to come, for holding it on Normal with one star or more", () => {
    for (const stars of [1, 3]) {
      const s = after(after(none, 1, { easy: true }), 1, { stars });
      expect(s).toMatchObject({ stars: { 1: stars }, owed: {}, diff: "normal" });
      expect(won(s, 1)).toEqual([true, true, false]);
    }
  });

  it("leaves nothing but the difficulty when it is lost", () => {
    expect(after(none, 1, { won: false, stars: 0, easy: true })).toMatchObject({ stars: {}, easy: {}, owed: {}, diff: "easy" });
  });
});

it("a night held on Hard before it has been on Normal is held, with the gold medal and a star", () => {
  const s = after(none, 2, { hard: true, stars: 0 });
  expect(s).toMatchObject({ stars: { 2: 1 }, hard: { 2: true } });
  expect(won(s, 2)).toEqual([false, false, true]);
  expect(earned(s)).toBe(2);
  expect(won(after(s, 2, { easy: true }), 2)).toEqual([true, false, true]);
  expect(won(after(s, 2, { stars: 2 }), 2)).toEqual([false, true, true]);
});

describe("medals and the save", () => {
  it("are silver for every star in one from before there was Easy, and gold for what was held the hard way", () => {
    const old = readSave({ stars: { 1: 3, 2: 1 }, hard: { 1: true } });
    expect([won(old, 1), won(old, 2), won(old, 3)]).toEqual([[false, true, true], [false, true, false], [false, false, false]]);
    expect(earned(old)).toBe(5);
    expect(old.diff).toBe("normal");
  });

  it("are read back warily", () => {
    for (const bad of [null, 4, "x", [], { 1: "yes" }]) expect(readSave({ easy: bad, owed: bad, diff: bad })).toEqual(none);
    // Not without having been held, not owed without a medal that says how, and no more than the one star where it is.
    expect(readSave({ easy: { 1: true }, owed: { 1: true } })).toEqual(none);
    expect(readSave({ stars: { 1: 2 }, owed: { 1: true } })).toMatchObject({ stars: { 1: 2 }, owed: {} });
    expect(readSave({ stars: { 1: 3 }, easy: { 1: true }, owed: { 1: true } }).stars).toEqual({ 1: 1 });
  });

  it("go with the save as a code, but for the difficulty last played", async () => {
    const s = after(after(after(none, 1, { easy: true }), 2, { hard: true }), 3, { easy: true });
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(await readCode(await codeOf(s), none)).toEqual({ ...s, diff: "normal" });
    expect(compare(none, s).find((l) => l.what === "Held on Easy")).toMatchObject({ here: 0, there: 2 });
  });
});

describe("a night on Easy, left and gone back to", () => {
  beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }));
  afterEach(() => {
    forgetNight();
    vi.unstubAllGlobals();
  });

  it("comes back easy, and plays out as it would have", () => {
    const level = atDifficulty(LEVELS[6], "easy"), cards = pickLoadout(FLOCK_ORDER, level), g = newGame(level, 4242);
    const play = (y: typeof g, n: number) => { for (let i = 0; i < n && y.status === "playing"; i++) { botStep(y, cards); step(y); } };
    play(g, 100 * HZ);
    keepNight({ level: 7, go: 1 }, { g, hard: false, loadout: cards, met: ["fox"] });
    const back = readNight(nightText()!)!;
    expect(back).toMatchObject({ hard: false, g: { level: { easy: true, price: EASY.price } } });
    expect(nightWords(back)).toMatch(/^Night 7, on Easy, wave/);
    play(g, 500 * HZ);
    play(back.g, 500 * HZ);
    expect(back.g).toEqual({ ...g, level: back.g.level });
  });

  it("kept from before there was Easy is as it was", () => {
    const g = newGame(LEVELS[6], 1);
    keepNight({ level: 7, go: 1 }, { g, hard: false, loadout: [], met: [] });
    const { easy: _, ...old } = JSON.parse(nightText()!);
    expect(readNight(JSON.stringify(old))!.g.level).toEqual(LEVELS[6]);
  });
});
