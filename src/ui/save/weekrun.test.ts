import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FLOCK_ORDER, HZ, WEEK_ID, WEEK_NIGHTS, afterWeekNight, botStep, lossAdvice, newGame, newWeek, step, takeHand, weekSorts, weekYard, type FlockId, type Game, type Week,
} from "../../game";
import type { Outcome } from "../battle/outcome";
import { restWords, tiredWords, weekWork } from "../battle/weekWords";
import { eyebrowOf, heldHead, heldLine, lostWords } from "../battle/words";
import { forgetNight, keepBetween, keepNight, nightText, nightWords, readNight, waitingNight, weekIn, yardFor, type Yard } from "./resume";
import { RUNS } from "./runs";
import { afterNight, flockFor, readSave } from "./save";
import { codeOf, compare, readCode } from "./savecode";

// A busy week, as the save, the kept night and the words on the sheets see it.

function storage() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
}
beforeEach(() => vi.stubGlobal("localStorage", storage()));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const A: FlockId[] = ["goldie", "henrietta", "tom", "pepper"], B: FlockId[] = ["goldie", "shelly", "clover", "duke"], C: FlockId[] = ["henrietta", "tom", "pepper", "rusty"];
/** The week with so many nights held, four bales kept on each, and a hand picked for the next or not. */
function week(held: number, picked = true): Week {
  const hands = [A, B, C];
  let w = newWeek(4242);
  for (let d = 0; d < held; d++) w = afterWeekNight(takeHand(w, hands[d % 3]), 4);
  return picked ? takeHand(w, hands[held % 3]) : w;
}
const yardOf = (w: Week): Yard => ({ level: WEEK_ID, go: 77, streak: w.held, week: w });
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const play = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, g.level.week!.tonight!, { promote: true });
    step(g);
  }
};
const out = (o: Partial<Outcome>): Outcome => ({ won: true, stars: 3, bales: 5, waves: 6, met: [], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...o });
const none = readSave({});

describe("a busy week, left and gone back to", () => {
  it("plays a night out as it would have", () => {
    const yard = yardOf(week(2));
    for (const at of [3, 45, 150]) {
      const g = newGame(yardFor(yard), 99, { upgrades: ["henrietta"] });
      expect(g.upgrades).toEqual(["henrietta"]);
      play(g, at * HZ + 7);
      keepNight(yard, { g, hard: false, loadout: [...yard.week!.tonight!], met: ["fox"] });
      const back = readNight(nightText()!)!;
      expect(back.yard).toEqual(yard);
      expect(nightWords(back)).toMatch(/^The busy week, Wednesday, (wave \d+|before the first wave)$/);
      expect(whole(back.g)).toBe(whole(g));
      play(g, 400 * HZ);
      play(back.g, 400 * HZ);
      expect([back.g.tick, back.g.status]).toEqual([g.tick, g.status]);
      expect(whole(back.g)).toBe(whole(g));
    }
  });

  it("waits between two nights with who has worked and who is asleep, and nobody picked", () => {
    const yard = yardOf(week(3, false));
    keepBetween(yard);
    const back = waitingNight()!;
    expect([back.between, back.yard]).toEqual([true, yard]);
    expect(nightWords(back)).toBe("The busy week, Thursday, not begun");
  });

  it("begins as a week whose seed is when it was opened, and goes on from each night held", () => {
    const first: Yard = { level: WEEK_ID, go: 123456789, streak: 0 };
    expect(weekIn(first)).toEqual(newWeek(123456789 & 0x7fffffff));
    const w = takeHand(weekIn(first), A);
    const next = RUNS[WEEK_ID].next!({ ...first, week: w }, out({ bales: 3 }));
    expect(next).toEqual({ level: WEEK_ID, go: 123456789, streak: 1, week: { seed: w.seed, held: 1, hands: [w.tonight], bales: 3 } });
    expect(RUNS[WEEK_ID].more(yardOf(week(5)))).toBe(true);
    expect(RUNS[WEEK_ID].more(yardOf(week(6)))).toBe(false);
  });

  it("drops a week that could not have been", () => {
    const yard = yardOf(week(2, false));
    keepBetween(yard);
    const o = JSON.parse(nightText()!);
    const bent = (more: object, w: object = {}) => readNight(JSON.stringify({ ...o, yard: { ...o.yard, ...more, week: { ...o.yard.week, ...w } } }));
    expect(bent({})).not.toBeNull();
    for (const more of [{ streak: 1 }, { streak: WEEK_NIGHTS }, { streak: undefined }, { level: 0 }, { level: 500, bales: 3 }]) expect(bent(more), JSON.stringify(more)).toBeNull();
    for (const w of [{ seed: "x" }, { hands: [] }, { hands: 4 }, { hands: [A, ["nobody"]] }, { bales: 11 }, { tonight: C }]) expect(bent({}, w), JSON.stringify(w)).toBeNull();
    expect(readNight(JSON.stringify({ ...o, yard: { ...o.yard, week: undefined } }))).toBeNull();
  });

  it("drops a night being played by nobody, or by others than were picked", () => {
    const yard = yardOf(week(2));
    const g = newGame(yardFor(yard), 1);
    keepNight(yard, { g, hard: false, loadout: ["goldie"], met: [] });
    expect(waitingNight()).toBeNull();
    keepNight(yardOf(week(2, false)), { g, hard: false, loadout: [...yard.week!.tonight!], met: [] });
    expect(waitingNight()).toBeNull();
    // Goldie worked the first two nights here, and there is no third running.
    keepNight(yard, { g, hard: false, loadout: [...yard.week!.tonight!], met: [] });
    const o = JSON.parse(nightText()!);
    expect(readNight(JSON.stringify(o))).not.toBeNull();
    const cards = ["goldie", "tom"];
    expect(readNight(JSON.stringify({ ...o, loadout: cards, yard: { ...o.yard, week: { ...o.yard.week, tonight: cards } } }))).toBeNull();
  });
});

