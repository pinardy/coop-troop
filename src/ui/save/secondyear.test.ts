import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FLOCK_ORDER, HZ, LEVELS, ROAD, SECOND_YEAR, YEAR_TWO, atFlag, botStep, levelById, newGame, pickLoadout, step, tonight, type Difficulty, type Game, type Level,
} from "../../game";
import { outcomeOf, type Outcome } from "../battle/outcome";
import { eyebrowOf, groundNotes, heldHead } from "../battle/words";
import { flagsFor } from "./again";
import { forgetNight, keepNight, nightText, nightWords, readNight } from "./resume";
import {
  afterNight, deeds, earned, farmFor, fillsBarn, flockFor, flockOf, hasSecond, hatsOf, isSecondOpen, medalsOf, readSave, secondHeld, secondStars, toSpend, type Save,
} from "./save";
import { codeOf, compare, readCode } from "./savecode";

// The second year in the save: what opens it, what it leaves behind and what it leaves alone, and a night of it kept part way.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const of = (n: number) => levelById(YEAR_TWO + n);
const upTo = (n: number) => Object.fromEntries(ROAD.slice(0, n).map((l) => [l.id, 2]));
const went = (o: Partial<Outcome> = {}): Outcome => ({ won: true, stars: 3, bales: 5, waves: 9, met: [], feat: false, hard: false, corn: 80, score: 0, loadout: ["goldie", "pip"], barn: 20, ...o });

describe("what opens it", () => {
  it("is holding the same night in the first year, however that was done", () => {
    const s = readSave({ stars: { 1: 3, 4: 1 }, easy: { 4: true }, owed: { 4: true } });
    expect(SECOND_YEAR.filter((l) => isSecondOpen(s, l.id)).map((l) => l.id)).toEqual([601, 604]);
    expect([hasSecond(s), hasSecond(readSave({})), hasSecond(readSave({ stars: { 101: 3 } }))]).toEqual([true, false, false]);
    // No night of the first year is one of the second.
    expect([1, 4, 101, 631].map((id) => isSecondOpen(s, id))).toEqual([false, false, false, false]);
  });

  it("is played with everybody there is, and no fewer than the ten nights bring", () => {
    const early = readSave({ stars: { 1: 1 } }), late = readSave({ stars: upTo(30) });
    expect(flockFor(late, of(3))).toEqual(flockOf(late));
    expect(flockFor(early, of(1))).toEqual(flockFor(early, { ...LEVELS[0], leg: 1 }));
    expect(flockFor(early, of(1)).length).toBeGreaterThan(flockOf(early).length);
  });
});

describe("what a night of it leaves behind", () => {
  const before = readSave({ stars: upTo(30), feats: { 8: true }, hard: { 8: true }, barn: { corn: 100, gift: 0, farm: {} }, diff: "hard" });
  const after = (o: Partial<Outcome>, from: Save = before, level: Level = of(8)) => afterNight(from, level, went(o), 0, 0);

  it("is stars of its own, the best there have been, and one for Easy", () => {
    expect(secondStars(after({ stars: 2 }), 608)).toBe(2);
    expect(secondStars(after({ stars: 1 }, after({ stars: 3 })), 608)).toBe(3);
    expect(secondStars(after({ stars: 1, easy: true }), 608)).toBe(1);
    expect(after({ won: false, stars: 0 }).year2).toEqual({});
    expect(readSave(JSON.parse(JSON.stringify(after({ stars: 2 })))).year2).toEqual({ 8: 2 });
  });

  it("is nothing to spend, and no change to what there is of the first year", () => {
    for (const o of [{ stars: 3 }, { stars: 3, feat: true }, { easy: true, stars: 1 }, { hard: true }]) {
      const s = after(o);
      for (const k of ["stars", "feats", "hard", "easy", "owed", "handicaps", "puzzles", "upgrades"] as const) expect(s[k], k).toEqual(before[k]);
      expect([earned(s), toSpend(s)]).toEqual([earned(before), toSpend(before)]);
    }
  });

  it("is corn in the barn, and the hand it was held with", () => {
    const s = after({});
    expect(fillsBarn(of(8))).toBe(true);
    expect(farmFor(before, of(8))).toBe(before.barn.farm);
    expect(s.barn.corn).toBe(120);
    expect(s.heldWith[608]).toEqual(["goldie", "pip"]);
    expect(readSave(JSON.parse(JSON.stringify(s))).heldWith[608]).toEqual(["goldie", "pip"]);
  });

  it("has nobody who likes Hard taken off it, since there is none here", () => {
    expect(after({}).diff).toBe("hard");
    expect(after({ easy: true }).diff).toBe("easy");
    expect(after({}, { ...before, diff: "easy" }).diff).toBe("normal");
    expect(medalsOf(after({}), 608)).toEqual({ easy: false, normal: true, hard: false });
  });

  it("is a hat for ten of them, and another for all of them", () => {
    const held = (n: number) => readSave({ stars: upTo(30), year2: upTo(n) });
    expect([9, 10, 29, 30].map((n) => hatsOf(held(n)).filter((h) => h === "acorn" || h === "sapling"))).toEqual([[], ["acorn"], ["acorn"], ["acorn", "sapling"]]);
    expect([deeds(held(12)).second, secondHeld(held(12)), deeds(held(12)).stars]).toEqual([12, 12, 60]);
  });

  it("goes in a code, and is on the list of what the two saves have", async () => {
    const s = readSave({ stars: upTo(30), year2: { 1: 3, 12: 2, 40: 3, 5: 7 } });
    expect(s.year2).toEqual({ 1: 3, 12: 2 });
    expect(((await readCode(await codeOf(s), readSave({}))) as Save).year2).toEqual({ 1: 3, 12: 2 });
    const lines = compare(s, readSave({})).filter((l) => l.what.startsWith("Second year"));
    expect(lines.map((l) => [l.what, l.here, l.there, l.of])).toEqual([["Second year held", 2, 0, 30], ["Second year stars", 5, 0, 90]]);
    expect(compare(readSave({}), readSave({})).some((l) => l.what.startsWith("Second year"))).toBe(false);
  });
});

