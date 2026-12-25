import { describe, expect, it } from "vitest";
import {
  BASKET_ID, DEALT, FLOCK_ORDER, HZ, LEVELS, POWERS, SPECIALS, act, birdAt, botStep, dailyLevel, doPower, doingWords, draftOffer, gild, newDraft,
  newGame, pairLevel, pickLoadout, promote, step, undo, undoLeft, whyNotPower, type Bird, type Cmd, type FlockId, type Game, type Level,
  type Raider, type RaiderId, type Upgraded, ENDLESS, ROAD, RUSH, STAND_YARDS, draftYard, hardLevel, newWay,
} from "../index";
import { BALM, FLO_EVERY, FLO_MEND, GAWP, MAGGIE_EVERY, TIN, fusses, gawpsAt, hasPlaster } from "./helpers";
import { Two, botIdeas, put, raider, run, ticks, yard } from "../testkit";

/** Seconds Tom stands with so many of something eating him that nothing sees off, or `most` if he is still there. */
function lasts(n: number, set: (g: Game) => void, foe: RaiderId = "badger", most = 200, has: Partial<Upgraded> = {}) {
  const g = Object.assign(yard({ startCorn: 1e5 }), has);
  const tom = put(g, "tom", 2, 4);
  set(g);
  for (let i = 0; i < n; i++) raider(g, foe, 2, 4.8, { hp: 1e7, maxHp: 1e7 });
  run(g, most, () => !g.birds.includes(tom));
  return g.tick / HZ;
}
const with1 = (...who: [FlockId, number, number, (1 | 2)?][]) => (g: Game) => who.forEach(([k, row, col, rank]) => {
  put(g, k, row, col);
  if (rank) promote(g, row, col, rank);
});

describe("Flo", () => {
  it("mends whoever is worst hurt within a square, and herself last", () => {
    const g = yard();
    const flo = put(g, "flo", 2, 2);
    const [hen, tom, far] = [put(g, "henrietta", 1, 2), put(g, "tom", 2, 3), put(g, "pip", 2, 4)];
    flo.hp = 10;
    hen.hp = 40;
    tom.hp = 700;
    far.hp = 5;
    run(g, 1.6);
    expect([flo.hp, hen.hp, tom.hp, far.hp]).toEqual([10, 100, 700, 5]);
    run(g, FLO_EVERY);
    expect([flo.hp, tom.hp]).toEqual([10, 700 + FLO_MEND]);
    tom.hp = tom.maxHp;
    run(g, FLO_EVERY);
    expect([flo.hp, far.hp]).toEqual([10 + FLO_MEND, 5]);
    expect(doingWords(g, "flo", flo.did)).toBe("mended 360");
  });

  it("is far better for a hen than a mother hen is", () => {
    const holds = (set: (g: Game) => void) => {
      const g = yard();
      const hen = put(g, "henrietta", 2, 4);
      set(g);
      raider(g, "fox", 2, 4.8, { hp: 1e7, maxHp: 1e7 });
      run(g, 60, () => !g.birds.includes(hen));
      return g.tick / HZ;
    };
    expect(holds(with1(["goldie", 2, 3, 2]))).toBeLessThan(8);
    expect(holds(with1(["flo", 2, 3]))).toBe(60);
  });

  it("holds Tom up for longer, and never for good against three badgers, however many of her there are", () => {
    const ring = (rank?: 1) => with1(["flo", 2, 3, rank], ["flo", 1, 3, rank], ["flo", 3, 3, rank], ["flo", 1, 4, rank], ["flo", 3, 4, rank]);
    const all = { upgrades: ["flo"], both: ["flo"] } as const;
    expect(lasts(2, () => {})).toBeLessThan(19);
    expect(lasts(2, with1(["flo", 2, 3]))).toBeGreaterThan(28);
    expect(lasts(2, with1(["flo", 2, 3]))).toBeLessThan(40);
    const best = lasts(3, with1(["flo", 2, 3, 1]), "badger", 200, all);
    expect(best).toBeLessThan(40);
    // One mending at a time is all anybody can take, so five do no more than one.
    expect(lasts(3, ring(1), "badger", 200, all)).toBeLessThan(best + 2);
    expect(lasts(3, with1(["flo", 2, 3, 1], ["goldie", 1, 3, 2]))).toBeLessThan(75);
  });

  it("does the whole ward at once with her second promotion, and three lanes with her power", () => {
    const g = yard();
    const flo = put(g, "flo", 2, 2);
    const near = [put(g, "henrietta", 1, 1), put(g, "henrietta", 3, 3)];
    const far = put(g, "henrietta", 1, 6);
    promote(g, 2, 2, 2);
    for (const b of [...near, far]) b.hp = 20;
    run(g, 1.6);
    expect([...near, far].map((b) => b.hp)).toEqual([100, 100, 20]);
    flo.power = 0;
    expect(whyNotPower(g, flo)).toBe("");
    doPower(g, 2, 2);
    expect(far.hp).toBe(100);
    flo.power = 0;
    expect(whyNotPower(g, flo)).toBe("nobody");
    far.hp = 20;
    g.gold = 1;
    gild(g, 2, 2);
    expect([far.hp, g.birds.every((b) => b.proof > 0)]).toEqual([100, true]);
  });
});

