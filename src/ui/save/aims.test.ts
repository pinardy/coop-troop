import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, LEVELS, SPECIALS, botStep, fingerprint, newGame, pickLoadout, step, type Baskets, type ChickLine, type Game, type Lamp } from "../../game";
import { fits } from "./fits";

const AIMS = SPECIALS.filter((l) => l.aim);
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

describe("a night with something else to do, kept", () => {
  it("fits at any moment of it, and goes on just the same", () => {
    for (const level of AIMS) {
      const cards = pickLoadout(FLOCK_ORDER.slice(0, level.after! + 2), level);
      const g = newGame(level, 31);
      for (let i = 0; i < 260 * HZ && g.status === "playing"; i++) {
        botStep(g, cards);
        step(g);
        if (i % 97 === 0) expect(fits(copy({ ...g, events: [] }), level), `${level.name}, tick ${i}`).toBe(true);
      }
      expect(g.wave).toBeGreaterThan(3);
      const back = copy(g);
      for (const x of [g, back]) for (let i = 0; i < 20 * HZ; i++) step(x);
      expect(fingerprint(back)).toBe(fingerprint(g));
    }
  });

  it("is refused with its aim missing, muddled or out of all bounds, and never upsets anything", () => {
    const [home, light, basket] = AIMS;
    const bad = (level: (typeof AIMS)[number], change: (g: Game) => void) => {
      const g = copy(newGame(level, 1));
      expect(fits(g, level)).toBe(true);
      change(g);
      expect(fits(g, level)).toBe(false);
    };
    for (const level of AIMS) {
      bad(level, (g) => delete g.aim);
      bad(level, (g) => (g.aim = null as never));
      bad(level, (g) => (g.aim = { kind: "other" } as never));
      bad(level, (g) => (g.aim!.failed = "yes" as never));
    }
    bad(home, (g) => ((g.aim as ChickLine).post = 9));
    bad(home, (g) => ((g.aim as ChickLine).home = 4));
    bad(home, (g) => ((g.aim as ChickLine).out = [null] as never));
    bad(light, (g) => ((g.aim as Lamp).oil = 1e9));
    bad(light, (g) => ((g.aim as Lamp).cans = 0.5));
    bad(basket, (g) => ((g.aim as Baskets).at = {} as never));
    bad(basket, (g) => ((g.aim as Baskets).lost = 2));
    // And nobody else's yard has room for one.
    bad(LEVELS[3], (g) => (g.aim = newGame(light, 1).aim));
  });
});
