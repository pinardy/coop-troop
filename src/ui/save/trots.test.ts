import { describe, expect, it } from "vitest";
import { LEVELS, act, newGame, step, type Game } from "../../game";
import { fits } from "./fits";

/** A yard with a Fidget resting, another on her way and an olive in the air, as it is after it has been kept. */
function kept(): Game {
  const g = newGame(LEVELS[6], 3);
  g.corn = 5000;
  const free = (row: number) => [3, 4, 5, 6].find((col) => !g.mud.some(([r, c]) => r === row && c === col))!;
  const [a, b, c] = [free(0), free(1), free(3)];
  for (const [bird, row, col] of [["fidget", 0, a], ["fidget", 1, b], ["olive", 3, c]] as const) {
    g.recharge[bird] = 0;
    expect(act(g, { k: "place", bird, row, col })).toBe(true);
  }
  expect(act(g, { k: "trot", row: 0, col: a, toRow: 0, toCol: 0 })).toBe(true);
  while (g.trots!.length) step(g);
  expect(act(g, { k: "trot", row: 1, col: b, toRow: 1, toCol: 0 })).toBe(true);
  g.shots.push({ id: 900, kind: "olive", row: 3, x: 2, dmg: 45, hit: [], lob: null, back: true } as unknown as Game["shots"][0]);
  step(g);
  return { ...JSON.parse(JSON.stringify(g)), level: g.level };
}

describe("a kept night with Olive and Fidget in it", () => {
  it("is taken as it was", () => {
    const g = kept();
    expect(g.trots).toHaveLength(1);
    expect(g.birds.some((b) => b.legs! > 0)).toBe(true);
    expect(fits(g, LEVELS[6])).toBe(true);
    delete g.trots;
    expect(fits(g, LEVELS[6])).toBe(true);
  });

  it("is turned away if any of that is damaged", () => {
    const spoil: ((g: Game) => unknown)[] = [
      (g) => { (g as unknown as { trots: unknown }).trots = null; },
      (g) => { (g as unknown as { trots: unknown }).trots = [null]; },
      (g) => { (g as unknown as { trots: unknown }).trots = [{}]; },
      (g) => { g.trots![0].row = 9; },
      (g) => { g.trots![0].dur = 0; },
      (g) => { g.trots![0].t = 1e9; },
      (g) => { g.trots![0].bird.kind = "tom"; },
      (g) => { g.trots![0].bird.col = 77; },
      (g) => { Object.assign(g.trots![0].bird, { row: g.birds[0].row, col: g.birds[0].col }); },
      (g) => { (g.birds[0] as unknown as { legs: unknown }).legs = "tired"; },
      (g) => { (g.shots.find((s) => s.kind === "olive") as unknown as { back: unknown }).back = 3; },
    ];
    spoil.forEach((how, i) => {
      const g = kept();
      how(g);
      expect(fits(g, LEVELS[6]), String(i)).toBe(false);
    });
  });
});
