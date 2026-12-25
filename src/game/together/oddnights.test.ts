import { describe, expect, it } from "vitest";
import {
  HZ, LAMP, Lockstep, PAIR_NIGHTS, PAIR_SPECIALS, SIEGE, SPECIALS, THROWS, VS_ID, act, as, barPrice, beltStep, birdAt, botStep, calledBy, callEarly, fingerprint, lossAdvice, makePlan, moveIn,
  newGame, oilPrice, pairLevel, place, sitAs, step, undoLeft, versusById, wholeYard, type Act, type Cmd, type FlockId, type Game, type Who,
} from "../index";
import { Two, allWants, put, raider } from "../testkit";

// The nights off the road, for two.

const HANDS: [FlockId[], FlockId[]] = [["goldie", "henrietta", "pepper", "tom"], ["goldie", "pip", "rusty", "puddles"]];
const odd = (id: number) => pairLevel(PAIR_SPECIALS.find((l) => l.id === id)!);
const yard = (id: number, corn = 1000) => newGame({ ...odd(id), startCorn: corn }, 7);
const purses = (g: Game) => ([0, 1] as const).map((who) => as(g, who, () => g.corn));
const did = (g: Game) => g.team!.did;

describe("the nights off the road, for two", () => {
  it("are all of them, each with raids of its own size", () => {
    expect(PAIR_SPECIALS).toEqual(SPECIALS);
    for (const l of PAIR_SPECIALS) {
      const two = odd(l.id);
      expect(PAIR_NIGHTS).toContain(l);
      // One player has both ends to see to as it is: see bothends.test.ts.
      if (l.ends) continue;
      expect(two.to).toBeGreaterThan(l.to * 2);
      const size = (o: typeof l) => makePlan(o, 5).reduce((n, w) => n + w.spawns.length, 0);
      expect(size(two), l.name).toBeGreaterThan(size(l) * 1.5);
      if (l.gate) expect(two.gate!.size[1]).toBeGreaterThan(l.gate.size[1]);
      if (l.siege) expect([two.siege!.hp > l.siege.hp, two.siege!.dens]).toEqual([true, l.siege.dens]);
    }
  });

  it("come out the same on two devices, whatever there is to be done", () => {
    for (const { id } of PAIR_SPECIALS) {
      const t = new Two(9, [newGame(odd(id), 11), newGame(odd(id), 11)], (g, who, now) => (now % 20 ? [] : allWants(g, HANDS[who], who && now % 1200 === 0 ? { gate: "bar" } : {})));
      t.run(75);
      expect(t.seats[0].g.tally.placed, String(id)).toBeGreaterThan(8);
      t.expectSame();
    }
  }, 60000);
});

describe("two stand-in players", () => {
  const hold = (id: number, seed: number, idle = false) => {
    const g = newGame(odd(id), seed);
    while (g.status === "playing" && g.tick < 20 * 60 * HZ) {
      if (!idle) for (const who of [0, 1] as const) as(g, who, () => botStep(g, HANDS[who], { early: false }));
      step(g);
    }
    return g;
  };
  // One with belts, one with something to see to, one with a gate, and one with dens.
  for (const id of [101, 106, 108, 110]) it(`can hold ${id}, and nobody at all cannot`, () => {
    expect([1, 2, 3].some((s) => hold(id, s * 101).status === "won")).toBe(true);
    expect(hold(id, 101, true).status).toBe("lost");
  }, 30000);
});