describe("Flo's plaster", () => {
  /** What the next bite takes off somebody. */
  const bite = (g: Game, b: Bird) => {
    for (let i = 0; i < HZ; i++) {
      const was = b.hp;
      step(g);
      if (b.hp < was) return was - b.hp;
    }
    return 0;
  };
  const bitten = (kind: FlockId, set: (g: Game) => void = () => {}, level: Partial<Level> = {}) => {
    const g = yard(level);
    const b = put(g, kind, 2, 4);
    set(g);
    raider(g, "badger", 2, 4.8, { hp: 1e7, maxHp: 1e7 });
    return { g, b };
  };

  it("takes a third off what bites whoever she has just mended, for as long as it is on", () => {
    const { g, b } = bitten("duke");
    b.hp -= 100;
    put(g, "flo", 2, 3).cd = 2;
    expect(run(g, 1, () => hasPlaster(g, b))).toBe(true);
    expect(b.hp).toBeGreaterThan(190);
    expect(bite(g, b)).toBe(13);
    // Off it comes, and she has to be mended again for another.
    ticks(g, BALM);
    b.hp = 150;
    b.balm = 0;
    g.birds.find((o) => o.kind === "flo")!.cd = 1e6;
    expect(hasPlaster(g, b)).toBe(false);
    expect(bite(g, b)).toBe(20);
  });

  it("does not come in Tom's size, or Dolly's", () => {
    for (const kind of ["tom", "dolly"] as const) {
      const { g, b } = bitten(kind);
      b.hp -= 200;
      put(g, "flo", 2, 3).cd = 1;
      ticks(g, 2);
      expect(b.balm).toBeGreaterThan(0);
      expect(hasPlaster(g, b)).toBe(false);
      expect(bite(g, b)).toBe(20);
    }
  });

  it("lets half of a bite through, however many are looking after her", () => {
    const { g, b } = bitten("henrietta", (y) => {
      put(y, "tom", 1, 4);
      put(y, "brolly", 3, 3);
      promote(y, 3, 3, 2);
    });
    expect(bite(g, b)).toBe(12);
    b.balm = BALM;
    expect(bite(g, b)).toBe(10);
  });

  it("holds nobody up for good against a wolf by herself, or against two foxes", () => {
    const stands = (kind: FlockId, foes: RaiderId[]) => {
      const g = yard();
      const b = put(g, kind, 2, 4);
      put(g, "flo", 2, 3);
      for (const f of foes) raider(g, f, 2, 4.8, { hp: 1e7, maxHp: 1e7 });
      run(g, 60, () => !g.birds.includes(b));
      return g.tick / HZ;
    };
    expect(stands("henrietta", ["wolf"])).toBeLessThan(4);
    expect(stands("duke", ["wolf"])).toBeLessThan(5);
    expect(stands("henrietta", ["fox", "fox"])).toBeLessThan(6);
  });

  it("goes on everyone she sees to, with her second promotion and her power", () => {
    const g = yard();
    const flo = put(g, "flo", 2, 2);
    const near = [put(g, "henrietta", 1, 1), put(g, "pip", 3, 3)], far = put(g, "henrietta", 1, 6);
    promote(g, 2, 2, 2);
    for (const b of [...near, far]) b.hp = 20;
    run(g, 1.6);
    expect([...near, far].map((b) => hasPlaster(g, b))).toEqual([true, true, false]);
    flo.power = 0;
    doPower(g, 2, 2);
    expect(hasPlaster(g, far)).toBe(true);
  });
});

