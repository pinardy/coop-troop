import { describe, expect, it } from "vitest";
import { SHOWDOWN, SHOWDOWN_ID, actsFor, acted, atDifficulty, newGame, spawn, step } from "../../game";
import { nextGoal } from "../pages/goals";
import { keepNight, nightText, readNight } from "./resume";
import { afterNight, earned, medalsOf, readSave, showdownIn, showdownWaits, type Save } from "./save";
import { codeOf, readCode } from "./savecode";

// Slink's own night in the save: when it opens, what holding it leaves behind, and a night of it kept part way.

const beat = (beaten: number, more: Partial<Save> = {}) => readSave({ rival: { birds: {}, lanes: [], beaten }, ...more });
const out = (over: object) => ({ won: true, stars: 3, bales: 5, waves: 10, met: [], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...over }) as never;

describe("Slink's own night, in the save", () => {
  it("opens once he has been beaten ten times, and stays open", () => {
    expect([beat(1), beat(9), beat(10), beat(40)].map(showdownIn)).toEqual([9, 1, 0, 0]);
    expect(showdownIn(beat(0))).toBe(10);
    expect(showdownIn(beat(0, { showdown: 2 }))).toBe(0);
    expect([beat(9), beat(10), beat(10, { showdown: 1 })].map(showdownWaits)).toEqual([false, true, false]);
  });

  it("is the next thing to do while he waits, and not after", () => {
    expect(nextGoal(beat(10), "2026-12-24").start).toEqual({ level: SHOWDOWN_ID });
    for (const s of [beat(9), beat(10, { showdown: 2 })]) expect(nextGoal(s, "2026-12-24").start).not.toEqual({ level: SHOWDOWN_ID });
  });

  it("has a medal for each way it has been held, and no stars", () => {
    const lost = afterNight(beat(10), SHOWDOWN, out({ won: false }), 0, 0);
    expect(lost.showdown).toBe(0);
    const once = afterNight(lost, SHOWDOWN, out({}), 0, 0);
    expect(medalsOf(once, SHOWDOWN_ID)).toEqual({ easy: false, normal: true, hard: false });
    const twice = afterNight(once, SHOWDOWN, out({ hard: true }), 0, 0);
    expect(medalsOf(twice, SHOWDOWN_ID)).toEqual({ easy: false, normal: true, hard: true });
    expect(earned(twice)).toBe(earned(lost));
    expect(twice.stars).toEqual({});
    expect(twice.rival!.beaten).toBe(10);
  });

  it("goes with the code, and nothing else will do", async () => {
    const save = beat(10, { showdown: 6 });
    expect(await readCode(await codeOf(save), readSave({}))).toMatchObject({ showdown: 6 });
    for (const bad of ["x", -1, null, {}]) expect(readSave({ showdown: bad }).showdown).toBe(0);
    expect(readSave({ showdown: 99 }).showdown).toBe(7);
  });
});

describe("a night of it kept part way", () => {
  const kept = (grand: boolean) => {
    const level = acted(atDifficulty(SHOWDOWN, "easy"), actsFor(SHOWDOWN, null, 11));
    const g = newGame(level, 4);
    g.wave = grand ? g.plan.length : 3;
    spawn(g, "slink", 2);
    for (let i = 0; i < 90; i++) step(g);
    if (grand) {
      g.raiders[0].hp = 1;
      step(g);
    }
    keepNight({ level: SHOWDOWN_ID, go: 0 }, { g, hard: false, loadout: ["goldie"], met: [] });
    return { g, text: nightText()! };
  };

  it("comes back with his tricks in the same order, and him at the same one", () => {
    for (const grand of [false, true]) {
      const { g, text } = kept(grand);
      const back = readNight(text)!;
      expect(back.g.level.showdown).toEqual(g.level.showdown);
      expect(back.g.raiders).toEqual(g.raiders);
      expect(back.g.raiders.find((r) => r.kind === "slink")!.grand).toBe(grand ? 1 : undefined);
    }
  });

  it("is nothing at all with a trick he has not got", () => {
    const { text } = kept(true);
    const spoil = (over: object) => {
      const o = JSON.parse(text);
      Object.assign(o.g.raiders.find((r: { kind: string }) => r.kind === "slink"), over);
      return readNight(JSON.stringify(o));
    };
    expect(spoil({})).not.toBeNull();
    for (const bad of [{ plan: "ladder" }, { grand: 7 }, { grand: 3 }, { plan: undefined }]) expect(spoil(bad), JSON.stringify(bad)).toBeNull();
  });
});
