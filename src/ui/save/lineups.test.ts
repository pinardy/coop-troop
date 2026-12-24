import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, LEVELS, LONG_ID, ROAD, SHOWDOWN, SPECIALS, farmed, handicapped, longNight, type FlockId, type Level } from "../../game";
import type { Outcome } from "../battle/outcome";
import { LINEUPS_MOST, LINEUP_NAME, changeLineup, dropLineup, fitLineup, fitWords, keepLineup, nameIdeas, readLineups, sameCards } from "./lineups";
import { afterNight, readSave } from "./save";
import { codeOf, readCode } from "./savecode";

const SIX: FlockId[] = ["goldie", "henrietta", "tom", "pepper", "ziggy", "duke"];
const OTHER: FlockId[] = ["goldie", "tom", "shelly", "rusty", "pip", "dot"];
const [night8] = LEVELS.slice(7);
const early = FLOCK_ORDER.slice(0, 7);

describe("line-ups in a save", () => {
  it("are none in a save from before there were any, or where they are nonsense", () => {
    expect(readSave({ stars: { 1: 3 } })).toMatchObject({ lineups: [], heldWith: {} });
    for (const bad of [null, 7, "goldie", { 0: SIX }, [null, 4, [], {}, { name: "Nobody", cards: [] }, { name: "Strangers", cards: ["yeti", 3] }]])
      expect(readSave({ lineups: bad, heldWith: bad })).toMatchObject({ lineups: [], heldWith: {} });
  });

  it("are read back as they were, known birds only, once each and in the order they join", () => {
    expect(readSave({ lineups: [{ name: "Bosses", cards: SIX }] }).lineups).toEqual([{ name: "Bosses", cards: SIX }]);
    expect(readSave({ lineups: [{ name: "Mixed", cards: ["duke", "yeti", "goldie", "duke", null] }] }).lineups).toEqual([{ name: "Mixed", cards: ["goldie", "duke"] }]);
  });

  it("are no more, no longer and no bigger than there is room for", () => {
    const many = readLineups(Array.from({ length: 9 }, () => ({ name: `  a   ${"b".repeat(90)}`, cards: FLOCK_ORDER })));
    expect(many).toHaveLength(LINEUPS_MOST);
    expect(many[0].name).toBe(`a ${"b".repeat(LINEUP_NAME - 2)}`);
    expect(many[0].cards).toHaveLength(7);
    expect(readLineups([{ name: {}, cards: SIX }, { cards: OTHER }]).map((l) => l.name)).toEqual(["Line-up 1", "Line-up 2"]);
  });

  it("are only remembered for nights that could have been held with cards the player picked", () => {
    const { heldWith } = readSave({ heldWith: { 8: SIX, 104: OTHER, 101: SIX, [LONG_ID]: SIX, 0: SIX, 999: SIX, 9: "??", 10: ["yeti"] } });
    expect(heldWith).toEqual({ 8: SIX, 104: OTHER });
  });

  it("go with the save code, and a code from before them brings none", async () => {
    const here = readSave({});
    const s = readSave({ stars: { 8: 3 }, lineups: [{ name: "Bosses", cards: SIX }, { name: "No Goldie", cards: ["tom", "dolly"] }], heldWith: { 8: OTHER, 9: SIX } });
    expect(await readCode(await codeOf(s), here)).toMatchObject({ lineups: s.lineups, heldWith: s.heldWith });
    // One with none in it is letter for letter what it was before there were any.
    const bare = await codeOf(readSave({ stars: { 8: 3 } }));
    expect(await codeOf({ ...readSave({ stars: { 8: 3 } }), lineups: [], heldWith: {} })).toBe(bare);
    expect(await readCode(bare, s)).toMatchObject({ lineups: [], heldWith: {} });
  });

  it("add no more than a few lines to the longest code", async () => {
    const nights = [...ROAD, ...SPECIALS, SHOWDOWN];
    const cards = (i: number) => FLOCK_ORDER.filter((_, n) => (n * 5 + i * 7) % 16 < 7);
    const plain = readSave({ stars: Object.fromEntries(nights.map((l) => [l.id, 3])) });
    const all = readSave({ ...plain, lineups: [0, 1, 2, 3].map((i) => ({ name: `Hand number ${i} here`, cards: cards(i) })), heldWith: Object.fromEntries(nights.map((l, i) => [l.id, cards(i)])) });
    expect((await codeOf(all)).length - (await codeOf(plain)).length).toBeLessThan(700);
  });
});

describe("the hand a night was held with", () => {
  const won = (more: Partial<Outcome> = {}): Outcome =>
    ({ won: true, stars: 3, bales: 5, waves: 9, met: ["fox"], feat: false, hard: false, corn: 0, score: 0, loadout: SIX, ...more });
  const save = readSave({ stars: Object.fromEntries(LEVELS.map((l) => [l.id, 3])) });
  const after = (level: Level, o: Outcome, from = save) => afterNight(from, level, o, 0, 5).heldWith;

  it("is written down when it is held, at any difficulty, and the last one stands", () => {
    expect(after(night8, won())).toEqual({ 8: SIX });
    expect(after(night8, won({ hard: true }))).toEqual({ 8: SIX });
    expect(after(night8, won({ loadout: OTHER }), { ...save, heldWith: { 8: SIX, 9: SIX } })).toEqual({ 8: OTHER, 9: SIX });
    expect(after(SHOWDOWN, won())).toEqual({ [SHOWDOWN.id]: SIX });
  });

  it("is left alone by a night that is lost, one with cards of its own, one of a run, and one that everybody comes to", () => {
    expect(after(night8, won({ won: false, stars: 0 }), { ...save, heldWith: { 8: OTHER } })).toEqual({ 8: OTHER });
    expect(after(SPECIALS[0], won({ loadout: [] }))).toEqual({});
    expect(after(longNight(2), won())).toEqual({});
    expect(after(LEVELS[1], won({ loadout: ["goldie", "henrietta", "tom"] }), readSave({ stars: { 1: 3 } }))).toEqual({});
  });
});

