import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DRAFT_ID, DRAFT_YARDS, HZ, botStep, draftAfter, draftOffer, draftYard, newDraft, newGame, spentBales, step, takeDraft,
  type Draft, type Game,
} from "../../game";
import type { Outcome } from "../battle/outcome";
import { draftIn, forgetNight, keepBetween, keepNight, nightText, nightWords, readNight, waitingNight, yardFor, type Yard } from "./resume";
import { afterNight, bestAt, readSave } from "./save";
import { codeOf, compare, readCode } from "./savecode";

// A run with a scratch flock, as the save and the kept night see it.

function storage() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
}
beforeEach(() => vi.stubGlobal("localStorage", storage()));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

/** Three yards held, a chicken taken after each of the first two, and the third pick made or still to make. */
function run(picked: boolean): Draft {
  let d = newDraft(4242);
  for (let n = 0; n < 3; n++) {
    d = draftAfter(d, { spent: n === 2 ? [1, 3] : [], score: 1000 });
    if (n < 2 || picked) d = takeDraft(d, draftOffer(d).find((p) => (n < 2 ? p.bird : p.boon && p.boon !== "bale"))!);
  }
  return d;
}
const yardOf = (draft: Draft): Yard => ({ level: DRAFT_ID, go: 77, streak: draft.held, draft });
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const play = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, g.level.given!, { promote: true });
    step(g);
  }
};
const out = (o: Partial<Outcome>): Outcome => ({ won: true, stars: 3, bales: 5, waves: 6, met: [], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...o });

describe("a scratch flock, left and gone back to", () => {
  it("plays out as it would have, with its flock, its boons and its spent bales", () => {
    const yard = yardOf(run(true));
    for (const at of [3, 45, 150]) {
      const g = newGame(yardFor(yard), 99, { upgrades: ["henrietta"] });
      expect([g.boons.length, spentBales(g), g.upgrades]).toEqual([1, [1, 3], []]);
      play(g, at * HZ + 7);
      keepNight(yard, { g, hard: false, loadout: [...g.level.given!], met: ["fox"] });
      const back = readNight(nightText()!)!;
      expect(back.yard).toEqual(yard);
      expect(whole(back.g)).toBe(whole(g));
      play(g, 400 * HZ);
      play(back.g, 400 * HZ);
      expect([back.g.tick, back.g.status]).toEqual([g.tick, g.status]);
      expect(whole(back.g)).toBe(whole(g));
    }
  });

  it("is the same run from its first yard, which has nothing written down but when it began", () => {
    const yard: Yard = { level: DRAFT_ID, go: 123456789, streak: 0 };
    const g = newGame(yardFor(yard), 1);
    play(g, 30 * HZ);
    keepNight(yard, { g, hard: false, loadout: [...g.level.given!], met: [] });
    const back = waitingNight()!;
    expect(back.yard).toEqual(yard);
    expect(whole(back.g)).toBe(whole(g));
    expect(yardFor(yard)).toEqual(draftYard(newDraft(123456789 & 0x7fffffff)));
    expect(draftIn(yard)).toEqual(newDraft(123456789 & 0x7fffffff));
    expect(nightWords(back)).toMatch(/^Scratch flock, yard 1, wave \d$/);
  });

  it("waits between two yards with a pick still to make, and is offered the same three", () => {
    const yard = yardOf(run(false));
    keepBetween(yard);
    const back = waitingNight()!;
    expect([back.between, back.yard]).toEqual([true, yard]);
    expect(nightWords(back)).toBe("Scratch flock, 3 of 6 held, with one to pick");
    expect(draftOffer(back.yard.draft!)).toEqual(draftOffer(yard.draft!));
  });

  it("waits between two yards with the pick made, before the next has begun", () => {
    const yard = yardOf(run(true));
    keepBetween(yard);
    const back = waitingNight()!;
    expect([back.between, back.yard, back.g.level.given]).toEqual([true, yard, yard.draft!.birds]);
    expect(nightWords(back)).toBe("Scratch flock, yard 4, not begun");
  });

  it("drops a run that could not have been", () => {
    const yard = yardOf(run(false));
    keepBetween(yard);
    const o = JSON.parse(nightText()!);
    const bent = (more: object, draft: object = {}) => readNight(JSON.stringify({ ...o, yard: { ...o.yard, ...more, draft: { ...o.yard.draft, ...draft } } }));
    expect(bent({})).not.toBeNull();
    for (const more of [{ streak: 2 }, { streak: 0 }, { streak: DRAFT_YARDS }, { streak: undefined }, { level: 0 }, { level: 500, bales: 3 }]) expect(bent(more), JSON.stringify(more)).toBeNull();
    for (const draft of [
      { held: 4 }, { picked: 1 }, { picked: 4 }, { birds: ["goldie"] }, { boons: ["sack"] }, { gone: [9] }, { seed: "x" }, { score: -5 },
    ]) expect(bent({}, draft), JSON.stringify(draft)).toBeNull();
    // No run but the first yard of one can be without what it has picked up, and no other yard has any.
    expect(readNight(JSON.stringify({ ...o, yard: { ...o.yard, draft: undefined } }))).toBeNull();
    expect(readNight(JSON.stringify({ ...o, yard: { level: 500, go: 1, streak: 3, bales: 5, draft: o.yard.draft } }))).toBeNull();
    // A pick to make is only ever waited on between two yards.
    const g = newGame(yardFor(yard), 1);
    keepNight(yard, { g, hard: false, loadout: [...g.level.given!], met: [] });
    expect(waitingNight()).toBeNull();
  });
});

