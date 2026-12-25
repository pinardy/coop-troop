import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, LEVELS, ROAD, SPRING, botStep, levelById, newGame, pickLoadout, step, type Game, type Level } from "../../game";
import { forgetNight, keepNight, nightText, nightWords, readNight } from "./resume";
import { flockOf, reach, readSave, springWaits } from "./save";

// A spring night kept with the river up, and what the title goes by when the harvest is over.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const cards = (l: Level) => pickLoadout(FLOCK_ORDER, l);
function play(g: Game, ticks: number, until?: (g: Game) => boolean) {
  for (let i = 0; i < ticks && g.status === "playing" && !until?.(g); i++) {
    botStep(g, cards(g.level));
    step(g);
  }
}
const keep = (g: Game) => {
  keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: cards(g.level), met: [] });
  return nightText()!;
};
const changed = (text: string, how: (g: Record<string, unknown>) => void) => {
  const o = JSON.parse(text);
  how(o.g);
  return readNight(JSON.stringify(o));
};
/** A night with two lanes of it under water. */
function wet() {
  const g = newGame(levelById(24), 7919);
  play(g, 300 * HZ, (y) => y.flood!.under.length > 0);
  expect(g.flood!.under).toHaveLength(2);
  return g;
}

describe("a spring night that has been kept", () => {
  it("goes on with the river where it was", () => {
    const g = wet();
    const back = readNight(keep(g))!;
    expect(whole(back.g)).toBe(whole(g));
    expect(nightWords(back)).toContain("Night 24");
    play(g, 60 * HZ);
    play(back.g, 60 * HZ);
    expect(whole(back.g)).toBe(whole(g));
  });

  it("is dropped if its river is not as it should be", () => {
    const text = keep(wet());
    expect(changed(text, () => {})).not.toBeNull();
    const wrong: ((f: Record<string, unknown>) => void)[] = [
      (f) => (f.under = "all of it"), (f) => (f.under = [7]), (f) => (f.under = [1, 1]), (f) => (f.coming = [3]), (f) => (f.was = [0.5]),
      (f) => (f.clock = -1), (f) => (f.clock = null), (f) => (f.seed = "x"), (f) => delete f.was,
    ];
    for (const spoil of wrong) expect(changed(text, (g) => spoil(g.flood as Record<string, unknown>)), String(spoil)).toBeNull();
    // Nor has any other night a river, nor this one a lane that the night does not name.
    expect(changed(keep(newGame(levelById(8), 3)), (g) => (g.flood = { under: [], coming: [], was: [], clock: 5, seed: 5 }))).toBeNull();
    expect(changed(keep(newGame(levelById(21), 3)), (g) => ((g.flood as { coming: number[] }).coming = [0]))).toBeNull();
  });

  it("is kept with the river in any lane at all, where Stilts is there to call it", () => {
    // The river has no business in the middle lane by itself.
    const called = (id: number) => changed(keep(newGame(levelById(id), 3)), (g) => ((g.flood as { coming: number[] }).coming = [2]));
    expect(levelById(622).flood!.lanes).not.toContain(2);
    expect([called(22), called(622)!.g.flood!.coming]).toEqual([null, [2]]);
  });

  it("is given a river if it was kept without one, and any other night is left as it was", () => {
    const g = newGame(levelById(22), 5);
    expect(changed(keep(g), (o) => delete o.flood)!.g.flood).toEqual(g.flood);
    for (const id of [3, 12, 18]) {
      const old = newGame(levelById(id), 5);
      play(old, 40 * HZ);
      const back = readNight(keep(old))!;
      expect([back.g.flood, whole(back.g)], String(id)).toEqual([undefined, whole(old)]);
    }
  });
});

describe("after the harvest", () => {
  const upTo = (n: number) => readSave({ stars: Object.fromEntries(ROAD.filter((l) => l.id <= n).map((l) => [l.id, 2])), met: ["fox"] });
  it("tells whoever has held all twenty that spring is here, until a night of it is held", () => {
    expect([15, 19, 20, 21, 25].map((n) => springWaits(upTo(n)))).toEqual([false, false, true, false, false]);
    expect([reach(upTo(20)), reach(upTo(25))]).toEqual([21, 26]);
    // Whoever skipped a night is still to go back for it.
    const { 4: _, ...rest } = upTo(20).stars;
    expect(springWaits(readSave({ stars: rest }))).toBe(false);
  });

  it("brings Brolly with the first night of it, and takes nobody away", () => {
    expect(flockOf(upTo(20))).not.toContain("brolly");
    expect(flockOf(upTo(21))).toEqual([...flockOf(upTo(20)), "brolly"]);
    expect(upTo(20).stars).toEqual(Object.fromEntries([...LEVELS, ...ROAD.slice(10, 20)].map((l) => [l.id, 2])));
    expect(SPRING.filter((l) => l.unlock).map((l) => l.id)).toEqual([21]);
  });
});
