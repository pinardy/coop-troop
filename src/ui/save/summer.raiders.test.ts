import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HZ, hasTail, hurt, isShowing, levelById, makeRaider, newGame, place, step, type Game, type RaiderId } from "../../game";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night kept with a goat's head down, a lizard off without its tail, and Percival shaking his out, or with it open.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const add = (g: Game, kind: RaiderId, row: number, x: number, over = {}) => g.raiders[g.raiders.push(Object.assign(makeRaider(g, kind, row, x), over)) - 1];
const on = (g: Game, ticks: number, until: () => boolean = () => false) => {
  for (let i = 0; i < ticks && !until(); i++) step(g);
};

/** A yard with all three in the middle of what they do. */
function busy(open: boolean) {
  const g = newGame(levelById(4), 3);
  g.corn = 2000;
  expect(place(g, "henrietta", 0, 4)).toBe(true);
  expect(place(g, "goldie", 2, 1)).toBe(true);
  const p = add(g, "percival", 2, 7, { roar: 1 });
  on(g, 4 * HZ, () => (open ? isShowing(p) : p.windup > 40));
  const [goat, lizard] = [add(g, "goat", 0, 5.4), add(g, "lizard", 4, 7)];
  hurt(g, lizard, 900);
  on(g, 3 * HZ, () => goat.windup > 5);
  expect([goat.windup > 5, hasTail(lizard), isShowing(p), p.windup > 0]).toEqual([true, false, open, !open]);
  return g;
}

it("goes on just as it was, before his tail is open and after", () => {
  for (const open of [false, true]) {
    const g = busy(open);
    keepNight({ level: 4, go: 1 }, { g, hard: false, loadout: ["goldie", "henrietta"], met: ["lizard", "goat", "percival"] });
    const back = readNight(nightText()!)!;
    expect(back.met).toEqual(["lizard", "goat", "percival"]);
    expect(whole(back.g)).toBe(whole(g));
    for (const o of [g, back.g]) on(o, 12 * HZ);
    expect(whole(back.g)).toBe(whole(g));
  }
});
