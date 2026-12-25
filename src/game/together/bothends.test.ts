import { describe, expect, it } from "vitest";
import {
  HOUSE_REST, HZ, PAIR_SPECIALS, act, as, birdAt, botStep, byEnd, dropCorn, fingerprint, isFar, lanesFrom, lanesOf, levelById, makePlan, mayAt, moveIn, newGame, otherEnd, overRoof, pairLevel, passIn,
  sitAs, step, whyNot, whyNotPass, wholeYard, type Act, type FlockId, type Game, type Who,
} from "../index";
import { RAIDERS } from "../raiders/raiders";
import { Two, allWants, put, raider } from "../testkit";

// An end each, with the henhouse between: the two nights they come from both sides on, for two.

const IDS = [112, 113] as const;
const HANDS: [FlockId[], FlockId[]] = [["goldie", "henrietta", "olive", "rusty"], ["goldie", "pip", "pepper", "tom"]];
const night = (id: number) => pairLevel(PAIR_SPECIALS.find((l) => l.id === id)!);
const yard = (id = 112, corn = 2000) => newGame({ ...night(id), startCorn: corn, sky: 0 }, 7);
const [RIGHT, LEFT] = [lanesOf({}), lanesOf({}).map(otherEnd)];

describe("an end each", () => {
  it("is on these two nights with two, and leaves them alone with one", () => {
    for (const id of IDS) {
      const alone = levelById(id);
      expect([alone.duo, alone.ends!.leans, alone.ends!.over, newGame(alone, 1).duo]).toEqual([undefined, undefined, undefined, undefined]);
      const g = yard(id);
      expect([lanesFrom(g, 0), lanesFrom(g, 1)]).toEqual([RIGHT, LEFT]);
    }
  });

  it("is for whoever has it to place, promote and shoo at", () => {
    const g = yard();
    for (const who of [0, 1] as const) {
      const [mine, theirs] = who ? [11, 1] : [1, 11];
      expect([act(g, { k: "place", bird: "henrietta", row: theirs, col: 2 }, who), act(g, { k: "place", bird: "henrietta", row: mine, col: 2 }, who)]).toEqual([false, true]);
      expect(as(g, who, () => whyNot(g, "goldie", theirs, 0))).toBe("fence");
      expect(mayAt(g, theirs, 2, who)).toBe(false);
    }
    expect([act(g, { k: "shoo", row: 11, col: 2 } as Act, 0), !!birdAt(g, 11, 2)]).toEqual([false, true]);
  });

  it("has corn that is anybody's, wherever it lies, and good for both", () => {
    for (const row of [2, 12]) for (const who of [0, 1] as const) {
      const g = yard(112, 100);
      dropCorn(g, 3, row, row, 0, 0);
      const d = g.drops[0];
      expect(act(g, { k: "corn", x: d.x, y: d.y, r: 1 }, who)).toBe(true);
      const [a, b] = ([0, 1] as const).map((w) => as(g, w, () => g.corn));
      expect(a).toBe(b);
      expect(a).toBeGreaterThan(100);
    }
  });

  it("has anybody sent through the henhouse, to be the other's, with a rest after it", () => {
    const g = yard();
    const b = put(g, "henrietta", 0, 4);
    b.hp = 10;
    put(g, "henrietta", 1, 4);
    as(g, 1, () => put(g, "goldie", 10, 0));
    expect(act(g, { k: "pass", row: 0, col: 4, toRow: 2, toCol: 0 }, 0)).toBe(false);
    expect(act(g, { k: "pass", row: 0, col: 4, toRow: 14, toCol: 4 }, 1)).toBe(false);
    expect(act(g, { k: "pass", row: 0, col: 4, toRow: 14, toCol: 4 }, 0)).toBe(true);
    expect(passIn(g)).toBe(HOUSE_REST);
    expect(whyNotPass(g, birdAt(g, 1, 4)!)).toBe("wait");
    for (let i = 0; i < HOUSE_REST * HZ; i++) step(g);
    expect([birdAt(g, 14, 4)!.by, birdAt(g, 14, 4)!.hp, passIn(g)]).toEqual([1, b.maxHp, 0]);
    expect([act(g, { k: "shoo", row: 14, col: 4 } as Act, 0), !!birdAt(g, 14, 4)]).toEqual([false, true]);
  });

  it("has nobody sent to an end where the other has not called out more than have gone through", () => {
    const g = yard();
    const send = (row: number) => act(g, { k: "pass", row, col: 2, toRow: otherEnd(row), toCol: 2 }, 0);
    const rest = () => void (g.duo!.rest = [0, 0]);
    for (const row of [0, 1, 2]) put(g, "henrietta", row, 2);
    expect([whyNotPass(g, birdAt(g, 0, 2)!), send(0)]).toEqual(["alone", false]);
    as(g, 1, () => put(g, "goldie", 10, 0));
    expect(send(0)).toBe(true);
    rest();
    expect([whyNotPass(g, birdAt(g, 1, 2)!), send(1)]).toEqual(["alone", false]);
    as(g, 1, () => put(g, "goldie", 11, 0));
    expect(send(1)).toBe(true);
    // Nothing of that over a fence.
    const f = newGame({ ...pairLevel(levelById(114)), startCorn: 900 }, 1);
    put(f, "henrietta", 1, 2);
    expect(whyNotPass(f, birdAt(f, 1, 2)!)).toBe("");
  });

  it("has less left of an olive over the roof than one player has", () => {
    const over = (g: Game) => {
      const s = { id: 1, kind: "olive", row: 1, x: -1, dmg: 100, hit: [], lob: null, back: true } as unknown as Game["shots"][number];
      expect(overRoof(g, s)).toBe(true);
      return [s.row, Math.round(s.dmg)];
    };
    expect([over(yard()), over(newGame(levelById(112), 1))]).toEqual([[11, 28], [11, 40]]);
  });
});

