import { describe, expect, it } from "vitest";
import {
  DEN_YARDS, EGG_YARDS, STAND_YARDS, ENDLESS, FLOCK_ORDER, HZ, LEVELS, ROAD, ROWS, RUSH, SLINK, WINDING_ID, botStep, dailyLevel, denRun, draftYard,
  longNight, newDraft, versusLevel, habitsIn, hardLevel, keepsakes, levelById, newGame, packRival, pairLevel, pickLoadout, planOf, readRival,
  readRivalAt, rivalFor, rivalHint, rivalLearns, rivalNews, rivalNight, rivalled, sandboxLevel, slinksTo, spawn, step, takesRival, weathered,
  type Game, type Level, type Raider, type RivalNight, type RivalPlan, type RivalRecord,
} from "../index";
import { RIVAL_PLANS, KEEPSAKES } from "./rival";
import { QUIET, put, raider, run, ticks, yard } from "../testkit";

// Slink: what he learns, when he comes and what with, and each thing he does in the yard with what answers it.

/** A yard where nothing happens but him, coming down a lane. */
function meet(plan: RivalPlan, row = 2, x?: number): { g: Game; r: Raider } {
  const g = yard({ rival: { plan, row } });
  spawn(g, "slink", row);
  const r = g.raiders[0];
  if (x !== undefined) r.x = x;
  return { g, r };
}
const seen = (birds: RivalNight["birds"], lanes = [4, 4, 4, 4, 4], over: Partial<RivalNight> = {}): RivalNight => ({ birds, lanes, ...over });
const after = (...nights: RivalNight[]) => nights.reduce<RivalRecord | null>((r, n) => rivalLearns(r, n), null);
const planned = (record: RivalRecord | null) => [...new Set(Array.from({ length: 60 }, (_, seed) => rivalFor(levelById(12), record, seed)?.plan).filter(Boolean))];
const whole = ({ level: _, ...rest }: Game) => JSON.stringify(rest);

describe("what Slink makes of the player", () => {
  it("goes by whatever they always do", () => {
    expect(planned(after(seen({ goldie: 8, henrietta: 14, tom: 3 })))).toEqual(["bucket"]);
    expect(planned(after(seen({ goldie: 8, henrietta: 6, tom: 8 })))).toEqual(["spade"]);
    expect(planned(after(seen({ goldie: 14, henrietta: 6, pip: 3 })))).toEqual(["sack"]);
    expect(planned(after(seen({ goldie: 7, henrietta: 5, ziggy: 5, duke: 5, rusty: 3 }, [5, 6, 7, 6, 1])))).toEqual(["edge"]);
  });

  it("puts on the mask when there is no habit, or nothing is known yet", () => {
    expect(planned(null)).toEqual(["mask"]);
    expect(planned(after(seen({ goldie: 7, henrietta: 5, ziggy: 5, duke: 5, rusty: 3 })))).toEqual(["mask"]);
  });

  it("comes by the edge with least in it, or down the lane with most", () => {
    const at = (record: RivalRecord | null) => new Set(Array.from({ length: 60 }, (_, s) => rivalFor(levelById(12), record, s)?.row).filter((r) => r !== undefined));
    expect([...at(after(seen({ goldie: 7, henrietta: 5, ziggy: 5, duke: 5, rusty: 3 }, [5, 6, 7, 6, 1])))]).toEqual([4]);
    expect([...at(after(seen({ goldie: 8, henrietta: 14 }, [3, 6, 4, 3, 3])))]).toEqual([1]);
  });

  it("thinks more of last night than of the ones before", () => {
    const eggs = seen({ goldie: 8, henrietta: 14 }), wall = seen({ goldie: 7, tom: 12, ziggy: 6 });
    expect(habitsIn(after(eggs, eggs, eggs))[0].plan).toBe("bucket");
    expect(habitsIn(after(eggs, eggs, eggs, wall, wall))[0].plan).toBe("spade");
  });

  it("does not try what he was just beaten with, and counts how often he was", () => {
    const eggs = { goldie: 8, henrietta: 14, tom: 1 };
    const beaten = after(seen(eggs), seen(eggs, undefined, { plan: "bucket", goes: "beaten" }), seen(eggs))!;
    expect(beaten).toMatchObject({ beaten: 1, foiled: "bucket" });
    expect(planned(beaten)).toEqual(["mask"]);
    // A bale is not a beating, and he would do the same again.
    const flat = after(seen(eggs), seen(eggs, undefined, { plan: "bucket", goes: "bale" }), seen(eggs))!;
    expect(flat.beaten).toBe(0);
    expect(planned(flat)).toEqual(["bucket"]);
  });
});

