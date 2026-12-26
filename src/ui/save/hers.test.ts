import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HER_NIGHTS, SETS, botStep, herOf, newGame, playTick, type Game } from "../../game";
import { outcomeOf } from "../battle/outcome";
import { SET_PAGES, setNext } from "../pages/setPages";
import { forgetNight, keepNight, nightText, nightWords, readNight, waitingNight } from "./resume";
import { afterNight, flockOf, looksWon, readSave, toSpend, wearLook } from "./save";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const puddles = HER_NIGHTS.find((l) => herOf(l) === "puddles")!;
function play(g: Game, ticks: number) {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    if (g.tick % 6 === 0) botStep(g, g.level.given!);
    playTick(g);
  }
  return g;
}

describe("holding a night of her own", () => {
  it("wins her look, which can be put on and taken off, and buys nothing", () => {
    const s = readSave({ stars: { 1: 3, 2: 3 } });
    expect([looksWon(s), wearLook(s, "puddles", true).looks]).toEqual([[], []]);
    const g = play(newGame(puddles, 7), 60 * 60 * 9);
    expect(g.status).toBe("won");
    const held = afterNight(s, puddles, outcomeOf(g, { hard: false, loadout: [...puddles.given!], met: [], fillsBarn: false }), 0, 0);
    expect(held.hers[puddles.id]).toBeGreaterThan(0);
    expect([looksWon(held), held.looks, toSpend(held)]).toEqual([["puddles"], [], toSpend(s)]);
    const on = wearLook(held, "puddles", true);
    expect([on.looks, readSave(JSON.parse(JSON.stringify(on))).looks, wearLook(on, "puddles", false).looks]).toEqual([["puddles"], ["puddles"], []]);
    // One that has not been won does not stay on.
    expect(readSave({ ...on, looks: ["puddles", "tom", "fox"] }).looks).toEqual(["puddles"]);
  });

  it("opens each once she has joined, and says no more of the rest than when they do", () => {
    const { open, shut, short } = SET_PAGES.hers;
    const s = readSave({ stars: { 1: 3, 2: 3, 3: 3 } });
    expect(HER_NIGHTS.filter((l) => open!(s, l)).map(herOf)).toEqual(FLOCK_ORDER.filter((k) => flockOf(s).includes(k)));
    expect(flockOf(s).length).toBeLessThan(FLOCK_ORDER.length);
    for (const l of HER_NIGHTS) {
      expect(shut!(l)[0]).toBe("Not yet met");
      expect(shut!(l)[1]).toMatch(/^Joins (when .+ is held|further on)\.$/);
      expect(short!(l)).toMatch(/^\w+ · \w+$/);
    }
    // There is a next one only while whoever's it is has joined.
    HER_NIGHTS.forEach((l, i) => expect(setNext(s, l)).toBe(i + 1 < HER_NIGHTS.length && open!(s, HER_NIGHTS[i + 1])));
    expect(setNext(s, SETS.led[0])).toBe(true);
  });
});

it("goes on as it would have, once it is gone back to", () => {
  for (const level of HER_NIGHTS) {
    const g = play(newGame(level, 77), 60 * 50);
    keepNight({ level: level.id, go: 1 }, { g, hard: false, loadout: [...level.given!], met: ["fox"] });
    const back = readNight(nightText()!)!;
    expect(back, level.name).not.toBeNull();
    expect(nightWords(waitingNight()!)).toContain(level.name);
    const whole = ({ level: _, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });
    play(g, 60 * 20);
    play(back.g, 60 * 20);
    expect(whole(back.g), level.name).toBe(whole(g));
  }
});
