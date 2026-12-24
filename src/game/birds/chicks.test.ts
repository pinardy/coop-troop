import { describe, expect, it } from "vitest";
import {
  CHICKS_MOST, CHICK_GROWN, CHICK_NAMES, FLOCK, FLOCK_ORDER, HATCH_AFTER, HZ, LEVELS, NEST_AFTER, OFFERS, POWERS, RUSH, TRAITS, botStep, bred,
  bringChicks, canNest, chicksOut, costOf, firstPower, dailyLevel, giveAway, hpOf, lay, longNight, modsFor, nestAfter, nestNews, newGame, nightWork,
  packNest, pairLevel, pickLoadout, promote, promotePrice, readChicks, readNest, rechargeOf, sandboxLevel, shoo, step, suits, takeAlong, takesTraits,
  undo, versusLevel, whyNotLay, type Chick, type Chicks, type FlockId, type Memories, type Nest, type NightWork, type TraitId, type Traits,
} from "../index";
import { QUIET, playOut, put, run } from "../testkit";
import { drawnAt } from "../../render/figures/chicks";

const night = { ...QUIET, id: LEVELS[7].id };
const NONE: Nest = { egg: null, chicks: [] };
const known = (of: Partial<Record<FlockId, TraitId | undefined>>, nights = NEST_AFTER): Memories => Object.fromEntries(Object.entries(of).map(([k, trait]) => [k, { nights, did: 0, best: 0, trait }]));
const held = (...kinds: FlockId[]): NightWork => ({ at: 8, did: Object.fromEntries(kinds.map((k) => [k, 0])) });
const chick = (kind: FlockId, over: Partial<Chick> = {}): Chick => ({ kind, traits: [OFFERS[kind][0], OFFERS[kind][1]], name: FLOCK_ORDER.indexOf(kind), age: 0, along: true, ...over });
const young = (size: number, ...kinds: FlockId[]): Chicks => chicksOut(kinds.map((k) => chick(k, { age: size })));

describe("what comes of two of them", () => {
  it("has a trait from each, or another of her own kind's where the second would be the same or no use", () => {
    expect(bred("henrietta", "steady", "early")).toEqual({ traits: ["steady", "company"], instead: "useless" });
    expect(bred("tom", "early", "steady")).toEqual({ traits: ["early", "steady"], instead: "" });
    expect(bred("goldie", "steady", "steady")).toEqual({ traits: ["steady", "company"], instead: "same" });
    expect(bred("pepper", "early", "keen")).toEqual({ traits: ["early", "pockets"], instead: "useless" });
  });

  it("is always two different ones that do something for her", () => {
    for (const kind of FLOCK_ORDER) for (const own of OFFERS[kind]) for (const other of Object.keys(TRAITS) as TraitId[]) {
      const { traits } = bred(kind, own, other);
      expect(traits[0]).toBe(own);
      expect(traits[1]).not.toBe(own);
      expect(suits(kind, traits[1]), `${kind} ${traits[1]}`).toBe(true);
      if (traits[1] === "keen") expect(POWERS[kind], kind).toBeDefined();
      if (FLOCK[kind].breed === "rooster") expect(TRAITS[traits[1]].line(kind, false)).not.toMatch(/\b(she|her)\b/i);
    }
  });

  it("takes two who each have a trait and have been through ten nights", () => {
    const memory = { ...known({ goldie: "steady", tom: "early", pip: undefined }), ...known({ dot: "sport" }, NEST_AFTER - 1) };
    expect((["goldie", "tom", "pip", "dot", "duke"] as const).map((k) => canNest(memory, k))).toEqual([true, true, false, false, false]);
    expect(whyNotLay(NONE, memory, "goldie", "tom")).toBe("");
    expect(whyNotLay(NONE, memory, "goldie", "goldie")).toBe("same");
    expect(whyNotLay(NONE, memory, "goldie", "dot")).toBe("young");
    expect(lay(NONE, memory, "goldie", "dot")).toBe(NONE);
    expect(lay(NONE, memory, "tom", "goldie").egg).toEqual({ kind: "tom", other: "goldie", traits: ["early", "steady"], warm: 0 });
  });

  it("is one of a kind and four at most, until one is let go", () => {
    const memory = known(Object.fromEntries(FLOCK_ORDER.map((k) => [k, OFFERS[k][0]])));
    const one: Nest = { egg: null, chicks: [chick("goldie")] };
    expect(whyNotLay(one, memory, "goldie", "tom")).toBe("kind");
    expect(whyNotLay(one, memory, "tom", "goldie")).toBe("");
    const full: Nest = { egg: null, chicks: FLOCK_ORDER.slice(0, CHICKS_MOST).map((k) => chick(k)) };
    expect(whyNotLay(full, memory, "dolly", "flo")).toBe("full");
    expect(whyNotLay(giveAway(full, "tom"), memory, "dolly", "flo")).toBe("");
  });
});

