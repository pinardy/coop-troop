import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HARVEST, HZ, LEVELS, ROAD, SPRING, SUMMER, WILTS_AFTER, WINTER, atDifficulty, botStep, challengeMet, clearSand, coolAll, feelsHeat, groundFor, isHot, isShaded, isSummer,
  isSummerYard, keptCool, levelById, lossAdvice, newGame, pairLevel, pickLoadout, placeTool, sandboxLevel, shadeIn, shadeNext, step, sunIn, takesHandicaps, takesTools, as, type BotOptions,
  type FlockId, type Game, type Level,
} from "../index";
import { botIdeas, playOut, put, run, Two, yard } from "../testkit";

/** A yard with two squares of shade that stays where it is. */
const SUN: Partial<Level> = { heat: { from: 2, to: 2 } };
const sunny = (over: Partial<Level> = {}) => yard({ ...SUN, ...over });
/** Eggs thrown over so many seconds. */
const thrown = (g: Game, seconds: number) => {
  let n = 0;
  run(g, seconds, () => void (n += g.events.filter((e) => e.type === "throw").length));
  return n;
};
describe("the shade", () => {
  it("goes from the one place to the other over the night, a whole square at a time", () => {
    const back = { ...levelById(8), waves: 12, heat: { from: 5, to: 2 } } as Level;
    const out = Array.from({ length: 12 }, (_, i) => shadeIn(back, i + 1));
    expect([out[0], out[11]]).toEqual([5, 2]);
    for (let i = 1; i < 12; i++) expect([0, 1]).toContain(out[i - 1] - out[i]);
    expect(shadeIn({ ...back, heat: { from: 1, to: 6 } }, 12)).toBe(6);
  });

  it("says which way it goes next, and takes a few seconds over it once the wave is out", () => {
    const g = yard({ waves: 3, heat: { from: 4, to: 2 } });
    g.wave = 1;
    expect([g.heat!.shade, shadeNext(g), isShaded(g, 2, 3), isShaded(g, 2, 4)]).toEqual([4, -1, true, false]);
    g.wave = 2;
    run(g, 2);
    expect(g.heat!.shade).toBeGreaterThan(3.5);
    expect(isShaded(g, 2, 3)).toBe(true);
    run(g, 5);
    expect([g.heat!.shade, shadeNext(g), isShaded(g, 2, 3), isShaded(g, 2, 2)]).toEqual([3, -1, false, true]);
  });

  it("is under a tree as well, and everywhere on a night with no sun", () => {
    const g = sunny();
    g.level = { ...g.level, heat: { from: 2, to: 2, trees: [[1, 5]] } };
    expect([isShaded(g, 1, 5), isShaded(g, 1, 4), isShaded(g, 2, 5), isShaded(g, 1, 5.9)]).toEqual([true, false, false, true]);
    expect(isShaded(yard({}), 2, 8)).toBe(true);
  });
});

