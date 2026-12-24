import { describe, expect, it } from "vitest";
import {
  BARGAINS, BARGAIN_ORDER, COMING, ENDLESS, FLOCK_ORDER, GOING, LEVELS, PEDLAR, ROAD, RUSH, SHOWDOWN, SPECIALS, TERMS, act, atDifficulty, bargainFits, basketYard,
  botStep, callEarly, costOf, costsOf, dailyLevel, denRun, draftYard, earlyBonus, fingerprint, goesHome, handicapped, holdsUp, isAsking, isDry, levelById, longNight,
  modsFor, newDraft, newGame, newPedlar, newWay, pairLevel, peddled, pedlarFor, pickLoadout, promote, promotePrice, rebuildPrice, sandboxLevel, sec, sitAs, stars, step,
  stillStruck, strike, takesPedlar, tonight, versusLevel, wayYard, type BargainId, type Game, type Level,
} from "../index";
import { PUZZLE_YARDS } from "../../ui/save/save";
import { Two, botIdeas, playOut, put, raider, ticks } from "../testkit";

const NIGHT = levelById(12);
const CALLS = peddled(NIGHT, true);
const cards = (l: Level) => pickLoadout(FLOCK_ORDER, l);
/** Everything but the pedlar himself. */
const bare = ({ level, pedlar, ...g }: Game) => JSON.stringify({ ...g, events: [] });

/** A yard after so many waves, quiet, with him standing in it and these on offer. */
function asked(offer: BargainId[], over: Partial<Level> = {}, wave = 3): Game {
  const g = newGame({ ...CALLS, ...over }, 7);
  g.wave = wave;
  g.corn = 400;
  Object.assign(g.pedlar!, { at: "in", t: COMING, wave: 0, calls: 0, offer });
  return g;
}
function struck(id: BargainId, ready?: (g: Game) => void): Game {
  const g = asked([id, id === "sack" ? "brisk" : "sack"]);
  ready?.(g);
  expect(strike(g, id)).toBe(true);
  return g;
}
const sizes = (g: Game) => g.plan.map((w) => w.spawns.length);
/** Six of the flock, whatever they cost. */
function callOut(g: Game) {
  const { corn } = g;
  g.corn = 9999;
  (["goldie", "henrietta", "pip", "duke", "tom", "pepper"] as const).forEach((k, i) => put(g, k, i % 5, 1 + Math.floor(i / 5)));
  g.corn = corn;
}

describe("which nights the pedlar calls on", () => {
  it("is the road's from the fourth on, and the specials that are paid for in corn", () => {
    expect(ROAD.filter(takesPedlar).map((l) => l.id)).toEqual(ROAD.map((l) => l.id).filter((id) => id >= 4));
    expect(SPECIALS.filter(takesPedlar).map((l) => l.id)).toEqual([102, 103, 104]);
  });

  it("is none that is dealt, timed, a puzzle, somebody's own or part of a run", () => {
    const not = [
      ...PUZZLE_YARDS, RUSH, ENDLESS, SHOWDOWN, dailyLevel("2026-05-04"), basketYard(2), denRun(1, 5, 200), longNight(4), draftYard(newDraft(5)), wayYard(newWay(5)),
      versusLevel(0), sandboxLevel(NIGHT), { ...LEVELS[5], own: true as const }, { ...LEVELS[5], given: ["goldie" as const] },
    ];
    for (const l of not) {
      expect(peddled(l, true), l.name).toBe(l);
      expect(pedlarFor(l, 1), l.name).toBe(false);
      expect(newGame(l, 1).pedlar, l.name).toBeUndefined();
    }
  });

  it("is about one in three of those that have been held, and the same for the same seed", () => {
    for (const id of [5, 9, 17]) {
      const n = Array.from({ length: 900 }, (_, i) => pedlarFor(levelById(id), 1_700_000_000 + i * 977)).filter(Boolean).length;
      expect(n).toBeGreaterThan(240);
      expect(n).toBeLessThan(360);
      expect(pedlarFor(levelById(id), 5)).toBe(pedlarFor(levelById(id), 5));
    }
  });

  it("goes with every difficulty, handicaps, and two players", () => {
    for (const diff of ["easy", "normal", "hard"] as const) expect(tonight(NIGHT, { diff, pedlar: true }).pedlar).toBe(true);
    expect(tonight(NIGHT, { diff: "normal" }).pedlar).toBeUndefined();
    expect(peddled(handicapped(NIGHT, ["crowd"]), true).pedlar).toBe(true);
    expect(peddled(pairLevel(NIGHT), true).pedlar).toBe(true);
  });
});

