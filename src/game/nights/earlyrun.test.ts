import { describe, expect, it } from "vitest";
import {
  ENDLESS, FLOCK_ORDER, HZ, LEVELS, ROAD, RUN_MOST, RUN_STEP, RUSH, SHOWDOWN, SPECIALS, act, atDifficulty, basketYard, botStep, callEarly, canCallEarly, cameByItself, dailyLevel,
  denRun, draftYard, earlyBonus, fingerprint, handicapped, levelById, longNight, lossAdvice, newDraft, newGame, newWay, pairLevel, peddled, pickLoadout, runBonus, runMore, runOf, runPays,
  sandboxLevel, sec, step, strike, takesRun, versusLevel, wayYard, type Game, type Level,
} from "../index";
import { PUZZLE_YARDS } from "../../ui/save/save";
import { Two, botIdeas, playOut, put, raider, ticks } from "../testkit";

/** A night with nobody in it, and time to send for each wave in. */
const EMPTY: Level = { ...levelById(12), sky: 0 };
function empty(over: Partial<Level> = {}): Game {
  const g = newGame({ ...EMPTY, ...over }, 3);
  g.plan = g.plan.map(() => ({ big: false, spawns: [] }));
  return g;
}
/** Sends for `n` waves, each as soon as it can be. Says what each paid. */
const send = (g: Game, n: number) => Array.from({ length: n }, () => {
  ticks(g, sec(g.level.gap), () => canCallEarly(g));
  const paid = callEarly(g);
  step(g);
  return paid;
});
const over = (g: Game) => g.events.flatMap((e) => (e.type === "runOver" ? [[e.n, e.why]] : []));

describe("which nights have a run to be made", () => {
  it("is the road's and the specials that are paid for in corn, at every difficulty, for one or two", () => {
    expect(ROAD.every(takesRun)).toBe(true);
    // Not the belt, and not where the raids only stop when the dens are down.
    expect(SPECIALS.filter((l) => !takesRun(l)).map((l) => l.id)).toEqual([101, 110, 111]);
    for (const l of [levelById(4), levelById(20), levelById(103)]) {
      for (const d of ["easy", "normal", "hard"] as const) expect(newGame(atDifficulty(l, d), 1).run).toEqual({ n: 0, best: 0, paid: 0 });
      expect(newGame(pairLevel(l), 1).run).toBeDefined();
      expect(newGame(handicapped(l, ["lean", "swift"]), 1).run).toBeDefined();
      expect(newGame(peddled(l, true), 1).run).toBeDefined();
    }
  });

  it("is none that has a score, a time, a puzzle or a longer journey to it", () => {
    const not = [
      ...PUZZLE_YARDS, RUSH, ENDLESS, SHOWDOWN, pairLevel(RUSH), pairLevel(ENDLESS), dailyLevel("2026-05-04"), basketYard(2), denRun(1, 5, 200), longNight(4), draftYard(newDraft(5)),
      wayYard(newWay(5)), versusLevel(0), sandboxLevel(levelById(12)), { ...LEVELS[5], own: true as const }, { ...LEVELS[5], given: ["goldie" as const] },
    ];
    for (const l of not) expect(newGame(l, 1).run, l.name).toBeUndefined();
  });

  it("changes nothing where there is none, however many are sent for", () => {
    const g = empty({ own: true });
    const [first, ...rest] = send(g, 6);
    expect(first).toBe(55);
    expect(new Set(rest).size).toBe(1);
  });
});