describe("when Slink comes", () => {
  it("is to a night with a number from the fifth, and to nothing else", () => {
    expect(ROAD.filter(takesRival).map((l) => l.id)).toEqual(ROAD.map((l) => l.id).filter((id) => id >= 5));
    expect(takesRival(hardLevel(levelById(9)))).toBe(true);
    const others: Level[] = [
      ...LEVELS.slice(0, 4), ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS, denRun(3, 1, 100), RUSH, ENDLESS, dailyLevel("2027-01-05"), versusLevel(0),
      pairLevel(levelById(9)), sandboxLevel(levelById(9)), weathered(levelById(12), "wind"),
      longNight(8), draftYard(newDraft(5)), { ...levelById(9), id: WINDING_ID }, { ...levelById(9), own: true } as unknown as Level,
    ];
    for (const l of others) {
      expect(takesRival(l), l.name).toBe(false);
      expect(rivalled(l, { plan: "mask", row: 2 }), l.name).toBe(l);
      for (let s = 0; s < 20; s++) expect(rivalFor(l, null, s), l.name).toBeUndefined();
    }
  });

  it("is about one night in three, and never two running", () => {
    let record: RivalRecord | null = null, came = 0, last = false;
    for (let s = 0; s < 900; s++) {
      const rival = rivalFor(levelById(12), record, s * 7919);
      expect(last && !!rival).toBe(false);
      last = !!rival;
      if (rival) came++;
      record = rivalLearns(record, seen({ goldie: 5, henrietta: 5 }, undefined, rival && { plan: rival.plan, goes: "beaten" }));
    }
    expect(came / 900).toBeGreaterThan(0.26);
    expect(came / 900).toBeLessThan(0.38);
  });

  it("is in one raid past the middle and not the last, in place of some of it", () => {
    for (const id of [5, 9, 14, 20]) for (let seed = 1; seed < 9; seed++) {
      const with_ = newGame(rivalled(levelById(id), { plan: "sack", row: 1 }), seed), without = newGame(levelById(id), seed);
      const at = with_.plan.flatMap((w, i) => (w.spawns.some((s) => s.kind === "slink") ? [i] : []));
      expect(at).toHaveLength(1);
      expect(at[0]).toBeGreaterThanOrEqual(Math.floor(with_.plan.length / 2));
      expect(at[0]).toBeLessThan(with_.plan.length - 1);
      expect(with_.plan[at[0]].spawns.length).toBeLessThanOrEqual(without.plan[at[0]].spawns.length + 1);
      // Marks are drawn raid after raid, so those may fall on others. Who comes where is as it was.
      const who = (w: Game["plan"][number]) => w.spawns.map((s) => [s.at, s.kind, s.row]);
      with_.plan.forEach((w, i) => i !== at[0] && expect(who(w)).toEqual(who(without.plan[i])));
    }
  });

  it("leaves a night he is not in as it was", () => {
    for (const id of [5, 12]) {
      const plain = newGame(levelById(id), 77), off = newGame(rivalled(levelById(id), undefined), 77);
      expect(whole(off)).toBe(whole(plain));
      expect("rival" in off).toBe(false);
    }
  });
});

