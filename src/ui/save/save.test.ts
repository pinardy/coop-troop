import { afterEach, describe, expect, it, vi } from "vitest";
import { BASKET_ID, DEN_YARDS, EGG_YARDS, LEVELS, LONG_ID, ROAD, SPECIALS, WINTER, dailyLevel, levelById, longNight, type Level } from "../../game";
import type { Outcome } from "../battle/outcome";
import { afterNight, bestAt, dayBefore, deeds, flockFor, flockOf, furthest, hatsOf, held, reach, readSave, streakOn, winterWaits, type Save, hasTools, opensTools } from "./save";
import { codeOf, compare, readCode } from "./savecode";

const road = LEVELS.map((l) => l.id);
const each = <T,>(ids: number[], v: T): Record<number, T> => Object.fromEntries(ids.map((id) => [id, v]));

describe("hats and the save", () => {
  it("gives an old save what it has earned at once", () => {
    // From before there were hats: no `hats`, and no `streakBest`.
    const old = { stars: each(road, 3), feats: each(road, true), hard: { 1: true }, puzzles: EGG_YARDS.map((l) => l.id), streak: 6, streakKey: "2026-01-01", endless: 9 };
    const s = readSave(old);
    expect(hatsOf(s)).toEqual(["straw", "cap", "daisies", "nightcap", "party", "nest", "topper", "crown"]);
    expect(s.hats).toEqual({});
    expect(hatsOf(readSave({}))).toEqual(["straw"]);
  });

  it("counts the ten nights apart, so a night off the main road never takes a hat away", () => {
    const d = deeds(readSave({ stars: { ...each(road, 3), [SPECIALS[0].id]: 2 }, puzzles: [DEN_YARDS[0].id] }));
    expect([d.stars, d.roadStars, d.nights, d.den, d.eggs]).toEqual([32, 30, 10, 1, 0]);
  });

  it("keeps the party hat when the days running are broken", () => {
    expect(hatsOf(readSave({ streak: 1, streakBest: 5 }))).toContain("party");
    expect(readSave({ streak: 7, streakBest: 5 }).streakBest).toBe(7);
    expect(readSave({ streakBest: "9" }).streakBest).toBe(0);
  });

  it("does not let a bird keep on a hat that has not been won", () => {
    expect(readSave({ stars: each([1, 2, 3, 4], 3), hats: { tom: "cap", duke: "crown", goldie: "none" } }).hats).toEqual({ tom: "cap", goldie: "none" });
  });

  it("goes with the save code, a hat taken off included", async () => {
    const s: Save = readSave({ stars: each([1, 2, 3, 4], 3), streakBest: 5, hats: { goldie: "none", tom: "party" } });
    expect(await readCode(await codeOf(s), readSave({}))).toMatchObject({ hats: { goldie: "none", tom: "party" }, streakBest: 5 });
  });
});

describe("the settings in a save", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("are full volume with the shake on in a save from before there were any", () => {
    expect(readSave({ stars: { 1: 3 }, sfx: false })).toMatchObject({ sfx: false, music: true, sfxVol: 1, musicVol: 1, shake: true });
  });

  it("are kept, in tenths", () => {
    expect(readSave({ sfxVol: 0.3, musicVol: 0.04, shake: false })).toMatchObject({ sfxVol: 0.3, musicVol: 0.1, shake: false });
  });

  it("fall back when they are nonsense", () => {
    for (const bad of [0, -1, 7, NaN, "loud", null, {}]) expect(readSave({ sfxVol: bad, musicVol: bad, shake: "no" })).toMatchObject({ sfxVol: 1, musicVol: 1, shake: true });
  });

  it("start without the shake where less movement is asked for, until the player says otherwise", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(readSave({}).shake).toBe(false);
    expect(readSave({ shake: true }).shake).toBe(true);
  });

  it("have the buzz on and the words as they are in a save from before there was either", () => {
    expect(readSave({ stars: { 1: 3 }, shake: false })).toMatchObject({ buzz: true, large: false });
    expect(readSave({ buzz: false, large: true })).toMatchObject({ buzz: false, large: true });
    for (const bad of [0, 1, "yes", null, {}]) expect(readSave({ buzz: bad, large: bad })).toMatchObject({ buzz: true, large: false });
  });

  it("start without the buzz where less movement is asked for, until the player says otherwise", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(readSave({}).buzz).toBe(false);
    expect(readSave({ buzz: true }).buzz).toBe(true);
  });
});