describe("Maggie", () => {
  it("pulls the nearest bucket off in three lanes, and hides behind it", () => {
    const g = yard();
    const b = put(g, "maggie", 2, 1);
    const [near, next, far, fourth] = [raider(g, "bucket", 1, 4), raider(g, "bucket", 3, 5), raider(g, "bucket", 2, 8.5), raider(g, "bucket", 4, 3)];
    for (const r of [near, next, far, fourth]) r.daze = 1e6;
    ticks(g, 1);
    expect([near, next, far, fourth].map((r) => r.armor > 0)).toEqual([false, true, true, true]);
    expect(near.hp).toBe(180);
    expect(b.tin).toBe(TIN);
    run(g, MAGGIE_EVERY - 0.5);
    expect(next.armor).toBe(300);
    run(g, 1);
    expect(next.armor).toBe(0);
    expect(fourth.armor).toBe(300);
    expect(doingWords(g, "maggie", b.did)).toMatch(/^\d+ damage, 2 buckets pulled off$/);
  });

  it("has the bucket bitten before she is", () => {
    const g = yard();
    const b = put(g, "maggie", 2, 1);
    b.tin = 30;
    raider(g, "badger", 2, 1.8, { hp: 1e6 });
    ticks(g, HZ, () => g.events.some((e) => e.type === "bite"));
    expect([b.tin, b.hp]).toEqual([10, 110]);
    ticks(g, HZ, () => g.events.some((e) => e.type === "bite"));
    expect([b.tin, b.hp]).toEqual([0, 100]);
  });

  it("leaves a boss's armour, a mole's and one lost in the fog alone, and throws nails when there is none about", () => {
    const g = yard({ terrain: { fog: 3 } });
    put(g, "maggie", 2, 0);
    const foes = [raider(g, "bruin", 1, 2.5, { armor: 50, shift: 1e6, roar: 1e6 }), raider(g, "mole", 3, 2.5, { armor: 50 }), raider(g, "bucket", 3, 4.4)];
    ticks(g, 10);
    expect(foes.map((r) => r.armor)).toEqual([50, 50, 300]);
    const fox = raider(g, "fox", 2, 2.4);
    run(g, 2);
    expect(fox.hp).toBeLessThan(180);
  });

  it("takes two at a time with a big magnet, and all of them with her power", () => {
    const g = yard();
    const b = put(g, "maggie", 2, 1);
    promote(g, 2, 1, 2);
    const foes = [1, 2, 3, 2].map((row, i) => raider(g, "bucket", row, 4 + i, { daze: 1e6 }));
    ticks(g, 1);
    expect(foes.map((r) => r.armor)).toEqual([0, 0, 300, 300]);
    b.power = 0;
    expect(doPower(g, 2, 1)).toBe(true);
    expect(foes.every((r) => r.armor === 0)).toBe(true);
    ticks(g, 40);
    expect(g.shots.filter((s) => s.kind === "nail").length).toBeGreaterThan(2);
  });
});

