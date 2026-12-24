import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HARVEST, HZ, LEVELS, ROAD, WINTER, botStep, levelById, newGame, pickLoadout, step, type Game, type Level } from "../../game";
import { forgetNight, keepNight, nightText, nightWords, readNight } from "./resume";
import { flockOf, harvestWaits, held, reach, readSave, winterWaits } from "./save";

// A harvest night kept half way through, with squares of it alight, and what the title goes by when the winter is over.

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
/** What was kept, with something about it changed. */
const changed = (text: string, how: (g: Record<string, unknown>) => void) => {
  const o = JSON.parse(text);
  how(o.g);
  return readNight(JSON.stringify(o));
};
/** A night with one square burning and another smoking. */
function alight() {
  const g = newGame(levelById(18), 7919);
  play(g, 200 * HZ, ({ harvest }) => harvest!.fires.length > 1 && harvest!.fires.some((f) => f.t > 330));
  expect(g.harvest!.fires.length).toBeGreaterThan(1);
  return g;
}

describe("a harvest night that has been kept", () => {
  it("goes on burning where it was", () => {
    const g = alight();
    const back = readNight(keep(g))!;
    expect(whole(back.g)).toBe(whole(g));
    expect(nightWords(back)).toContain("Night 18");
    play(g, 60 * HZ);
    play(back.g, 60 * HZ);
    expect(whole(back.g)).toBe(whole(g));
  });

  it("is dropped if its corn or its fires are not as they should be", () => {
    const text = keep(alight());
    expect(changed(text, () => {})).not.toBeNull();
    const wrong: ((h: Record<string, unknown>) => void)[] = [
      (h) => (h.stalks = "all of it"), (h) => (h.stalks = [[0, 2]]), (h) => (h.fires = [{ row: 9, col: 2, t: 0 }]), (h) => (h.fires = [{ row: 1, col: 2, t: -4 }]),
      (h) => (h.fires = [{ row: 1, col: 2 }]), (h) => (h.shown = [0]), (h) => (h.seed = 0.5), (h) => (h.clock = null), (h) => delete h.burnt,
    ];
    for (const spoil of wrong) expect(changed(text, (g) => spoil(g.harvest as Record<string, unknown>)), String(spoil)).toBeNull();
    // Nor has any other night a harvest.
    const plain = newGame(levelById(8), 3);
    expect(changed(keep(plain), (g) => (g.harvest = { stalks: [], fires: [] }))).toBeNull();
  });

  it("leaves the nights kept from before there was one as they were, and gives one that has corn now all of it", () => {
    for (const id of [3, 8, 10, 12, 15]) {
      const g = newGame(levelById(id), 5);
      play(g, 60 * HZ);
      const back = readNight(keep(g))!;
      expect([back.g.harvest, whole(back.g)], String(id)).toEqual([undefined, whole(g)]);
    }
    const g = newGame(levelById(16), 5);
    const back = changed(keep(g), (o) => delete o.harvest)!;
    expect(back.g.harvest).toEqual(g.harvest);
  });
});

describe("after the winter", () => {
  const save = (...ids: number[]) => readSave({ stars: Object.fromEntries(ids.map((id) => [id, 1])) });
  const upTo = (n: number) => save(...ROAD.filter((l) => l.id <= n).map((l) => l.id));
  it("tells whoever has held it that the harvest is here, until a night of that is held", () => {
    expect([9, 10, 14, 15, 16, 20].map((n) => [winterWaits(upTo(n)), harvestWaits(upTo(n))])).toEqual([[false, false], [true, false], [false, false], [false, true], [false, false], [false, false]]);
    // Whoever has skipped a night of the winter is still to go back for it.
    expect(harvestWaits(save(...[...LEVELS, ...WINTER].map((l) => l.id).filter((id) => id !== 12)))).toBe(false);
  });

  it("goes on to night 16, and on from 20 to the spring, with nobody new", () => {
    expect([held(upTo(15)), reach(upTo(15)), reach(upTo(17)), held(upTo(20)), reach(upTo(20))]).toEqual([15, 16, 18, 20, 21]);
    expect(flockOf(upTo(20))).toEqual(flockOf(upTo(15)));
    expect(HARVEST.some((l) => l.unlock)).toBe(false);
  });
});
