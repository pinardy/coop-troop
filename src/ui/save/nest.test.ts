import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FLOCK_ORDER, HATCH_AFTER, HZ, LEVELS, NEST_AFTER, OFFERS, RUSH_ID, act, botStep, chicksOut, costOf, nightWork, newGame, pickLoadout, step,
  type Chicks, type Game, type Nest, type NightWork, type Traits,
} from "../../game";
import type { Outcome } from "../battle/outcome";
import { forgetNight, keepNight, nightText, readNight, yardFor } from "./resume";
import { afterAny, afterNight, afterPair, readSave, type Save } from "./save";
import { codeOf, readCode } from "./savecode";

beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const outcome = (work?: NightWork, won = true) => ({ won, stars: won ? 3 : 0, bales: 5, waves: 9, met: [], feat: false, hard: false, corn: 0, score: 0, loadout: [], work }) as Outcome;
const memory = Object.fromEntries((["goldie", "tom"] as const).map((k) => [k, { nights: NEST_AFTER, did: 0, best: 0, trait: OFFERS[k][0] }]));
const nest: Nest = {
  egg: { kind: "goldie", other: "tom", traits: ["company", "steady"], warm: 1 },
  chicks: [{ kind: "pip", traits: ["sport", "company"], name: 4, age: 2, along: true }, { kind: "duke", traits: ["keen", "sport"], name: 11, age: 4, along: false }],
};

describe("a save with a nest", () => {
  it("is as it was from before there was one", () => {
    const old = readSave({ stars: { 1: 3, 2: 2 }, memory });
    expect(old.nest).toEqual({ egg: null, chicks: [] });
    expect(readSave(JSON.parse(JSON.stringify(old)))).toEqual(old);
    for (const no of [null, 5, "", "zz", [], { egg: 1 }]) expect(readSave({ nest: no }).nest).toEqual({ egg: null, chicks: [] });
  });

  it("goes with the code in a few letters, and in none at all when there is nothing in it", async () => {
    const none = readSave({}), save = readSave({ memory, nest });
    expect(save.nest).toEqual(nest);
    const [code, without] = await Promise.all([codeOf(save), codeOf({ ...save, nest: { egg: null, chicks: [] } })]);
    expect(((await readCode(code, none)) as Save).nest).toEqual(nest);
    expect(((await readCode(without, none)) as Save).nest).toEqual({ egg: null, chicks: [] });
    const four: Nest = { egg: null, chicks: FLOCK_ORDER.slice(9, 13).map((kind, i) => ({ kind, traits: [OFFERS[kind][0], OFFERS[kind][1]], name: i * 7, age: i, along: i % 2 > 0 })) };
    const full = await codeOf({ ...save, nest: four });
    // And a few for its name, which is only there once.
    expect(full.length - without.length).toBeLessThanOrEqual(36);
    expect(((await readCode(full, none)) as Save).nest).toEqual(four);
  });

  it("is warmed and grown by any night held, alone or with two, and by none that is lost", () => {
    const save = readSave({ memory, nest });
    const work: NightWork = { at: 8, did: { goldie: 5, tom: 6, pip: 7 }, chicks: ["pip"] };
    for (const after of [afterNight(save, LEVELS[7], outcome(work), 0, 0), afterAny(save, outcome(work)), afterPair(save, 8, outcome(work))]) {
      expect(after.nest.egg?.warm).toBe(2);
      expect(after.nest.chicks.map((c) => c.age)).toEqual([3, 4]);
      expect(after.memory.pip?.nights).toBe(1);
    }
    expect(afterNight(save, LEVELS[7], outcome(undefined, false), 0, 0).nest).toEqual(nest);
    const hatched = afterAny({ ...save, nest: { ...nest, egg: { ...nest.egg!, warm: HATCH_AFTER - 1 } } }, outcome(work)).nest;
    expect(hatched.egg).toBeNull();
    expect(hatched.chicks.map((c) => [c.kind, c.age])).toEqual([["pip", 3], ["duke", 4], ["goldie", 0]]);
  });
});

describe("a kept night with a chick", () => {
  const chicks: Chicks = { goldie: { name: 3, size: 1, traits: ["company", "steady"] }, tom: { name: 5, size: 4, traits: ["early", "company"] } };
  const traits: Traits = { goldie: { id: "keen", grown: true }, henrietta: { id: "steady", grown: true } };
  const kept = (level = 8) => {
    const yard = { level, go: 1 };
    const plain = yardFor(yard);
    const g = newGame(plain, 77, { traits, chicks });
    const loadout = pickLoadout(FLOCK_ORDER, plain);
    const play = (g: Game, n: number) => {
      for (let i = 0; i < n; i++) {
        botStep(g, loadout, { promote: true });
        step(g);
      }
      return { ...g, events: [] };
    };
    play(g, 60 * HZ);
    keepNight(yard, { g, hard: false, loadout, met: [] });
    return { g, play, o: JSON.parse(nightText()!) };
  };

  it("goes on with her as she was", () => {
    const { g, play } = kept();
    const back = readNight(nightText()!)!.g;
    expect(back.chicks).toEqual(chicks);
    expect(costOf(back, "goldie")).toBe(35);
    expect(play(back, 60 * HZ)).toEqual(play(g, 60 * HZ));
    back.status = "won";
    expect(nightWork(back)?.chicks).toContain("goldie");
  });

  it("loads from before there were any, with everybody grown", () => {
    const yard = { level: 8, go: 1 };
    const g = newGame(yardFor(yard), 5, { traits });
    act(g, { k: "place", bird: "goldie", row: 0, col: 0 });
    keepNight(yard, { g, hard: false, loadout: ["goldie"], met: [] });
    const o = JSON.parse(nightText()!);
    delete o.g.chicks;
    const back = readNight(JSON.stringify(o))!.g;
    expect([back.chicks, back.traits]).toEqual([{}, traits]);
  });

  it("is dropped if one makes no sense, or does not belong there", () => {
    const { o } = kept();
    const spoilt = (over: object) => readNight(JSON.stringify({ ...o, g: { ...o.g, ...over } }));
    expect(spoilt({})).not.toBeNull();
    for (const no of [
      7, [1], { yeti: chicks.goldie }, { goldie: null }, { goldie: { ...chicks.goldie, size: 5 } }, { goldie: { ...chicks.goldie, name: 200 } },
      { goldie: { ...chicks.goldie, traits: ["company", "early"] } },
    ]) expect(spoilt({ chicks: no })).toBeNull();
    // Three traits at once.
    expect(spoilt({ traits: { ...o.g.traits, goldie: { id: "keen", grown: true } } })).toBeNull();
    const rush = kept(RUSH_ID).o;
    expect(rush.g.chicks).toEqual({});
    expect(readNight(JSON.stringify({ ...rush, g: { ...rush.g, chicks } }))).toBeNull();
  });

  it("is told who is along by who the player says goes", () => {
    expect(Object.keys(chicksOut(nest.chicks))).toEqual(["pip"]);
  });
});
