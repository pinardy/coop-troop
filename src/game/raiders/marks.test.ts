import { describe, expect, it } from "vitest";
import {
  ACROSS, ENDLESS, FLOCK_ORDER, LEVELS, MARKS, MARKS_FROM, MARK_ORDER, ROAD, RUSH, SPECIALS, STAND_YARDS, EGG_YARDS, DEN_YARDS, VS_ID, atDifficulty,
  basketYard, bountyOf, carrier, dailyLevel, dealtLevel, draftYard, endlessWave, fingerprint, longNight, makePlan, makeWave, newDraft, newGame,
  pairLevel, pickLoadout, pickWave, placeTool, sandboxLevel, sneaksTo, step, takesMarks, versusById, wake, whoComes, collect, hurt, type Game,
  type Level, type MarkId, type RaiderId, type Spawn, type Wave,
} from "../index";
import { Two, botIdeas, put, raider, run, ticks, yard } from "../testkit";

const LATER = ROAD.filter((l) => l.id >= 4);
const SEEDS = Array.from({ length: 24 }, (_, i) => (i + 1) * 7919);
const bare = (w: Wave): Wave => ({ ...w, spawns: w.spawns.map(({ mark: _, ...s }) => s) });
/** The same, with whoever comes by the far end put in the same lane at the near one. */
const folded = (w: Wave): Wave => ({ ...w, spawns: w.spawns.map((s) => ({ ...s, row: s.row % ACROSS })) });
const marked = (plan: Wave[]) => plan.flatMap((w, i) => w.spawns.flatMap((s) => (s.mark ? [{ ...s, wave: i + 1 }] : [])));
const one = (g: Game, mark: MarkId, kind: RaiderId = "fox", row = 2, x = 7) => raider(g, kind, row, x, { mark });

describe("who is marked", () => {
  it("changes nothing about the raids but the marks", () => {
    for (const l of [...LATER, ...SPECIALS, longNight(6), pairLevel(LEVELS[7]), atDifficulty(LEVELS[8], "hard")]) for (const seed of SEEDS) {
      const plan = newGame(l, seed).plan.map(bare);
      // Whoever comes out of a den comes on top of the raid there would have been.
      if (l.siege) makePlan(l, seed).forEach((w, i) => expect(plan[i].spawns).toEqual(expect.arrayContaining(w.spawns)));
      // And with a hedge at either end it is the same raid, but for which end some of it comes by.
      else expect(l.ends ? plan.map(folded) : plan).toEqual(makePlan(l, seed));
    }
    for (const seed of SEEDS) {
      const a = { seed }, b = { seed };
      for (let i = 0; i < 40; i++) expect(bare(endlessWave(ENDLESS, i, a))).toEqual(makeWave(ENDLESS, i, b));
      expect(a).toEqual(b);
    }
  });

  it("is two to four in a night, one to a wave, after the first two, and on somebody who can have it", () => {
    const seen = new Set<string>();
    let nights = 0, twice = 0;
    for (const l of LATER) for (const seed of SEEDS) {
      const { plan } = newGame(l, seed);
      const all = marked(plan);
      expect(all.length, `${l.name} ${seed}`).toBeGreaterThanOrEqual(2);
      expect(all.length).toBeLessThanOrEqual(4);
      expect(new Set(all.map((s) => s.wave)).size).toBe(all.length);
      nights++;
      if (new Set(all.map((s) => s.mark)).size < all.length) twice++;
      for (const s of all) {
        expect(s.wave).toBeGreaterThan(2);
        expect(MARKS[s.mark!].on).toContain(s.kind);
        seen.add(s.mark!);
      }
      // Nor on whoever has the golden cob.
      plan.forEach((w, i) => expect(carrier({ level: l, wave: i + 1 } as Game, w.spawns).some((s) => s.gold && s.mark)).toBe(false));
    }
    // The same one twice is for when nobody in a wave could have any of the others.
    expect(twice / nights).toBeLessThan(0.1);
    expect([...seen].sort()).toEqual([...MARK_ORDER].sort());
  });

  it("comes a little more often as the endless night goes on, and never twice in a small wave", () => {
    const n = { early: 0, late: 0 };
    for (const seed of SEEDS) {
      const box = { seed };
      for (let i = 0; i < 40; i++) {
        const w = endlessWave(ENDLESS, i, box);
        const many = w.spawns.filter((s) => s.mark).length;
        if (i < 2) expect(many).toBe(0);
        expect(many).toBeLessThanOrEqual(w.big && i >= 14 ? 2 : 1);
        n[i < 20 ? "early" : "late"] += many;
      }
    }
    expect(n.early / SEEDS.length).toBeGreaterThan(4);
    expect(n.late).toBeGreaterThan(n.early * 1.2);
  });

  it("is on the nights that take them and no others", () => {
    const yes: Level[] = [
      ...LATER, ...SPECIALS.filter((l) => !l.belt), ENDLESS, longNight(3), longNight(9), pairLevel(LEVELS[5]), pairLevel(ENDLESS),
      sandboxLevel(LEVELS[8]), atDifficulty(LEVELS[4], "easy"),
    ];
    const no: Level[] = [
      ...LEVELS.slice(0, 3), ...SPECIALS.filter((l) => l.belt), longNight(0), longNight(2), sandboxLevel(LEVELS[1]), RUSH, pairLevel(RUSH), ...STAND_YARDS, ...EGG_YARDS, ...DEN_YARDS,
      basketYard(5), draftYard(newDraft(7)), versusById(VS_ID + 1)!, { ...LEVELS[7], own: true },
    ];
    for (const l of yes) expect(takesMarks(l), l.name).toBe(true);
    for (const l of no) {
      expect(takesMarks(l), l.name).toBe(false);
      const g = newGame(l, 5);
      expect([g.marks, marked(g.plan).length]).toEqual([undefined, 0]);
    }
  });

  it("is in the daily yard from the first of January and not before", () => {
    for (let d = Date.UTC(2026, 0, 1); d < Date.UTC(2027, 0, 1); d += 864e5) {
      const l = dailyLevel(new Date(d).toISOString().slice(0, 10));
      const g = newGame(l, 1);
      expect(g.marks).toBeUndefined();
      expect(g.plan).toEqual(makePlan(l, 1));
    }
    let any = 0;
    for (let d = 1; d <= 31; d++) {
      const key = `2027-01-${String(d).padStart(2, "0")}`;
      const { plan } = newGame(dailyLevel(key), d);
      expect(plan.map(bare)).toEqual(makePlan(dailyLevel(key), 1));
      expect(newGame(dailyLevel(key), 999).plan).toEqual(plan);
      any += marked(plan).length;
    }
    expect(any).toBeGreaterThan(50);
    expect(takesMarks({ ...dealtLevel(MARKS_FROM), pool: { fox: [1, 0], hawk: [1, 0] } })).toBe(true);
  });

  it("is seen in what comes next, apart from the rest of its kind", () => {
    const spawns: Spawn[] = [{ at: 0, kind: "fox", row: 0 }, { at: 1, kind: "fox", row: 1, mark: "quick" }, { at: 2, kind: "fox", row: 2 }, { at: 3, kind: "weasel", row: 2 }];
    expect(whoComes({ big: false, spawns })).toEqual([{ kind: "fox", n: 2 }, { kind: "fox", n: 1, mark: "quick" }, { kind: "weasel", n: 1 }]);
  });

  it("is the same raid each time a wave is sent for in the sandbox", () => {
    for (const from of [LEVELS[9], ENDLESS]) {
      const g = newGame(sandboxLevel(from), 3);
      const waves = Array.from({ length: 12 }, (_, i) => (pickWave(g, i + 1), g.upcoming!));
      expect(marked(waves).length, from.name).toBeGreaterThan(0);
      waves.forEach((w, i) => (pickWave(g, i + 1), expect(g.upcoming).toEqual(w)));
    }
  });
});

