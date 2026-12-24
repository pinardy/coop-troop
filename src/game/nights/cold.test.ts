import { describe, expect, it } from "vitest";
import {
  BLAZE, DEALT, FLOCK_ORDER, GOLDIE_EVERY, HZ, LEVELS, ROWS, SINGE, SLIDE, SNAP_WARNING, THROWS,
  botStep, dailyLevel, doPower, draftOffer, firstPower, gild, groundFor, isIce, isShivering, isSnap, isWarm, newDraft, newGame, pickLoadout, place, settle, snapComing, snapIn, snapLeft, step, wake,
  type FlockId, type Game, type Level, type RaiderId,
} from "../index";
import { raider, run, yard } from "../testkit";

const COLD = { every: 10, lasts: 6 };
const ICE: [number, number][] = [[2, 5]];
/** Runs a yard until a snap has just begun. */
const intoSnap = (g: Game) => {
  run(g, 200, () => isSnap(g));
  expect(isSnap(g)).toBe(true);
};

describe("ice", () => {
  /** How long something takes to walk from one place to another down the middle lane, in ticks. */
  const time = (kind: RaiderId, from: number, to: number, ice?: [number, number][]) => {
    const g = yard({ terrain: { ice } });
    const r = raider(g, kind, 2, from);
    let n = 0;
    while (r.x > to && n < 9000) {
      step(g);
      n++;
    }
    return n;
  };

  it("carries a raider across one square, faster than it walks", () => {
    const walk = time("fox", 6.1, 4.9);
    const slide = time("fox", 6.1, 4.9, ICE);
    expect(slide).toBeLessThan(walk * 0.45);
    // A square further on it is walking again.
    expect(time("fox", 4.9, 4, ICE)).toBe(time("fox", 4.9, 4));
  });

  it("takes it past whoever stands there, and she is eaten by nobody until it is off", () => {
    const g = yard({ terrain: { ice: ICE } });
    const tom = settle(g, "tom", 2, 5);
    const r = raider(g, "fox", 2, 6.05);
    run(g, 2);
    expect(tom.hp).toBe(tom.maxHp);
    expect(r.x).toBeLessThan(5);
    expect(r.slip).toBeUndefined();
  });

  it("stops at the next chicken, who is bitten as ever", () => {
    const g = yard({ terrain: { ice: ICE } });
    const hen = settle(g, "goldie", 2, 4);
    const r = raider(g, "fox", 2, 6.05);
    run(g, 3);
    expect(r.eating).toBe(true);
    expect(r.x).toBeGreaterThan(4.8);
    expect(hen.hp).toBeLessThan(hen.maxHp);
  });

  it("is one slide for a whole sheet of it", () => {
    const g = yard({ terrain: { pond: [2], frozen: true } });
    const r = raider(g, "fox", 2, 9.05);
    run(g, 1);
    expect(r.x).toBeLessThan(8.1);
    const was = r.x;
    run(g, 1);
    expect(was - r.x).toBeCloseTo(0.22, 1);
    expect(isIce(g, 2, 0) && isIce(g, 2, 8)).toBe(true);
    expect(isIce(g, 2, 9) || isIce(g, 1, 4)).toBe(false);
  });

  it("sends whoever is shoved over it a square further, once a shove", () => {
    const shoved = (kind: RaiderId, x: number, ice?: [number, number][]) => {
      const g = yard({ terrain: { ice } });
      const r = raider(g, kind, 2, x);
      wake(g, r, 1.35, 0.1);
      while (r.push > 0) step(g);
      return r.x - x;
    };
    expect(shoved("fox", 5.2, ICE) - shoved("fox", 5.2)).toBeCloseTo(SLIDE, 5);
    // Met half way, it is the same.
    expect(shoved("fox", 4.4, ICE) - shoved("fox", 4.4)).toBeCloseTo(SLIDE, 5);
    // A boss gives less.
    expect(shoved("bruin", 5.2, ICE) - shoved("bruin", 5.2)).toBeCloseTo(SLIDE * 0.25, 5);
  });

  it("is found easier each time, so that no lane of it can be held by shoving alone", () => {
    const g = yard({ terrain: { pond: [2], frozen: true } });
    const r = raider(g, "fox", 2, 5);
    const back = [0, 1, 2].map(() => {
      const was = r.x;
      wake(g, r, 0.5, 0);
      while (r.push > 0) step(g);
      return r.x - was - 0.5;
    });
    expect(back.map((n) => Math.round(n * 100) / 100)).toEqual([1, 0.5, 0.25]);
    // Two Rustys and heavy eggs, for five minutes.
    const h = yard({ terrain: { pond: [2], frozen: true } });
    settle(h, "rusty", 2, 0);
    settle(h, "rusty", 1, 0);
    settle(h, "henrietta", 2, 1).rank = 2;
    const fox = raider(h, "fox", 2, 9);
    expect(run(h, 300, () => {
      fox.hp = fox.maxHp;
      return fox.eating;
    })).toBe(true);
  });

  it("does nothing to what is in the air or under the ground, or for a chicken", () => {
    for (const kind of ["hawk", "mole", "magpie"] as const) expect(time(kind, 6.1, 4.9, ICE), kind).toBe(time(kind, 6.1, 4.9));
    const g = yard({ terrain: { ice: ICE } });
    for (const k of FLOCK_ORDER) expect(groundFor(g, k, 2, 5)).toBe("");
  });

  it("a frozen pond bears anybody, and one that is not frozen does not", () => {
    const at = (frozen: boolean) => groundFor(yard({ terrain: { pond: [1], frozen } }), "henrietta", 1, 3);
    expect(at(true)).toBe("");
    expect(at(false)).toBe("water");
  });
});

