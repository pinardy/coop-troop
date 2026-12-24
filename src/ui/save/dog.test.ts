import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DOG, HZ, act, botStep, makeRaider, newGame, pickLoadout, step, FLOCK_ORDER, type Game } from "../../game";
import { forgetNight, keepNight, nightText, readNight, yardFor, type Yard } from "./resume";

const YARD: Yard = { level: 6, go: 1 };
const cards = pickLoadout(FLOCK_ORDER, yardFor(YARD));
const play = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, cards, { dog: true });
    step(g);
  }
};
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
/** A night left off so many ticks after Fern was sent. */
function kept(after: number) {
  const g = newGame(yardFor(YARD), 4242);
  play(g, 20 * HZ);
  g.raiders.push(makeRaider(g, "badger", 4, 4.5));
  expect(act(g, { k: "dog", row: 4 })).toBe(true);
  play(g, after);
  keepNight(YARD, { g, hard: false, loadout: cards, met: [] });
  return g;
}

describe("a night with Fern in it, gone back to", () => {
  beforeEach(() => {
    const box = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) });
  });
  afterEach(() => {
    forgetNight();
    vi.unstubAllGlobals();
  });

  it("has her just as she was, on her way out, barking, on her way back or resting, and goes on as it would have", () => {
    const seen = new Set<string>();
    for (const after of [25, 55, 90, 6 * HZ]) {
      const g = kept(after);
      seen.add(g.dog!.doing);
      const back = readNight(nightText()!)!;
      expect(back.g.dog).toEqual(g.dog);
      for (const y of [g, back.g]) play(y, 90 * HZ);
      expect(whole(back.g)).toBe(whole(g));
    }
    expect([...seen]).toEqual(["out", "bark", "back", "home"]);
  });

  it("has her at home and ready if it was kept from before she came", () => {
    kept(25);
    const n = JSON.parse(nightText()!);
    delete n.g.dog;
    expect(readNight(JSON.stringify(n))!.g.dog).toEqual({ row: 2, at: 2, x: DOG.home, doing: "home", bark: 0, rest: 0, runs: 0 });
  });

  it("is dropped if she is somewhere she could not be, and so is one with her in where she never is", () => {
    kept(25);
    for (const over of [{ row: 7 }, { doing: "asleep" }, { x: 40 }, { rest: -1 }, { at: null }, { runs: "two" }]) {
      const n = JSON.parse(nightText()!);
      Object.assign(n.g.dog, over);
      expect(readNight(JSON.stringify(n)), JSON.stringify(over)).toBeNull();
    }
    const n = JSON.parse(nightText()!);
    n.g.dog = null;
    expect(readNight(JSON.stringify(n))).toBeNull();
    // Night 1 has no dog.
    const first: Yard = { level: 1, go: 1 };
    const g = newGame(yardFor(first), 1);
    keepNight(first, { g, hard: false, loadout: ["goldie"], met: [] });
    const one = JSON.parse(nightText()!);
    expect(readNight(JSON.stringify(one))!.g).not.toHaveProperty("dog");
    one.g.dog = newGame(yardFor(YARD), 1).dog;
    expect(readNight(JSON.stringify(one))).toBeNull();
  });
});
