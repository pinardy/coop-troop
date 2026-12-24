import { describe, expect, it } from "vitest";
import { ENDLESS, FLOCK_ORDER, LEVELS, botStep, challengeMet, dailyLevel, newGame, pickLoadout, stars, type BotOptions, type FlockId, type Level } from "../index";
import { playOut } from "../testkit";

/** The birds a player has on reaching a night: Goldie, Henrietta, and one more for each night before it. */
const flockAt = (level: Level) => FLOCK_ORDER.slice(0, level.id > 0 ? Math.min(FLOCK_ORDER.length, level.id + 1) : FLOCK_ORDER.length);

/** Plays a night with the stand-in player. */
function play(level: Level, seed: number, o: { idle?: boolean; ban?: FlockId[]; bot?: BotOptions } = {}) {
  const loadout = pickLoadout(flockAt(level), level, o.ban);
  return playOut(newGame(level, seed), (g) => { if (!o.idle) botStep(g, loadout, o.bot); });
}

describe("the nights", () => {
  for (const level of LEVELS) {
    it(`night ${level.id} can be held`, () => {
      const out = [1, 2, 3, 4, 5, 6].map((seed) => play(level, seed * 7919));
      const won = out.filter((g) => g.status === "won").length;
      console.log([
        `night ${level.id}: won ${won}/6`, `stars ${out.map((g) => (g.status === "won" ? stars(g) : "x")).join("")}`,
        `secs ${out.map((g) => Math.round(g.tick / 60)).join(" ")}`, `lost birds ${out.map((g) => g.tally.lost).join(" ")}`,
        `placed ${out.map((g) => g.tally.placed).join(" ")}`,
      ].join(", "));
      expect(won).toBeGreaterThanOrEqual(4);
    });
    it(`night ${level.id} is lost by doing nothing`, () => {
      expect(play(level, 99, { idle: true }).status).toBe("lost");
    });
    it(`night ${level.id}'s challenge can be met`, () => {
      const c = level.challenge!;
      // The stand-in player is told what the challenge asks, as far as it can be: cards to leave at home, or a count to stop at.
      // (It keeps two back from the count for Pepper, who is called out whatever the count says.)
      const o = { ban: c.kind === "without" ? c.birds : [], bot: { cap: c.kind === "maxBirds" ? c.n - 2 : undefined, eager: c.kind === "early" ? 3 : 0 } };
      const out = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(level, seed * 104729, o));
      const met = out.filter((g) => challengeMet(g)).length;
      console.log([
        `night ${level.id} challenge (${c.kind}): met ${met}/8`, `won ${out.filter((g) => g.status === "won").length}/8`,
        `placed ${out.map((g) => g.tally.placed).join(" ")}`, `early ${out.map((g) => g.tally.early).join(" ")}`,
        `lost ${out.map((g) => g.tally.lost).join(" ")}`,
      ].join(", "));
      expect(met).toBeGreaterThanOrEqual(1);
    });
  }

  it("the endless night ends", () => {
    const out = [1, 2, 3].map((seed) => play(ENDLESS, seed * 104729));
    console.log(`endless: waves ${out.map((g) => g.wave).join(" ")}, secs ${out.map((g) => Math.round(g.tick / 60)).join(" ")}`);
    for (const g of out) expect(g.status).toBe("lost");
    // Three runs of twenty minutes each take longer than a test is usually given.
  }, 60000);

  it("most daily yards can be held with the birds dealt", () => {
    const out = Array.from({ length: 30 }, (_, i) => play(dailyLevel(`2027-01-${String(i + 1).padStart(2, "0")}`), 1));
    const won = out.filter((g) => g.status === "won").length;
    console.log(`daily: won ${won}/30, stars ${out.map((g) => (g.status === "won" ? stars(g) : "x")).join("")}`);
    expect(won).toBeGreaterThanOrEqual(20);
  });
});