describe("in the yard, Slink", () => {
  it("has a bucket that eggs have to break first, and quills and a Pepper do not", () => {
    const eggs = meet("bucket", 2, 8);
    put(eggs.g, "henrietta", 2, 1);
    run(eggs.g, 10);
    expect(eggs.r.armor).toBeLessThan(SLINK.bucket);
    expect(eggs.r.hp).toBe(eggs.r.maxHp);
    for (const kind of ["ziggy", "pepper"] as const) {
      const { g, r } = meet("bucket", 2, 5);
      put(g, kind, 2, kind === "pepper" ? 4 : 1);
      expect(run(g, 8, () => r.hp < r.maxHp), kind).toBe(true);
      expect(r.armor, kind).toBeGreaterThan(0);
    }
    const { g, r } = meet("bucket", 2, 5);
    put(g, "maggie", 2, 1);
    expect(run(g, 20, () => r.armor <= 0)).toBe(true);
  });

  it("goes over from the edge once, to a lane that throws less, after standing still for it", () => {
    const { g, r } = meet("edge", 4, 8.4);
    put(g, "henrietta", 4, 1);
    expect(slinksTo(g, r)).toBe(3);
    expect(run(g, 5, () => r.windup > 0)).toBe(true);
    expect(r.row).toBe(4);
    expect(ticks(g, SLINK.pause + 1, () => r.row === 3)).toBe(true);
    put(g, "henrietta", 3, 1);
    put(g, "henrietta", 3, 2);
    run(g, 6);
    expect(r.row).toBe(3);
  });

  it("stays at the edge if the next lane throws as much, or nobody throws at all", () => {
    for (const guarded of [true, false]) {
      const { g, r } = meet("edge", 4, 8.4);
      if (guarded) for (const row of [3, 4]) put(g, "henrietta", row, 1);
      run(g, 12);
      expect(r.row).toBe(4);
    }
  });

  it("changes lanes twice in the mask, whatever is there, and no more", () => {
    const { g, r } = meet("mask", 2, 8.4);
    let turns = 0, row = r.row;
    run(g, 30, () => void (r.row !== row && ((row = r.row), turns++)));
    expect(turns).toBe(2);
  });

  it("digs under the first chicken and comes up behind her, once", () => {
    const { g, r } = meet("spade", 2, 7);
    const tom = put(g, "tom", 2, 5);
    expect(run(g, 10, () => r.under)).toBe(true);
    expect(run(g, 10, () => !r.under)).toBe(true);
    expect(r.x).toBeLessThan(5.1);
    expect(tom.hp).toBe(tom.maxHp);
    // The next one stops him as she would any fox.
    const second = put(g, "tom", 2, 2);
    expect(run(g, 20, () => r.eating)).toBe(true);
    run(g, 2);
    expect(r.under).toBe(false);
    expect(second.hp).toBeLessThan(second.maxHp);
  });

  it("does not get past somebody right behind the first, and is brought up by a crow", () => {
    const two = meet("spade", 2, 7);
    put(two.g, "tom", 2, 5);
    put(two.g, "tom", 2, 4);
    expect(run(two.g, 20, () => two.r.eating)).toBe(true);
    expect(two.r.x).toBeGreaterThan(4);
    const { g, r } = meet("spade", 2, 7);
    put(g, "tom", 2, 5);
    expect(run(g, 10, () => r.under)).toBe(true);
    put(g, "rusty", 1, 5);
    expect(ticks(g, 3 * HZ, () => !r.under)).toBe(true);
    expect(r.x).toBeGreaterThan(4.6);
  });

  const cobs = (g: Game, xs: number[]) => xs.forEach((x, i) => g.drops.push({ ...structuredClone(COB), id: 900 + i, x, y: 2.6 }));
  /** A cob as the yard makes them, lying still. */
  const COB = (() => {
    const g = yard({ sky: 1 });
    run(g, 40, () => g.drops.some((d) => d.landed));
    return g.drops.find((d) => d.landed)!;
  })();

  it("fills his sack with what lies about, and is off home with three", () => {
    const { g, r } = meet("sack", 2, 7);
    cobs(g, [6, 5, 4]);
    expect(run(g, 30, () => g.rival === "away")).toBe(true);
    expect(g.drops).toHaveLength(0);
    run(g, 1);
    expect(g.raiders).not.toContain(r);
    expect(g.lostTo).toBeNull();
  });

  it("gives it all back if he is beaten first, and finds nothing where it was picked up", () => {
    const { g, r } = meet("sack", 2, 7);
    cobs(g, [6, 5]);
    expect(run(g, 20, () => r.roar === 1)).toBe(true);
    r.hp = 0;
    step(g);
    expect(g.drops.reduce((n, d) => n + d.value, 0)).toBe((2 + SLINK.cobs) * COB.value);
    const none = meet("sack", 2, 7);
    run(none.g, 10);
    expect(none.r.loot).toBe(0);
    expect(none.r.fleeing).toBe(false);
  });

  it("is beaten by what is thrown, but not by a bale, and only one of him is ever counted", () => {
    const { g, r } = meet("spade", 2, 5);
    r.hp = 1;
    put(g, "henrietta", 2, 1);
    expect(run(g, 10, () => g.rival === "beaten")).toBe(true);
    expect(rivalNight(g)).toMatchObject({ plan: "spade", goes: "beaten" });
    const bale = meet("mask", 2, 0.4);
    expect(run(bale.g, 20, () => bale.g.rival !== "out")).toBe(true);
    expect(bale.g.rival).toBe("bale");
  });

  it("does the same every time", () => {
    for (const plan of RIVAL_PLANS) {
      const [a, b] = [0, 1].map(() => {
        const g = newGame(rivalled(levelById(9), { plan, row: 1 }), 4242);
        const hand = pickLoadout(FLOCK_ORDER, g.level);
        for (let i = 0; i < 400 * HZ && g.status === "playing" && (g.rival === "due" || g.rival === "out"); i++) {
          botStep(g, hand);
          step(g);
        }
        return g;
      });
      expect(planOf(a)).toBe(plan);
      expect(a.rival).not.toBe("due");
      expect(whole(a)).toBe(whole(b));
    }
  });

  it("is nothing to a yard that has no place for him", () => {
    const g = newGame(QUIET, 1);
    expect(g.rival).toBeUndefined();
    raider(g, "fox", 2, 6);
    run(g, 3);
    expect(rivalNight(g)?.plan).toBeUndefined();
  });
});