describe("what a night leaves behind", () => {
  const none = readSave({});
  const o = (more: Partial<Outcome> = {}): Outcome => ({ won: true, stars: 2, bales: 3, waves: 7, met: ["fox"], feat: false, hard: false, corn: 0, score: 900, loadout: [], ...more });
  const after = (s: Save, level: Level, more?: Partial<Outcome>, run = 0, bales = 0) => afterNight(s, level, o(more), run, bales);

  it("is who was met, whether it was held or not, and the best there has been", () => {
    const night = levelById(3);
    const lost = after(none, night, { won: false, loadout: ["goldie"] });
    expect(lost).toEqual({ ...none, met: ["fox"], loadout: ["goldie"] });
    const held = after(lost, night, { feat: true });
    expect(held).toMatchObject({ stars: { 3: 2 }, feats: { 3: true }, hard: {}, loadout: ["goldie"] });
    expect(after(held, night, { stars: 1 })).toEqual(held);
    expect(after(held, night, { stars: 0, hard: true })).toMatchObject({ stars: { 3: 2 }, hard: { 3: true } });
    expect(after(none, levelById(204))).toMatchObject({ puzzles: [204], stars: {} });
    expect(after(none, levelById(204), { won: false }).puzzles).toEqual([]);
    expect(after(none, levelById(0), { won: false }).endless).toBe(7);
  });

  it("counts a daily yard for the day it is the yard of, even when it is held after midnight", () => {
    const eve = dailyLevel("2026-12-23");
    const s = after({ ...none, streak: 4, streakBest: 4, streakKey: "2026-12-22" }, eve);
    expect(s).toMatchObject({ daily: { key: "2026-12-23", best: 900, won: true }, streak: 5, streakBest: 5, streakKey: "2026-12-23" });
    expect([bestAt(s, eve), bestAt(s, dailyLevel("2026-12-24"))]).toEqual([900, 0]);
    // Again on the same day it is the better score that counts, and no more days.
    expect(after(s, eve, { score: 1200, won: false })).toEqual({ ...s, daily: { key: "2026-12-23", best: 1200, won: true } });
    expect(after(s, dailyLevel("2026-12-25"))).toMatchObject({ streak: 1, streakBest: 5 });
    expect([streakOn(s, "2026-12-24"), streakOn(s, "2026-12-25"), dayBefore("2027-01-01")]).toEqual([5, 0, "2026-12-31"]);
  });

  it("is how far a run got, and for the long night the bales kept as well", () => {
    expect(after(none, { ...EGG_YARDS[0], id: BASKET_ID }, {}, 3).basket).toBe(4);
    expect(after(none, { ...EGG_YARDS[0], id: BASKET_ID }, { won: false }, 3).basket).toBe(3);
    const long = (s: Save, nights: number, bales: number) => after(s, longNight(nights - 1), {}, nights - 1, bales).long;
    const one = { ...none, long: long(none, 3, 12) };
    expect([one.long, long(one, 2, 10), long(one, 3, 13), long(one, 4, 11)]).toEqual([{ nights: 3, bales: 12 }, { nights: 3, bales: 12 }, { nights: 3, bales: 13 }, { nights: 4, bales: 11 }]);
    expect(after(one, longNight(9), { won: false }, 9, 40).long).toEqual(one.long);
    expect(bestAt(one, longNight(0))).toBe(3);
    expect(longNight(0).id).toBe(LONG_ID);
  });

  it("is read back warily", () => {
    for (const long of [null, 4, "x", [], { nights: "a" }, { nights: -2, bales: NaN }]) expect(readSave({ long } as object).long).toEqual({ nights: 0, bales: 0 });
    expect(readSave({ long: { nights: 99, bales: 999 } }).long).toEqual({ nights: 10, bales: 50 });
    for (const bad of [
      null, 4, "x", [], { stars: null, feats: 1, hard: "x", together: [], daily: "today", puzzles: {}, streak: -3 },
    ]) expect(readSave({ stars: bad, ...(bad as object) })).toEqual(none);
  });

  it("takes both along in a code", async () => {
    const after = (n: number) => readSave({ stars: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])), puzzles: [401, 402, 499], long: { nights: 6, bales: 22 } });
    const save = after(10);
    expect(save.puzzles).toEqual([401, 402]);
    expect(await readCode(await codeOf(save), readSave({}))).toMatchObject({ puzzles: [401, 402], long: { nights: 6, bales: 22 } });
    expect(compare(save, readSave({})).map((l) => l.what)).toContain("Nights held in one long night");
  });
});

