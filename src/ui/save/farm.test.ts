import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { DAILY_ID, ENDLESS, FLOCK_ORDER, HZ, LEVELS, LOADOUT, EGG_YARDS, SPECIALS, WHOLE_FARM, botStep, dailyLevel, farmCost, farmed, newGame, pickLoadout, step } from "../../game";
import type { Outcome } from "../battle/outcome";
import { forgetNight, keepNight, nightText, readNight } from "./resume";
import { BARN_GIFT, afterNight, build, canBuild, farmHere, inBarn, readSave, unbuild, type Save } from "./save";
import { codeOf, readCode } from "./savecode";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

const read = (o: object): Save => readSave(o);
const rich = (farm = {}) => read({ barn: { corn: 1500, gift: 0, farm } });

describe("the barn in a save", () => {
  it("has something for the nights already held, once", () => {
    const old = read({ stars: { 1: 3, 2: 1, 101: 2 } });
    expect(old.barn).toEqual({ corn: 3 * BARN_GIFT, gift: 3 * BARN_GIFT, farm: {} });
    const again = read({ ...old, stars: { ...old.stars, 3: 3 } });
    expect(again.barn).toEqual(old.barn);
    expect(read({}).barn.corn).toBe(0);
  });

  it("makes nothing out of a barn that has been spoiled", () => {
    for (const barn of [null, 7, "corn", [], { corn: "lots", farm: 3 }]) expect(read({ stars: { 1: 3 }, barn }).barn).toEqual({ corn: 0, gift: 0, farm: {} });
    const s = read({ barn: { corn: 100.9, gift: 1e9, farm: WHOLE_FARM } });
    expect(s.barn.corn).toBe(100);
    expect(s.barn.gift).toBe(100);
    expect(inBarn(s)).toBeGreaterThanOrEqual(0);
  });

  it("is spent on what is built, and has it all back again", () => {
    const start = rich();
    const one = build(start, "store");
    expect(one.barn.farm).toEqual({ store: 1 });
    expect(inBarn(one)).toBe(1440);
    const two = build(one, "store");
    expect(inBarn(unbuild(two, "store"))).toBe(1440);
    expect(unbuild(unbuild(two, "store"), "store")).toEqual(start);
    expect(unbuild(start, "bell")).toBe(start);
    const all = rich(WHOLE_FARM);
    expect(inBarn(all)).toBe(1500 - farmCost(WHOLE_FARM));
    expect(canBuild(all, "store")).toBe(false);
    const poor = read({});
    expect(build(poor, "pan")).toBe(poor);
  });

  it("fills on the nights with stars, the daily yard and the endless night", () => {
    const o: Outcome = { won: true, stars: 2, bales: 3, waves: 7, met: [], feat: false, hard: false, corn: 0, score: 900, loadout: [], barn: 40 };
    const gets = (level: Parameters<typeof afterNight>[1]) => afterNight(read({}), level, o, 0, 0).barn.corn;
    for (const l of [LEVELS[0], SPECIALS[0], ENDLESS, dailyLevel("2026-03-04")]) expect(gets(l)).toBe(40);
    expect(gets(EGG_YARDS[0])).toBe(0);
  });

  it("tells a yard whether the farm is used there", () => {
    const s = rich({ store: 1 });
    expect(farmHere(s, LEVELS[0])).toMatchObject({ farm: { store: 1 }, built: true, off: false, fills: true });
    expect(farmHere(s, { ...LEVELS[0], id: DAILY_ID, daily: "2026-03-04" } as never)).toMatchObject({ farm: undefined, fills: true });
    expect(farmHere({ ...s, farming: false }, LEVELS[0])).toMatchObject({ farm: undefined, built: true, off: true });
    expect(read({}).farming).toBe(true);
    expect(read({ farming: false }).farming).toBe(false);
  });

  it("goes along in a code, and a seventh card stays", async () => {
    const s = read({ barn: { corn: 900, gift: 100, farm: { store: 2, perch: 1 } }, loadout: FLOCK_ORDER });
    expect(s.loadout).toHaveLength(LOADOUT + 1);
    const back = await readCode(await codeOf(s), read({}));
    expect(back).toMatchObject({ barn: s.barn });
    // Whether it is used is for each device to say.
    expect(await readCode(await codeOf({ ...s, farming: false }), read({}))).toMatchObject({ farming: true });
  });
});

describe("a kept night with the farm", () => {
  it("goes on as it would have", () => {
    const level = farmed(LEVELS[7], WHOLE_FARM);
    const loadout = pickLoadout(FLOCK_ORDER, level);
    const g = newGame(level, 77);
    const play = (g: ReturnType<typeof newGame>, n: number) => {
      for (let i = 0; i < n; i++) {
        botStep(g, loadout, { promote: true });
        step(g);
      }
      return { ...g, events: [] };
    };
    play(g, 60 * HZ);
    keepNight({ level: 8, go: 1 }, { g, hard: false, loadout, met: [] });
    const back = readNight(nightText()!);
    expect(back?.g.level.farm).toEqual(WHOLE_FARM);
    expect(back?.loadout).toHaveLength(LOADOUT + 1);
    expect(play(back!.g, 60 * HZ)).toEqual(play(g, 60 * HZ));
    forgetNight();
  });
});
