import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DAILY_ID, ENDLESS, FLOCK_ORDER, GROWN_AFTER, HZ, LEVELS, OFFERS, RUSH_ID, TRAIT_AFTER, act, botStep, memoryWords, newGame, nightWork, packMemory,
  pairLevel, pickLoadout, readMemory, remember, sandboxLevel, step, takesTraits, traitStage, traitsOf, undo, versusLevel, type FlockId, type Game,
  type Level, type Memories, type NightWork, type Traits,
} from "../../game";
import { put } from "../../game/testkit";
import type { Outcome } from "../battle/outcome";
import { toldOf } from "../flock/Traits";
import { forgetNight, keepNight, nightText, readNight, yardFor } from "./resume";
import { afterAny, afterNight, afterPair, pickTrait, readSave, traitsWaiting, type Save } from "./save";
import { codeOf, readCode } from "./savecode";

beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const outcome = (work?: NightWork, won = true) => ({ won, stars: won ? 3 : 0, bales: 5, waves: 9, met: [], feat: false, hard: false, corn: 0, score: 0, loadout: [], work }) as Outcome;
/** A night that has come to its end, with these called out in it. */
// On bare grass, since where the ponds are in a daily yard goes by the day.
function over(level: Level, called: readonly FlockId[], status: Game["status"] = "won"): Game {
  const g = newGame({ ...level, startCorn: 9000, terrain: undefined }, 3);
  called.forEach((k, i) => put(g, k, i % 5, 3));
  g.status = status;
  return g;
}
const nights = (n: number, kind: FlockId = "goldie"): Memories => ({ [kind]: { nights: n, did: n * 100, best: 100, at: 8 } });

describe("what a night is remembered by", () => {
  it("is who was called out, if it was held", () => {
    const g = over(LEVELS[7], ["goldie", "tom"]);
    g.tally.did.goldie!.earned = 425;
    g.tally.did.tom!.helped = 31;
    expect(nightWork(g)).toEqual({ at: 8, did: { goldie: 425, tom: 31 } });
    expect(nightWork(over(LEVELS[7], ["goldie"], "lost"))).toBeUndefined();
    // Not whoever was put there for the player, nor one who was taken back.
    const cart = newGame(LEVELS.concat()[0], 1);
    act(cart, { k: "place", bird: "goldie", row: 0, col: 0 });
    undo(cart);
    cart.status = "won";
    expect(nightWork(cart)).toEqual({ at: 1, did: {} });
  });

  it("counts wherever a night can be held, and ten waves of the endless one", () => {
    const at = (l: Level) => nightWork(over(l, ["pip"]))?.at;
    expect([RUSH_ID, DAILY_ID].map((level) => at(yardFor({ level, go: 1 })))).toEqual([RUSH_ID, DAILY_ID]);
    expect(at({ ...LEVELS[3], own: true })).toBe(-4);
    expect(at(sandboxLevel(LEVELS[3]))).toBeUndefined();
    expect(at(versusLevel(0))).toBeUndefined();
    const g = over(ENDLESS, ["pip"], "lost");
    g.wave = 10;
    expect(nightWork(g)).toBeUndefined();
    g.wave = 11;
    expect(nightWork(g)?.at).toBe(0);
  });

  it("is each player's own with two, and puts down to nobody what both had a hand in", () => {
    const g = newGame(pairLevel({ ...LEVELS[7], startCorn: 9000 }), 3);
    act(g, { k: "place", bird: "goldie", row: 0, col: 0 }, 0);
    act(g, { k: "place", bird: "tom", row: 0, col: 5 }, 1);
    act(g, { k: "place", bird: "pip", row: 1, col: 1 }, 0);
    act(g, { k: "place", bird: "pip", row: 2, col: 1 }, 1);
    act(g, { k: "place", bird: "dot", row: 3, col: 1 }, 1);
    act(g, { k: "undo" }, 1);
    for (const k of ["goldie", "tom", "pip"] as const) Object.assign(g.tally.did[k]!, { dealt: 50, earned: 50, helped: 50 });
    g.status = "won";
    expect(nightWork(g)?.did).toEqual({ goldie: 50, pip: 0 });
    g.who = 1;
    expect(nightWork(g)?.did).toEqual({ tom: 50, pip: 0 });
  });

  it("adds up, with the best of them and where it was", () => {
    let m: Memories = {};
    for (const [at, did] of [[3, 200], [101, 900], [8, 400]]) m = remember(m, { at, did: { henrietta: did } });
    expect(m).toEqual({ henrietta: { nights: 3, did: 1500, best: 900, at: 101 } });
    expect(remember(m, undefined)).toBe(m);
    expect(memoryWords("henrietta", m.henrietta)).toEqual(["3 nights held with her.", "1,500 damage in all, 900 of it on her best night, Market day."]);
    expect(memoryWords("tom", { nights: 1, did: 12, best: 12, at: 8 })).toEqual(["1 night held with him.", "12 bites taken on night 8."]);
    expect(memoryWords("flo", undefined)).toEqual(["No nights held with her yet."]);
    expect(memoryWords("flo", { nights: 2, did: 0, best: 0 })).toEqual(["2 nights held with her."]);
  });

  it("goes into the save once, however the night was played", () => {
    const save = readSave({ stars: { 1: 3 } });
    const work = { at: 1, did: { goldie: 300 } };
    const one = { goldie: { nights: 1, did: 300, best: 300, at: 1 } };
    expect(afterNight(save, LEVELS[0], outcome(work), 0, 0).memory).toEqual(one);
    expect(afterAny(save, outcome(work)).memory).toEqual(one);
    expect(afterPair(save, 1, outcome(work)).memory).toEqual(one);
    expect(afterNight(save, LEVELS[0], outcome(undefined, false), 0, 0).memory).toEqual({});
  });
});