describe("what a mark does", () => {
  it("padded: halves what is thrown, but not a quill, a blast or whatever comes after a boot", () => {
    const g = yard();
    const r = one(g, "padded", "fox", 2, 8);
    hurt(g, r, 40);
    expect(r.hp).toBe(160);
    hurt(g, r, 40, true);
    expect(r.hp).toBe(120);
    put(g, "duke", 2, 1);
    expect(run(g, 6, () => r.spent)).toBe(true);
    const { hp } = r;
    hurt(g, r, 10);
    expect(r.hp).toBe(hp - 10);
  });

  it("quick: half as fast again, until there is honey on it", () => {
    const walked = (mark: MarkId | undefined, slow: number) => {
      const g = yard();
      const r = raider(g, "fox", 2, 8, { mark, slow });
      run(g, 1);
      return 8 - r.x;
    };
    expect(walked("quick", 0)).toBeCloseTo(walked(undefined, 0) * 1.5, 5);
    expect(walked("quick", 999)).toBeCloseTo(walked(undefined, 999), 5);
  });

  it("stubborn: nothing slows it, shoves it or turns it, and mud still does", () => {
    const walk = (mark: MarkId | undefined, set: (g: Game) => void = () => {}) => {
      const g = yard(), r = raider(g, "badger", 2, 6, { mark, hp: 1e6 });
      set(g);
      run(g, 9);
      return { x: r.x, row: r.row };
    };
    const free = walk(undefined);
    expect(walk("stubborn")).toEqual(free);
    for (const birds of [["clover"], ["rusty"], ["dolly"]] as const) {
      const set = (g: Game) => void put(g, birds[0], birds[0] === "dolly" ? 3 : 2, { clover: 0, rusty: 2, dolly: 4 }[birds[0]]);
      expect(walk("stubborn", set), birds[0]).toEqual(free);
      expect(walk(undefined, set), birds[0]).not.toEqual(free);
    }
    const mud = walk("stubborn", (g) => g.mud.push([2, 5], [2, 4]));
    expect(mud.x).toBeGreaterThan(free.x);
    const g = newGame({ ...LEVELS[4], startCorn: 5000, lull: 99999, sky: 0 }, 1);
    placeTool(g, "fence", 2, 4);
    const r = one(g, "stubborn", "fox", 2, 5);
    wake(g, r, 3, 3);
    run(g, 6);
    expect([r.row, r.daze, r.push, r.turned]).toEqual([2, 0, 0, undefined]);
  });

  it("sneaky: goes over once, into the lane beside with less to throw", () => {
    const g = yard();
    put(g, "henrietta", 1, 1);
    const r = one(g, "sneaky", "fox", 2, 6);
    r.hp = 1e6;
    expect(sneaksTo(g, r)).toBe(3);
    // It goes by how things are when it gets there.
    put(g, "henrietta", 3, 1);
    put(g, "henrietta", 3, 0);
    expect(sneaksTo(g, r)).toBe(1);
    let turns = 0;
    ticks(g, 60 * 20, () => {
      turns += g.events.filter((e) => e.type === "sneak").length;
      return r.x < 2;
    });
    expect([r.row, turns, r.spent, sneaksTo(g, r)]).toEqual([1, 1, true, null]);
  });

  it("sneaky: never into the water, off the grass, or on top of anybody", () => {
    const wet = yard({ terrain: { pond: [1] } });
    expect(sneaksTo(wet, one(wet, "sneaky", "fox", 0))).toBeNull();
    expect(sneaksTo(wet, one(wet, "sneaky", "fox", 2))).toBe(3);
    const g = yard();
    put(g, "tom", 1, 5);
    const r = one(g, "sneaky", "fox", 0, 5.55);
    ticks(g, 5);
    expect(r.row).toBe(0);
    run(g, 6, () => r.row === 1);
    expect(r.row).toBe(1);
    expect(r.x).toBeLessThan(4.7);
  });

  it("rowdy: those near it take a third less, but not a boss, nor it, nor once it is dizzy", () => {
    const g = yard();
    const loud = one(g, "rowdy", "fox", 2, 6);
    g.marks = { met: ["rowdy"], down: 0 };
    const [near, far, boss] = [raider(g, "fox", 1, 7), raider(g, "fox", 4, 6), raider(g, "bruin", 2, 7)];
    const taken = (r: typeof near) => {
      const was = r.hp;
      hurt(g, r, 100);
      return was - r.hp;
    };
    expect([near, far, boss, loud].map(taken)).toEqual([65, 100, 100, 100]);
    loud.daze = 60;
    expect(taken(near)).toBe(100);
  });
});