describe("Dolly", () => {
  it("has raiders on foot in the lanes beside come over once they are near, and nobody else", () => {
    const g = yard();
    const b = put(g, "dolly", 2, 3);
    const [above, below, two, out] = [raider(g, "fox", 1, 6), raider(g, "badger", 3, 6), raider(g, "fox", 4, 6), raider(g, "fox", 1, 8.5)];
    ticks(g, 1);
    expect([above, below, two, out].map((r) => r.row)).toEqual([2, 2, 4, 1]);
    // They land no nearer the henhouse, and she is what they come to.
    expect(above.x).toBeGreaterThan(5.9);
    expect(run(g, 14, () => above.eating && b.hp < b.maxHp)).toBe(true);
    expect(doingWords(g, "dolly", b.did)).toMatch(/^drew [23] over$/);
  });

  it("is nothing to a boss, a magpie, a hawk on the wing or a mole", () => {
    const g = yard();
    put(g, "dolly", 2, 3);
    const foes = (["bruin", "reynard", "magpie", "hawk", "mole"] as const).map((k, i) => raider(g, k, i % 2 ? 1 : 3, 5.5, { shift: 1e6, roar: 1e6 }));
    ticks(g, 20);
    expect(foes.map((r) => r.row)).toEqual([3, 1, 3, 1, 3]);
  });

  it("takes nobody from a meal, and nobody who has gone by her", () => {
    const g = yard();
    put(g, "dolly", 2, 3);
    put(g, "tom", 1, 4);
    const [eats, by] = [raider(g, "fox", 1, 4.8), raider(g, "fox", 3, 3.6)];
    ticks(g, 60);
    expect([eats.row, by.row]).toEqual([1, 3]);
  });

  it("shares them with another Dolly without either having one twice", () => {
    const g = yard();
    put(g, "dolly", 1, 3);
    put(g, "dolly", 3, 3);
    put(g, "dolly", 2, 1);
    const foes = [0, 2, 4, 2].map((row, i) => raider(g, "fox", row, 5.5 + i * 0.1));
    let moves = 0;
    run(g, 3, () => void (moves += g.events.filter((e) => e.type === "lure").length));
    expect(moves).toBe(2);
    expect(foes.map((r) => r.row)).toEqual([1, 2, 3, 2]);
  });

  it("never gets anyone past a bale, whatever the yard, the ground and the crossings", () => {
    for (const terrain of [undefined, { cross: [[1, 5], [3, 4]] as [number, number][] }, { mud: [[2, 5], [1, 4], [3, 6]] as [number, number][] }, { pond: [1] }]) {
      const g = yard({ terrain });
      for (const [row, col] of [[0, 2], [2, 4], [4, 1]]) put(g, "dolly", row, col);
      let n = 0;
      const was = new Map<number, number>();
      for (let i = 0; i < 6; i++) for (let row = 0; row < 5; row++) raider(g, (["fox", "weasel", "bucket", "badger", "coat"] as const)[(i + row) % 5], row, 7 + i * 0.5);
      run(g, 150, () => {
        n += g.events.filter((e) => e.type === "lure").length;
        for (const r of g.raiders) {
          expect(r.row >= 0 && r.row < 5 && Number.isInteger(r.row)).toBe(true);
          expect(r.x).toBeLessThanOrEqual((was.get(r.id) ?? 99) + 1e-9);
          was.set(r.id, r.x);
        }
      });
      expect(n).toBeGreaterThan(4);
      // Nobody got in while the bale at the end of the lane was still standing.
      if (g.status === "lost") expect(g.bales[g.lostRow].state).not.toBe("ready");
    }
  });

  it("leaves a raider on its own path until it is over the crossing", () => {
    const g = yard({ terrain: { cross: [[1, 5]] } });
    put(g, "dolly", 2, 3);
    const [there, over] = [raider(g, "fox", 1, 5.6), raider(g, "fox", 1, 4.6)];
    ticks(g, 2);
    expect([there.row, over.row]).toEqual([1, 2]);
    // Its own feet bring it out in her lane in the end.
    run(g, 5);
    expect(there.row).toBe(2);
  });

  it("trips them up with her second promotion, and has the whole yard over with a cob", () => {
    const g = yard();
    const b = put(g, "dolly", 2, 2);
    promote(g, 2, 2, 2);
    const near = raider(g, "fox", 1, 6);
    const foes = [0, 1, 3, 4].map((row) => raider(g, "fox", row, 8.5));
    ticks(g, 1);
    expect([near.row, near.daze > 30]).toEqual([2, true]);
    b.power = 0;
    expect(doPower(g, 2, 2)).toBe(true);
    expect(foes.map((r) => r.row)).toEqual([0, 2, 2, 4]);
    g.gold = 1;
    gild(g, 2, 2);
    expect(foes.every((r) => r.row === 2 && r.daze > 0)).toBe(true);
    b.power = b.proof = 0;
    expect(whyNotPower(g, b)).toBe("nobody");
  });
});

