import { beforeAll, describe, expect, it } from "vitest";
import { GATE_NIGHTS, HZ, PADDOCK, act, botStep, newGame, pickLoadout, step, FLOCK_ORDER, type Game } from "../../game";
import { nightText, keepNight, readNight, forgetNight } from "./resume";

const [LEFT] = GATE_NIGHTS;
const yard = { level: LEFT.id, go: 1 };
const cards = pickLoadout(FLOCK_ORDER, LEFT);
const play = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, cards);
    step(g);
  }
  g.events = [];
  return g;
};
const text = (g: Game): string => {
  keepNight(yard, { g, hard: false, loadout: cards, met: ["fox"] });
  const t = nightText()!;
  forgetNight();
  return t;
};

describe("a night with a gate, gone back to", () => {
  const rattling = newGame(LEFT, 5);
  beforeAll(() => {
    while (!rattling.gate!.t && rattling.status === "playing") play(rattling, 1);
  });

  it("plays out as it would have, barred, rattling or open", () => {
    const barred = play(newGame(LEFT, 5), 40 * HZ);
    barred.corn += 500;
    expect(act(barred, { k: "bar" })).toBe(true);
    barred.events = [];
    const open = play(readNight(text(rattling))!.g, 12 * HZ);
    expect([rattling.gate!.t > 0, open.gate!.open]).toEqual([true, true]);
    for (const g of [barred, rattling, open]) {
      const from = readNight(text(g))!.g, on = structuredClone({ ...g, level: null }) as unknown as Game;
      on.level = g.level;
      expect(from.gate).toEqual(g.gate);
      play(from, 200 * HZ);
      play(on, 200 * HZ);
      expect([from.tick, from.status, from.gate, from.bales, from.corn]).toEqual([on.tick, on.status, on.gate, on.bales, on.corn]);
    }
  });

  it("is dropped if the gate is not as it could be", () => {
    const spoilt = (how: (g: any) => unknown) => {
      const o = JSON.parse(text(rattling));
      how(o.g);
      return readNight(JSON.stringify(o));
    };
    expect(spoilt(() => 0)).not.toBeNull();
    const wrong: Record<string, (g: any) => unknown> = {
      "no gate": (g) => delete g.gate,
      "a gate that is nothing": (g) => (g.gate = null),
      "part of a gate": (g) => delete g.gate.bars,
      "open and rattling": (g) => (g.gate.open = true),
      "open and barred": (g) => Object.assign(g.gate, { t: 0, open: true, barred: true, bars: 1 }),
      "a rattle with no end": (g) => (g.gate.t = 1e6),
      "part of a tick": (g) => (g.gate.t = 1.5),
      "more openings than there are": (g) => (g.gate.n = 9),
      "a bar nobody could have paid for": (g) => (g.gate.bars = 3),
      "five bales": (g) => g.bales.pop(),
      "seven bales": (g) => g.bales.push({ ...g.bales[0] }),
      "a chicken past the paddock": (g) => (g.birds[0].row = PADDOCK + 1),
    };
    for (const [what, how] of Object.entries(wrong)) expect(spoilt(how), what).toBeNull();
  });

  it("is a five-lane night's to refuse", () => {
    const o = JSON.parse(text(rattling));
    o.yard.level = 3;
    expect(readNight(JSON.stringify(o))).toBeNull();
  });
});