describe("the sun", () => {
  it("gets to a thrower after a while and no sooner, and leaves her again in the cool", () => {
    const g = sunny();
    const b = put(g, "henrietta", 2, 5);
    run(g, WILTS_AFTER - 1);
    expect([isHot(g, b), sunIn(b) > 0.9]).toEqual([false, true]);
    let wilts = 0;
    run(g, 3, () => void (wilts += g.events.filter((e) => e.type === "wilt").length));
    expect([isHot(g, b), wilts]).toEqual([true, 1]);
    b.col = 1;
    run(g, 5);
    expect(isHot(g, b)).toBe(false);
    run(g, 10);
    expect(b.sun).toBeUndefined();
  });

  it("puts her at half pace, and nothing worse", () => {
    const g = sunny();
    const [a, b] = [put(g, "goldie", 1, 5), put(g, "goldie", 3, 1)];
    a.sun = b.sun = 0;
    run(g, WILTS_AFTER + 1);
    const [was, cool] = [a.cd, b.cd];
    a.cd = b.cd = 600;
    run(g, 4);
    expect([was, cool].every((n) => n > 0)).toBe(true);
    expect([600 - a.cd, 600 - b.cd]).toEqual([120, 240]);
    expect(a.hp).toBe(a.maxHp);
  });

  it("only minds those who throw or scratch, and Ember is used to it", () => {
    const g = sunny();
    const all = FLOCK_ORDER.filter((k) => k !== "pepper" && k !== "shelly").map((k, i) => put(g, k, i % 5, 5 + (i % 4)));
    for (const b of all) {
      g.birds = [b];
      run(g, WILTS_AFTER + 2);
      expect(isHot(g, b), b.kind).toBe(feelsHeat(b));
    }
    expect(["ember", "tom", "rusty", "brolly", "minty", "flo", "dolly"].filter((kind) => feelsHeat({ kind: kind as FlockId }))).toEqual([]);
  });

  it("is kept off by water, a sprinkler, an umbrella and a jug of lemonade", () => {
    const g = sunny({ terrain: { pond: [0] } });
    expect([keptCool(g, 0, 7), keptCool(g, 2, 1), keptCool(g, 2, 7)]).toEqual(["water", "shade", ""]);
    put(g, "brolly", 2, 4);
    expect([4, 5, 6].map((col) => keptCool(g, 2, col))).toEqual(["brolly", "brolly", ""]);
    expect(keptCool(g, 1, 5)).toBe("");
    put(g, "minty", 3, 6);
    expect([keptCool(g, 2, 7), keptCool(g, 4, 5), keptCool(g, 3, 8)]).toEqual(["minty", "minty", ""]);
    const t = newGame(levelById(26), 3);
    t.corn = 900;
    expect(placeTool(t, "sprinkler", 2, 6)).toBe(true);
    expect([keptCool(t, 2, 7), keptCool(t, 3, 7), keptCool(t, 2, 8)]).toEqual(["sprinkler", "sprinkler", ""]);
  });

  it("goes with Fidget when she trots out of it, and out of everybody at once with a golden cob for Minty", () => {
    const g = sunny();
    const a = put(g, "henrietta", 2, 5), b = put(g, "pip", 1, 6);
    run(g, WILTS_AFTER + 1);
    expect([isHot(g, a), isHot(g, b)]).toEqual([true, true]);
    coolAll(g);
    expect([a.sun, b.sun]).toEqual([undefined, undefined]);
  });

  it("stops nobody from being put anywhere", () => {
    const g = sunny();
    for (const kind of FLOCK_ORDER) expect(groundFor(g, kind, 2, 6), kind).toBe("");
  });

  it("is never there on a night without it", () => {
    const g = yard({});
    const b = put(g, "henrietta", 2, 6);
    run(g, 30);
    expect([g.heat, b.sun, isHot(g, b), thrown(g, 1)]).toEqual([undefined, undefined, false, 0]);
  });

  it("starts again with the shade it had when the sandbox is cleared", () => {
    const g = newGame(sandboxLevel(levelById(26)), 1);
    g.heat!.shade = 1;
    expect(clearSand(g, true)).toBe(true);
    expect(g.heat!.shade).toBe(5);
  });

  it("is what is said of a night lost to it", () => {
    const g = sunny();
    const b = put(g, "henrietta", 2, 5);
    b.sun = WILTS_AFTER * HZ;
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0 });
    g.tally.calls.goldie = 6;
    expect(lossAdvice(g, ["goldie", "henrietta", "minty"])).toContain("wilted in the sun");
  });
});

/** What a player who has held everything before a night has to take into it. */
const flockFor = (level: Level) => FLOCK_ORDER.filter((k) => !ROAD.some((l) => l.unlock === k && l.id >= level.id));
const cards = (level: Level) => pickLoadout(flockFor(level), level);
const nights = [1, 2, 3, 4, 5, 6].map((n) => n * 7919);
const played = (level: Level, seed: number, opts?: BotOptions) => playOut(newGame(level, seed), (g) => botStep(g, cards(level), opts));