describe("the raids, with an end each", () => {
  const weigh = (g: Game, far: boolean) => g.plan.reduce((n, w) => n + w.spawns.filter((s) => isFar(s.row) === far).reduce((m, s) => m + RAIDERS[s.kind].weight, 0), 0);

  it("are at both from the first, by turns for the most part, and come out even", () => {
    for (const id of IDS) for (let seed = 1; seed < 25; seed++) {
      const g = newGame(night(id), seed);
      g.plan.forEach((w, i) => {
        if (w.spawns.length > 1) expect([id, seed, i, Math.min(...Object.values(byEnd(w))) > 0]).toEqual([id, seed, i, true]);
      });
      const [near, far] = [weigh(g, false), weigh(g, true)];
      expect(Math.abs(near - far) / (near + far), `${id} ${seed}`).toBeLessThan(0.08);
    }
  });

  it("are more than one player has, by no more than two can see to", () => {
    for (const id of IDS) {
      const size = (l: Parameters<typeof makePlan>[0]) => makePlan(l, 5).reduce((n, w) => n + w.spawns.length, 0);
      expect(size(night(id))).toBeGreaterThan(size(levelById(id)));
    }
  });

  it("have a badger going round on 113 from the first of them", () => {
    const g = yard(113);
    g.waveClock = -1e6;
    const r = raider(g, "badger", 1, 3);
    r.hp = r.maxHp / 2 - 1;
    for (let i = 0; i < 15 * HZ && r.round !== "been"; i++) step(g);
    expect([r.round, r.row]).toEqual(["been", 11]);
  });

  // Whoever is left alone with both is overrun, and nobody at the other end will do for them.
  it("can be held by two and not by one of them", () => {
    const hold = (id: number, seed: number, who: readonly Who[]) => {
      const g = newGame(night(id), seed);
      while (g.status === "playing" && g.tick < 20 * 60 * HZ) {
        for (const w of who) as(g, w, () => botStep(g, HANDS[w], { early: false }));
        step(g);
      }
      return g.status;
    };
    for (const id of IDS) {
      expect([1, 2, 3, 4].some((s) => hold(id, s * 101, [0, 1]) === "won")).toBe(true);
      for (const who of [0, 1] as const) expect(hold(id, 101, [who])).toBe("lost");
    }
  }, 60000);
});

describe("two devices, with an end each", () => {
  /** Both hands, and every so often somebody through the henhouse, both at once, at the same square, or at one that is taken. */
  const wants = (g: Game, who: Who, now: number): Act[] => {
    if (now % 20) return [];
    const acts = allWants(g, HANDS[who]);
    const b = now % 400 === 0 && g.birds.find((b) => isFar(b.row) === !!who && b.kind !== "goldie");
    if (b) for (const toCol of [3, 4]) acts.push({ k: "pass", row: b.row, col: b.col, toRow: otherEnd(b.row), toCol });
    if (now % 700 === 0) acts.push({ k: "give", n: 25 } as Act, { k: "place", bird: "goldie", row: who ? 2 : 12, col: 1 });
    return acts;
  };

  for (const id of IDS) for (const late of [3, 14]) it(`come out the same on ${id}, ${late} ticks apart`, () => {
    const t = new Two(late, [newGame(night(id), 11), newGame(night(id), 11)], wants);
    t.run(150);
    const { g } = t.seats[0];
    expect([g.duo!.passed > 3, g.tally.placed > 12, g.wave > 2]).toEqual([true, true, true]);
    t.expectSame();
  }, 60000);

  it("have the yard go across whole while somebody is on her way through, and go on alike from there", () => {
    const g = newGame(night(113), 11);
    const go = (g: Game, n: number, from = g.tick) => {
      while (g.tick < from + n && g.status === "playing") {
        for (const who of [0, 1] as const) for (const a of as(g, who, () => wants(g, who, g.tick))) act(g, a, who);
        as(g, 0, () => step(g));
      }
    };
    go(g, 100 * HZ);
    while (!g.trots?.length) go(g, 1);
    for (const who of [0, 1] as const) {
      const there = newGame(night(113), 11);
      expect(moveIn(there, JSON.parse(JSON.stringify(as(g, 0, () => wholeYard(g)))), who)).toBe(true);
      expect(fingerprint(there)).toBe(fingerprint(g));
      const here = newGame(night(113), 11);
      moveIn(here, JSON.parse(JSON.stringify(as(g, 0, () => wholeYard(g)))), 0);
      go(here, 20 * HZ);
      go(there, 20 * HZ);
      expect(fingerprint(there)).toBe(fingerprint(here));
      sitAs(there, 0);
    }
  }, 60000);
});