describe("when he comes", () => {
  it("is once or twice, to a quiet yard, never before the first wave or once the last is next", () => {
    let calls = 0;
    let nights = 0;
    for (const id of [4, 9, 12, 16, 20]) for (const seed of [1, 2, 3, 4]) {
      const l = peddled(levelById(id), true);
      const g = newGame(l, seed * 7919);
      let n = 0;
      const seen: BargainId[] = [];
      playOut(g, () => {
        if (isAsking(g)) {
          n++;
          const offer = g.pedlar!.offer!;
          expect(g.raiders.length + g.queue.length).toBe(0);
          expect(g.wave).toBeGreaterThanOrEqual(2);
          expect(g.wave).toBeLessThanOrEqual(g.plan.length - 2);
          expect(BARGAINS[offer[0]].sort).not.toBe(BARGAINS[offer[1]].sort);
          for (const id of offer) expect(bargainFits(g, id), id).toBe(true);
          for (const id of offer) expect(seen).not.toContain(id);
          seen.push(...offer);
          strike(g, null);
        }
        botStep(g, cards(l));
      });
      expect(n).toBeLessThanOrEqual(2);
      calls += n;
      nights += Number(n > 0);
    }
    expect(nights).toBeGreaterThan(14);
    expect(calls).toBeGreaterThan(nights);
  });

  it("holds the next wave up while he does, though it has been sent for, and stops the yard until he has been told", () => {
    const g = newGame(CALLS, 7);
    g.wave = g.pedlar!.wave = 3;
    g.pedlar!.calls = 1;
    g.waveClock = sec(g.level.gap - 1);
    step(g);
    expect(g.pedlar!.at).toBe("in");
    callEarly(g);
    expect(ticks(g, COMING + 5, () => isAsking(g))).toBe(true);
    expect(g.wave).toBe(3);
    const before = JSON.stringify(g);
    for (let i = 0; i < 60; i++) step(g);
    expect(JSON.stringify(g)).toBe(before);
    expect(strike(g, "nothing" as BargainId)).toBe(false);
    expect(strike(g, null)).toBe(true);
    ticks(g, 3);
    expect(g.wave).toBe(4);
    ticks(g, GOING);
    expect(g.pedlar!.at).toBe("away");
  });

  it("waits only so long for the last of a wave", () => {
    const g = newGame(CALLS, 7);
    g.wave = g.pedlar!.wave = 3;
    raider(g, "badger", 0, 8, { hp: 1e6 });
    for (let r = 0; r < 5; r++) g.bales[r].state = "ready";
    expect(holdsUp(g)).toBe(true);
    g.waveClock = sec(g.level.gap + 60);
    expect(holdsUp(g)).toBe(false);
  });

  it("leaves a night he is sent away from just as it was, but for the time it took", () => {
    const [g, plain] = [newGame(CALLS, 3), newGame(NIGHT, 3)];
    expect(bare(g)).toBe(bare(plain));
    while (!g.pedlar!.at.startsWith("in")) {
      for (const x of [g, plain]) { botStep(x, cards(NIGHT)); step(x); }
      if (g.pedlar!.at === "away" && !holdsUp(g)) expect(bare(g)).toBe(bare(plain));
    }
    ticks(g, COMING + 1, () => isAsking(g));
    const plan = JSON.stringify(g.plan);
    strike(g, null);
    expect(JSON.stringify(g.plan)).toBe(plan);
    expect(stillStruck(g)).toEqual([]);
  });
});