describe("a trait", () => {
  it("is there to pick after five nights, and grows after twenty", () => {
    expect([0, 4, 5, 19, 20, 300].map((n) => traitStage({ nights: n, did: 0, best: 0 }))).toEqual([0, 0, 1, 1, 2, 2]);
    const early = readSave({ memory: nights(TRAIT_AFTER - 1) });
    expect(traitsWaiting(early)).toEqual([]);
    expect(pickTrait(early, "goldie", "steady").memory).toBe(early.memory);
    const save = readSave({ memory: nights(TRAIT_AFTER) });
    expect(traitsWaiting(save)).toEqual(["goldie"]);
    expect(traitsOf(save.memory)).toEqual({});
    const steady = pickTrait(save, "goldie", "steady");
    expect(traitsWaiting(steady)).toEqual([]);
    expect(traitsOf(steady.memory)).toEqual({ goldie: { id: "steady", grown: false } });
    // She has one at a time, out of those that are hers, and another costs nothing.
    const other = pickTrait(steady, "goldie", "company");
    expect(other).toEqual({ ...steady, memory: { goldie: { ...steady.memory.goldie, trait: "company" } } });
    expect(pickTrait(other, "goldie", "pockets").memory).toBe(other.memory);
    expect(traitsOf(readSave({ memory: { goldie: { nights: GROWN_AFTER, did: 0, best: 0, trait: "keen" } } }).memory)).toEqual({ goldie: { id: "keen", grown: true } });
  });

  it("is not waiting for somebody who has not joined", () => {
    expect(traitsWaiting(readSave({ memory: nights(9, "duke") }))).toEqual([]);
  });

  it("is told of on the night it comes, and again when it grows if she has one", () => {
    const n = (k: number, trait?: "steady"): Memories => ({ goldie: { nights: k, did: 0, best: 0, trait } });
    expect(toldOf(n(4), n(5))).toEqual([{ kind: "goldie", grown: false }]);
    expect(toldOf(n(5), n(6))).toEqual([]);
    expect(toldOf(n(19, "steady"), n(20, "steady"))).toEqual([{ kind: "goldie", grown: true }]);
    expect(toldOf(n(19), n(20))).toEqual([]);
  });
});