describe("gawping at Dolly", () => {
  /** What one of Henrietta's eggs does to a raider. */
  const egg = (g: Game, r: Raider) => {
    r.daze = 1e6;
    const was = r.hp + r.armor;
    g.shots.push({ id: g.nextId++, kind: "egg", row: r.row, x: r.x - 0.1, dmg: 20, hit: [], lob: null });
    ticks(g, 2);
    return was - r.hp - r.armor;
  };

  it("has throws do half as much again, to whoever is in front of her and near enough to come over", () => {
    const g = yard();
    put(g, "dolly", 2, 3);
    put(g, "tom", 2, 4);
    expect(egg(g, raider(g, "fox", 2, 6))).toBe(20 * GAWP);
    expect(egg(g, raider(g, "bucket", 2, 5.2))).toBe(20 * GAWP);
    g.raiders.length = 0;
    expect(egg(g, raider(g, "fox", 2, 7))).toBe(20);
    expect(egg(g, raider(g, "fox", 2, 2))).toBe(20);
    expect(egg(g, raider(g, "fox", 4, 6))).toBe(20);
  });

  it("goes on while they eat her, and from further off with a louder frock", () => {
    const g = Object.assign(yard(), { upgrades: ["dolly"], both: ["dolly"] });
    put(g, "dolly", 2, 3);
    const far = raider(g, "fox", 2, 7), eats = raider(g, "fox", 2, 3.6);
    ticks(g, 2);
    expect(eats.eating).toBe(true);
    expect([far, eats].map((r) => !!gawpsAt(g, r))).toEqual([true, true]);
  });

  it("is beneath a boss, a stubborn one, and anything in the air, under the grass or on its way home", () => {
    const g = yard();
    put(g, "dolly", 2, 3);
    const none = (["bruin", "reynard", "boreas", "tusker", "stilts", "magpie", "hawk", "mole"] as const).map((k) => raider(g, k, 2, 5));
    none.push(raider(g, "fox", 2, 5, { mark: "stubborn" }), raider(g, "raccoon", 2, 5, { fleeing: true }));
    expect(none.filter((r) => gawpsAt(g, r)).map((r) => r.kind)).toEqual([]);
    for (const mark of ["padded", "quick", "sneaky", "rowdy"] as const) expect(gawpsAt(g, raider(g, "fox", 2, 5, { mark })), mark).toBeDefined();
  });

  it("is for what is thrown, over a shoulder or in a boot too, and not for what goes bang", () => {
    const g = yard();
    put(g, "dolly", 2, 3);
    const [fox, by] = [raider(g, "badger", 2, 5, { daze: 1e6 }), raider(g, "badger", 1, 5, { daze: 1e6 })];
    put(g, "olive", 2, 6);
    run(g, 1);
    expect((fox.maxHp - fox.hp) % (45 * GAWP)).toBe(0);
    expect(fox.hp).toBeLessThan(fox.maxHp);
    g.birds.pop();
    g.shots.length = 0;
    fox.hp = by.hp = 800;
    g.shots.push({ id: g.nextId++, kind: "boot", row: 2, x: 5, dmg: 70, hit: [], lob: { from: 4, to: 5.15, t: 0, dur: 1 }, reach: 1.2 });
    ticks(g, 1);
    // The jolt in the next lane is no more than it was.
    expect(800 - fox.hp).toBe(70 * GAWP);
    expect(800 - by.hp).toBeLessThan(70);
    expect((800 - by.hp) % 1).toBe(0);
    fox.hp = 2000;
    put(g, "pepper", 2, 4);
    run(g, 2);
    expect(fox.hp).toBe(2000 - 900);
  });

  it("is something she has done, so she cannot be taken back after", () => {
    const g = yard();
    const fox = raider(g, "fox", 2, 5);
    put(g, "dolly", 2, 3);
    expect(undoLeft(g)).toBeGreaterThan(0);
    egg(g, fox);
    expect(undo(g)).toBe(false);
  });
});

