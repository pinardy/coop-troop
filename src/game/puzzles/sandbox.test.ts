import { describe, expect, it } from "vitest";
import {
  ENDLESS, FLOCK_ORDER, HZ, LEVELS, PLENTY, RAIDERS, RAIDER_ORDER, ROWS, SAND_YARDS, SPECIALS, WINTER, HARVEST, SPRING, SUMMER, act, birdAt, isBoss, isMud, isOut,
  laidOut, layOut, newGame, nextWave, ownRules, readLaid, sandWaves, sandboxLevel, step, toughness, type Game, type Level,
} from "../index";
import { put, raider, ticks } from "../testkit";

const sand = (from: Level = LEVELS[0], seed = 1) => newGame(sandboxLevel(from), seed);
/** Sends a wave and sees it out, one way or the other. Says who came. */
function send(g: Game, n: number): string[] {
  expect(act(g, { k: "wave", n })).toBe(true);
  expect(act(g, { k: "early" })).toBe(true);
  const seen = new Map<number, string>();
  const over = ticks(g, 12 * 60 * HZ, () => {
    for (const r of g.raiders) seen.set(r.id, `${r.kind} ${r.row}`);
    return g.tick > 2 && !g.called && !isOut(g);
  });
  expect(over, `${g.level.name}, wave ${n}`).toBe(true);
  return [...seen.values()];
}

