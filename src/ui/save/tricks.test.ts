import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FLOCK_ORDER, newGame, pickLoadout, step, teachDog } from "../../game";
import { forgetNight, keepNight, nightText, readNight, yardFor, type Yard } from "./resume";
import { readSave, teaches, tricksOf } from "./save";

const heldTo = (n: number) => readSave({ stars: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])) });

it("Fern learns a trick for each of three nights, and whoever has held them already has them all", () => {
  expect([3, 4, 5, 6, 7, 8, 20].map((n) => tricksOf(heldTo(n)).length)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  expect([4, 6, 8].map((n) => teaches(heldTo(n - 1), n))).toEqual(["fetch", "guard", "herd"]);
  // Not again, not for a night between, and for one skipped ahead to it is the last of them that is told of.
  expect([teaches(heldTo(4), 4), teaches(heldTo(4), 5), teaches(heldTo(20), 8), teaches(heldTo(3), 101), teaches(heldTo(0), 9)]).toEqual([null, null, null, null, "herd"]);
});

it("the one picked is kept, and junk is none", () => {
  expect(readSave({ trick: "guard" }).trick).toBe("guard");
  for (const trick of [undefined, "roll over", 3, null]) expect(readSave({ trick }).trick).toBe(null);
});

const YARD: Yard = { level: 6, go: 1 };
beforeEach(() => {
  const box = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

it("a night gone back to has the trick it was begun with, and one with a trick that is not there is not gone back to", () => {
  const g = newGame(yardFor(YARD), 4242);
  teachDog(g, "herd");
  for (let i = 0; i < 120; i++) step(g);
  keepNight(YARD, { g, hard: false, loadout: pickLoadout(FLOCK_ORDER, yardFor(YARD)), met: [] });
  const text = nightText()!;
  expect(readNight(text)!.g.dog!.trick).toBe("herd");
  expect(readNight(text.replace('"trick":"herd"', '"trick":"dance"'))).toBe(null);
});