describe("the egg and the chicks between nights", () => {
  const memory = known({ goldie: "company", tom: "early" });
  const laid = lay(NONE, memory, "goldie", "tom");

  it("is warmed by nights held with both, and hatches after three", () => {
    let nest = laid;
    for (const work of [undefined, held(), held("goldie"), held("tom", "pip")]) expect(nestAfter(nest, work, memory).egg).toEqual(laid.egg);
    for (let n = 1; n < HATCH_AFTER; n++) {
      nest = nestAfter(nest, held("goldie", "tom", "pip"), memory);
      expect(nest).toEqual({ egg: { ...laid.egg, warm: n }, chicks: [] });
    }
    const was = nest;
    nest = nestAfter(nest, held("goldie", "tom"), memory);
    expect(nest.egg).toBeNull();
    expect(nest.chicks).toEqual([{ kind: "goldie", traits: laid.egg!.traits, name: expect.any(Number), age: 0, along: true }]);
    expect(CHICK_NAMES[nest.chicks[0].name]).toBeTruthy();
    expect(nestNews(was, nest)).toEqual(nest.chicks);
    expect(nestAfter(was, held("goldie", "tom"), memory)).toEqual(nest);
  });

  it("starts again for another pair, with the traits they have by then", () => {
    const warm = nestAfter(laid, held("goldie", "tom"), memory);
    expect(lay(warm, known({ goldie: "keen", tom: "early" }), "tom", "goldie").egg).toEqual({ kind: "tom", other: "goldie", traits: ["early", "keen"], warm: 0 });
    // One that is there already keeps what was promised.
    expect(nestAfter(warm, held("goldie", "tom"), known({ goldie: "keen", tom: "keen" })).egg!.traits).toEqual(laid.egg!.traits);
  });

  it("grows a chick by the nights she was called out in, and tells of it once", () => {
    let nest: Nest = { egg: null, chicks: [chick("goldie"), chick("pip")] };
    const work = { ...held("goldie", "pip"), chicks: ["goldie" as const] };
    const news = [];
    for (let n = 0; n < CHICK_GROWN + 2; n++) {
      const next = nestAfter(nest, work, memory);
      news.push(nestNews(nest, next).map((c) => c.kind));
      nest = next;
    }
    expect(nest.chicks.map((c) => c.age)).toEqual([CHICK_GROWN, 0]);
    expect(news).toEqual([[], [], [], ["goldie"], [], []]);
  });

  it("never gives two of them one name", () => {
    for (let nights = 10; nights < 60; nights++) {
      const m = known({ goldie: "company", tom: "early" }, nights);
      const ready: Nest = { egg: { ...laid.egg!, warm: HATCH_AFTER - 1 }, chicks: [] };
      const first = nestAfter(ready, held("goldie", "tom"), m).chicks[0].name;
      const names = nestAfter({ ...ready, chicks: [chick("pip", { name: first })] }, held("goldie", "tom"), m).chicks.map((c) => c.name);
      expect(new Set(names).size).toBe(2);
    }
    expect(new Set(CHICK_NAMES).size).toBe(CHICK_NAMES.length);
    expect(CHICK_NAMES.length).toBeLessThanOrEqual(48);
    for (const k of FLOCK_ORDER) expect(CHICK_NAMES).not.toContain(FLOCK[k].name);
  });
});