describe("taking a line-up", () => {
  it("is just that when all of it can come", () => {
    const f = fitLineup(SIX, { level: night8, flock: FLOCK_ORDER, most: 6 });
    expect(f).toEqual({ cards: SIX, out: [], instead: [], over: [], room: 0 });
    expect(fitWords(f)).toBe("");
  });

  it("finds somebody else for whoever has not joined yet", () => {
    const f = fitLineup(SIX, { level: night8, flock: early, most: 6 });
    expect(f.out).toEqual(["ziggy", "duke"]);
    expect(f.cards).toHaveLength(6);
    expect(f.cards.every((k) => early.includes(k))).toBe(true);
    expect(fitWords(f)).toMatch(/^Ziggy and Duke have not joined yet\. \w+ and \w+ go instead\.$/);
  });

  it("says who a handicap has kept at home", () => {
    const level = handicapped(night8, ["goldie"]);
    const { barred = [] } = level;
    const f = fitLineup(SIX, { level, flock: FLOCK_ORDER.filter((k) => !barred.includes(k)), most: 6 });
    expect(f.cards).not.toContain("goldie");
    expect(f.cards).toHaveLength(6);
    expect(fitWords(f, barred)).toMatch(/^Goldie is staying in tonight\. \w+ goes instead\.$/);
  });

  it("leaves off whoever there is no room for, and leaves a place that was never filled", () => {
    const seven = FLOCK_ORDER.slice(0, 7);
    const f = fitLineup(seven, { level: night8, flock: FLOCK_ORDER, most: 6 });
    expect([f.cards, f.over]).toEqual([seven.slice(0, 6), [seven[6]]]);
    expect(fitWords(f)).toBe("No room for Puddles.");
    // Seven kept and one of them missing is six, with nobody left behind.
    expect(fitLineup(seven, { level: night8, flock: FLOCK_ORDER.slice(1), most: 6 })).toMatchObject({ over: [], instead: [], cards: seven.slice(1) });
    const perch = farmed(night8, { perch: 1 });
    expect(fitWords(fitLineup(SIX, { level: perch, flock: FLOCK_ORDER, most: 7 }))).toBe("Room for one more.");
    expect(fitWords(fitLineup(["goldie", "tom"], { level: night8, flock: FLOCK_ORDER, most: 6 }))).toBe("Room for four more.");
  });

  it("never takes more than there are, whatever is asked of it", () => {
    for (const flock of [[], ["goldie"], early, FLOCK_ORDER] as FlockId[][]) for (const most of [4, 6, 7]) for (const hand of [SIX, OTHER, [...FLOCK_ORDER].slice(0, 7)]) {
      const { cards, room } = fitLineup(hand, { level: night8, flock, most });
      expect(cards.length).toBe(Math.min(flock.length, most, hand.length));
      expect(new Set(cards).size).toBe(cards.length);
      expect(cards.length + room).toBe(Math.min(most, flock.length));
    }
  });
});

describe("keeping line-ups", () => {
  it("names each for itself, and never two the same", () => {
    let all = keepLineup([], SIX, night8);
    expect(all).toEqual([{ name: "Night 8", cards: SIX }]);
    for (let i = 0; i < 6; i++) all = keepLineup(all, OTHER, night8);
    expect(all).toHaveLength(LINEUPS_MOST);
    expect(new Set(all.map((l) => l.name)).size).toBe(LINEUPS_MOST);
    expect(keepLineup([], [], night8)).toEqual([]);
  });

  it("has names to offer that all fit, for any hand on any night", () => {
    for (const level of [undefined, ...ROAD, ...SPECIALS, { ...night8, id: 9999, name: "A yard with a very long name indeed" }])
      for (const cards of [SIX, OTHER, ["goldie"], ["henrietta", "puddles"]] as FlockId[][])
        for (const n of nameIdeas(cards, level, [])) {
          expect(n.length).toBeGreaterThan(2);
          expect(n.length).toBeLessThanOrEqual(LINEUP_NAME);
        }
    expect(nameIdeas(SIX, night8, ["Night 8"])).not.toContain("Night 8");
  });

  it("changes one and leaves the others be", () => {
    const all = [{ name: "One", cards: SIX }, { name: "Two", cards: OTHER }];
    expect(changeLineup(all, 1, { name: "  For   bosses " })).toEqual([all[0], { name: "For bosses", cards: OTHER }]);
    expect(changeLineup(all, 1, { name: "   " })).toEqual(all);
    expect(changeLineup(all, 0, { cards: OTHER })).toEqual([{ name: "One", cards: OTHER }, all[1]]);
    expect(changeLineup(all, 0, { cards: [] })).toEqual(all);
    expect(dropLineup(all, 0)).toEqual([all[1]]);
    expect(sameCards(SIX, [...SIX].reverse())).toBe(true);
    expect(sameCards(SIX, SIX.slice(1))).toBe(false);
  });
});
