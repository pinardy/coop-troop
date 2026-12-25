import { describe, expect, it } from "vitest";
import {
  BELL_REST, DUO_NIGHTS, HZ, PAIR_NIGHTS, PASS_REST, ROAD, SPECIALS, act, as, birdAt, fingerprint, leansOn, levelById, mayAt, moveIn, newGame,
  ownerOf, pairLevel, passIn, sideA, sitAs, step, undoLeft, versusLevel, vsMay, whyNot, whyNotPass, whyNotPull, wholeYard, Lockstep,
  type Act, type Cmd, type FlockId, type Game, type Level, type Who,
} from "../index";
import { Two, raider, run } from "../testkit";
import { duoBot, type Neighbourly } from "./duobot";

// The nights made for two: whose side is whose, what goes over the fence, and the bell.

const HANDS: [FlockId[], FlockId[]] = [["goldie", "henrietta", "pip", "pepper"], ["goldie", "henrietta", "pip", "tom"]];
/** One of them with nobody coming, and corn enough. */
const quiet = (id: number, over: Partial<Level> = {}, seed = 1): Game => {
  const g = newGame({ ...pairLevel(levelById(id)), lull: 99999, sky: 0, startCorn: 3000, ...over }, seed);
  return g;
};
const put = (g: Game, who: Who, bird: FlockId, row: number, col: number) => {
  as(g, who, () => (g.recharge[bird] = 0));
  return act(g, { k: "place", bird, row, col }, who);
};

describe("a night made for two", () => {
  it("is on the list for two and on no other, and is as big as it says", () => {
    for (const l of DUO_NIGHTS) {
      expect(PAIR_NIGHTS).toContain(l);
      expect([...ROAD, ...SPECIALS].some((o) => o.id === l.id)).toBe(false);
      expect([pairLevel(l).from, pairLevel(l).to]).toEqual([l.from, l.to]);
      expect(l.duo!.yard.map((r) => r.length)).toEqual([9, 9, 9, 9, 9]);
    }
  });

  it("gives each player their own side, and both of them what is between", () => {
    const g = quiet(114);
    expect([ownerOf(g, 0, 3), ownerOf(g, 2, 3), ownerOf(g, 4, 3)]).toEqual([0, null, 1]);
    expect([0, 2, 4].map((row) => mayAt(g, row, 3, 1))).toEqual([false, true, true]);
    // On any other night every square is anybody's.
    const plain = newGame(pairLevel(levelById(9)), 1);
    expect([0, 1].map((who) => mayAt(plain, 0, 0, who as Who))).toEqual([true, true]);
  });

  it("lets nobody place, shoo, promote or pick up on the other side, whatever their device says", () => {
    const g = quiet(114);
    expect(put(g, 0, "henrietta", 4, 1)).toBe(false);
    expect(as(g, 0, () => whyNot(g, "henrietta", 4, 1))).toBe("fence");
    expect(put(g, 1, "henrietta", 4, 1)).toBe(true);
    run(g, 2);
    g.drops.push({ ...g.drops[0], id: 900, x: 3.5, y: 4.5, restY: 4.5, landed: true, value: 25, vy: 0, life: 9999 } as Game["drops"][number]);
    for (const a of [{ k: "shoo", row: 4, col: 1 }, { k: "promote", row: 4, col: 1, rank: 1 }, { k: "corn", x: 3.5, y: 4.5, r: 0.5 }] as Act[]) {
      const [corn, n] = [g.corn, g.birds.length];
      act(g, a, 0);
      expect([a.k, g.corn, g.birds.length, g.birds[0].rank, g.drops.length]).toEqual([a.k, corn, n, 0, 1]);
    }
    const [mine, theirs] = [g.corn, g.mate!.corn];
    expect(act(g, { k: "corn", x: 3.5, y: 4.5, r: 0.5 }, 1)).toBeTruthy();
    // It is theirs alone, and not both of theirs as it is on other nights.
    expect([g.corn, g.mate!.corn]).toEqual([mine, theirs + 25]);
    expect(act(g, { k: "promote", row: 4, col: 1, rank: 1 }, 1)).toBe(true);
    expect(act(g, { k: "shoo", row: 4, col: 1 }, 1)).toBe(true);
  });

  it("grows corn on one side only where it says so, and takes no Goldie on the other", () => {
    const g = quiet(115, { sky: 2 });
    const rich = sideA(g), poor: Who = rich ? 0 : 1;
    expect(put(g, poor, "goldie", 1, 6)).toBe(false);
    expect(as(g, poor, () => whyNot(g, "goldie", 1, 6))).toBe("barren");
    expect(put(g, rich, "goldie", 1, 1)).toBe(true);
    run(g, 40);
    expect(g.drops.length).toBeGreaterThan(2);
    for (const d of g.drops) expect(ownerOf(g, 0, Math.floor(d.x))).toBe(rich);
    // Which of them has it goes by the night.
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => sideA(quiet(115, {}, s)))).size).toBe(2);
  });

  it("sends its raids at one side for three waves and then the other, and says which", () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = newGame(pairLevel(levelById(114)), seed);
      const sides = g.plan.map((_, i) => leansOn(g, i + 1));
      expect(sides.slice(0, 3)).toEqual([sides[0], sides[0], sides[0]]);
      expect(sides[3]).toBe(sides[0] ? 0 : 1);
      g.plan.forEach((w, i) => w.spawns.forEach((s) => expect([null, sides[i]]).toContain(ownerOf(g, s.row, 8))));
      // It is settled at the start, and not worked out again from wherever the dice have got to.
      run(g, 5);
      expect(g.plan.map((_, i) => leansOn(g, i + 1))).toEqual(sides);
    }
    expect(leansOn(quiet(116), 1)).toBe(null);
  });

  it("drops corn on the side that they leave alone", () => {
    const g = quiet(114, { sky: 1 });
    g.wave = 1;
    run(g, 12);
    expect(g.drops.length).toBeGreaterThan(4);
    for (const d of g.drops) expect(ownerOf(g, Math.floor(d.restY), 0)).toBe(leansOn(g, 1) ? 0 : 1);
  });
});

