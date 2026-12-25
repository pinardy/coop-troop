import { expect, it } from "vitest";
import { DUO_NIGHTS, ENDLESS, ROAD, ROUNDS, RUSH_ID } from "../../game";
import type { Outcome } from "../battle/outcome";
import { DUO_AFTER, afterPair, earned, hasDuo, readSave } from "./save";
import { codeOf, readCode } from "./savecode";

const out = (o: Partial<Outcome>): Outcome => ({ won: false, stars: 0, bales: 0, waves: 0, met: ["fox"], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...o });

it("keeps what two have done apart from what one has, with stars, waves and a time each in their place", async () => {
  let s = readSave({});
  s = afterPair(s, 12, out({ won: true, stars: 2 }));
  s = afterPair(s, ENDLESS.id, out({ waves: 17 }));
  s = afterPair(s, ENDLESS.id, out({ waves: 9 }));
  s = afterPair(s, RUSH_ID, out({ rounds: 3, time: 900 }));
  expect(s.pairBest).toEqual({ waves: 17, time: 0, rounds: 3 });
  s = afterPair(s, RUSH_ID, out({ won: true, rounds: ROUNDS.length, time: 20000 }));
  s = afterPair(s, RUSH_ID, out({ won: true, rounds: ROUNDS.length, time: 25000 }));
  expect(s.pairBest).toEqual({ waves: 17, time: 20000, rounds: ROUNDS.length });
  expect([s.together, s.stars, s.endless, s.rush]).toEqual([{ 12: 2 }, {}, 0, { time: 0, rounds: 0 }]);
  expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  const there = await readCode(await codeOf(s), readSave({}));
  expect((there as typeof s).pairBest).toEqual(s.pairBest);
});

it("has nothing for two in a save from before, or in one that makes no sense", () => {
  for (const pairBest of [undefined, null, 7, { waves: "lots", rounds: -2 }]) expect(readSave({ pairBest }).pairBest).toEqual({ waves: 0, time: 0, rounds: 0 });
});

it("keeps the nights made for two, which open once a few others have been held together, and gives nobody a star of their own for them", async () => {
  let s = readSave({});
  for (const { id } of ROAD.slice(0, DUO_AFTER)) {
    expect(hasDuo(s)).toBe(false);
    s = afterPair(s, id, out({ won: true, stars: 1 }));
  }
  expect(hasDuo(s)).toBe(true);
  for (const { id } of DUO_NIGHTS) s = afterPair(s, id, out({ won: true, stars: 2 }));
  const again = readSave(JSON.parse(JSON.stringify(s)));
  expect(DUO_NIGHTS.map((l) => again.together[l.id])).toEqual(DUO_NIGHTS.map(() => 2));
  expect([again.stars, earned(again)]).toEqual([{}, 0]);
  const there = await readCode(await codeOf(s), readSave({}));
  expect((there as typeof s).together).toEqual(s.together);
  expect(readSave({ together: { 114: "lots", 115: 9, 116: -1 } } as never).together).toEqual({});
});