describe("all three of them", () => {
  it("are as they always were wherever one player is held up against another", () => {
    const way = { ...LEVELS[8], given: ["goldie", "flo", "dolly"] as FlockId[], way: newWay(5) };
    for (const l of [way, RUSH, pairLevel(RUSH), dailyLevel("2027-01-01"), draftYard(newDraft(7)), STAND_YARDS[0]]) expect(fusses(l), l.name).toBe(false);
    for (const l of [...ROAD, ...SPECIALS.filter((o) => !o.given), hardLevel(ROAD[12]), pairLevel(ROAD[12]), ENDLESS]) expect(fusses(l), l.name).toBe(true);
    const g = yard({ rush: true });
    const b = put(g, "henrietta", 2, 4);
    put(g, "dolly", 3, 3);
    b.balm = 100;
    expect([hasPlaster(g, b), gawpsAt(g, raider(g, "fox", 3, 5))]).toEqual([false, undefined]);
  });

  it("cannot be taken back once they have done something", () => {
    for (const kind of ["flo", "maggie", "dolly"] as const) {
      const g = yard();
      const hen = put(g, "henrietta", 1, 2);
      hen.hp = 10;
      raider(g, "bucket", 3, 4);
      put(g, kind, 2, 2);
      expect(undoLeft(g), kind).toBeGreaterThan(0);
      ticks(g, 95);
      expect(undo(g), kind).toBe(false);
    }
  });

  it("are not in anything that is the same for everyone, or that a run is dealt", () => {
    const fresh = FLOCK_ORDER.filter((k) => !DEALT.includes(k));
    expect(fresh).toEqual(expect.arrayContaining(["flo", "maggie", "dolly"]));
    const seen = new Set<FlockId>();
    for (let d = 1; d < 29; d++) for (const m of ["01", "06", "11"]) dailyLevel(`2027-${m}-${String(d).padStart(2, "0")}`).given!.forEach((k) => seen.add(k));
    for (let seed = 0; seed < 200; seed++) for (const o of draftOffer({ ...newDraft(seed), held: 1 })) if (o.bird) seen.add(o.bird);
    for (const l of SPECIALS) if (l.id !== BASKET_ID) Object.keys(l.belt?.deal ?? {}).forEach((k) => seen.add(k as FlockId));
    expect([...seen].filter((k) => fresh.includes(k))).toEqual([]);
  });

  it("are put to use by the stand-in player, who takes the same six as ever when it has the rest", () => {
    for (const l of LEVELS) expect(pickLoadout(FLOCK_ORDER, l)).toEqual(pickLoadout(DEALT, l));
    const hand: FlockId[] = ["goldie", "henrietta", "tom", "flo", "maggie", "dolly"];
    expect(pickLoadout(hand, LEVELS[4]).sort()).toEqual([...hand].sort());
    const helped = { flo: 0, maggie: 0, dolly: 0 };
    for (const seed of [1, 2]) {
      const g = newGame({ ...LEVELS[8], startCorn: 1000 }, seed * 7919);
      while (g.status === "playing" && g.tick < 400 * HZ) {
        botStep(g, hand, { promote: true, powers: true });
        step(g);
      }
      for (const k of ["flo", "maggie", "dolly"] as const) helped[k] += g.tally.did[k]?.helped ?? 0;
    }
    expect(Math.min(...Object.values(helped))).toBeGreaterThan(0);
  });

  it("do the same on both devices", () => {
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "flo", "tom"], ["goldie", "puddles", "maggie", "dolly"]];
    const bot = botIdeas(hands);
    let n = 0;
    const night = pairLevel({ ...LEVELS[8], startCorn: 3000, lull: 5, from: 12, to: 40 });
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], (g, who, now): Cmd[] => {
      const out = bot(g, who, now);
      if (now === 120) out.push(...hands[who].slice(2).map((bird, i): Cmd => ({ k: "place", bird, row: who * 2 + i, col: 4 })));
      if (now % 60 === 0) for (const b of g.birds) if (b.by === who && b.rank && !whyNotPower(g, b)) out.push({ k: "power", row: b.row, col: b.col });
      return out;
    });
    t.run(100, (a) => { n += a.g.events.filter((e) => e.type === "lure" || e.type === "pull" || (e.type === "mend" && e.big)).length; });
    expect(n).toBeGreaterThan(5);
    t.expectSame();
  });

  it("have a power that is theirs to use through the same tap as any other", () => {
    const g = yard();
    const b = put(g, "dolly", 2, 2);
    promote(g, 2, 2, 1);
    b.power = 0;
    raider(g, "fox", 1, 8);
    expect(act(g, { k: "power", row: 2, col: 2 })).toBe(true);
    expect(birdAt(g, 2, 2)!.power).toBe(POWERS.dolly!.every * HZ);
  });
});