describe("market day for two", () => {
  const belts = (secs: number) => {
    const g = yard(101, 0);
    for (let i = 0; i < secs * HZ; i++) beltStep(g);
    return g;
  };
  const cards = (g: Game, who: Who) => as(g, who, () => g.belt!.map((c) => c.id));

  it("has a belt each, with as many cards on both", () => {
    const g = belts(20);
    expect(cards(g, 0).length).toBeGreaterThan(2);
    expect(cards(g, 0).length).toBe(cards(g, 1).length);
    expect(cards(g, 0).filter((id) => cards(g, 1).includes(id))).toEqual([]);
    // It is told whose a card is, so that the other does not hear it.
    const one = yard(101, 0);
    beltStep(one);
    expect(one.events.map((e) => e.type === "deal" && e.who)).toEqual([0, 1]);
  });

  it("lets neither play a card off the other's, and puts one taken back where it came from", () => {
    const g = belts(20);
    const [mine, theirs] = [cards(g, 0), cards(g, 1)];
    expect(act(g, { k: "card", id: theirs[0], row: 2, col: 2 }, 0)).toBe(false);
    expect(act(g, { k: "card", id: theirs[0], row: 2, col: 2 }, 1)).toBe(true);
    expect([birdAt(g, 2, 2)!.by, cards(g, 0), cards(g, 1)]).toEqual([1, mine, theirs.slice(1)]);
    expect([as(g, 0, () => undoLeft(g)), as(g, 1, () => undoLeft(g)) > 0]).toEqual([0, true]);
    expect(act(g, { k: "undo" }, 1)).toBe(true);
    expect([cards(g, 0), cards(g, 1)]).toEqual([mine, theirs]);
    // The same square at once: the second keeps the card.
    expect([act(g, { k: "card", id: mine[0], row: 1, col: 1 }, 0), act(g, { k: "card", id: theirs[0], row: 1, col: 1 }, 1)]).toEqual([true, false]);
    expect(cards(g, 1)).toEqual(theirs);
    expect(calledBy(g)).toEqual([1, 0]);
  });

  it("gives both a card when either sends for a wave", () => {
    const g = belts(20);
    const was = [cards(g, 0).length, cards(g, 1).length];
    g.waveClock = 1;
    expect(as(g, 1, () => callEarly(g))).toBe(0);
    beltStep(g);
    expect([cards(g, 0).length, cards(g, 1).length]).toEqual(was.map((n) => n + 1));
  });

  it("goes across whole, to a seat at either end, and counts towards whether two yards are the same", () => {
    const g = belts(20);
    sitAs(g, 1);
    const there = newGame(odd(101), 7);
    expect(moveIn(there, JSON.parse(JSON.stringify(wholeYard(g))), 0)).toBe(true);
    expect([cards(there, 0), cards(there, 1)]).toEqual([cards(g, 0), cards(g, 1)]);
    expect(fingerprint(there)).toBe(fingerprint(g));
    as(there, 1, () => there.belt!.pop());
    expect(fingerprint(there)).not.toBe(fingerprint(g));
  });
});