describe("a scratch flock and the save", () => {
  const none = readSave({});
  const level = (held: number, score: number) => draftYard({ ...newDraft(1), held, picked: held, score });

  it("keeps the best score, and how many yards it was made over", () => {
    expect(none.draft).toEqual({ score: 0, yards: 0 });
    const one = afterNight(none, level(0, 0), out({ score: 1200 }), 0, 0);
    expect(one.draft).toEqual({ score: 1200, yards: 1 });
    const two = afterNight(one, level(1, 1200), out({ score: 1300 }), 1, 0);
    expect(two.draft).toEqual({ score: 2500, yards: 2 });
    // A yard lost still scores for what was seen off in it.
    expect(afterNight(two, level(2, 2500), out({ won: false, score: 200 }), 2, 0).draft).toEqual({ score: 2700, yards: 2 });
    // A worse run changes nothing, and neither does it touch the stars.
    expect(afterNight(two, level(0, 0), out({ score: 900 }), 0, 0)).toEqual(two);
    expect(bestAt(two, level(0, 0))).toBe(2500);
    expect(two.stars).toEqual({});
  });

  it("reads an old save, or a bent one, as having none", () => {
    for (const draft of [undefined, null, 4, "x", [], { score: "a" }, { score: -2, yards: NaN }]) expect(readSave({ draft } as object).draft).toEqual({ score: 0, yards: 0 });
    expect(readSave({ draft: { score: 9420.7, yards: 99 } }).draft).toEqual({ score: 9420, yards: DRAFT_YARDS });
    expect(readSave({ stars: { 1: 3 }, endless: 7 })).toMatchObject({ stars: { 1: 3 }, endless: 7, draft: { score: 0, yards: 0 } });
  });

  it("goes along in a code", async () => {
    const save = readSave({ stars: { 1: 2 }, draft: { score: 8800, yards: 5 } });
    expect(await readCode(await codeOf(save), none)).toMatchObject({ draft: { score: 8800, yards: 5 } });
    expect(compare(save, none).find((l) => l.what === "Best scratch flock")).toMatchObject({ here: 8800, there: 0 });
  });

  it("takes nobody's own flock into the yard", () => {
    const all = readSave({ stars: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 3])), upgrades: ["goldie", "henrietta"] });
    const yard = level(0, 0);
    expect(yard.given).toEqual(["goldie", "henrietta"]);
    expect(newGame(yard, 1, { upgrades: all.upgrades }).upgrades).toEqual([]);
  });
});
