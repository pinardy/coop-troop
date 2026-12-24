import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, LEVELS, LONG_ID, ROAD, SAND_YARDS, WINTER, atDifficulty, botStep, challengeMet, hasDifficulty, levelById, longNight, newGame, nightLabel, pairLevel, pickLoadout, stars, takesHandicaps,
  type BotOptions, type FlockId, type Level,
} from "../index";
import { playOut } from "../testkit";

/** Plays a night with the stand-in player and the whole flock to pick from. */
function play(level: Level, seed: number, o: { idle?: boolean; ban?: FlockId[]; bot?: BotOptions } = {}) {
  const loadout = pickLoadout(FLOCK_ORDER, level, o.ban);
  return playOut(newGame(level, seed), (g) => { if (!o.idle) botStep(g, loadout, o.bot); });
}

describe("winter", () => {
  it("goes on from the ten nights, which stay ten", () => {
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(WINTER.map((l) => l.id)).toEqual([11, 12, 13, 14, 15]);
    expect(ROAD.slice(0, 15)).toEqual([...LEVELS, ...WINTER]);
    expect(longNight(99)).toMatchObject({ id: LONG_ID, leg: 10, name: LEVELS[9].name });
    for (const l of WINTER) {
      expect(levelById(l.id)).toBe(l);
      expect(nightLabel(l)).toBe(`Night ${l.id}`);
      expect([hasDifficulty(l), takesHandicaps(l), hasDifficulty(pairLevel(l))]).toEqual([true, true, false]);
      expect(SAND_YARDS).toContain(l);
      // It is the cold that makes a yard a winter one.
      expect(l.cold, l.name).toBeDefined();
    }
  });

  it("keeps its ice on the grass, and never on the pond", () => {
    for (const { terrain: t = {}, name } of WINTER) for (const [row, col] of t.ice ?? []) {
      expect(row >= 0 && row < 5 && col >= 2 && col < 9 && !t.pond?.includes(row), name).toBe(true);
    }
  });

  for (const level of WINTER) {
    it(`night ${level.id} can be held, and is lost by doing nothing`, () => {
      const out = [1, 2, 3, 4, 5, 6].map((seed) => play(level, seed * 7919));
      const won = out.filter((g) => g.status === "won").length;
      console.log([
        `night ${level.id}: won ${won}/6`, `stars ${out.map((g) => (g.status === "won" ? stars(g) : "x")).join("")}`,
        `secs ${out.map((g) => Math.round(g.tick / 60)).join(" ")}`, `lost birds ${out.map((g) => g.tally.lost).join(" ")}`,
        `placed ${out.map((g) => g.tally.placed).join(" ")}`,
      ].join(", "));
      expect(won).toBeGreaterThanOrEqual(3);
      expect(play(level, 99, { idle: true }).status).toBe("lost");
      expect(play(atDifficulty(level, "easy"), 7919).status).toBe("won");
      // Hard is for a flock with its upgrades, promoted as it goes, and can be held at least now and then.
      const cards = pickLoadout(FLOCK_ORDER, level), tough = atDifficulty(level, "hard");
      const hard = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => playOut(newGame(tough, seed * 7919, { upgrades: FLOCK_ORDER }), (g) => botStep(g, cards, { promote: true })).status);
      console.log(`night ${level.id} on Hard: won ${hard.filter((s) => s === "won").length}/8`);
      expect(hard).toContain("won");
    });
    it(`night ${level.id}'s challenge can be met`, () => {
      const c = level.challenge!;
      // Told what the challenge asks, as the stand-in player is for the ten nights: see sim.test.ts.
      const o = { ban: c.kind === "without" ? c.birds : [], bot: { cap: c.kind === "maxBirds" ? c.n - 2 : undefined, eager: c.kind === "early" ? 3 : 0 } };
      const out = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(level, seed * 104729, o));
      const met = out.filter((g) => challengeMet(g)).length;
      console.log([
        `night ${level.id} challenge (${c.kind}): met ${met}/8`, `won ${out.filter((g) => g.status === "won").length}/8`,
        `placed ${out.map((g) => g.tally.placed).join(" ")}`, `lost ${out.map((g) => g.tally.lost).join(" ")}`,
      ].join(", "));
      expect(met).toBeGreaterThanOrEqual(1);
    });
  }
});