describe("his bargains", () => {
  it("each have a name, something to be had and a catch", () => {
    const g = asked(["sack", "brisk"]);
    for (const id of BARGAIN_ORDER) {
      expect(BARGAINS[id].name && BARGAINS[id].gets && costsOf(g, id), id).toBeTruthy();
      expect(`${BARGAINS[id].gets}${costsOf(g, id)}`.length, id).toBeLessThan(110);
    }
    expect(PEDLAR).toBe("Mr Pye");
  });

  it("a sack of corn, for a bigger wave", () => {
    const plain = sizes(newGame(CALLS, 7));
    const g = struck("sack");
    expect(g.corn).toBe(400 + TERMS.sack.corn);
    expect(sizes(g)[3]).toBeGreaterThan(plain[3] * 1.3);
    expect(sizes(g).filter((n, i) => n !== plain[i])).toHaveLength(1);
    expect(stillStruck(g).map((s) => s.id)).toEqual(["sack"]);
    g.wave = 4;
    expect(stillStruck(g)).toEqual([]);
  });

  it("corn for a bale, which counts as gone", () => {
    const g = struck("pawn");
    expect(g.corn).toBe(400 + TERMS.pawn.corn);
    expect(g.bales.filter((b) => b.state === "gone")).toHaveLength(1);
    expect(stars({ ...g, status: "won" })).toBeLessThan(3);
    const none = asked(["sack", "brisk"]);
    for (const b of none.bales) b.state = "gone";
    expect(bargainFits(none, "pawn")).toBe(false);
    for (const diff of ["easy", "hard"] as const) expect(bargainFits(newGame(peddled(atDifficulty(NIGHT, diff), true), 7), "pawn")).toBe(false);
  });

  it("every card ready, and a dry sky for a while", () => {
    const g = struck("fresh", (g) => { g.recharge.goldie = 300; g.recharge.pip = 500; });
    expect(Object.values(g.recharge).every((n) => !n)).toBe(true);
    expect(isDry(g)).toBe(true);
    ticks(g, sec(TERMS.fresh.dry) + 1);
    expect(isDry(g)).toBe(false);
  });

  it("quicker cards, and nothing for sending waves early", () => {
    const g = struck("brisk", (g) => { g.waveClock = sec(g.level.gap / 2); });
    expect(modsFor(g, "goldie").recharge).toBeCloseTo(modsFor(asked(["sack", "brisk"]), "goldie").recharge * TERMS.brisk.rest);
    expect(earlyBonus(g)).toBe(0);
    expect(callEarly(g)).toBe(0);
    expect(g.tally.early).toBe(1);
  });

  it("a bale put back, for a chicken, which wins no star back", () => {
    let who: string | undefined;
    let left = 0;
    const g = struck("straw", (g) => {
      g.corn = 500;
      callOut(g);
      put(g, "goldie", 4, 3);
      g.bales[2].state = "gone";
      expect(bargainFits(g, "straw")).toBe(true);
      who = goesHome(g)!.kind;
      left = g.birds.length;
      expect(costsOf(g, "straw")).toMatch(/goes home/);
    });
    expect(g.bales[2].state).toBe("ready");
    expect(g.birds).toHaveLength(left - 1);
    expect(g.birds.some((b) => b.kind === who)).toBe(false);
    expect(stars({ ...g, status: "won" })).toBe(stars({ ...asked(["sack", "brisk"]), status: "won", bales: g.bales.map((b, i) => (i === 2 ? { ...b, state: "gone" } : b)) }));
    const plain = asked(["sack", "brisk"]);
    expect(rebuildPrice(g)).toBe(rebuildPrice(plain));
  });

  it("a golden cob, for a marked raider in every wave", () => {
    const plain = sizes(newGame(CALLS, 7));
    const g = struck("cob");
    expect(g.gold).toBe(1);
    expect(sizes(g)).toEqual(plain.map((n, i) => n + Number(i >= 3)));
    for (const w of g.plan.slice(3)) expect(w.spawns.some((s) => s.mark)).toBe(true);
  });

  it("one promotion for nothing, and dearer chickens", () => {
    const g = struck("ribbon", (g) => callOut(g));
    const plain = asked(["sack", "brisk"]);
    expect(costOf(g, "duke")).toBeGreaterThan(costOf(plain, "duke"));
    const [a, b] = g.birds.filter((x) => x.kind === "pip" || x.kind === "henrietta");
    const { corn } = g;
    expect(promotePrice(g, a)).toBe(0);
    expect(promote(g, a.row, a.col)).toBe(true);
    expect(g.corn).toBe(corn);
    expect(promotePrice(g, b)).toBeGreaterThan(0);
  });

  it("a small wave, and then a big one", () => {
    const plain = sizes(newGame(CALLS, 7));
    const now = sizes(struck("thin"));
    expect(now[3]).toBeLessThan(plain[3]);
    expect(now[4]).toBeGreaterThan(plain[4]);
    expect(now.filter((n, i) => n !== plain[i])).toHaveLength(2);
  });

  it("tea, that is quick and then slow", () => {
    const g = struck("tea", (g) => callOut(g));
    const pace = (wave: number) => { g.wave = wave; return modsFor(g, "pip").pace; };
    expect(pace(4)).toBeCloseTo(pace(3) * TERMS.tea.quick);
    expect(pace(5)).toBeCloseTo(pace(3) * TERMS.tea.slow);
    expect(pace(6)).toBeCloseTo(pace(3));
  });

  it("tonic, for those in the yard and those to come", () => {
    const g = struck("tonic", (g) => { callOut(g); g.corn = 400; g.birds[0].hp = 1; });
    expect(g.corn).toBe(400 - TERMS.tonic.corn);
    expect(g.birds.every((b) => b.hp === b.maxHp)).toBe(true);
    const plain = asked(["sack", "brisk"]);
    expect(put(g, "goldie", 0, 5).maxHp).toBeGreaterThan(put(plain, "goldie", 0, 5).maxHp);
  });

  it("can be told to the bot, which has him leave otherwise", () => {
    const end = (bargain?: 0 | 1) => { const g = newGame(peddled(levelById(9), true), 11); playOut(g, () => botStep(g, cards(g.level), { bargain })); return g.pedlar!; };
    expect(end().struck).toEqual([]);
    const [a, b] = [end(0), end(1)];
    expect(a.shown.length).toBeGreaterThan(0);
    expect(a.struck[0].id).toBe(a.shown[0]);
    expect(b.struck[0].id).toBe(b.shown[1]);
  });
});

