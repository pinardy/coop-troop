import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, ROAD, SPECIALS, TOO_LATE, atFlag, botStep, callEarly, canCallEarly, challengeMet, challengeStands, countsAs, levelById, newGame,
  pairLevel, pickLoadout, stars, step, takesAgain, tonight, waveGap, type Game,
} from "../../game";

const hand = (g: Game) => pickLoadout(FLOCK_ORDER, g.level);
/** Plays with the stand-in player until `f` is so, or the night is over. */
function play(g: Game, f: (g: Game) => boolean, ticks = 900 * HZ) {
  const cards = hand(g);
  for (let i = 0; i < ticks && g.status === "playing" && !f(g); i++) {
    botStep(g, cards, { promote: true });
    step(g);
  }
  return g;
}

describe("another go from a flag", () => {
  it("is for the nights with stars, played alone, at any difficulty", () => {
    for (const level of [...ROAD, ...SPECIALS]) {
      for (const diff of ["easy", "normal", "hard"] as const) expect(takesAgain(tonight(level, { diff })), `${level.name}, ${diff}`).toBe(true);
      expect(takesAgain(pairLevel(level))).toBe(false);
      expect(takesAgain({ ...level, own: true })).toBe(false);
      expect(takesAgain({ ...level, leg: 3 })).toBe(false);
    }
  });

  for (const id of [4, 10, 20, 101, 106, 110]) {
    it(`comes with a few seconds in hand, before anyone could have sent for the raid: ${levelById(id).name}`, () => {
      const g = newGame(levelById(id), 31);
      const seen = new Set<number>();
      let was = 0;
      play(g, (g) => {
        const wave = atFlag(g);
        if (wave && wave !== was) {
          const name = `${g.level.name}, wave ${wave}`;
          expect(g.plan[wave - 1].big, name).toBe(true);
          expect(g.wave, name).toBe(wave - 1);
          expect(g.called, name).toBe(false);
          // Before the wave, and then whatever there is before the first of it is over the hedge.
          expect(waveGap(g) - g.waveClock / HZ + g.plan[wave - 1].spawns[0].at / HZ, name).toBeGreaterThan(4);
          seen.add(wave);
        }
        was = wave;
        return false;
      });
      // Every flag that was got to, but for one on the first wave.
      for (let i = 1; i < g.wave; i++) if (g.plan[i].big) expect([...seen], g.level.name).toContain(i + 1);
    });
  }

  it("is not missed if the raid is sent for at once", () => {
    const g = newGame(levelById(10), 5);
    play(g, (g) => g.wave === 3 && canCallEarly(g));
    expect(atFlag(g)).toBe(4);
    callEarly(g);
    expect(atFlag(g)).toBe(4);
    step(g);
    expect(g.wave).toBe(4);
    expect(atFlag(g)).toBe(0);
  });

  it("is worth one star, and no challenge", () => {
    const g = newGame(levelById(1), 5);
    g.status = "won";
    expect(stars(g)).toBe(3);
    expect(challengeMet(g, { kind: "noLoss" })).toBe(true);
    g.again = 6;
    expect(stars(g)).toBe(1);
    expect(challengeMet(g, { kind: "noLoss" })).toBe(false);
    expect(challengeStands(g, { kind: "noLoss" })).toBeNull();
    for (const id of [105, 106, 107]) {
      const aim = newGame(levelById(id), 5);
      aim.again = 4;
      expect(stars(aim)).toBe(1);
    }
  });

  it("wins the medal for Normal on Hard, and otherwise the one it would have", () => {
    expect((["easy", "normal", "hard"] as const).map((d) => countsAs(d, 8))).toEqual(["easy", "normal", "normal"]);
    expect((["easy", "normal", "hard"] as const).map((d) => countsAs(d, undefined))).toEqual(["easy", "normal", "hard"]);
  });

  it("does nothing to how the yard plays", () => {
    const [a, b] = [0, 1].map(() => newGame(levelById(9), 77));
    b.again = 4;
    for (const g of [a, b]) play(g, () => false, TOO_LATE * 8);
    expect(JSON.stringify({ ...b, again: undefined })).toBe(JSON.stringify(a));
  });
});