describe("a chick in a yard", () => {
  it("costs and weighs six tenths of a grown one to begin with, and all of it by the end", () => {
    const grown = newGame(night, 1);
    for (const k of FLOCK_ORDER) {
      const at = Array.from({ length: CHICK_GROWN + 1 }, (_, size) => newGame(night, 1, { chicks: young(size, k) }));
      const plain = at.map((g) => { g.traits = {}; g.chicks[k]!.traits = ["sport", "sport"]; return g; });
      expect(costOf(plain[0], k)).toBe(Math.round((FLOCK[k].cost * 0.6) / 5) * 5);
      expect(hpOf(plain[0], k)).toBe(Math.round(FLOCK[k].hp * 0.6));
      expect(modsFor(plain[CHICK_GROWN], k)).toEqual(modsFor(grown, k));
      expect(firstPower(k, plain[CHICK_GROWN])).toBe(firstPower(k, grown));
      for (let n = 1; n <= CHICK_GROWN; n++) {
        expect(costOf(plain[n], k)).toBeGreaterThanOrEqual(costOf(plain[n - 1], k));
        expect(hpOf(plain[n], k)).toBeGreaterThan(hpOf(plain[n - 1], k));
        const [now, was] = [modsFor(plain[n], k), modsFor(plain[n - 1], k)];
        expect(now.dmg / now.pace).toBeGreaterThan(was.dmg / was.pace);
        expect(now.dmg / now.pace).toBeLessThanOrEqual(1);
        expect(rechargeOf(plain[n], k)).toBe(rechargeOf(grown, k));
        expect(drawnAt(k, n).size).toBeGreaterThan(drawnAt(k, n - 1).size);
      }
      expect(drawnAt(k, CHICK_GROWN)).toBe(FLOCK[k]);
    }
  });

  it("has both her traits, small as they come, in place of the grown one's", () => {
    const g = newGame(night, 1, { traits: { goldie: { id: "steady", grown: true }, tom: { id: "keen", grown: true } }, chicks: { tom: { name: 0, size: CHICK_GROWN, traits: ["early", "steady"] } } });
    expect(g.traits).toEqual({ goldie: { id: "steady", grown: true }, tom: { id: "early", grown: false } });
    expect(hpOf(g, "tom")).toBe(Math.round(FLOCK.tom.hp * 1.15));
    expect(firstPower("tom", g)).toBe(firstPower("tom"));
    put(g, "tom", 0, 3);
    expect(g.recharge.tom).toBeCloseTo((FLOCK.tom.recharge * HZ) / 2);
  });

  it("is paid for, taken back, sent home and promoted at her own price", () => {
    const g = newGame(night, 1, { chicks: young(0, "goldie", "duke") });
    const corn = g.corn;
    put(g, "goldie", 0, 0);
    expect(corn - g.corn).toBe(30);
    expect(undo(g)).toBe(true);
    expect(g.corn).toBe(corn);
    const b = put(g, "duke", 1, 1);
    expect(corn - g.corn).toBe(180);
    expect([b.hp, b.maxHp]).toEqual([hpOf(g, "duke"), hpOf(g, "duke")]);
    expect(promotePrice(g, b)).toBe(360);
    run(g, 5);
    expect(promote(g, 1, 1, 1)).toBe(true);
    expect(b.maxHp).toBeLessThan(FLOCK.duke.hp * 1.5);
    const c = put(g, "goldie", 2, 2);
    run(g, 5);
    const before = g.corn;
    expect(shoo(g, c.row, c.col)).toBeTruthy();
    expect(g.corn - before).toBe(15);
  });

  it("scratches up less corn while she is small", () => {
    const made = (size: number | null) => {
      const g = newGame(night, 1, size === null ? {} : { chicks: young(size, "goldie") });
      put(g, "goldie", 2, 0);
      const seen = new Set<number>();
      run(g, 600, () => void g.drops.forEach((c) => seen.add(c.id)));
      return seen.size;
    };
    const [small, half, grown] = [made(0), made(2), made(CHICK_GROWN)];
    expect(small).toBeLessThan(half);
    expect(half).toBeLessThan(grown);
    expect(grown).toBe(made(null));
  });

  it("goes only where traits count", () => {
    const chicks = young(1, "goldie", "pip");
    for (const level of [LEVELS[7], longNight(3), sandboxLevel(LEVELS[3])]) {
      expect(takesTraits(level)).toBe(true);
      expect(newGame(level, 1, { chicks }).chicks).toEqual(chicks);
    }
    for (const level of [RUSH, dailyLevel("2026-08-01"), pairLevel(LEVELS[7]), versusLevel(0), { ...LEVELS[7], own: true }]) {
      const g = newGame(level, 1, { chicks });
      expect([g.chicks, g.traits]).toEqual([{}, {}]);
      expect(costOf(g, "goldie")).toBe(costOf(newGame(level, 1), "goldie"));
    }
  });

  it("leaves a yard without one exactly as it was", () => {
    const level = LEVELS[7], cards = pickLoadout(FLOCK_ORDER, level);
    const traits: Traits = { goldie: { id: "company", grown: true } };
    const played = (chicks?: Chicks) => {
      const g = newGame(level, 77, { traits, chicks });
      for (let i = 0; i < 90 * HZ; i++) {
        botStep(g, cards, { promote: true });
        step(g);
      }
      return g;
    };
    const { chicks, ...without } = played();
    expect(chicks).toEqual({});
    expect(played({})).toEqual({ ...without, chicks });
    // One of a kind that is never called out changes nothing for the others, either.
    const { chicks: _, ...with1 } = played(young(0, "dolly"));
    expect({ ...with1, traits }).toEqual({ ...without, traits });
  });

  it("can be chosen until the night begins, and whoever is in the wheelbarrow is her then", () => {
    const level = LEVELS.concat()[0];
    const g = newGame({ ...night, rider: "goldie", terrain: { barrow: 0 } } as typeof level, 1, {});
    bringChicks(g, { goldie: { id: "steady", grown: true } }, young(0, "goldie"));
    expect(g.chicks.goldie?.size).toBe(0);
    for (const b of g.birds) expect(b.maxHp).toBe(hpOf(g, b.kind));
    bringChicks(g, { goldie: { id: "steady", grown: true } }, {});
    expect(g.chicks).toEqual({});
    expect(g.traits).toEqual({ goldie: { id: "steady", grown: true } });
    for (const b of g.birds) expect(b.maxHp).toBe(hpOf(g, b.kind));
  });

  it("is told of at the end, and her work goes down to her kind", () => {
    const g = newGame(night, 1, { chicks: young(2, "goldie", "pip") });
    put(g, "goldie", 0, 0);
    put(g, "tom", 0, 3);
    g.status = "won";
    expect(nightWork(g)).toMatchObject({ did: { goldie: 0, tom: 0 }, chicks: ["goldie"] });
    expect(Object.keys(nightWork(g)!.did)).not.toContain("pip");
  });

  it("can hold a night", () => {
    const level = LEVELS[1], cards = pickLoadout(FLOCK_ORDER, level);
    expect(playOut(newGame(level, 5, { chicks: young(0, "goldie") }), (g) => botStep(g, cards, { promote: true, powers: true })).status).toBe("won");
  });
});