describe("the five nights", () => {
  it("come after the spring, are numbered on from it, and bring Minty", () => {
    expect(ROAD).toEqual([...LEVELS, ...WINTER, ...HARVEST, ...SPRING, ...SUMMER]);
    expect(SUMMER.map((l) => l.id)).toEqual([26, 27, 28, 29, 30]);
    expect(SUMMER.map((l) => l.unlock)).toEqual(["minty", undefined, undefined, undefined, undefined]);
    expect(SUMMER.map((l) => l.meet)).toEqual([undefined, "lizard", "goat", undefined, undefined]);
    expect(SUMMER.map((l) => l.time)).toEqual(["day", "day", "dusk", "night", "day"]);
    // By night there is no sun to have any heat from, and it is a summer's night all the same.
    expect(ROAD.filter((l) => l.heat).map((l) => l.id)).toEqual([26, 27, 28, 30]);
    expect(ROAD.filter(isSummerYard)).toEqual(SUMMER);
    expect([levelById(30).boss, levelById(30).halfway]).toEqual(["percival", true]);
    expect([25, 26, 30, 31].map(isSummer)).toEqual([false, true, true, false]);
    for (const l of SUMMER) expect([takesTools(l), takesHandicaps(l), !!l.challenge], l.name).toEqual([true, true, true]);
  });

  for (const level of SUMMER) {
    it(`${level.id} can be held most nights, on Easy as well, and not by doing nothing`, () => {
      expect(nights.filter((s) => played(level, s).status === "won").length).toBeGreaterThanOrEqual(4);
      expect(played(atDifficulty(level, "easy"), 7919).status).toBe("won");
      expect(playOut(newGame(level, 7919)).status).toBe("lost");
    }, 60_000);

    it(`${level.id} can be held on Hard, by a flock with its upgrades`, () => {
      const cards = pickLoadout(FLOCK_ORDER, level);
      const won = [...nights, 55433, 63352].some((s) => playOut(newGame(atDifficulty(level, "hard"), s, { upgrades: FLOCK_ORDER }), (g) => botStep(g, cards, { promote: true })).status === "won");
      expect(won).toBe(true);
    }, 60_000);

    it(`${level.id}'s challenge can be met`, () => {
      const c = level.challenge!;
      const hand = pickLoadout(FLOCK_ORDER, level, c.kind === "without" ? c.birds : []);
      const bot = { cap: c.kind === "maxBirds" ? c.n - 2 : undefined, eager: c.kind === "early" ? 3 : 0 };
      const met = [1, 2, 3, 4, 5, 6, 7, 8].some((s) => challengeMet(playOut(newGame(level, s * 104729), (g) => botStep(g, hand, bot))));
      expect(met).toBe(true);
    }, 60_000);
  }

  it("are held by two, and are the same on both their devices", () => {
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "pepper", "minty"], ["goldie", "pip", "rusty", "tom"]];
    for (const level of SUMMER) {
      const won = nights.slice(0, 3).some((s) => {
        const g = playOut(newGame(pairLevel(level), s), (y) => { for (const who of [0, 1] as const) as(y, who, () => botStep(y, hands[who], { early: false })); });
        return g.status === "won";
      });
      expect(won, level.name).toBe(true);
    }
    const night = pairLevel(levelById(28));
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], botIdeas(hands));
    t.run(100);
    expect(t.seats[0].g.birds.some((b) => b.sun)).toBe(true);
    t.expectSame();
  }, 90_000);

  it("go the same way every time", () => {
    const [a, b] = [0, 0].map(() => newGame(levelById(30), 4));
    for (const g of [a, b]) for (let i = 0; i < 90 * HZ; i++) { botStep(g, cards(g.level)); step(g); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
