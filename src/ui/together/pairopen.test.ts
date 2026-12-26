import { beforeEach, expect, it } from "vitest";
import { CALENDAR, ROWS, SECOND_YEAR, afterWeekNight, newWeek, nightOn, takeHands, type Day, type Hands } from "../../game";
import type { Outcome } from "../battle/outcome";
import { afterPair, earned, hasDuo, needsTeaching, pairHeld, readSave } from "../save/save";
import { codeOf, readCode } from "../save/savecode";
import { brings, datesOpen, endWeek, isPairOpen, keepUp, keepWeek, keptWeek, readBrings, sharedWeek } from "./pairopen";

const out = (o: Partial<Outcome>): Outcome => ({ won: false, stars: 0, bales: 0, waves: 0, met: ["fox"], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...o });
const HANDS: Hands = [["goldie", "henrietta"], ["pip", "rusty"]];
const MIDWINTER = "2026-12-26" as Day, QUIET = "2026-01-20" as Day;

beforeEach(() => {
  const kept = new Map<string, string>();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
});

it("opens a night of the second year to two once either of them has held the first year's, alone or with somebody", () => {
  expect(brings(readSave({}))).toEqual([]);
  const alone = brings(readSave({ stars: { 3: 1 } })), both = brings(readSave({ together: { 5: 2 } }));
  expect([alone, both]).toEqual([[603], [605]]);
  for (const [mine, theirs] of [[alone, both], [both, alone]]) {
    expect(SECOND_YEAR.filter((l) => isPairOpen(l.id, mine, theirs, QUIET)).map((l) => l.id)).toEqual([603, 605]);
  }
  // Every night of the first year always is.
  expect(isPairOpen(17, [], [], QUIET)).toBe(true);
});

it("has a night by the calendar while it is on, and after that for whoever has held it", () => {
  const on = nightOn(MIDWINTER)!.level.id;
  expect(nightOn(QUIET)).toBeFalsy();
  expect([isPairOpen(on, [], [], MIDWINTER), isPairOpen(on, [], [], QUIET)]).toEqual([true, false]);
  const held = brings(afterPair(readSave({}), on, out({ won: true, stars: 2 })));
  expect(held).toEqual([on]);
  expect([isPairOpen(on, held, [], QUIET), isPairOpen(on, [], held, QUIET)]).toEqual([true, true]);
  // The one that is on has a place of its own.
  expect([datesOpen(held, [], QUIET).map((l) => l.id), datesOpen(held, [], MIDWINTER)]).toEqual([[on], []]);
});

it("takes no more from the other device than there is", () => {
  expect(readBrings([603, 603, 12, "x", 801, 999])).toEqual([603, 801]);
  for (const x of [undefined, null, 5, { length: 3 }]) expect(readBrings(x)).toEqual([]);
});

it("keeps their stars and their week by themselves, with nothing of it on what either does alone or on the rest for two", async () => {
  let s = readSave({});
  expect(needsTeaching(s)).toBe(true);
  s = afterPair(s, 603, out({ stars: 0, bales: 2 }));
  expect(s.pairMore).toEqual({});
  s = afterPair(s, 603, out({ won: true, stars: 2 }));
  s = afterPair(s, 603, out({ won: true, stars: 1 }));
  s = afterPair(s, CALENDAR[0].id, out({ won: true, stars: 3 }));
  let w = newWeek(5);
  for (const bales of [5, 3]) {
    s = afterPair(s, 180, out({ won: true, stars: 3, bales }), w);
    w = afterWeekNight(takeHands(w, HANDS), bales);
  }
  s = afterPair(s, 180, out({ bales: 0 }), w);
  expect([s.pairMore, s.pairWeek]).toEqual([{ 603: 2, [CALENDAR[0].id]: 3 }, { nights: 2, bales: 8 }]);
  // A shorter one afterwards is no better.
  s = afterPair(s, 180, out({ won: true, stars: 3, bales: 5 }), newWeek(8));
  expect(s.pairWeek).toEqual({ nights: 2, bales: 8 });
  expect([s.together, s.stars, s.year2, s.dates, s.week, earned(s), pairHeld(s)]).toEqual([{}, {}, {}, {}, { nights: 0, bales: 0 }, 0, 2]);
  expect([needsTeaching(s), hasDuo(s)]).toEqual([false, false]);
  expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  const there = (await readCode(await codeOf(s), readSave({}))) as typeof s;
  expect([there.pairMore, there.pairWeek]).toEqual([s.pairMore, s.pairWeek]);
});

it("keeps a week that has got somewhere until it is over, and goes on with one both of them have", () => {
  const one = afterWeekNight(takeHands(newWeek(5), HANDS), ROWS), two = afterWeekNight(takeHands(one, HANDS), 3);
  keepUp(newWeek(5), "Bo");
  expect(keptWeek()).toBeNull();
  keepWeek({ week: one, pal: "Bo" });
  // Another that has only been begun does not take its place, and the end of that is not the end of this.
  keepUp(newWeek(6), "Cy");
  endWeek(newWeek(6));
  expect(keptWeek()).toEqual({ week: one, pal: "Bo" });
  // One of them saw the end of the last night and the other did not.
  expect([sharedWeek(one, two), sharedWeek(two, one)]).toEqual([two, two]);
  expect([sharedWeek(one, null), sharedWeek(null, one), sharedWeek(one, { ...two, seed: 6 })]).toEqual([null, null, null]);
  endWeek(two);
  expect(keptWeek()).toBeNull();
  localStorage.setItem("coop-troop/pairweek", "{nonsense");
  expect(keptWeek()).toBeNull();
});
