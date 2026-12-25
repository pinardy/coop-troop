import { describe, expect, it } from "vitest";
import {
  LEVELS, RAIDERS, ROAD, SHOWDOWN, SPECIALS, atDifficulty, handicapped, hardLevel, levelById, longNight, makePlan, newGame, pairLevel, spawn, twistWords, versusLevel, dailyLevel,
  type Level, type Spawn,
} from "../index";
import { step } from "../core/engine";
import { FULL_BY, swollen, toughened } from "./swell";

const NIGHTS = [...ROAD, ...SPECIALS, SHOWDOWN];
const SEEDS = [3, 5, 8, 13, 21, 34, 55, 89];
/** What a raid takes to see off, near enough, in the lanes and in the paddock, over a few seeds. */
const heft = (level: Level, i: number, of: (s: Spawn) => boolean = () => true) => SEEDS.reduce((sum, seed) =>
  sum + newGame(level, seed).plan[i].spawns.filter(of).reduce((n, s) => n + RAIDERS[s.kind].hp, 0) * toughened(level, i), 0);

describe("the raids on Hard", () => {
  it("begin smaller and end worse than the night they belong to, on every night there is", () => {
    for (const l of NIGHTS) {
      const hard = hardLevel(l);
      expect(hard.swell, l.name).toBeGreaterThan(0);
      expect(swollen(hard, 0, 10), l.name).toBeLessThan(10);
      expect(swollen(hard, l.waves - 1, 10), l.name).toBeGreaterThan(10);
      expect(toughened(hard, 0)).toBe(1);
      expect(toughened(hard, l.waves - 1)).toBeGreaterThan(1);
      // Never a step back on the way.
      for (let i = 1; i < l.waves + 9; i++) {
        expect(swollen(hard, i, 10)).toBeGreaterThanOrEqual(swollen(hard, i - 1, 10));
        expect(toughened(hard, i)).toBeGreaterThanOrEqual(toughened(hard, i - 1));
      }
      expect(toughened(hard, FULL_BY - 1)).toBe(toughened(hard, 99));
    }
  });

  it("always have somebody in them", () => {
    for (const l of NIGHTS) for (const seed of SEEDS) for (const w of newGame(hardLevel(l), seed).plan) expect(w.spawns.length, l.name).toBeGreaterThan(0);
  });

  it("are so out of the dens and by the gate as well", () => {
    const [gate, dens] = [108, 110].map(levelById);
    const paddock = (s: Spawn) => s.row === 5;
    expect(heft(hardLevel(gate), 2, paddock)).toBeLessThanOrEqual(heft(gate, 2, paddock));
    expect(heft(hardLevel(gate), 9, paddock)).toBeGreaterThan(heft(gate, 9, paddock));
    expect(heft(hardLevel(dens), 2)).toBeLessThan(heft(dens, 2));
    expect(heft(hardLevel(dens), 10)).toBeGreaterThan(heft(dens, 10));
    // They go on coming while a den stands, past the last there would have been.
    const g = newGame(hardLevel(dens), 5);
    g.wave = 14;
    g.queue = [];
    step(g);
    expect(g.plan.length).toBeGreaterThan(dens.waves);
  });

  it("put more health on whoever comes, and on the bucket, but not on a boss", () => {
    const g = newGame(hardLevel(levelById(12)), 1);
    const comes = (kind: "fox" | "bucket" | "bruin") => {
      spawn(g, kind, 2);
      return g.raiders[g.raiders.length - 1];
    };
    g.wave = 1;
    expect(comes("fox")).toMatchObject({ hp: RAIDERS.fox.hp, maxHp: RAIDERS.fox.hp });
    g.wave = 12;
    const by = toughened(g.level, 11);
    expect(comes("fox").hp).toBe(Math.round(RAIDERS.fox.hp * by));
    const bucket = comes("bucket");
    expect(bucket.hp + bucket.armor).toBeGreaterThan((RAIDERS.bucket.hp + (RAIDERS.bucket.armor ?? 0)) * 1.5);
    expect(comes("bruin").hp).toBe(RAIDERS.bruin.hp);
  });

  it("take a handicap as well, which makes every one of them bigger", () => {
    for (const id of [3, 12, 24]) {
      const hard = hardLevel(levelById(id)), both = handicapped(hard, ["crowd"]);
      expect(both.swell).toBe(hard.swell);
      for (const i of [6, 8]) expect(heft(both, i)).toBeGreaterThan(heft(hard, i));
    }
  });

  it("are nowhere else", () => {
    const daily = Array.from({ length: 60 }, (_, i) => dailyLevel(`2027-0${1 + (i % 9)}-${10 + (i % 18)}`));
    // One of the daily yard's twists has no bales either, and is not the same thing.
    expect(daily.some((l) => l.hard && twistWords(l))).toBe(true);
    for (const l of [...daily, ...NIGHTS, ...LEVELS.map((_, n) => longNight(n)), ...ROAD.map(pairLevel), versusLevel(0), { ...LEVELS[3], own: true, hard: true }]) {
      expect(l.swell).toBeUndefined();
      expect(toughened(l, 9)).toBe(1);
      expect(swollen(l, 9, 7.25)).toBe(7.25);
    }
    for (const d of ["easy", "normal"] as const) expect(atDifficulty(LEVELS[4], d).swell).toBeUndefined();
    expect(makePlan({ ...LEVELS[4], hard: true }, 4)).toEqual(makePlan(LEVELS[4], 4));
  });
});