describe("The sandbox", () => {
  it("offers all ten nights, winter's five, the harvest's, the spring's, the summer's, the endless one, and every special but those with a belt or a rule all their own", () => {
    expect(SAND_YARDS).toEqual([...LEVELS, ...WINTER, ...HARVEST, ...SPRING, ...SUMMER, ...SPECIALS.filter((l) => !l.belt && !ownRules(l)), ENDLESS]);
  });

  it("is quiet for as long as nobody is sent for", () => {
    const g = sand(LEVELS[8]);
    ticks(g, 120 * HZ);
    expect(g).toMatchObject({ status: "playing", wave: 0, raiders: [], drops: [] });
  });

  it("never runs out of corn, or of anybody's breath", () => {
    const g = sand();
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < 9; col++) {
      expect(act(g, { k: "place", bird: "duke", row, col })).toBe(true);
      expect(act(g, { k: "promote", row, col, rank: 1 })).toBe(true);
      step(g);
      expect(g.corn).toBe(PLENTY);
    }
    expect(g.birds.length).toBe(45);
    for (const kind of FLOCK_ORDER) {
      act(g, { k: "clear", all: true });
      for (const col of [0, 1]) expect(act(g, { k: "place", bird: kind, row: 0, col }), kind).toBe(true);
    }
  });

  it("can send any wave of any yard it offers, and every one of them comes to an end with the yard still standing", () => {
    for (const from of SAND_YARDS) for (const n of [1, Math.ceil(from.endless ? 30 : from.waves / 2), from.endless ? 12 : from.waves]) {
      const g = sand(from);
      const who = send(g, n);
      expect(who.length).toBeGreaterThan(0);
      expect(g.status).toBe("playing");
      if (from.boss && n === from.waves) expect(who.some((w) => w.startsWith(from.boss!))).toBe(true);
    }
  }, 60_000);

  it("sends the same raid each time the same wave is asked for", () => {
    for (const from of [LEVELS[8], ENDLESS]) {
      const g = sand(from);
      act(g, { k: "wave", n: 9 });
      const first = JSON.stringify(nextWave(g));
      send(g, 3);
      act(g, { k: "wave", n: 9 });
      expect(JSON.stringify(nextWave(g))).toBe(first);
    }
  });

  it("has the same raids as the night they come from", () => {
    const night = newGame(LEVELS[9], 77);
    const g = sand(LEVELS[9], 77);
    act(g, { k: "wave", n: 12 });
    expect(nextWave(g)).toEqual(night.plan[11]);
  });

  it("makes the raiders of an endless wave as tough as they are there", () => {
    const g = sand(ENDLESS);
    act(g, { k: "wave", n: 30 });
    act(g, { k: "early" });
    ticks(g, 60 * HZ, () => g.raiders.length > 0);
    for (const r of g.raiders) expect(r.maxHp).toBe(Math.round(RAIDERS[r.kind].hp * toughness(30)));
  });

  it("counts who gets in and where, and goes on", () => {
    const g = sand();
    g.bales[2].state = "gone";
    raider(g, "fox", 2, 0);
    ticks(g, 20 * HZ, () => !g.raiders.length);
    expect(g.sand!.inside).toEqual([0, 0, 1, 0, 0]);
    expect(g.sand!.last).toMatchObject({ kind: "fox", row: 2 });
    expect(g).toMatchObject({ status: "playing", tally: { downed: 0 } });
    act(g, { k: "early" });
    ticks(g, 1);
    expect(g.bales.every((b) => b.state === "ready")).toBe(true);
    expect(g.sand!.inside).toEqual([0, 0, 0, 0, 0]);
  });

  it("lets in one raider of any kind, but for a mole on the water", () => {
    const g = sand(LEVELS[5]);
    for (const kind of RAIDER_ORDER) expect(act(g, { k: "send", raider: kind, row: 0, col: 8 }), kind).toBe(true);
    expect(g.raiders.map((r) => r.kind)).toEqual(RAIDER_ORDER);
    expect(act(g, { k: "send", raider: "mole", row: 2, col: 8 })).toBe(false);
    expect(act(g, { k: "send", raider: "fox", row: 5, col: 8 })).toBe(false);
  });

  it("clears the raiders and leaves the flock, or clears the whole yard", () => {
    const g = sand(SPECIALS.find((l) => l.storm)!);
    put(g, "henrietta", 0, 0);
    act(g, { k: "wave", n: 11 });
    act(g, { k: "early" });
    ticks(g, 40 * HZ);
    expect(g.mud.length).toBeGreaterThan(1);
    g.bales[1].state = "gone";
    expect(act(g, { k: "clear", all: false })).toBe(true);
    expect(isOut(g)).toBe(false);
    expect(g.bales.every((b) => b.state === "ready")).toBe(true);
    expect(birdAt(g, 0, 0)).toBeTruthy();
    // And nobody else turns up.
    ticks(g, 60 * HZ);
    expect(g.raiders).toEqual([]);
    act(g, { k: "clear", all: true });
    expect(g).toMatchObject({ birds: [], shots: [], drops: [], gold: 0 });
    expect(g.mud).toEqual(g.level.terrain!.mud);
  });

  it("does not rain until there is a raid on", () => {
    const g = sand(SPECIALS.find((l) => l.storm)!);
    ticks(g, 60 * HZ);
    expect(g.mud.length).toBe(1);
  });

  it("takes a flock from one yard to another, less whoever would be standing in the water or the mud", () => {
    const g = sand();
    for (let row = 0; row < ROWS; row++) put(g, "henrietta", row, 4);
    act(g, { k: "promote", row: 0, col: 4, rank: 2 });
    const pond = sand(LEVELS[8]);
    layOut(pond, readLaid(JSON.parse(JSON.stringify(laidOut(g)))));
    expect(pond.birds.map((b) => [b.row, b.rank])).toEqual([[0, 2], [2, 0], [3, 0], [4, 0]]);
    expect(pond.birds.some((b) => isMud(pond, b.row, b.col))).toBe(false);
    // Whoever was in the wheelbarrow is in it still.
    const rail = sand(SPECIALS.find((l) => l.terrain?.barrow !== undefined)!);
    layOut(rail, [{ kind: "pip", row: 4, col: rail.barrow!.col, rank: 0 }]);
    expect(rail.birds[0]).toMatchObject({ kind: "pip", row: rail.barrow!.row });
  });

  it("plays out the same way from the same acts, bosses and all", () => {
    const play = () => {
      const g = sand(LEVELS[9], 5);
      for (let row = 0; row < ROWS; row++) put(g, "duke", row, 0);
      send(g, sandWaves(g.level));
      act(g, { k: "send", raider: RAIDER_ORDER.find(isBoss)!, row: 1, col: 8 });
      ticks(g, 20 * HZ);
      return JSON.stringify(g);
    };
    expect(play()).toBe(play());
  });

  it("keeps out of every other kind of night", () => {
    const g = newGame(LEVELS[0], 1);
    for (const a of [{ k: "wave", n: 2 }, { k: "clear", all: true }, { k: "send", raider: "fox", row: 0, col: 8 }] as const) expect(act(g, a)).toBe(false);
  });
});