describe("what is kept of Slink", () => {
  it("packs into a few letters and comes out the same", () => {
    const full: RivalRecord = { birds: { goldie: 63, henrietta: 40, tom: 12, pip: 9, duke: 1 }, lanes: [63, 0, 20, 5, 62], beaten: 999, foiled: "mask", came: true };
    for (const r of [full, { ...full, beaten: 0, foiled: undefined, came: undefined }, { birds: {}, lanes: [0, 0, 0, 0, 0], beaten: 3 }]) {
      const packed = packRival(r);
      expect(packed.length).toBeLessThanOrEqual(18);
      expect(readRival(packed)).toEqual(JSON.parse(JSON.stringify(r)));
    }
  });

  it("makes nothing of nonsense", () => {
    for (const x of [undefined, null, 4, "", [], {}, { birds: "x", lanes: 7 }, { beaten: -3 }]) expect(readRival(x)).toBeNull();
    expect(readRival({ birds: { goldie: 9999, nobody: 4 }, lanes: [-1, NaN, 3], beaten: 2.4 })).toEqual({ birds: { goldie: 63 }, lanes: [0, 0, 3, 0, 0], beaten: 2 });
    for (const x of [null, 3, {}, { plan: "ladder", row: 1 }, { plan: "mask", row: ROWS }, { plan: "mask" }]) expect(readRivalAt(x)).toBeUndefined();
  });

  it("has something to say of every plan, and leaves a thing behind at three, six and ten", () => {
    const hints = RIVAL_PLANS.map((plan) => rivalHint({ plan, row: 0, who: "henrietta" }));
    expect(new Set(hints).size).toBe(RIVAL_PLANS.length);
    for (const h of hints) expect(h).toContain("Slink");
    expect([2, 3, 6, 10].map((n) => keepsakes(n).length)).toEqual([0, 1, 2, KEEPSAKES.length]);
    expect(rivalNews("due", 0)).toBe("");
    expect(rivalNews(undefined, 4)).toBe("");
    expect(rivalNews("beaten", 4)).toContain("4 times");
  });
});