describe("skipping ahead", () => {
  const birds = (n: number) => ["goldie", "henrietta", ...ROAD.flatMap((l) => (l.id <= n && l.unlock ? [l.unlock] : []))];
  const same = (a: readonly string[], b: readonly string[]) => expect([...a].sort()).toEqual([...b].sort());

  it("lends a night come to early the birds it was made for, and no yard fewer than it had", () => {
    const fresh = readSave({});
    same(flockOf(fresh), ["goldie", "henrietta"]);
    for (const level of ROAD) same(flockFor(fresh, level), birds(level.id - 1));
    for (const level of SPECIALS) same(flockFor(fresh, level), birds(level.after!));
    same(flockFor(fresh, longNight(0)), birds(LEVELS.length));
    same(flockFor(fresh, levelById(0)), birds(5));
  });

  it("brings along those before a night held out of turn, and takes nobody away", () => {
    const save = readSave({ stars: { 6: 1 } });
    expect(furthest(save)).toBe(6);
    same(flockOf(save), birds(6));
    same(flockFor(save, levelById(2)), birds(6));
    same(flockFor(save, levelById(9)), birds(8));
  });
});

describe("winter in the save", () => {
  const ten = readSave({ stars: each(road, 3), feats: each(road, true), hard: each(road, true) });

  it("comes after the ten, and says so until a night of it has been held", () => {
    expect([held(ten), reach(ten), winterWaits(ten)]).toEqual([10, 11, true]);
    const one = readSave({ stars: { ...each(road, 3), 11: 1 } });
    expect([held(one), reach(one), winterWaits(one)]).toEqual([11, 12, false]);
    const all = readSave({ stars: each(ROAD.map((l) => l.id), 1) });
    expect([held(all), reach(all), furthest(all)]).toEqual([25, 25, 25]);
    // Somebody who has skipped one of the ten has that to hold first.
    const gap = readSave({ stars: { ...each(road, 1), 4: 0 } });
    expect([reach(gap), winterWaits(gap)]).toEqual([4, false]);
  });

  it("keeps its stars, medals and points, and gives nothing towards the hats for the ten", () => {
    const s = readSave({ stars: each(WINTER.map((l) => l.id), 3), feats: { 11: true }, hard: { 12: true }, easy: { 13: true }, handicaps: { 14: 99 }, together: { 1: 2 } });
    expect(s).toMatchObject({ stars: each([11, 12, 13, 14, 15], 3), feats: { 11: true }, hard: { 12: true }, easy: { 13: true }, handicaps: { 14: 11 } });
    expect(deeds(s)).toMatchObject({ stars: 15, feats: 1, hard: 1, roadStars: 0, roadFeats: 0, roadHard: 0, nights: 10 });
    // Whoever had the hats for the ten nights has them still.
    expect(hatsOf(ten)).toEqual(expect.arrayContaining(["topper", "crown", "bucket"]));
  });
});

describe("tools in the save", () => {
  it("are opened by holding the third night, or any after it", () => {
    const [two, three, seven] = [{ 1: 3, 2: 1 }, { 3: 1 }, { 7: 2 }].map((stars) => readSave({ stars }));
    expect([two, three, seven].map(hasTools)).toEqual([false, true, true]);
    expect([2, 3, 6, 101].map((id) => opensTools(two, id))).toEqual([false, true, true, false]);
    expect(opensTools(three, 3)).toBe(false);
  });

  it("are the ones taken last time, two kinds at most, and none in a save from before there were any", async () => {
    expect(readSave({}).tools).toEqual([]);
    expect(readSave({ tools: ["scarecrow", "gnome", "sprinkler", "fence", "fence"] }).tools).toEqual(["fence", "sprinkler"]);
    const save = readSave({ stars: { 3: 1 }, tools: ["scarecrow"] });
    expect(((await readCode(await codeOf(save), readSave({}))) as Save).tools).toEqual(["scarecrow"]);
  });
});