describe("a cold snap", () => {
  it("comes by the clock, with a warning, and says so", () => {
    const g = yard({ cold: COLD });
    const said: [number, string][] = [];
    run(g, 27, () => {
      for (const e of g.events) if (e.type === "snap") said.push([g.tick / HZ, e.what]);
      expect(isSnap(g)).toBe(snapLeft(g) > 0);
      expect(isSnap(g)).toBe(snapIn(g) === 0);
      expect(snapComing(g)).toBe(!isSnap(g) && g.tick % (16 * HZ) >= (10 - SNAP_WARNING) * HZ);
    });
    expect(said).toEqual([[5, "coming"], [10, "on"], [16, "over"], [21, "coming"], [26, "on"]]);
    expect(isSnap(yard()) || snapComing(yard())).toBe(false);
    expect(snapIn(yard())).toBe(Infinity);
  });

  /** Throws in the first six seconds of a snap. */
  const throws = (kind: FlockId, beside?: FlockId) => {
    const g = yard({ cold: { every: 5, lasts: 60 } });
    settle(g, kind, 2, 1);
    if (beside) settle(g, beside, 3, 2);
    const r = raider(g, "wolf", 2, 9);
    intoSnap(g);
    let n = 0;
    run(g, 30, () => {
      r.x = 9;
      r.hp = r.maxHp;
      n += g.events.filter((e) => e.type === "throw").length;
    });
    return n;
  };

  it("slows whoever throws by a third, unless Ember is beside her", () => {
    const every = 30 / THROWS.henrietta!.every;
    expect(Math.abs(throws("henrietta") - every * (2 / 3))).toBeLessThanOrEqual(1);
    expect(Math.abs(throws("henrietta", "ember") - every)).toBeLessThanOrEqual(1);
  });

  it("slows Goldie too", () => {
    const wait = (beside: boolean) => {
      const g = yard({ cold: { every: 1, lasts: 900 } });
      const b = settle(g, "goldie", 2, 0);
      if (beside) settle(g, "ember", 1, 1);
      intoSnap(g);
      b.cd = GOLDIE_EVERY * HZ;
      const from = g.tick;
      run(g, 90, () => g.events.some((e) => e.type === "lay"));
      return (g.tick - from) / HZ;
    };
    expect(wait(true)).toBeCloseTo(GOLDIE_EVERY, 1);
    expect(wait(false)).toBeCloseTo(GOLDIE_EVERY * 1.5, 0);
  });

  it("is felt by just those who are outside her eight squares", () => {
    const g = yard({ cold: COLD });
    const ember = settle(g, "ember", 2, 3);
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < 8; col++) if (row !== 2 || col !== 3) settle(g, "henrietta", row, col);
    intoSnap(g);
    const warm = () => g.birds.filter((b) => !isShivering(g, b)).length;
    expect(warm()).toBe(9);
    // A bigger fire reaches a square further.
    ember.rank = 1;
    expect(warm()).toBe(25);
    expect(isWarm(g, 0, 7)).toBe(false);
    g.gold = 1;
    expect(gild(g, 2, 3)).toBe(true);
    expect(isWarm(g, 0, 7)).toBe(true);
    run(g, BLAZE / HZ + 0.1);
    expect(isWarm(g, 0, 7)).toBe(false);
  });

  it("changes nothing about a night's luck", () => {
    const plain = newGame(LEVELS[2], 77);
    const cold = newGame({ ...LEVELS[2], cold: COLD }, 77);
    for (let i = 0; i < 40 * HZ; i++) {
      step(plain);
      step(cold);
    }
    expect(cold.seed).toBe(plain.seed);
    expect(cold.raiders.map((r) => r.x)).toEqual(plain.raiders.map((r) => r.x));
  });
});