describe("a save with memories", () => {
  /** Every chicken, with more behind her than anybody will ever have. */
  const all = (i: number): Save => readSave({
    memory: Object.fromEntries(FLOCK_ORDER.map((k, n) => [
      k,
      { nights: 37 + ((n * 53 + i) % 200), did: 123456 + n * 9871, best: 4321 + n * 377, at: [8, 20, 104, 0, -1, -4][n % 6], trait: OFFERS[k][(n + i) % OFFERS[k].length] },
    ])),
  });
  const none = readSave({});

  it("is as it was from before there were any", () => {
    expect(none.memory).toEqual({});
    expect(readSave({ stars: { 1: 3, 2: 2 }, upgrades: ["goldie"] })).toMatchObject({ memory: {}, stars: { 1: 3, 2: 2 }, upgrades: ["goldie"] });
    const save = all(0);
    expect(readSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it("makes nothing of what is not one", () => {
    for (const memory of [
      null, 7, [], "", { yeti: { nights: 9 } }, { goldie: null }, { goldie: { nights: "9" } }, { goldie: { nights: -3 } }, { goldie: { did: 900 } },
    ]) expect(readSave({ memory }).memory).toEqual({});
    expect(readMemory({ goldie: { nights: 1e9, did: 50.7, best: 1e12, at: 77, trait: "sport" }, tom: { nights: 4, did: NaN, best: 9, at: 8, trait: "early" } })).toEqual({
      goldie: { nights: 999, did: 50, best: 50 }, tom: { nights: 4, did: 0, best: 0 },
    });
  });

  it("goes with the code in ten letters or so a chicken, with the first three figures of what they did", async () => {
    const save = all(1);
    const code = await codeOf(save);
    const more = code.length - (await codeOf(none)).length;
    expect(more).toBeLessThan(10 * FLOCK_ORDER.length);
    const back = (await readCode(code, none)) as Save;
    for (const k of FLOCK_ORDER) {
      const was = save.memory[k]!, is = back.memory[k]!;
      expect({ ...is, did: 0, best: 0 }).toEqual({ ...was, did: 0, best: 0 });
      expect(memoryWords(k, is)).toEqual(memoryWords(k, was));
    }
    // And what has been through a code once comes through the next as it is.
    expect(await readCode(await codeOf(back), none)).toEqual(back);
  });

  it("adds nothing to the code of a save with none, and reads any old word as something it could be", async () => {
    expect(packMemory({})).toBe("");
    expect((await codeOf(none))).toBe(await codeOf({ ...none, memory: {} }));
    for (const word of ["-_-_-_-_-_-_-_-_", "Not a word!", "A", "_".repeat(500), "é".repeat(30)]) {
      const read = readMemory(word);
      expect(readMemory(JSON.parse(JSON.stringify(read)))).toEqual(read);
    }
    // One made when there was room for fewer nights says what it did then.
    const old = "wpilTvB" + "A".repeat(49) + "sAjIaZA" + "A".repeat(63) + "cyXMD1I";
    expect(readMemory(old)).toEqual({
      goldie: { nights: 31, did: 12300, best: 1230, at: 25 }, pip: { nights: 7, did: 104000, best: 4290, at: -2 }, brolly: { nights: 157, did: 99900, best: 12, at: 111 },
    });
    // One chicken alone, whoever she is, is not taken for another.
    for (const k of FLOCK_ORDER) expect(readMemory(packMemory(nights(12, k)))).toEqual(nights(12, k));
  });
});

describe("a kept night with traits", () => {
  const traits: Traits = { goldie: { id: "company", grown: true }, henrietta: { id: "steady", grown: false }, tom: { id: "early", grown: false } };
  const kept = (level = 8) => {
    const yard = { level, go: 1 };
    const plain = yardFor(yard);
    const g = newGame(plain, 77, { traits });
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

  it("goes on with the ones it was begun with", () => {
    const { g, play } = kept();
    const back = readNight(nightText()!)!.g;
    expect(back.traits).toEqual(traits);
    expect(play(back, 60 * HZ)).toEqual(play(g, 60 * HZ));
  });

  it("loads from before there were any, with nobody having one", () => {
    const { o } = kept();
    delete o.g.traits;
    expect(readNight(JSON.stringify(o))!.g.traits).toEqual({});
  });

  it("is dropped if one makes no sense, or does not belong there", () => {
    const { o } = kept();
    const spoilt = (traits: unknown) => readNight(JSON.stringify({ ...o, g: { ...o.g, traits } }));
    expect(spoilt(traits)).not.toBeNull();
    for (const no of [
      7, [1], { goldie: { id: "brave", grown: false } }, { yeti: { id: "steady", grown: false } }, { goldie: { id: "sport", grown: true } },
      { goldie: { id: "steady", grown: 5 } }, { goldie: null },
    ]) expect(spoilt(no)).toBeNull();
    const rush = kept(RUSH_ID).o;
    expect(takesTraits(yardFor({ level: RUSH_ID, go: 1 }))).toBe(false);
    expect(rush.g.traits).toEqual({});
    expect(readNight(JSON.stringify({ ...rush, g: { ...rush.g, traits } }))).toBeNull();
  });
});
