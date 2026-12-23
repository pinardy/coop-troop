import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ENDLESS, FLOCK_ORDER, HZ, LEVELS, SAND_YARDS, VS_LULL, act, atDifficulty, birdAt, botStep, dailyLevel, levelById, newGame, pairLevel, pickLoadout, promote, sandboxLevel, step, versusLevel,
  type Difficulty, type FlockId, type Game, type Level,
} from "../../game";
import { Two, botIdeas, playOut, put, raider, run, yard } from "../../game/testkit";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// Powers, popcorn, the third step, difficulty, the raiders with tricks and the sandbox, all in one yard together.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const ALL = { promote: true, powers: true, popcorn: true };
const FULL = { upgrades: FLOCK_ORDER, second: ["goldie", "tom"] as FlockId[], both: FLOCK_ORDER };
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
/** Every number in a yard is a number still. */
const sound = (g: Game) => {
  for (const b of g.birds) expect([b.hp, b.cd, b.power, b.did.dealt, b.did.earned].every(Number.isFinite)).toBe(true);
  for (const r of g.raiders) expect([r.hp, r.x, r.row].every(Number.isFinite)).toBe(true);
  for (const d of Object.values(g.tally.did)) expect([d!.dealt, d!.earned, d!.helped, d!.n, d!.spent].every((n) => Number.isFinite(n) && n >= 0)).toBe(true);
};

describe("everything at once", () => {
  for (const id of [9, 104]) for (const diff of ["easy", "hard"] as Difficulty[]) it(`night ${id} on ${diff} goes on as it was after the page is closed`, () => {
    const level = atDifficulty(levelById(id), diff);
    const cards = pickLoadout(FLOCK_ORDER, level);
    const g = newGame(level, 5 * 7919, FULL);
    const play = (o: Game, n: number) => { for (let i = 0; i < n && o.status === "playing"; i++) { botStep(o, cards, ALL); step(o); } };
    play(g, 150 * HZ);
    expect(g.status).toBe("playing");
    keepNight({ level: id, go: 1 }, { g, hard: diff === "hard", loadout: cards, met: [] });
    const back = readNight(nightText()!)!;
    expect(back.g.level).toEqual(level);
    expect(whole(back.g)).toBe(whole(g));
    play(g, 60 * HZ);
    play(back.g, 60 * HZ);
    expect(whole(back.g)).toBe(whole(g));
    expect(g.birds.some((b) => b.rank)).toBe(true);
    sound(g);
  });

  it("two devices agree on Crossroads with powers in use", () => {
    const level: Level = pairLevel(levelById(104));
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "tom", "rusty"], ["goldie", "pip", "duke", "clover"]];
    const bot = botIdeas(hands);
    const two = new Two(7, [newGame(level, 5), newGame(level, 5)], (g, who, now) => [
      ...bot(g, who, now),
      ...(now % 60 === who * 30 ? g.birds.flatMap((b) => [{ k: "promote", row: b.row, col: b.col, rank: 1 } as const, { k: "power", row: b.row, col: b.col } as const]) : []),
    ]);
    two.run(150);
    two.expectSame();
    expect(two.seats[0].g.birds.some((b) => b.rank)).toBe(true);
  });

  it("the keeper of a versus night can use a power, and the den cannot", () => {
    const g = newGame(versusLevel(0), 1);
    run(g, VS_LULL);
    g.corn = 5000;
    const b = put(g, "ziggy", 2, 1);
    expect(promote(g, 2, 1)).toBe(true);
    b.power = 0;
    raider(g, "badger", 2, 6);
    expect(act(g, { k: "power", row: 2, col: 1 }, 1)).toBe(false);
    expect(act(g, { k: "power", row: 2, col: 1 }, 0)).toBe(true);
  });

  it("puts what a power does down to whoever did it", () => {
    const g = yard();
    for (const [kind, row] of [["duke", 0], ["rusty", 2], ["clover", 4]] as const) {
      const b = put(g, kind, row, 1);
      promote(g, row, 1);
      Object.assign(b, { power: 0, cd: 1e6 });
      raider(g, "badger", row, 6);
    }
    for (const row of [2, 4, 0]) expect(act(g, { k: "power", row, col: 1 })).toBe(true);
    run(g, 2);
    expect(birdAt(g, 0, 1)!.did.dealt).toBeGreaterThan(100);
    expect(birdAt(g, 2, 1)!.did.helped).toBe(3);
    expect(birdAt(g, 4, 1)!.did.helped).toBe(1);
  });

  it("has Crossroads and every raider in the sandbox, without popcorn", () => {
    expect(SAND_YARDS.some((l) => l.id === 104)).toBe(true);
    for (const from of [levelById(104), ENDLESS, LEVELS[9]]) expect(newGame(sandboxLevel(from), 1).pop).toBeNull();
  });

  it("plays out daily yards with their twists, their new raiders and everything in use", () => {
    for (let i = 26; i < 32; i++) {
      const level = dailyLevel(`2026-12-${i}`);
      const g = playOut(newGame(level, 1), (o) => botStep(o, level.given!, ALL));
      expect(g.status).not.toBe("playing");
      sound(g);
    }
  });
});
