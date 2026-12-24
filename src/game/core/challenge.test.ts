import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, LEVELS, SPECIALS, UNDO_TICKS, botStep, callEarly, challengeMet, challengeStands, easyLevel, hardLevel, levelById, newGame, pairLevel, pickLoadout,
  step, undo, type BotOptions, type Challenge, type FlockId, type Game, type Level, type Standing,
} from "../index";
import { playOut, put, raider, ticks, yard } from "../testkit";

const quiet = (challenge: Challenge) => yard({ challenge });
/** Won or lost there and then. */
const over = (g: Game, status: "won" | "lost") => Object.assign(g, { status });

describe("how a challenge stands", () => {
  it("is nothing on a night with none, whoever plays it", () => {
    expect(challengeStands(yard())).toBe(null);
    for (const make of [easyLevel, hardLevel, pairLevel]) expect(challengeStands(newGame(make(LEVELS[3]), 1))).toBe(null);
  });

  it("counts the waves sent early, and is met at the last of them", () => {
    const g = newGame({ ...LEVELS[3], challenge: { kind: "early", n: 2 } }, 5);
    expect(challengeStands(g)).toEqual({ state: "on", now: 0, of: 2 });
    callEarly(g);
    expect(challengeStands(g)).toEqual({ state: "on", now: 1, of: 2 });
    g.tally.early = 2;
    expect(challengeStands(g)).toEqual({ state: "met", now: 2, of: 2 });
    // The yard has still to be held.
    expect(challengeStands(over(g, "lost"))!.state).toBe("missed");
  });

  it("is missed when there are too few waves left to send for", () => {
    const { waves, gap, lull } = LEVELS[3];
    const g = newGame({ ...LEVELS[3], challenge: { kind: "early", n: waves } }, 5);
    // Every one of them could still be sent for, until there is too little of the lull left to be early.
    g.waveClock = (lull - 5) * HZ;
    expect(challengeStands(g)!.state).toBe("on");
    g.waveClock++;
    expect(challengeStands(g)!.state).toBe("missed");
    const last = newGame({ ...LEVELS[3], challenge: { kind: "early", n: 1 } }, 5);
    Object.assign(last, { wave: waves - 1, waveClock: (gap - 5) * HZ, queue: [] });
    expect(challengeStands(last)!.state).toBe("on");
    // The one before it is not all in yet, and will not be in time.
    last.queue = [{ at: (gap - 4) * HZ, kind: "fox", row: 0 }];
    expect(challengeStands(last)!.state).toBe("missed");
    Object.assign(last, { wave: waves, queue: [] });
    expect(challengeStands(last)!.state).toBe("missed");
  });

  it("counts chickens towards a limit, and is missed at one too many, unless she is taken back", () => {
    const g = quiet({ kind: "maxBirds", n: 2 });
    put(g, "goldie", 0, 0);
    put(g, "tom", 0, 4);
    expect(challengeStands(g)).toEqual({ state: "on", now: 2, of: 2 });
    put(g, "henrietta", 1, 0);
    expect(challengeStands(g)).toEqual({ state: "missed", back: true, now: 3, of: 2 });
    undo(g);
    expect(challengeStands(g)).toEqual({ state: "on", now: 2, of: 2 });
    put(g, "henrietta", 1, 0);
    ticks(g, UNDO_TICKS);
    expect(challengeStands(g)).toEqual({ state: "missed", now: 3, of: 2 });
    // Taking back a fourth does not undo the third.
    put(g, "tom", 2, 0);
    expect(challengeStands(g)!.back).toBeUndefined();
  });

  it("has nothing to count where somebody is to be left at home", () => {
    const g = quiet({ kind: "without", birds: ["tom", "pepper"] });
    put(g, "goldie", 0, 0);
    expect(challengeStands(g)).toEqual({ state: "on" });
    put(g, "tom", 0, 4);
    expect(challengeStands(g)).toEqual({ state: "missed", back: true });
    undo(g);
    expect(challengeStands(g)).toEqual({ state: "on" });
    // Pepper is off before anyone could change their mind.
    put(g, "pepper", 0, 4);
    expect(challengeStands(g)).toEqual({ state: "missed" });
  });

  it("is missed with the first chicken lost", () => {
    const g = quiet({ kind: "noLoss" });
    const b = put(g, "goldie", 2, 3);
    raider(g, "fox", 2, 3.6);
    expect(challengeStands(g)).toEqual({ state: "on" });
    b.hp = 1;
    expect(ticks(g, 10 * HZ, () => g.tally.lost > 0)).toBe(true);
    expect(challengeStands(g)).toEqual({ state: "missed" });
  });
});

describe("over a whole night", () => {
  const winter = levelById(11), harvest = levelById(18);
  const ends = new Set<string>();
  const nights: Level[] = [LEVELS[0], LEVELS[1], LEVELS[2], LEVELS[3], LEVELS[6], winter, harvest, SPECIALS[0], SPECIALS[2]].map((l) => l!);
  /** With an eye on the challenge, and with none. */
  const ways = (c: Challenge): { ban: FlockId[]; bot: BotOptions }[] => [
    { ban: c.kind === "without" ? c.birds : [], bot: { cap: c.kind === "maxBirds" ? c.n - 2 : undefined, eager: c.kind === "early" ? 3 : 0 } },
    { ban: [], bot: { early: false } },
  ];
  for (const level of nights) it(`${level.name} ends as it stood, and what is settled stays settled`, () => {
    for (const { ban, bot } of ways(level.challenge!)) for (const seed of [104729, 209458]) {
      const cards = pickLoadout(FLOCK_ORDER.slice(0, Math.min(FLOCK_ORDER.length, level.id > 0 ? level.id + 1 : 10)), level, ban);
      const g = newGame(level, seed);
      let was: Standing = challengeStands(g)!;
      expect(was.state).toBe("on");
      playOut(g, () => {
        botStep(g, cards, bot);
        const now = challengeStands(g)!;
        // The stand-in player never takes anybody back, so nothing is on again once it is not.
        if (was.state !== "on" && now.state !== was.state) throw new Error(`${was.state}, and then ${now.state}`);
        was = now;
      });
      const end = challengeStands(g)!;
      expect(g.status).not.toBe("playing");
      expect(end.state === "met").toBe(challengeMet(g));
      expect(end.state).not.toBe("on");
      // Missed for good means missed.
      if (was.state === "missed") expect(challengeMet(g)).toBe(false);
      if (was.state === "met") expect(challengeMet(g)).toBe(g.status === "won");
      ends.add(end.state);
    }
  }, 20000);

  it("went both ways between them", () => expect([...ends].sort()).toEqual(["met", "missed"]));

  it("looking at it changes nothing", () => {
    const g = newGame(LEVELS[3], 3), h = newGame(LEVELS[3], 3);
    for (let i = 0; i < 4000; i++) {
      challengeStands(g);
      step(g);
      step(h);
    }
    expect(g).toEqual(h);
  });
});
