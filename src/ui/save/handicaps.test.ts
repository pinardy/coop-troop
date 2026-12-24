import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DAILY_ID, FLOCK_ORDER, HANDICAP_ORDER, HZ, ROAD, SPECIALS, botStep, handicapped, hardLevel, levelById, newGame, pickLoadout, step, takesHandicaps,
  type Game, type HandicapId, type Level,
} from "../../game";
import type { Outcome } from "../battle/outcome";
import { goalRows } from "../pages/goals";
import { forgetNight, keepNight, nightText, nightWords, readNight, type Yard } from "./resume";
import { HANDICAP_MOST, afterNight, earned, handicapTotal, readSave, type Save } from "./save";
import { codeOf, compare, readCode } from "./savecode";

const each = <T,>(ids: number[], v: T): Record<number, T> => Object.fromEntries(ids.map((id) => [id, v]));
const all = [...ROAD, ...SPECIALS].map((l) => l.id);

describe("handicaps in the save", () => {
  it("are not there in an old save, which loads as it always did", () => {
    const old = readSave({ stars: { 1: 3, 2: 2 }, hard: { 1: true } });
    expect(old.handicaps).toEqual({});
    expect(old).toMatchObject({ stars: { 1: 3, 2: 2 }, hard: { 1: true } });
    expect(handicapTotal(old)).toBe(0);
  });

  it("are read warily: whole points, no more than a night can be worth, and only for a night that has been held", () => {
    const s = readSave({ stars: { 1: 3, 2: 1, 3: 2, 4: 1, 101: 2, 103: 3 }, handicaps: { 1: 7, 2: 99, 3: "4", 4: -2, 5: 6, 101: 11, 103: 10.9, 999: 5, 0: 3 } });
    expect(s.handicaps).toEqual({ 1: 7, 2: 11, 3: 4, 101: 6, 103: 10 });
    for (const bad of [null, 7, "lots", [1, 2, 3], { 1: null, 2: {}, 3: NaN }]) expect(readSave({ stars: each(all, 3), handicaps: bad }).handicaps).toEqual({});
  });

  it("add up, out of all there is to be had", () => {
    expect(HANDICAP_MOST).toBe(258);
    expect(handicapTotal(readSave({ stars: each(all, 1), handicaps: { 1: 4, 8: 6, 102: 3 } }))).toBe(13);
    expect(handicapTotal(readSave({ stars: each(all, 1), handicaps: each(all, 99) }))).toBe(HANDICAP_MOST);
  });

  it("are not stars to spend", () => {
    const s = readSave({ stars: { 1: 3 }, handicaps: { 1: 11 } });
    expect(earned(s)).toBe(3);
  });
});

