import { expect, it } from "vitest";
import { ENDLESS, ROUNDS, RUSH_ID } from "../../game";
import type { Outcome } from "../battle/outcome";
import { afterPair, readSave } from "./save";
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
