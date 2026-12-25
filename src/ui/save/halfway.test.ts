import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HZ, TURNING, levelById, makeRaider, newGame, place, step, type Game, type RaiderId } from "../../game";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// The last raid of a boss night, kept with the boss half beaten and in the middle of what it does then.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const BOSSES: [number, RaiderId][] = [[5, "reynard"], [10, "bruin"], [15, "boreas"], [20, "tusker"], [25, "stilts"], [30, "percival"]];
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const on = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(g);
};
const keep = (g: Game, level: number, met: RaiderId) => keepNight({ level, go: 1 }, { g, hard: false, loadout: ["goldie", "henrietta"], met: [met] });

/** The night with the boss in it at just under half, and somebody to look at. */
function fought(id: number, kind: RaiderId) {
  const g = newGame(levelById(id), 3);
  g.corn = 2000;
  for (const col of [1, 3]) {
    g.recharge.henrietta = 0;
    expect(place(g, "henrietta", 1, col)).toBe(true);
  }
  g.raiders.push(makeRaider(g, kind, 1, 7.5));
  g.raiders[0].hp = g.raiders[0].maxHp * 0.49;
  return g;
}

for (const [id, kind] of BOSSES) {
  it(`goes on just as it was with ${kind} half beaten`, () => {
    for (const ticks of [20, TURNING + 100, TURNING + 5 * HZ]) {
      const g = fought(id, kind);
      on(g, ticks);
      expect(g.raiders.find((r) => r.kind === kind)!.half).toBeDefined();
      keep(g, id, kind);
      const back = readNight(nightText()!)!;
      expect(whole(back.g)).toBe(whole(g));
      for (const o of [g, back.g]) on(o, 12 * HZ);
      expect(whole(back.g)).toBe(whole(g));
    }
  });

  it(`opens one kept before there was any of this, with ${kind} already past half, who then turns`, () => {
    const g = fought(id, kind);
    // Before, there was nothing on a boss to say so, and it was in the middle of whatever it does.
    keep(g, id, kind);
    expect(nightText()).not.toContain('"half"');
    const back = readNight(nightText()!)!;
    on(back.g, 2);
    expect(back.g.raiders.find((r) => r.kind === kind)!.half?.turn).toBeGreaterThan(0);
    on(back.g, 20 * HZ);
    expect(back.g.tick).toBeGreaterThan(HZ);
  });
}

it("does not come back with one up to something it could not be", () => {
  const g = fought(10, "bruin");
  on(g, TURNING + 20);
  keep(g, 10, "bruin");
  const read = (change: (g: any) => void) => {
    const n = JSON.parse(nightText()!);
    change(n.g);
    return readNight(JSON.stringify(n));
  };
  expect(read(() => {})).not.toBeNull();
  const wrong: Record<string, (g: any) => unknown> = {
    "nothing in it": (x) => (x.raiders[0].half = {}),
    "a word for it": (x) => (x.raiders[0].half = "yes"),
    "a turn with no end": (x) => (x.raiders[0].half.turn = 1e9),
    "half a tick": (x) => (x.raiders[0].half.next = 0.5),
    "a lane off the yard": (x) => (x.raiders[0].half.to = 40),
    "more health than there was": (x) => (x.raiders[0].half.was = 1e9),
    "a sign that began before it did": (x) => (x.raiders[0].half.at = -3),
    "a fox with ideas": (x) => (x.raiders.push({ ...makeRaider(g, "fox", 1, 8), half: x.raiders[0].half })),
  };
  for (const [what, spoil] of Object.entries(wrong)) expect(read(spoil), what).toBeNull();
});

it("does not come back so on a night where nothing changes at half", () => {
  const g = newGame(levelById(8), 3);
  g.raiders.push(makeRaider(g, "bruin", 1, 7), makeRaider(g, "bruin", 2, 7));
  keep(g, 8, "bruin");
  const n = JSON.parse(nightText()!);
  expect(readNight(JSON.stringify(n))).not.toBeNull();
  n.g.raiders[0].half = { turn: 0, next: 0, at: 0, on: 0, was: 1, to: -1 };
  expect(readNight(JSON.stringify(n))).toBeNull();
});
