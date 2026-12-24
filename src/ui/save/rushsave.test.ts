import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, ROUNDS, RUSH, RUSH_ID, botStep, newGame, pickLoadout, rushTime, step, type Game } from "../../game";
import type { Outcome } from "../battle/outcome";
import { forgetNight, keepNight, nightText, nightWords, readNight, yardFor } from "./resume";
import { afterNight, bestAt, flockFor, readSave } from "./save";
import { beats, codeOf, compare, readCode } from "./savecode";

const out = (o: Partial<Outcome>): Outcome => ({ won: false, stars: 0, bales: 0, waves: 0, met: ["reynard"], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...o });

describe("what a boss rush leaves in the save", () => {
  it("is the rounds seen off, and then the best time, and nothing else but who was met", () => {
    const none = readSave({});
    expect(none.rush).toEqual({ time: 0, rounds: 0 });
    let s = afterNight(none, RUSH, out({ time: 9000, rounds: 2 }), 0, 0);
    expect(s).toEqual({ ...none, met: ["reynard"], rush: { time: 0, rounds: 2 } });
    s = afterNight(s, RUSH, out({ time: 4000, rounds: 1 }), 0, 0);
    expect(s.rush).toEqual({ time: 0, rounds: 2 });
    for (const [time, best] of [[20000, 20000], [21000, 20000], [19000, 19000]]) {
      s = afterNight(s, RUSH, out({ won: true, stars: 3, time, rounds: ROUNDS.length }), 0, 0);
      expect(s.rush).toEqual({ time: best, rounds: ROUNDS.length });
    }
    expect(bestAt(s, RUSH)).toBe(19000);
    // Lost since, and sooner than it was ever won.
    expect(afterNight(s, RUSH, out({ time: 500, rounds: 0 }), 0, 0).rush).toEqual(s.rush);
    expect(s.stars).toEqual({});
  });

  it("is checked when it is read, and an old save is without it", () => {
    const read = (rush: unknown) => readSave({ rush }).rush;
    const none = { time: 0, rounds: 0 };
    for (const bad of [undefined, null, 7, "x", [], { time: "x", rounds: NaN }, { time: -5, rounds: -1 }]) expect(read(bad)).toEqual(none);
    expect(read({ time: 0, rounds: 99 })).toEqual({ time: 0, rounds: ROUNDS.length - 1 });
    expect(read({ time: 20000.7 })).toEqual({ time: 20000, rounds: ROUNDS.length });
    expect(read({ time: 0, rounds: 2 })).toEqual({ time: 0, rounds: 2 });
  });

  it("goes with the code, where the shorter time is the better", async () => {
    const quick = readSave({ rush: { time: 18000 } }), slow = readSave({ rush: { time: 20000 } }), never = readSave({});
    expect(await readCode(await codeOf(quick), never)).toEqual(quick);
    const line = (a: typeof quick, b: typeof quick) => compare(a, b).find((l) => l.low)!;
    const l = line(quick, slow);
    expect([l.words!(l.here), l.words!(l.there)]).toEqual(["5:00.0", "5:33.3"]);
    expect([beats(l, l.here, l.there), beats(l, l.there, l.here)]).toEqual([true, false]);
    const m = line(never, slow);
    expect([beats(m, m.here, m.there), beats(m, m.there, m.here), m.words!(m.here)]).toEqual([false, true, "None"]);
  });

  it("is played with everyone the ten nights bring, whoever has joined", () => {
    expect(flockFor(readSave({}), RUSH)).toEqual(FLOCK_ORDER.filter((k) => [
      "goldie", "henrietta", "tom", "shelly", "pepper", "clover", "puddles", "rusty", "pip", "ziggy", "duke", "ember",
    ].includes(k)));
  });
});

describe("a boss rush left part way", () => {
  const yard = { level: RUSH_ID, go: 5 };
  const cards = pickLoadout(FLOCK_ORDER, RUSH);
  const played = () => {
    const g = newGame(yardFor(yard), 7919);
    for (let i = 0; i < 80 * 60; i++) {
      botStep(g, cards);
      step(g);
    }
    return g;
  };
  const back = (g: Game) => {
    keepNight(yard, { g, hard: false, loadout: cards, met: [] });
    const night = readNight(nightText()!);
    forgetNight();
    return night;
  };

  it("comes back with its clock where it was, and goes on the same", () => {
    const g = played();
    const night = back(g)!;
    expect(nightWords(night)).toBe("Boss rush, round 1");
    expect(rushTime(night.g)).toBe(rushTime(g));
    expect(rushTime(g)).toBeGreaterThan(0);
    for (const o of [g, night.g]) for (let i = 0; i < 3000; i++) step(o);
    expect({ ...night.g, events: [] }).toEqual({ ...g, events: [] });
    expect(nightWords(back(newGame(RUSH, 1))!)).toBe("Boss rush, before the first round");
  });

  it("is dropped if its clock is not one", () => {
    for (const rush of [undefined, null, { from: 5 }, { from: "5", down: 0 }, { from: 1e9, down: 0 }, { from: 5, down: 4 }, { from: -1, down: 0 }]) {
      expect(back({ ...played(), rush } as unknown as Game)).toBeNull();
    }
  });
});
