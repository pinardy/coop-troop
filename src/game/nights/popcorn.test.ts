import { describe, expect, it } from "vitest";
import {
  COLS, EGG_YARDS, ENDLESS, FLOCK_ORDER, HZ, LEVELS, POP_LIES, POP_PAYS, SPECIALS, STAND_YARDS, act, botStep, dailyLevel, hasPopcorn, isMud, newGame, pairLevel, pickLoadout, step, versusLevel,
  type Corn, type FlockId, type Game, type Level,
} from "../index";
import { Two, botIdeas, playOut, raider } from "../testkit";

/** A night with nobody in it, where popcorn comes and nothing else happens. */
const LONELY: Level = { ...LEVELS[2], sky: 9999, lull: 0, waves: 1, from: 0, to: 0, pool: { fox: [1, 0] }, terrain: { mud: [[1, 3], [2, 6]], pond: [4] } };
function lonely(seed = 1): Game {
  const g = newGame(LONELY, seed);
  raider(g, "fox", 0, 9).daze = 1e9;
  return g;
}
/** Every piece of popcorn over so many seconds, and when it was first there. */
function came(g: Game, seconds: number) {
  const out: (Corn & { at: number })[] = [];
  for (let i = 0; i < seconds * HZ; i++) {
    step(g);
    const pops = g.drops.filter((d) => d.pop);
    expect(pops.length).toBeLessThan(2);
    for (const d of pops) if (!out.some((o) => o.id === d.id)) out.push({ ...d, at: g.tick });
  }
  return out;
}

describe("popcorn", () => {
  it("comes every forty to seventy seconds once the first wave has, on dry ground", () => {
    const all = [1, 2, 3].flatMap((seed) => {
      const list = came(lonely(seed), 600);
      expect(list.length).toBeGreaterThanOrEqual(8);
      list.forEach((d, i) => {
        const gap = (d.at - (i ? list[i - 1].at : 0)) / HZ;
        expect(gap).toBeGreaterThan(39.9);
        expect(gap).toBeLessThan(70.1);
      });
      return list;
    });
    for (const d of all) {
      const [row, col] = [Math.floor(d.restY), Math.floor(d.x)];
      expect(row).toBeLessThan(4);
      expect(col).toBeLessThan(COLS);
      expect(isMud(lonely(), row, col)).toBe(false);
    }
    expect(new Set(all.map((d) => `${d.x} ${d.restY}`)).size).toBeGreaterThan(10);
    // None before there has been a wave.
    const quiet = newGame({ ...LONELY, lull: 9999 }, 1);
    expect(came(quiet, 200)).toEqual([]);
  });

  it("pays whoever taps it, and is gone six seconds after it lands if nobody does", () => {
    const g = lonely();
    const pop = () => g.drops.find((d) => d.pop);
    const corn = g.corn;
    while (!pop()?.landed) step(g);
    expect(g.events).toContainEqual(expect.objectContaining({ type: "popcorn", gone: false }));
    // The setting for corn to pick itself up is not for this.
    g.autoCollect = true;
    for (let i = 0; i < POP_LIES - 1; i++) step(g);
    expect(pop()).toBeDefined();
    step(g);
    expect(pop()).toBeUndefined();
    expect(g.events).toContainEqual(expect.objectContaining({ type: "popcorn", gone: true }));
    expect(g.corn).toBe(corn);
    while (!pop()?.landed) step(g);
    const { x, y } = pop()!;
    expect(act(g, { k: "corn", x, y, r: 0.3 })).toBe(true);
    expect(g.corn).toBe(corn + POP_PAYS);
    // It is nobody's doing but the player's.
    expect(g.tally.did).toEqual({});
  });

  it("is left alone by magpies", () => {
    const g = lonely();
    while (!g.drops.some((d) => d.pop && d.landed)) step(g);
    const magpie = raider(g, "magpie", 0, 5);
    g.corn = 0;
    for (let i = 0; i < 3 * HZ && !magpie.fleeing; i++) step(g);
    expect(g.drops.some((d) => d.pop)).toBe(true);
  });

  it("is only for nights with corn, and for daily yards from the day after Christmas", () => {
    expect([ENDLESS, ...LEVELS.slice(1), SPECIALS[1], SPECIALS[2], dailyLevel("2026-12-26")].every(hasPopcorn)).toBe(true);
    for (const l of [LEVELS[0], SPECIALS[0], EGG_YARDS[0], STAND_YARDS[0], versusLevel(0), { ...LEVELS[3], own: true }, dailyLevel("2026-12-25")]) {
      expect(hasPopcorn(l), l.name).toBe(false);
      expect(newGame(l, 1).pop).toBeNull();
    }
  });

  it("is the same for everyone on a daily yard", () => {
    const [a, b] = [5, 99].map((seed) => newGame(dailyLevel("2027-01-05"), seed).pop);
    expect(a).toEqual(b);
    expect(newGame(dailyLevel("2027-01-06"), 5).pop).not.toEqual(a);
  });

  it("changes nothing else about a night, unless it is taken", () => {
    const level = LEVELS[3];
    const cards = pickLoadout(FLOCK_ORDER, level);
    const end = (pop: boolean) => {
      const g = newGame(level, 7919);
      if (!pop) g.pop = null;
      playOut(g, (y) => botStep(y, cards));
      return JSON.stringify({ ...g, pop: null, events: [], drops: g.drops.filter((d) => !d.pop) });
    };
    expect(end(true)).toBe(end(false));
  });

  it("pays both of two players, whichever of them taps it, and they stay in step", () => {
    const level = pairLevel(LEVELS[3]);
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "tom", "shelly"], ["goldie", "henrietta", "pepper", "clover"]];
    const two = new Two(4, [newGame(level, 11), newGame(level, 11)], botIdeas(hands));
    two.run(150);
    two.expectSame();
    const g = two.seats[0].g;
    expect(g.pop!.n).toBeGreaterThan(1);
    const one = newGame(level, 11);
    one.drops.push({ id: -1, x: 1, y: 1, vx: 0, vy: 0, restY: 1, landed: true, life: 60, value: POP_PAYS, pop: true });
    const was = [one.corn, one.mate!.corn];
    act(one, { k: "corn", x: 1, y: 1, r: 0.3 }, 1);
    expect([one.corn, one.mate!.corn]).toEqual(was.map((n) => n + POP_PAYS));
  });
});