describe("Ember", () => {
  it("singes who comes near, warm night or cold, and nobody further off", () => {
    const g = yard();
    const b = settle(g, "ember", 2, 3);
    const near = raider(g, "badger", 1, 4.4);
    const far = raider(g, "badger", 2, 6);
    const under = raider(g, "mole", 3, 4);
    run(g, 5, () => {
      near.x = 4.4;
      far.x = 6;
      under.x = 4;
    });
    expect(near.maxHp - near.hp).toBe(5 * SINGE);
    expect(far.hp).toBe(far.maxHp);
    expect(under.hp).toBe(under.maxHp);
    expect(b.did.dealt).toBe(5 * SINGE);
  });

  it("with banked coals has those round her throw sooner", () => {
    const n = (rank: 1 | 2) => {
      const g = yard();
      settle(g, "ember", 2, 2).rank = rank;
      settle(g, "henrietta", 1, 2);
      const r = raider(g, "wolf", 1, 8);
      let out = 0;
      run(g, 40, () => {
        r.x = 8;
        r.hp = r.maxHp;
        out += g.events.filter((e) => e.type === "throw").length;
      });
      return out;
    };
    expect(n(2) / n(1)).toBeGreaterThan(1.1);
    expect(n(2) / n(1)).toBeLessThan(1.2);
  });

  it("has sparks for three lanes", () => {
    const g = yard();
    const b = settle(g, "ember", 1, 1);
    b.rank = 1;
    b.power = 0;
    const rs = [0, 1, 2, 3, 4].map((row) => raider(g, "badger", row, 7));
    expect(firstPower("ember")).toBeGreaterThan(0);
    expect(doPower(g, 1, 1)).toBe(true);
    expect(rs.map((r) => r.hp < r.maxHp)).toEqual([true, true, true, false, false]);
  });

  it("is not in any yard dealt from a date or a seed", () => {
    expect(DEALT).toHaveLength(12);
    expect(DEALT).not.toContain("ember");
    for (let d = 1; d <= 28; d++) expect(dailyLevel(`2027-02-${String(d).padStart(2, "0")}`).given!.every((k) => DEALT.includes(k))).toBe(true);
    for (let s = 0; s < 40; s++) expect(draftOffer({ ...newDraft(s), held: 1 }).some((o) => o.bird === "ember")).toBe(false);
  });
});

describe("the stand-in player, in winter", () => {
  const winter: Level = { ...LEVELS[4], id: 4, terrain: { pond: [2], frozen: true, ice: [[0, 5], [1, 5], [3, 5], [4, 5]] }, cold: { every: 22, lasts: 14 } };

  it("takes Ember only when it is cold, and stands her where there are some to warm", () => {
    expect(pickLoadout(FLOCK_ORDER, winter)).toContain("ember");
    expect(pickLoadout(FLOCK_ORDER, { ...winter, cold: undefined })).not.toContain("ember");
    expect(pickLoadout(FLOCK_ORDER, winter)).not.toContain("puddles");
    const g = newGame(winter, 9);
    const cards = pickLoadout(FLOCK_ORDER, winter);
    let warmed = 0;
    for (let i = 0; i < 150 * HZ && g.status === "playing"; i++) {
      botStep(g, cards);
      step(g);
      const e = g.birds.find((b) => b.kind === "ember");
      if (e) warmed = Math.max(warmed, g.birds.filter((b) => b !== e && Math.abs(b.row - e.row) <= 1 && Math.abs(b.col - e.col) <= 1).length);
    }
    expect(warmed).toBeGreaterThanOrEqual(3);
    // The frozen lane is held by whoever throws.
    expect(g.birds.some((b) => b.row === 2 && b.kind !== "puddles" && THROWS[b.kind])).toBe(true);
  });

  it("place() lets a frozen pond be stood on", () => {
    const g = newGame(winter, 9);
    g.corn = 500;
    expect(place(g, "henrietta", 2, 3)).toBe(true);
  });
});