describe("keeping it", () => {
  it("reads back whatever it writes, in three letters for the egg and three for each chick", () => {
    expect(packNest(NONE)).toBe("");
    expect(readNest("")).toEqual(NONE);
    for (const kind of FLOCK_ORDER) for (const own of OFFERS[kind]) for (const other of Object.keys(TRAITS) as TraitId[]) {
      const { traits } = bred(kind, own, other);
      const mate = kind === "goldie" ? "dolly" : "goldie";
      const egg: Nest = { egg: { kind, other: mate, traits, warm: 2 }, chicks: [] };
      expect(readNest(packNest(egg))).toEqual(egg);
      const hatched: Nest = { egg: null, chicks: [chick(kind, { traits, name: CHICK_NAMES.length - 1, age: 3, along: false })] };
      expect(readNest(packNest(hatched))).toEqual(hatched);
      expect(readNest(JSON.parse(JSON.stringify(hatched)))).toEqual(hatched);
    }
    const full: Nest = { egg: null, chicks: FLOCK_ORDER.slice(-4).map((k) => chick(k, { age: 4 })) };
    expect(packNest(full)).toHaveLength(15);
    expect(readNest(packNest(full))).toEqual(full);
  });

  it("makes nothing of what is not one, and drops a bad chick alone", () => {
    for (const x of [null, 7, [], "A", "é".repeat(30), "_".repeat(300), { egg: 5, chicks: 5 }, { egg: { kind: "yeti" }, chicks: [null, 3, {}] }]) {
      const read = readNest(x);
      expect(readNest(packNest(read))).toEqual(read);
      expect(read.chicks.length).toBeLessThanOrEqual(CHICKS_MOST);
    }
    const good = chick("tom");
    const bad = [
      { ...chick("pip"), traits: ["steady", "steady"] }, { ...chick("pip"), traits: ["pockets", "steady"] },
      { ...chick("goldie"), traits: ["steady", "early"] }, { ...chick("pip"), age: 5 }, { ...chick("pip"), age: 1.5 }, { ...chick("pip"), name: 99 },
      chick("tom", { name: 9 }),
    ];
    expect(readNest({ egg: null, chicks: [good, ...bad] }).chicks).toEqual([good]);
    // An egg that would hatch into a kind there is one of, or with no room for it.
    expect(readNest({ egg: { kind: "tom", other: "pip", traits: ["early", "keen"], warm: 1 }, chicks: [good] }).egg).toBeNull();
    expect(readNest({ egg: { kind: "tom", other: "pip", traits: ["early", "keen"], warm: 3 }, chicks: [] }).egg).toBeNull();
    expect(readChicks({ goldie: { name: 1, size: 9, traits: ["steady", "keen"] }, tom: null, yeti: {} })).toEqual({});
  });

  it("remembers who stays at home", () => {
    const nest = takeAlong({ egg: null, chicks: [chick("tom"), chick("pip")] }, "tom", false);
    expect(Object.keys(chicksOut(nest.chicks))).toEqual(["pip"]);
  });
});
