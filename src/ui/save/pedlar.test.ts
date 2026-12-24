import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, botStep, isAsking, levelById, newGame, peddled, pickLoadout, step, strike, type Game, type Level } from "../../game";
import { dealingsWords, helloWords, pedlarWords } from "../battle/pedlarWords";
import { groundNotes } from "../battle/words";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night the pedlar calls on, kept with his bargains still on offer, and those kept from before he had a cart.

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
function play(g: Game, seconds: number, until?: (g: Game) => boolean) {
  for (let i = 0; i < seconds * HZ && g.status === "playing" && !until?.(g); i++) {
    botStep(g, cards(g.level), { bargain: 0 });
    step(g);
  }
}
const keep = (g: Game) => {
  keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: cards(g.level), met: [] });
  return nightText()!;
};
type Kept = { pedlar?: unknown; g: { pedlar?: Record<string, unknown> } };
const changed = (text: string, how: (o: Kept) => void) => {
  const o = JSON.parse(text);
  how(o);
  return readNight(JSON.stringify(o));
};
function offered(id = 9) {
  const g = newGame(peddled(levelById(id), true), 11);
  play(g, 900, isAsking);
  expect(isAsking(g)).toBe(true);
  return g;
}

describe("a night the pedlar calls on that has been kept", () => {
  it("brings the offer back, and goes on the same", () => {
    const g = offered();
    const back = readNight(keep(g))!;
    expect(back.g.level.pedlar).toBe(true);
    expect(back.g.pedlar!.offer).toEqual(g.pedlar!.offer);
    expect(whole(back.g)).toBe(whole(g));
    for (const x of [g, back.g]) {
      strike(x, x.pedlar!.offer![0]);
      play(x, 60);
    }
    expect(whole(back.g)).toBe(whole(g));
    // And with something struck.
    expect(whole(readNight(keep(g))!.g)).toBe(whole(g));
  });

  it("has none if it was kept without him, as all of them were before", () => {
    const g = newGame(levelById(9), 11);
    play(g, 90);
    const text = keep(g);
    expect(text).not.toContain("pedlar");
    expect(whole(readNight(text)!.g)).toBe(whole(g));
  });

  it("is dropped if anything of his is not as it should be", () => {
    const text = keep(offered());
    expect(changed(text, () => {})).not.toBeNull();
    const bad = [
      ["seed", 0.5], ["wave", 99], ["wave", null], ["calls", 7], ["at", "home"], ["at", "away"], ["t", -1], ["t", 1e6], ["turn", 2], ["shown", ["gold"]], ["took", "yes"],
      ["offer", []], ["offer", ["sack"]], ["offer", ["sack", "sack"]], ["offer", ["sack", "moon"]], ["offer", "sack"], ["struck", {}],
      ["struck", [{ id: "moon", wave: 2, left: 0 }]], ["struck", [{ id: "sack", wave: 0, left: 0 }]], ["struck", [{ id: "fresh", wave: 2, left: 1e9 }]], ["struck", [null]],
    ] as const;
    for (const [k, v] of bad) expect(changed(text, ({ g }) => (g.pedlar![k] = v)), `${k} ${JSON.stringify(v)}`).toBeNull();
    expect(changed(text, ({ g }) => delete g.pedlar)).toBeNull();
    for (const v of [false, "yes", undefined]) expect(changed(text, (o) => (o.pedlar = v)), String(v)).toBeNull();
  });
});

describe("what is said of him", () => {
  it("is on the sheet when he is about, and only then", () => {
    expect(groundNotes(peddled(levelById(9), true)).join()).toContain("Mr Pye");
    expect(groundNotes(levelById(9)).join()).not.toContain("Mr Pye");
  });

  it("goes by what he is doing, and how he got on", () => {
    const g = newGame(peddled(levelById(9), true), 11);
    expect([pedlarWords(g), dealingsWords(g)]).toEqual(["", ""]);
    const now = offered();
    expect(helloWords(now)).toBeTruthy();
    strike(now, null);
    const passed = pedlarWords(now);
    expect(passed).toContain("Mr Pye");
    expect(dealingsWords(now)).toContain("went away");
    now.pedlar!.took = true;
    expect(pedlarWords(now)).not.toBe(passed);
    now.pedlar!.struck.push({ id: "brisk", wave: 2, left: 0 });
    expect(dealingsWords(now)).toContain("did well");
  });
});