describe("a run of waves sent early", () => {
  it("pays more for each one, up to a point, and the usual for the first", () => {
    const g = empty();
    const usual = send(empty({ own: true }), 9);
    const paid = send(g, 9);
    expect(paid.map((n, i) => n - usual[i])).toEqual([0, 1, 2, 3, 4, 5, 5, 5, 5].map((n) => n * RUN_STEP));
    expect(runPays(5)).toBe(RUN_MOST);
    expect(g.run).toEqual({ n: 9, best: 9, paid: 30 * RUN_STEP });
    expect(g.tally.early).toBe(9);
  });

  it("is in what the button says, and in nobody's bonus once there is no time left to save", () => {
    const g = empty();
    send(g, 2);
    ticks(g, HZ * 30, () => canCallEarly(g));
    expect(runMore(g)).toBe(2 * RUN_STEP);
    const all = earlyBonus(g);
    const { corn } = g;
    expect(callEarly(g)).toBe(all);
    expect(g.corn).toBe(corn + all);
    step(g);
    ticks(g, sec(g.level.gap - 3));
    expect([canCallEarly(g), runBonus(g), runMore(g), earlyBonus(g)]).toEqual([true, 3 * RUN_STEP, 0, 5]);
    // Sent all the same, it is no longer early.
    callEarly(g);
    expect(over(g)).toEqual([[3, "slow"]]);
    expect(g.run).toMatchObject({ n: 0, best: 3 });
  });

  it("is over when a raider gets as far as a bale, and starts again with the next", () => {
    const g = empty();
    send(g, 4);
    raider(g, "fox", 2, -0.25);
    ticks(g, HZ * 3, () => over(g).length > 0);
    expect(over(g)).toEqual([[4, "bale"]]);
    expect(g.bales[2].state).toBe("rolling");
    expect(g.run).toMatchObject({ n: 0, best: 4 });
    const corn = g.corn;
    const [again, then] = send(g, 2);
    expect(then - again).toBe(RUN_STEP);
    // What had been paid is not asked for back.
    expect(g.corn).toBe(corn + again + then);
  });

  it("is over when a wave comes that nobody sent for, and says nothing of one that was only one long", () => {
    const g = empty();
    send(g, 3);
    ticks(g, sec(g.level.gap) + 2, () => over(g).length > 0);
    expect(over(g)).toEqual([[3, "came"]]);
    send(g, 1);
    expect(g.run!.n).toBe(1);
    let said = 0;
    ticks(g, sec(g.level.gap) + 2, () => void (said += over(g).length));
    expect([g.run!.n, said]).toEqual([0, 0]);
  });

  it("is not over for a wave there was no time to send for", () => {
    const g = empty();
    // The last of them comes in just before the next wave is due.
    g.plan[3] = { big: false, spawns: [{ at: sec(g.level.gap - 4), kind: "magpie", row: 0 }] };
    send(g, 4);
    expect(g.wave).toBe(4);
    ticks(g, sec(g.level.gap) + 2, () => g.wave === 5);
    expect([g.wave, g.run!.n]).toEqual([5, 4]);
    const last = newGame(EMPTY, 3);
    last.run!.n = 4;
    cameByItself(last, sec(2));
    expect(last.run!.n).toBe(0);
  });

  it("is still going when the last wave has been sent for", () => {
    const g = empty();
    g.bales.forEach((b) => (b.state = "ready"));
    send(g, g.plan.length);
    playOut(g);
    expect([g.status, g.run!.n]).toEqual(["won", g.plan.length]);
  });

  it("is no use to anybody who has struck a bargain to be paid nothing for it, and goes without a word", () => {
    const g = empty({ pedlar: true });
    Object.assign(g.pedlar!, { wave: 0, calls: 0 });
    send(g, 3);
    Object.assign(g.pedlar!, { at: "in", offer: ["brisk", "sack"] });
    expect(strike(g, "brisk")).toBe(true);
    expect([runOf(g), earlyBonus(g)]).toEqual([undefined, 0]);
    send(g, 1);
    expect(g.run!.best).toBe(3);
    ticks(g, sec(g.level.gap) + 2, () => over(g).length > 0);
    expect(over(g)).toEqual([]);
  });

  it("counts towards a challenge to send so many just as it did", () => {
    const g = empty({ challenge: { kind: "early", n: 2 } });
    send(g, 2);
    ticks(g, sec(g.level.gap) + 2);
    expect(g.run!.n).toBe(0);
    expect(g.tally.early).toBe(2);
  });
});

describe("a night lost in the middle of a run", () => {
  it("says that is what it was, where nothing plainer went wrong", () => {
    const g = newGame({ ...atDifficulty(levelById(5), "hard"), sky: 0 }, 3);
    g.corn = 2000;
    g.plan = g.plan.map(() => ({ big: false, spawns: [] }));
    const hand = ["goldie", "henrietta", "tom"] as const;
    for (const [i, id] of (["goldie", "goldie", "goldie", "henrietta", "henrietta"] as const).entries()) put(g, id, i, 0);
    put(g, "henrietta", 2, 1);
    send(g, 3);
    g.corn = 0;
    raider(g, "wolf", 2, -0.25);
    playOut(g);
    expect(g.status).toBe("lost");
    expect(lossAdvice(g, hand)).toBe("You had sent 3 waves early in a row. A run is only corn, so when a lane is thin let the next one come in its own time.");
    g.run!.n = 2;
    expect(lossAdvice(g, hand)).not.toContain("in a row");
  });
});

describe("a run with two playing", () => {
  it("is one between them, whoever sends, and pays them both", () => {
    const g = empty({ pair: true });
    const before = [g.corn, g.mate!.corn];
    act(g, { k: "early" }, 0);
    step(g);
    ticks(g, HZ * 30, () => canCallEarly(g));
    const bonus = earlyBonus(g);
    act(g, { k: "early" }, 1);
    expect(g.run!.n).toBe(2);
    expect([g.corn - before[0], g.mate!.corn - before[1]]).toEqual([55 + bonus, 55 + bonus]);
    const was = fingerprint(g);
    g.run!.n = 0;
    expect(fingerprint(g)).not.toBe(was);
  });

  it("keeps two devices in step", () => {
    const level = pairLevel(levelById(4));
    const hands = [pickLoadout(FLOCK_ORDER, level).slice(0, 4), pickLoadout(FLOCK_ORDER, level).slice(1, 5)] as const;
    const play = botIdeas([[...hands[0]], [...hands[1]]]);
    const two = new Two(3, [newGame(level, 9), newGame(level, 9)], (g, who, now) => [...play(g, who, now), ...(now % 200 === who * 100 ? [{ k: "early" as const }] : [])]);
    two.run(60);
    two.expectSame();
    expect(two.seats[0].g.run!.best).toBeGreaterThan(1);
  });
});

describe("the stand-in player", () => {
  it("makes longer runs when it is asked to hurry", () => {
    const best = (hurry?: number) => [1, 2, 3, 4].reduce((sum, seed) => {
      const g = newGame(levelById(5), seed);
      const hand = pickLoadout(FLOCK_ORDER.slice(0, 6), g.level);
      return sum + playOut(g, () => botStep(g, hand, { hurry })).run!.best;
    }, 0);
    expect(best(0)).toBeGreaterThan(best() * 2);
  });
});