describe("the pedlar with two playing", () => {
  const night = peddled(pairLevel(NIGHT), true);

  it("is for one of them to answer, by turns, and pays them both", () => {
    const g = newGame(night, 7);
    sitAs(g, 0);
    g.wave = 3;
    const p = g.pedlar!;
    Object.assign(p, { at: "in", t: COMING, offer: ["sack", "brisk"], turn: 1 });
    const purses = [g.corn, g.mate!.corn];
    expect(act(g, { k: "bargain", id: "sack" }, 0)).toBe(false);
    expect(act(g, { k: "bargain", id: null }, 0)).toBe(false);
    expect(act(g, { k: "bargain", id: "sack" }, 1)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual(purses.map((n) => n + TERMS.sack.corn));
    expect(p.turn).toBe(0);
  });

  it("comes out the same on both devices", () => {
    const hand = cards(night);
    const bot = botIdeas([hand, hand]);
    const t = new Two(6, [newGame(night, 77), newGame(night, 77)], (g, who, now) =>
      g.pedlar?.offer ? (now % 40 || g.pedlar.turn !== who ? [] : [{ k: "bargain", id: g.pedlar.offer[0] }]) : bot(g, who, now));
    for (const s of t.seats) Object.assign(s.g.pedlar!, { wave: 2 });
    let told = 0;
    t.run(200, (a) => { told = Math.max(told, a.g.pedlar!.struck.length); });
    expect(told).toBeGreaterThan(0);
    t.expectSame();
  });

  it("is in what the two devices compare", () => {
    const g = newGame(night, 7);
    const was = fingerprint(g);
    g.pedlar!.struck.push({ id: "brisk", wave: 2, left: 0 });
    expect(fingerprint(g)).not.toBe(was);
  });

  it("has no say in a versus night", () => {
    const g = newGame(versusLevel(0), 7);
    expect(act(g, { k: "bargain", id: null }, 0)).toBe(false);
    expect(act(g, { k: "bargain", id: "sack" }, 1)).toBe(false);
  });
});

it("draws from a box of his own", () => {
  const p = newPedlar(CALLS, 7);
  expect(newPedlar(CALLS, 7)).toEqual(p);
  expect(p.calls === 1 || p.calls === 2).toBe(true);
  expect(p.wave).toBeGreaterThanOrEqual(2);
});