describe("a night of it part way", () => {
  const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
  const cards = (l: Level) => pickLoadout(FLOCK_ORDER.filter((k) => !l.barred?.includes(k)), l);
  const play = (g: Game, ticks: number, until?: (g: Game) => boolean) => {
    const hand = cards(g.level);
    for (let i = 0; i < ticks && g.status === "playing" && !until?.(g); i++) {
      if (g.tick % 6 === 0) botStep(g, hand);
      step(g);
    }
  };
  const begin = (l: Level, diff: Difficulty = "normal") => newGame(tonight(l, { diff }), 4243);

  // Three at a time by the rest left over, or one test would take as long as the lot.
  for (const third of [0, 1, 2]) it(`is as it was left when it is gone back to, and goes on the same: every third from ${third + 1}`, () => {
    for (const l of SECOND_YEAR.filter((l) => l.second!.was % 3 === third)) {
      const g = begin(l, l.second!.was % 2 ? "normal" : "easy");
      play(g, 100 * HZ);
      keepNight({ level: l.id, go: 1 }, { g, hard: false, loadout: cards(l), met: [] });
      const back = readNight(nightText()!)!;
      expect(back, l.name).not.toBeNull();
      expect(whole(back.g), l.name).toBe(whole(g));
      expect(nightWords(back)).toMatch(new RegExp(`^Second year, night ${l.second!.was}(, on Easy)?, wave `));
      for (const x of [g, back.g]) play(x, 10 * HZ);
      expect(whole(back.g), l.name).toBe(whole(g));
    }
  }, 60_000);

  it("can be gone back to at a flag, and is one star at the most from there", () => {
    const g = begin(of(12));
    const flags = flagsFor({ level: 612, go: 1 }, g.level)!;
    flags.forget();
    const going = () => ({ g, hard: false, handicaps: undefined, loadout: cards(g.level), met: [] });
    const hand = cards(g.level);
    let seen = 0;
    while (g.status === "playing" && !(seen && g.wave === seen && g.waveClock > 20 * HZ)) {
      botStep(g, hand);
      step(g);
      seen ||= atFlag(g);
      flags.remember(g, going);
    }
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox" });
    const [back] = flags.offers(g);
    expect(back.g.again).toBe(seen);
    const o = outcomeOf({ ...back.g, status: "won" }, { hard: false, loadout: hand, met: [], fillsBarn: true });
    expect(afterNight(readSave({ stars: upTo(12) }), back.g.level, o, 0, 0).year2).toEqual({ 12: 1 });
  });
});

describe("what is said of it", () => {
  const about = (level: Level) => ({ level, hard: false }) as Parameters<typeof eyebrowOf>[0];
  it("is which year it is, and at the end of it that it is over", () => {
    expect(eyebrowOf(about(of(12)))).toBe("The second year: night 12 of 30");
    expect([heldHead(about(of(29)), 3), heldHead(about(of(30)), 3), heldHead(about(levelById(30)), 3)]).toEqual(["Not a feather out of place", "Two years running", "Not a feather out of place"]);
  });

  it("has whatever rule was put to a night among the notes on it", () => {
    const said = (n: number) => groundNotes(of(n)).join(" ");
    const asked: [number, RegExp][] = [
      [2, /Wind:/], [3, /Cold snaps/], [4, /Mr Pye/], [6, /Flooded lanes/], [7, /Paths that cross/], [11, /The river/], [12, /A rail/], [13, /A flooded lane/], [14, /clear moon/],
      [16, /Rain:/], [18, /The sun/], [19, /Gladys/], [23, /Mrs Tidmarsh/], [28, /Rain:/], [30, /Cold snaps/],
    ];
    for (const [n, words] of asked) {
      expect(said(n), of(n).name).toMatch(words);
      expect(groundNotes(levelById(n)).join(" "), of(n).name).not.toMatch(words);
    }
  });
});