describe("handing a chicken over the fence", () => {
  const ready = () => {
    const g = quiet(114);
    put(g, 0, "henrietta", 1, 2);
    const b = birdAt(g, 1, 2)!;
    b.hp = 5;
    return { g, b };
  };

  it("makes her theirs, mended, on the square she was sent to, and wants a rest after", () => {
    const { g, b } = ready();
    expect(act(g, { k: "pass", row: 1, col: 2, toRow: 4, toCol: 5 }, 0)).toBe(true);
    expect(birdAt(g, 1, 2)).toBeFalsy();
    run(g, 3);
    expect(birdAt(g, 4, 5)).toBe(b);
    expect([b.by, b.hp, b.rally > 0]).toEqual([1, b.maxHp, true]);
    // Theirs to look after now, and no longer the first one's.
    expect(act(g, { k: "shoo", row: 4, col: 5 }, 0)).toBe(false);
    put(g, 0, "pip", 1, 3);
    expect(act(g, { k: "pass", row: 1, col: 3, toRow: 4, toCol: 6 }, 0)).toBe(false);
    run(g, PASS_REST);
    expect(passIn(g, 0)).toBe(0);
    expect(act(g, { k: "pass", row: 1, col: 3, toRow: 4, toCol: 6 }, 0)).toBe(true);
    expect(g.duo!.passed).toBe(2);
  });

  it("cannot be undone, by calling her back or by anything before it", () => {
    const { g } = ready();
    expect(undoLeft(g)).toBeTruthy();
    act(g, { k: "pass", row: 1, col: 2, toRow: 4, toCol: 5 }, 0);
    const corn = g.corn;
    expect(undoLeft(g)).toBeFalsy();
    act(g, { k: "undo" } as Act, 0);
    run(g, 3);
    expect([g.corn, !!birdAt(g, 4, 5)]).toEqual([corn, true]);
  });

  it("is refused when she is too far off, is not one's own, or has nowhere to go", () => {
    const { g } = ready();
    put(g, 0, "henrietta", 0, 2);
    put(g, 1, "tom", 4, 5);
    as(g, 0, () => {
      expect(whyNotPass(g, birdAt(g, 0, 2)!)).toBe("far");
      expect(whyNotPass(g, birdAt(g, 4, 5)!)).toBe("theirs");
    });
    const no: [Who, number, number, number, number][] = [
      [0, 0, 2, 4, 4], [0, 4, 5, 1, 5], [1, 1, 2, 4, 4], [0, 1, 2, 4, 5], [0, 1, 2, 2, 5], [0, 1, 2, 0, 5], [0, 1, 2, 4, 9], [0, 1, 2, 4.5, 3], [0, 3, 3, 4, 3],
    ];
    for (const [who, row, col, toRow, toCol] of no) expect(act(g, { k: "pass", row, col, toRow, toCol }, who)).toBe(false);
    // Nor on a night that has no fence.
    const plain = newGame({ ...pairLevel(levelById(9)), startCorn: 900 }, 1);
    put(plain, 0, "henrietta", 1, 2);
    expect(act(plain, { k: "pass", row: 1, col: 2, toRow: 4, toCol: 5 }, 0)).toBe(false);
  });
});

