import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, botStep, levelById, newGame, pickLoadout, step, type Game, type Level } from "../../game";
import { playOut } from "../../game/testkit";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A run of waves sent early, in a night kept part way through it, and nights kept from before there were any.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });
const cards = (l: Level) => pickLoadout(FLOCK_ORDER, l);
const bot = (g: Game) => botStep(g, cards(g.level), { hurry: 0 });
function under(id = 8): Game {
  const g = newGame(levelById(id), 5);
  for (let i = 0; i < 400 * HZ && g.run!.n < 3; i++) {
    bot(g);
    step(g);
  }
  expect(g.run!.n).toBe(3);
  return g;
}
const keep = (g: Game) => {
  keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: cards(g.level), met: [] });
  return nightText()!;
};
type Kept = { g: { run?: Record<string, unknown>; tally: Record<string, unknown> } };
const changed = (text: string, how: (o: Kept) => void) => {
  const o = JSON.parse(text);
  how(o);
  return readNight(JSON.stringify(o));
};

describe("a night kept in the middle of a run", () => {
  it("goes on with it, just the same", () => {
    const g = under();
    const back = readNight(keep(g))!.g;
    expect(back.run).toEqual(g.run);
    for (const y of [g, back]) playOut(y, bot);
    expect(whole(back)).toBe(whole(g));
  });

  it("begins one from nothing if it was kept before there were any, and can be played to the end", () => {
    const old = changed(keep(under()), ({ g }) => delete g.run)!;
    expect(old.g.run).toEqual({ n: 0, best: 0, paid: 0 });
    expect(old.g.tally.early).toBeGreaterThan(2);
    expect(playOut(old.g, bot).status).not.toBe("playing");
  });

  it("is dropped if the run could not be one", () => {
    const text = keep(under());
    expect(changed(text, () => {})).not.toBeNull();
    for (const [k, v] of [["n", -1], ["n", 4.5], ["n", 99], ["n", "3"], ["best", 2], ["best", 99], ["best", null], ["paid", -5], ["paid", "lots"], ["paid", null]] as const)
      expect(changed(text, ({ g }) => (g.run![k] = v)), `${k} ${v}`).toBeNull();
    for (const v of [null, [], 3, {}]) expect(changed(text, ({ g }) => (g.run = v as never)), JSON.stringify(v)).toBeNull();
  });

  it("has none on a night that has none, and is not let have one", () => {
    const g = newGame(levelById(101), 5);
    for (let i = 0; i < 20 * HZ; i++) step(g);
    const text = keep(g);
    expect(readNight(text)!.g.run).toBeUndefined();
    expect(changed(text, ({ g }) => (g.run = { n: 0, best: 0, paid: 0 }))).toBeNull();
  });
});