describe("a busy week and the save", () => {
  it("keeps the most nights held, and the most bales of two weeks that got as far", () => {
    const one = afterNight(none, weekYard(week(0)), out({ bales: 3 }), 0, 0);
    expect(one.week).toEqual({ nights: 1, bales: 3 });
    const three = afterNight(one, weekYard(week(2)), out({ bales: 2 }), 2, 0);
    expect(three.week).toEqual({ nights: 3, bales: 10 });
    expect(afterNight(three, weekYard(week(2)), out({ bales: 5 }), 2, 0).week).toEqual({ nights: 3, bales: 13 });
    expect(afterNight(three, weekYard(week(2)), out({ bales: 1 }), 2, 0)).toEqual(three);
    expect(afterNight(three, weekYard(week(3)), out({ won: false }), 3, 0)).toEqual(three);
    expect(three.stars).toEqual({});
  });

  it("lends whoever plays it the flock of ten nights", () => {
    const flock = flockFor(none, weekYard(newWeek(1)));
    expect(flock).toEqual(FLOCK_ORDER.filter((k) => flock.includes(k)));
    expect(flock.length).toBeGreaterThanOrEqual(12);
    expect(flock).toEqual(expect.arrayContaining(["goldie", "puddles", "ember"]));
  });

  it("goes along in a code", async () => {
    const save = readSave({ stars: { 1: 2 }, week: { nights: 6, bales: 24 } });
    expect(await readCode(await codeOf(save), none)).toMatchObject({ week: { nights: 6, bales: 24 } });
    expect(compare(save, none).find((l) => l.what === "Nights held in a busy week")).toMatchObject({ here: 6, there: 0, of: WEEK_NIGHTS });
  });
});

describe("what is said of a busy week", () => {
  const about = (w: Week) => ({ level: weekYard(w), hard: false, streak: w.held, kept: w.bales });
  const before = { best: 0, week: { nights: 0, bales: 0 } };

  it("tells who is asleep and why, and who has one more night in her", () => {
    const w = afterWeekNight(takeHand(week(1, false), A), 4);
    expect(tiredWords(w, "goldie", false)).toEqual({ short: "Asleep", long: "Asleep, after two nights running. Back on Thursday." });
    expect(restWords(w, FLOCK_ORDER, before.week)).toMatch(/^Asleep after two nights running: Goldie, Henrietta, Tom and Pepper\. Back on Thursday\.$/);
    const one = week(1, false);
    expect(tiredWords(one, "tom", false)).toEqual({ short: "Tiring", long: "He worked last night. There is one more night in him." });
    expect(tiredWords(one, "henrietta", true)).toEqual({ short: "Off Wed", long: "She worked last night, so tonight means Wednesday off." });
    expect(tiredWords(one, "shelly", false).short).toBe("Fresh");
    // There is nothing after Sunday to save anybody for.
    for (const k of FLOCK_ORDER) expect(tiredWords(week(6, false), k, true).long).not.toMatch(/off|Back/);
  });

  it("goes by the day on the sheets, and the last night has an ending of its own", () => {
    expect(eyebrowOf(about(week(2)))).toBe("The busy week: Wednesday");
    expect(heldLine(about(week(2)), out({}), before, true)).toBe("13 of 15 bales kept so far. Thursday next, with a clear yard and whoever is awake.");
    expect(heldHead(about(week(6)), 3)).toBe("The whole week, and every egg");
    expect(heldLine(about(week(6)), out({}), before, false)).toBe("29 of 35 bales kept. That is your best week yet.");
    expect(heldLine(about(week(6)), out({}), { ...before, week: { nights: 7, bales: 33 } }, false)).toBe("29 of 35 bales kept. Your best is 33.");
    expect(weekWork(week(6))).toMatch(/took turns/);
    expect(lostWords(about(week(3)), out({ won: false }), 5)).toEqual({ eyebrow: "The busy week: Thursday", head: "Three nights held", line: "Your best is 5." });
  });

  it("never tells the player to take tonight again with somebody else", () => {
    const seed = Array.from({ length: 50 }, (_, i) => i).find((s) => weekSorts(s)[0] === "wet")!;
    const w = takeHand(newWeek(seed), ["goldie", "tom"]);
    const g = newGame(weekYard(w), 1);
    while (g.status === "playing") step(g);
    g.lostRow = g.level.terrain!.pond![0];
    expect(lossAdvice(g, ["goldie", "tom"])).not.toMatch(/Take her next time/);
  });
});
