import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CALENDAR, FLOCK_ORDER, HZ, ROAD, atDifficulty, botStep, daysOf, levelById, memoryWords, newGame, pickLoadout, step, type Fete, type FeteId, type Game, type Level,
} from "../../game";
import { forgetNight, keepNight, nightText, readNight, waitingNight, type Yard } from "./resume";
import type { Outcome } from "../battle/outcome";
import { afterNight, dateWaits, deeds, readSave, toSpend, type Save } from "./save";

const BEGUN = { taught: true, stars: { 1: 3, 2: 2 } };
const blank = (s: object = BEGUN): Save => readSave(s);
const of = (fete: FeteId): Level => CALENDAR.find((l) => l.fete === fete)!;
/** How a night went that was held, with whatever a test would have different. */
const held = (stars = 3, more: Partial<Outcome> = {}): Outcome => ({
  won: true, stars, waves: 12, bales: 5, corn: 0, score: 1000, met: ["fox"], feat: false, loadout: ["goldie", "henrietta"], ...more,
}) as Outcome;
const after = (s: Save, level: Level, o: Outcome) => afterNight(s, level, o, 0, 0);
/** What a save is once it has been written down and read back. */
const back = (s: Save) => readSave(JSON.parse(JSON.stringify(s)));

describe("holding a night by the calendar", () => {
  it("keeps its stars apart from the rest, the best of them, and gives none to spend", () => {
    let s = after(blank(), CALENDAR[0], held(2));
    expect(s.dates).toEqual({ 801: 2 });
    s = after(s, CALENDAR[0], held(1));
    expect(s.dates).toEqual({ 801: 2 });
    s = after(s, CALENDAR[0], held(3));
    expect(s.dates).toEqual({ 801: 3 });
    expect([s.stars, s.easy, s.hard, s.feats, s.owed]).toEqual([blank().stars, {}, {}, {}, {}]);
    expect(toSpend(s)).toBe(toSpend(blank()));
    expect(back(s).dates).toEqual({ 801: 3 });
  });

  it("is worth one star on Easy, and does not change what the road is played at", () => {
    const s = after(blank(), atDifficulty(CALENDAR[1], "easy"), held(1, { easy: true }));
    expect([s.dates, s.easy, s.diff]).toEqual([{ 802: 1 }, {}, blank().diff]);
  });

  it("is nothing if it was lost", () => {
    expect(after(blank(), CALENDAR[0], held(0, { won: false })).dates).toEqual({});
  });

  it("counts towards the hat, by how many different ones there have been", () => {
    let s = blank();
    for (const l of [...CALENDAR.slice(0, 4), CALENDAR[0]]) s = after(s, l, held());
    expect(deeds(s).dates).toBe(4);
    expect(deeds(blank()).dates).toBe(0);
  });

  it("is on the title only while it is on, for whoever has held a night already, and until it is held", () => {
    expect(dateWaits(blank(), "2026-12-25")).toBe(true);
    expect(dateWaits(blank(), "2027-01-01")).toBe(false);
    expect(dateWaits(blank({}), "2026-12-25")).toBe(false);
    expect(dateWaits(after(blank(), CALENDAR[0], held(1)), "2026-12-25")).toBe(false);
  });

  it("is called by its name when a chicken remembers it", () => {
    const words = memoryWords("goldie", { nights: 3, did: 100, best: 60, at: 801 } as never).join(" ");
    expect(words).not.toContain("a puzzle");
  });
});

// ---- Left part way through ----

function storage() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
}
beforeEach(() => vi.stubGlobal("localStorage", storage()));
afterEach(() => {
  forgetNight();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const yardOf = (level: Level): Yard => ({ level: level.id, go: 1 });
function played(level: Level, seconds: number, seed = 77): Game {
  const g = newGame(level, seed);
  play(g, seconds);
  return g;
}
function play(g: Game, seconds: number) {
  const hand = pickLoadout(FLOCK_ORDER, g.level);
  for (let i = 0; i < seconds * HZ && g.status === "playing"; i++) {
    botStep(g, hand, { promote: true });
    step(g);
  }
}
const keep = (level: Level, g: Game) => keepNight(yardOf(level), { g, hard: false, loadout: ["goldie", "henrietta"], met: ["fox"] });
const whole = ({ level: _, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });

describe("one that is left part way through", () => {
  for (const level of CALENDAR) it(`plays out as it would have: ${level.name}`, () => {
    for (const at of [20, 130]) {
      const g = played(level, at);
      keep(level, g);
      const kept = readNight(nightText()!)!;
      expect(kept, `at ${at}`).not.toBeNull();
      expect(kept.g.level.fete).toBe(level.fete);
      expect(whole(kept.g)).toBe(whole(g));
      play(g, 60);
      play(kept.g, 60);
      expect(whole(kept.g)).toBe(whole(g));
    }
  });

  it("is still there to be finished once its days are over", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${daysOf(801, 2026).to}T23:58:00`));
    const g = played(CALENDAR[0], 30);
    keep(CALENDAR[0], g);
    vi.setSystemTime(new Date("2027-01-04T09:00:00"));
    expect(waitingNight()?.g.tick).toBe(g.tick);
  });

  it("is dropped, and nothing breaks, if what is kept of the day makes no sense", () => {
    const spoilt = (fete: FeteId, how: (f: Fete, g: Game) => void) => {
      keep(of(fete), played(of(fete), 45));
      const o = JSON.parse(nightText()!);
      how(o.g.fete, o.g);
      return readNight(JSON.stringify(o));
    };
    const rocket = (g: Game) => g.drops.find((d) => d.treat)!;
    expect(spoilt("rockets", () => {})).not.toBeNull();
    const all: [FeteId, (f: Fete, g: Game) => void][] = [
      ["snowmen", (f) => { f.things[0].row = 9; }], ["snowmen", (f) => { f.things[0].hp = "lots" as never; }], ["snowmen", (f) => { f.things = null as never; }],
      ["snowmen", (f) => { f.clock = -40; }], ["snowmen", (_, g) => { g.fete = null as never; }], ["snowmen", (f) => { f.seed = 0.5; }],
      ["sun", (f) => { f.at = 7; }], ["sun", (f) => { f.then = -1; }], ["stars", (f) => { f.at = 2; }],
      ["rockets", (_, g) => { rocket(g).treat = "bomb" as never; }], ["rockets", (_, g) => { rocket(g).treat = "egg"; }], ["rockets", (_, g) => { rocket(g).restY = 12; }],
      ["snowmen", (_, g) => { g.raiders.push({ ...g.raiders[0], sheet: 0 }); }],
    ];
    for (const [i, [fete, how]] of all.entries()) expect(spoilt(fete, how), `${i}: ${fete}`).toBeNull();
  });

  it("does not let anything of a day's into a night that has none", () => {
    const level = levelById(8)!;
    const g = played(level, 40);
    keep(level, g);
    const o = JSON.parse(nightText()!);
    o.g.fete = played(CALENDAR[0], 1).fete;
    const kept = readNight(JSON.stringify(o));
    expect(!kept || !kept.g.fete).toBe(true);
  });
});

it("leaves an old save as it was", () => {
  const s = readSave({ taught: true, stars: Object.fromEntries(ROAD.map((l) => [l.id, 3])) });
  expect(s.dates).toEqual({});
  expect(readSave({ dates: { 801: 9, 850: 3, 802: "x", 803: 2 } }).dates[803]).toBe(2);
  expect(Object.keys(readSave({ dates: { 850: 3 } }).dates)).toEqual([]);
});