describe("what a night held with handicaps leaves behind", () => {
  const none = readSave({});
  const o = (more: Partial<Outcome> = {}): Outcome => ({ won: true, stars: 2, bales: 3, waves: 7, met: ["fox"], feat: false, hard: false, corn: 0, score: 900, loadout: [], ...more });
  const after = (s: Save, level: Level, more?: Partial<Outcome>) => afterNight(s, level, o(more), 0, 0);

  it("is the most points there have been for it, and its stars as ever", () => {
    const night = levelById(3);
    const first = after(none, night, { handicaps: 4 });
    expect(first).toMatchObject({ stars: { 3: 2 }, handicaps: { 3: 4 } });
    expect(after(first, night, { handicaps: 3, stars: 3 })).toMatchObject({ stars: { 3: 3 }, handicaps: { 3: 4 } });
    expect(after(first, night, { handicaps: 7, stars: 1 })).toMatchObject({ stars: { 3: 2 }, handicaps: { 3: 7 } });
    expect(after(first, levelById(102), { handicaps: 2 }).handicaps).toEqual({ 3: 4, 102: 2 });
  });

  it("is nothing for a night that was lost, or held with none", () => {
    const night = levelById(3);
    expect(after(none, night, { won: false, stars: 0, handicaps: 0 }).handicaps).toEqual({});
    expect(after(none, night).handicaps).toEqual({});
    expect(after(none, night, { handicaps: 0 }).handicaps).toEqual({});
  });

  it("goes with Hard, which keeps its own mark", () => {
    const held = readSave({ stars: { 5: 3 } });
    expect(after(held, levelById(5), { hard: true, stars: 0, handicaps: 5 })).toMatchObject({ stars: { 5: 3 }, hard: { 5: true }, handicaps: { 5: 5 } });
    expect(after(held, levelById(5), { hard: true, stars: 0 })).toMatchObject({ hard: { 5: true }, handicaps: {} });
  });

  it("survives being written and read", () => {
    const s = after(none, levelById(8), { handicaps: 6 });
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("goes with the save as a code", async () => {
    const full = readSave({ stars: each(all, 3), hard: each(all, true), handicaps: each(all, 99), name: "Somebody" });
    const back = (await readCode(await codeOf(full), none)) as Save;
    expect(back.handicaps).toEqual(full.handicaps);
    expect(handicapTotal(back)).toBe(HANDICAP_MOST);
    expect(compare(none, full).find((l) => l.what === "Handicap points")).toMatchObject({ here: 0, there: HANDICAP_MOST });
    expect(compare(none, none).some((l) => l.what === "Handicap points")).toBe(false);
  });

  it("shows on the goals page: points for each night, done when it is every handicap at once", () => {
    const s = readSave({ stars: each(all, 1), handicaps: { 1: 11, 2: 4, 101: 6 } });
    const row = goalRows(s).find((r) => r.id === "handicaps")!;
    expect([row.have, row.want]).toEqual([21, HANDICAP_MOST]);
    expect(row.goals).toHaveLength(all.filter((id) => takesHandicaps(levelById(id))).length);
    expect(row.goals.slice(0, 3).map((g) => [g.points, g.most, g.done])).toEqual([[11, 11, true], [4, 11, false], [0, 11, false]]);
    expect(row.goals[20]).toMatchObject({ points: 6, most: 6, done: true, shut: "", start: { level: 101 } });
  });
});

/** A browser's storage. */
function storage() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
}
beforeEach(() => vi.stubGlobal("localStorage", storage()));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

describe("a night with handicaps gone back to", () => {
  const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
  const play = (g: Game, cards: readonly ("goldie" | (typeof FLOCK_ORDER)[number])[], ticks: number) => {
    for (let i = 0; i < ticks && g.status === "playing"; i++) {
      botStep(g, cards);
      step(g);
    }
  };
  const SETS: [number, boolean, HandicapId[]][] = [
    [3, false, ["swift"]], [8, false, ["fog", "goldie", "lean"]], [5, true, ["crowd", "weary"]], [101, false, ["weary", "fog"]],
    [103, false, [...HANDICAP_ORDER]], [10, false, [...HANDICAP_ORDER]],
  ];

  for (const [id, hard, ids] of SETS) {
    it(`plays out as it would have: night ${id} with ${ids.join(", ")}${hard ? ", on Hard" : ""}`, () => {
      const yard: Yard = { level: id, go: 1 };
      const level = handicapped(hard ? hardLevel(levelById(id)) : levelById(id), ids);
      const cards = pickLoadout(FLOCK_ORDER, level, level.barred ?? []);
      for (const at of [3, 60]) {
        const g = newGame(level, 4242, { upgrades: ["henrietta"] });
        play(g, cards, at * HZ + 7);
        keepNight(yard, { g, hard, handicaps: level.handicaps, loadout: cards, met: ["fox"] });
        const back = readNight(nightText()!)!;
        expect(back).not.toBeNull();
        expect(back).toMatchObject({ yard, hard, handicaps: level.handicaps, loadout: cards });
        expect(back.g.level).toEqual(level);
        expect(whole(back.g)).toBe(whole(g));
        play(g, cards, 120 * HZ);
        play(back.g, cards, 120 * HZ);
        expect(whole(back.g)).toBe(whole(g));
      }
    });
  }

  it("says so on the title", () => {
    const level = handicapped(levelById(8), ["fog", "goldie"]);
    const g = newGame(level, 1);
    play(g, [], 40 * HZ);
    keepNight({ level: 8, go: 1 }, { g, hard: false, handicaps: level.handicaps, loadout: [], met: [] });
    expect(nightWords(readNight(nightText()!)!)).toBe("Night 8, 2 handicaps, wave 1");
    keepNight({ level: 8, go: 1 }, { g: newGame(handicapped(hardLevel(levelById(8)), ["fog"]), 1), hard: true, handicaps: ["fog"], loadout: [], met: [] });
    expect(nightWords(readNight(nightText()!)!)).toBe("Night 8, on Hard, 1 handicap, before the first wave");
  });

  it("drops what a night does not take, and never lets Goldie out of one she is kept in from", () => {
    const text = (more: object) => {
      const g = newGame(levelById(101), 1);
      keepNight({ level: 101, go: 1 }, { g, hard: false, loadout: [], met: [] });
      return JSON.stringify({ ...JSON.parse(nightText()!), ...more });
    };
    expect(readNight(text({ handicaps: ["goldie", "lean", "nonsense", 4] }))).toMatchObject({ handicaps: [] });
    expect(readNight(text({ handicaps: "swift" }))).toMatchObject({ handicaps: [] });
    expect(readNight(text({ handicaps: ["swift", "swift"] }))!.g.level).toEqual(handicapped(levelById(101), ["swift"]));
    // A night kept before there were handicaps.
    expect(readNight(text({}))).toMatchObject({ handicaps: [] });
    const level = handicapped(levelById(4), ["goldie"]);
    keepNight({ level: 4, go: 1 }, { g: newGame(level, 1), hard: false, handicaps: level.handicaps, loadout: ["goldie", "henrietta"], met: [] });
    expect(readNight(nightText()!)!.loadout).toEqual(["henrietta"]);
  });

  it("is not for a yard that takes none", () => {
    const g = newGame(levelById(DAILY_ID), 1);
    keepNight({ level: DAILY_ID, go: 1 }, { g, hard: false, handicaps: ["swift"], loadout: [], met: [] });
    const back = readNight(nightText()!)!;
    expect(back.handicaps).toEqual([]);
    expect(back.g.level.haste).toBeUndefined();
  });
});