describe("the bell", () => {
  it("rings when both ropes are pulled within a moment of each other, and then rests", () => {
    const g = quiet(116);
    const r = raider(g, "fox", 1, 5);
    expect(act(g, { k: "pull" }, 0)).toBe(true);
    expect(act(g, { k: "pull" }, 0)).toBe(false);
    expect(g.duo!.bell!.rung).toBe(0);
    run(g, 1);
    const was = r.x;
    expect(act(g, { k: "pull" }, 1)).toBe(true);
    expect(g.duo!.bell!.rung).toBe(1);
    run(g, 2);
    expect(r.x).toBeGreaterThanOrEqual(was);
    expect(whyNotPull(g)).toBe("rest");
    run(g, BELL_REST);
    expect(whyNotPull(g)).toBe("");
  });

  it("does nothing for one alone, however often they pull", () => {
    const g = quiet(116);
    for (let i = 0; i < 6; i++) {
      act(g, { k: "pull" }, 1);
      run(g, 3);
    }
    expect(g.duo!.bell!.rung).toBe(0);
    expect(act(quiet(114), { k: "pull" }, 0)).toBe(false);
  });
});

describe("two devices with a fence between them", () => {
  /** What the stand-ins would do, as taps: they are let loose on a copy, and what they did is read off it. */
  const ideas = (g: Game, who: Who, now: number): Cmd[] => {
    if (now % 40 !== who * 20) return [];
    const mine = g.birds.filter((b) => as(g, who, () => !whyNotPass(g, b)));
    const out: Cmd[] = [{ k: "corn", x: 4.5, y: 2.5, r: 9 }];
    const free = (w: Who) => Array.from({ length: 45 }, (_, i) => [Math.floor(i / 9), i % 9]).filter(([r, c]) => ownerOf(g, r, c) === w && !birdAt(g, r, c));
    const home = free(who), away = free(who ? 0 : 1);
    if (home.length) out.push({ k: "place", bird: HANDS[who][now % 3], row: home[now % home.length][0], col: home[now % home.length][1] });
    if (mine.length && away.length) out.push({ k: "pass", row: mine[0].row, col: mine[0].col, toRow: away[now % away.length][0], toCol: away[now % away.length][1] });
    if (now % 400 < 60) out.push({ k: "pull" });
    // And now and then something that is not theirs to do.
    out.push({ k: "shoo", row: who ? 0 : 4, col: now % 9 });
    return out;
  };

  for (const { id } of DUO_NIGHTS) it(`keep night ${id} the same`, () => {
    const night = { ...pairLevel(levelById(id)), startCorn: 900, lull: 4 };
    const t = new Two(9, [newGame(night, 5), newGame(night, 5)], ideas);
    t.run(70);
    const [a] = t.seats;
    expect(a.g.duo!.passed).toBeGreaterThan(3);
    if (id === 116) expect(a.g.duo!.bell!.rung).toBeGreaterThan(0);
    t.expectSame();
  });

  it("tell when they have come apart over it", () => {
    const [a, b] = [quiet(116), quiet(116)];
    expect(fingerprint(a)).toBe(fingerprint(b));
    act(b, { k: "pull" }, 1);
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });

  it("carry on with the same yard when one has been away", () => {
    const g = quiet(116);
    put(g, 0, "henrietta", 1, 2);
    act(g, { k: "pass", row: 1, col: 2, toRow: 4, toCol: 5 }, 0);
    act(g, { k: "pull" }, 1);
    // One of them is still in the air.
    run(g, 0.2);
    sitAs(g, 1);
    const there = quiet(116);
    expect(moveIn(there, JSON.parse(JSON.stringify(wholeYard(g))), 0)).toBe(true);
    sitAs(g, 0);
    expect(there.duo).toEqual(g.duo);
    for (const o of [g, there]) run(o, 3);
    expect(birdAt(there, 4, 5)?.by).toBe(1);
    expect(fingerprint(there)).toBe(fingerprint(g));
  });

  it("take no notice of nonsense", () => {
    const g = quiet(116), sent: unknown[] = [];
    sitAs(g, 0);
    const s = new Lockstep(g, 0, 5, (m) => sent.push(m));
    const junk = [
      { k: "pass" }, { k: "pass", row: 1, col: 1 }, { k: "pass", row: "1", col: 1, toRow: 4, toCol: 4 }, { k: "pass", row: 1, col: 1, toRow: NaN, toCol: 4 },
      { k: "pass", row: 1e9, col: -3, toRow: null, toCol: {} }, { k: "pull", who: 0 }, null,
    ];
    for (let n = 0; n < 4; n++) s.receive({ k: "t", s: 5, n, a: junk as Cmd[] });
    for (let i = 0; i < 24; i++) s.tick(() => as(g, 0, () => step(g)));
    expect([g.birds.length, g.duo!.passed]).toEqual([0, 0]);
  });

  it("have none of it in a versus night", () => {
    const g = newGame(versusLevel(0), 1);
    for (const who of [0, 1] as const) for (const a of [{ k: "pull" }, { k: "pass", row: 1, col: 1, toRow: 3, toCol: 3 }] as Act[]) expect(vsMay(g, a, who)).toBe(false);
  });
});

describe("holding one", () => {
  const hold = (id: number, seed: number, opts?: Neighbourly) => {
    const g = newGame(pairLevel(levelById(id)), seed * 7919);
    // Whoever has the raiders brings the ones for that.
    const hands = g.duo!.turned ? [HANDS[1], HANDS[0]] : HANDS;
    while (g.status === "playing" && g.tick < 30 * 60 * HZ) {
      for (const who of [0, 1] as const) duoBot(g, who, hands[who], opts);
      step(g);
    }
    return g;
  };

  for (const { id } of DUO_NIGHTS) it(`${id} can be done by two who help each other`, () => {
    expect([1, 2, 3, 4].some((s) => hold(id, s).status === "won")).toBe(true);
  }, 60000);

  it("is not to be done where one has all the corn and keeps it", () => {
    expect([1, 2].map((s) => hold(115, s, { corn: false, birds: false }).status)).toEqual(["lost", "lost"]);
  }, 60000);
});
