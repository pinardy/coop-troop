import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CART_NIGHTS, FLOCK_ORDER, HZ, botStep, levelById, newGame, pickLoadout, step, type Cart, type Game, type Level } from "../../game";
import { STARRED } from "./save";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night on the road that is left part way through.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

function play(g: Game, seconds: number) {
  const hand = pickLoadout(FLOCK_ORDER, g.level);
  for (let i = 0; i < seconds * HZ && g.status === "playing"; i++) {
    botStep(g, hand);
    step(g);
  }
  return g;
}
const keep = (level: Level, g: Game) => keepNight({ level: level.id, go: 1 }, { g, hard: false, loadout: ["goldie", "henrietta"], met: ["fox"] });
const whole = ({ level: _, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });

it("has no stars of the road's to win", () => {
  expect(STARRED.some((l) => CART_NIGHTS.some((o) => o.id === l.id))).toBe(false);
});

describe("a night on the road that is left part way through", () => {
  for (const level of CART_NIGHTS) it(`plays out as it would have: ${level.name}`, () => {
    for (const at of [20, 110]) {
      const g = play(newGame(level, 77), at);
      keep(level, g);
      const kept = readNight(nightText()!);
      expect(kept, `at ${at}`).not.toBeNull();
      expect(whole(kept!.g)).toBe(whole(g));
      play(g, 50);
      play(kept!.g, 50);
      expect(whole(kept!.g)).toBe(whole(g));
    }
  });

  it("is dropped, and nothing breaks, if what is kept of the road makes no sense", () => {
    const last = CART_NIGHTS[4];
    const g = play(newGame(last, 77), 100);
    const spoilt = (how: (c: Cart, g: Game) => void) => {
      keep(last, g);
      const o = JSON.parse(nightText()!);
      how(o.g.cart, o.g);
      return readNight(JSON.stringify(o));
    };
    expect(spoilt(() => {})).not.toBeNull();
    const all: ((c: Cart, g: Game) => void)[] = [
      (_, y) => { y.cart = null as never; }, (_, y) => { delete y.cart; }, (c) => { c.clock = 0; }, (c) => { c.clock = 1e5; }, (c) => { c.at = -1; }, (c) => { c.at = 1.5; },
      (c) => { c.seed = 0.5; }, (c) => { c.things = null as never; }, (c) => { c.things[0].col = 12; }, (c) => { c.things[0].kind = "ford" as never; }, (c) => { c.things.push(c.things[0]); },
      (c) => { c.told = {} as never; }, (c) => { c.swept = "some" as never; }, (_, y) => { y.raiders.push({ ...newGame(last, 1).raiders[0], stile: "near" as never }); },
      (_, y) => { y.mud.push([9, 9]); }, (_, y) => { y.harvest!.stalks.push([1, 40]); },
    ];
    for (const [i, how] of all.entries()) expect(spoilt(how), String(i)).toBeNull();
  });

  it("lets nothing of a road into a night that has none", () => {
    const level = levelById(8)!;
    keep(level, play(newGame(level, 77), 30));
    const o = JSON.parse(nightText()!);
    o.g.cart = newGame(CART_NIGHTS[0], 1).cart;
    const kept = readNight(JSON.stringify(o));
    expect(!kept || !kept.g.cart).toBe(true);
  });
});