describe("what there is to be done, by either of two", () => {
  it("comes out of the purse of whoever did it, and is put down to them", () => {
    const g = yard(106);
    const lamp = () => g.aim as Extract<Game["aim"], { kind: "lantern" }>;
    lamp().oil = 30;
    const price = oilPrice(lamp());
    expect(act(g, { k: "oil" }, 1)).toBe(true);
    expect(purses(g)).toEqual([1000, 1000 - price]);
    expect(did(g)).toEqual({ oil: [0, 1] });
    const h = yard(108), bar = barPrice(h);
    h.wave = 1;
    expect([act(h, { k: "bar" }, 0), act(h, { k: "bar" }, 1)]).toEqual([true, false]);
    expect([purses(h), did(h)]).toEqual([[1000 - bar, 1000], { bar: [1, 0] }]);
  });

  it("is not done twice over when both press at once", () => {
    const g = yard(106);
    const a = g.aim as Extract<Game["aim"], { kind: "lantern" }>;
    a.oil = 20;
    expect([act(g, { k: "oil" }, 0), act(g, { k: "oil" }, 1), a.cans]).toEqual([true, false, 1]);
    // It is only at once that it is refused, and only from the other.
    expect(act(g, { k: "oil" }, 0)).toBe(true);
    a.oil = 20;
    g.tick += 2 * HZ;
    expect(act(g, { k: "oil" }, 1)).toBe(true);
    expect(LAMP.col).toBe(4);

    const s = yard(110);
    const b = put(s, "henrietta", 0, 2);
    const go: Act = { k: "sally", id: b.id, home: false };
    expect([act(s, go, 0), act(s, go, 1)]).toEqual([true, false]);
    expect([s.siege!.out[0].doing, did(s)]).toEqual(["out", { sally: [1, 0] }]);
    // Calling her back is either's to do, and is no trip of its own.
    expect(act(s, { ...go, home: true }, 1)).toBe(true);
    expect([s.siege!.out[0].doing, did(s)]).toEqual(["home", { sally: [1, 0] }]);
  });

  it("takes a signpost, a basket and a barrow from either", () => {
    const c = yard(105);
    expect([act(c, { k: "post", row: 0 }, 0), act(c, { k: "post", row: 4 }, 1), act(c, { k: "post", row: 4 }, 0)]).toEqual([true, true, false]);
    expect([c.aim!.kind === "chicks" && c.aim!.post, did(c)]).toEqual([4, { post: [1, 1] }]);
    const b = yard(107);
    Object.assign(b.aim!, { come: 1, at: { row: 2, x: 3, held: false, lain: 0 } });
    expect([act(b, { k: "basket" }, 1), act(b, { k: "basket" }, 0), did(b)]).toEqual([true, false, { basket: [0, 1] }]);
    const w = yard(103);
    expect([act(w, { k: "wheel", row: 0 }, 1), act(w, { k: "wheel", row: 0 }, 0), did(w)]).toEqual([true, false, { wheel: [0, 1] }]);
  });

  it("has four out at the dens where one player has three, and pays back whoever bought her if there is no room to come home", () => {
    const g = yard(110);
    const ids = [[0, 1], [0, 2], [1, 1], [1, 2], [3, 1]].map(([row, col]) => put(g, "henrietta", row, col).id);
    expect(ids.map((id, i) => act(g, { k: "sally", id }, (i % 2) as Who))).toEqual([true, true, true, true, false]);
    expect(SIEGE.most).toBe(3);
    const h = yard(110, 5000);
    as(h, 1, () => put(h, "henrietta", 0, 2));
    act(h, { k: "sally", id: birdAt(h, 0, 2)!.id }, 0);
    for (let col = 0; col < 9; col++) if (!birdAt(h, 0, col)) put(h, "tom", 0, col);
    h.recharge.tom = 0;
    const [host, guest] = purses(h);
    h.siege!.out[0].doing = "home";
    while (h.siege!.out.length) step(h);
    expect(purses(h)[0]).toBe(host);
    expect(purses(h)[1]).toBeGreaterThan(guest);
  });

  it("has the advice for losing it say that it was left to the other", () => {
    const g = yard(106);
    Object.assign(g.aim!, { failed: true, cans: 1 });
    expect(lossAdvice(g, HANDS[0])).toContain("which of you");
    const alone = newGame(SPECIALS.find((l) => l.id === 106)!, 7);
    Object.assign(alone.aim!, { failed: true, cans: 1 });
    expect(lossAdvice(alone, HANDS[0])).not.toContain("of you");
  });
});

describe("what comes over the line", () => {
  it("is thrown away if it is not in one piece", () => {
    const g = newGame(odd(101), 3);
    const l = new Lockstep(g, 0, 5, () => {});
    const junk = [{ k: "card", row: 1, col: 1 }, { k: "card", id: "x", row: 1, col: 1 }, { k: "sally", id: 1, home: "yes" }, { k: "sally" }, { k: "post" }, { k: "trot", row: 1, col: 1, toRow: 2 }];
    const fine: Cmd[] = [{ k: "card", id: 1, row: 1, col: 1 }, { k: "sally", id: 1 }, { k: "sally", id: 1, home: true }, { k: "oil" }, { k: "bar" }, { k: "basket" }];
    l.receive({ k: "t", s: 5, n: 2, a: [...junk, ...fine] as Cmd[] });
    expect((l as unknown as { sent: [unknown, Map<number, Cmd[]>] }).sent[1].get(2)).toEqual(fine);
  });

  it("does none of it on a versus night", () => {
    const g = newGame(versusById(VS_ID + 1)!, 3);
    raider(g, "fox", 2, 5);
    expect(place(g, "henrietta", 2, 1) && !!THROWS.henrietta).toBe(true);
    const acts: Act[] = [{ k: "card", id: 1, row: 1, col: 1 }, { k: "oil" }, { k: "bar" }, { k: "basket" }, { k: "post", row: 1 }, { k: "sally", id: 1 }, { k: "wheel", row: 1 }];
    for (const who of [0, 1] as const) expect(acts.map((a) => act(g, a, who))).toEqual(acts.map(() => false));
  });
});