describe("the bounty", () => {
  it("falls where it was seen off, once, as cobs to be picked up", () => {
    const g = yard();
    raider(g, "fox", 0, 4);
    const r = one(g, "quick", "fox", 2, 4);
    for (const o of g.raiders) o.hp = 0;
    step(g);
    expect(g.events.filter((e) => e.type === "bounty")).toHaveLength(1);
    expect(g.marks!.down).toBe(1);
    expect(g.drops.every((d) => !d.by && Math.abs(d.x - r.x) < 1)).toBe(true);
    const was = g.corn;
    for (const d of [...g.drops]) collect(g, d.id);
    expect(g.corn - was).toBe(bountyOf(g));
    expect(bountyOf(g)).toBeGreaterThanOrEqual(30);
    expect(bountyOf(g)).toBeLessThanOrEqual(60);
  });

  it("is there for whoever comes out of the plan", () => {
    const g = newGame({ ...LEVELS[7], startCorn: 0, sky: 0 }, 7919);
    const due = marked(g.plan)[0];
    for (const b of g.bales) b.state = "gone";
    while (!g.raiders.some((r) => r.mark) && g.wave <= due.wave) {
      for (const r of g.raiders) r.hp = 0;
      step(g);
    }
    expect(g.wave).toBe(due.wave);
    expect(g.marks!.met).toEqual([due.mark]);
  });
});

describe("two devices", () => {
  it("agree about every one of them", () => {
    const level = { ...pairLevel(LEVELS[9]), startCorn: 1500, lull: 4 };
    const hand = pickLoadout(FLOCK_ORDER, level, [], 4);
    const two = new Two(4, [newGame(level, 31), newGame(level, 31)], botIdeas([hand, hand]));
    two.run(240);
    expect(two.seats[0].g.marks!.met.length).toBeGreaterThan(0);
    two.expectSame();
  }, 60000);

  it("would notice if they did not", () => {
    const g = newGame(LEVELS[7], 1);
    const r = raider(g, "fox", 2, 5, { mark: "padded" });
    const was = fingerprint(g);
    r.spent = true;
    expect(fingerprint(g)).not.toBe(was);
    delete r.mark;
    expect(fingerprint(g)).not.toBe(was);
  });
});
