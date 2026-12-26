import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, ROWS, WEEK_NIGHTS, afterWeekNight, as, botStep, fingerprint, isAsleep, mayTake, moveIn, newGame, newWeek, pairWeekSeed, pairWeekYard, pickForMe, plannedHand, readHands,
  readPairWeek, readPicks, readWeek, sitAs, step, takeHands, weekYard, wholeYard, type FlockId, type Hands, type Week,
} from "../index";
import { Two, botIdeas } from "../testkit";

// A busy week with one flock between two.

const FLOCK = FLOCK_ORDER.slice(0, 15);
const A: Hands = [["goldie", "henrietta", "pepper", "ember"], ["pip", "rusty", "puddles", "shelly"]];
const B: Hands = [["tom", "clover"], ["ziggy", "duke", "flo"]];
const after = (...nights: Hands[]) => nights.reduce((w, h) => afterWeekNight(takeHands(w, h), ROWS), newWeek(99));

describe("one flock between two", () => {
  it("lets nobody work for both, nor more than four for either, nor either come with nobody", () => {
    const w = newWeek(99);
    expect(takeHands(w, A).tonight).toHaveLength(8);
    const bad: Hands[] = [
      [["goldie"], ["goldie", "pip"]], [["goldie"], []], [[], ["pip"]], [["goldie", "tom", "pip", "ember", "duke"], ["rusty"]], [["goldie", "goldie"], ["rusty"]],
    ];
    for (const h of bad) expect(takeHands(w, h)).toBe(w);
    // For one there are still no more than six.
    expect(mayTake(w, [...A[0], ...A[1]])).toBe(false);
    expect(readWeek({ ...w, tonight: [...A[0], ...A[1]] })?.tonight).toBeUndefined();
  });

  it("tires her whichever of the two she worked for", () => {
    const swapped: Hands = [A[1], A[0]];
    const w = after(A, swapped);
    for (const k of [...A[0], ...A[1]]) expect(isAsleep(w, k)).toBe(true);
    for (const k of B[0]) expect(isAsleep(w, k)).toBe(false);
    expect(takeHands(w, A)).toBe(w);
    expect(takeHands(w, B)).not.toBe(w);
  });

  it("can always be gone on with: there is somebody awake for each of them every night of a week, however it is picked", () => {
    for (const flock of [FLOCK, FLOCK.slice(0, 10)]) for (let s = 0; s < 20; s++) {
      let w = newWeek(s * 7919 + 3);
      while (w.held < WEEK_NIGHTS) {
        const mine = pickForMe(w, flock, []), theirs = pickForMe(w, flock, mine);
        const next = takeHands(w, [mine, theirs]);
        expect(next).not.toBe(w);
        w = afterWeekNight(next, ROWS);
      }
    }
  });
});

describe("a week from the other device", () => {
  it("is read as it is, less who works tonight, and is nothing if it is over or makes no sense", () => {
    const w = after(A, B);
    const sent = JSON.parse(JSON.stringify(takeHands(w, A))) as Week;
    expect(readPairWeek(sent)).toEqual(w);
    const C: Hands = [["maggie", "dolly"], ["olive"]].map((h) => h as FlockId[]) as Hands;
    const over = after(A, B, C, A, B, C, A);
    expect(over.held).toBe(WEEK_NIGHTS);
    expect(readPairWeek(over)).toBeNull();
    for (const x of [null, undefined, 7, "week", {}, { seed: "a" }, { ...w, hands: [["goldie"], ["nobody"]] }]) expect(readPairWeek(x)).toBeNull();
  });

  it("has only hands that can be played", () => {
    const w = after(A, A);
    expect(readHands(w, B)).toEqual(B.map((h) => FLOCK_ORDER.filter((k) => h.includes(k))));
    for (const x of [null, [], [B[0]], [B[0], B[0]], A, [B[0], ["goldie"]]]) expect(readHands(w, x)).toBeNull();
    expect(readPicks(w, ["goldie", "tom", "nobody", 4])).toEqual(["tom"]);
  });

  it("is played from the same seed on both, and the next night from another", () => {
    const w = after(A);
    expect(pairWeekSeed(readPairWeek(JSON.parse(JSON.stringify(w)))!)).toBe(pairWeekSeed(w));
    expect(new Set([newWeek(99), w, after(A, B)].map(pairWeekSeed)).size).toBe(3);
    expect(pairWeekSeed(w)).toBeGreaterThanOrEqual(0);
  });
});

describe("a night of a week for two", () => {
  const yard = (w: Week, h: Hands) => newGame(pairWeekYard(takeHands(w, h)), pairWeekSeed(w));

  it("brings more than for one, and pays both for leaving Goldie at home", () => {
    const w = newWeek(99), one = weekYard(takeHands(w, B)), both = pairWeekYard(takeHands(w, B));
    expect([both.pair, both.startCorn, both.sky]).toEqual([true, one.startCorn, one.sky]);
    expect(both.to / one.to).toBeGreaterThan(1.4);
    const g = yard(w, B);
    expect(g.mate!.corn).toBe(g.corn);
  });

  it("stays the same on both devices, near and far", () => {
    for (const late of [3, 14]) {
      const w = after(A);
      const t = new Two(late, [yard(w, A), yard(w, A)], botIdeas(A));
      t.run(100);
      expect(t.seats[0].g.birds.length).toBeGreaterThan(2);
      t.expectSame();
    }
  });

  it("goes on from where it was when the link has been lost in the middle of it", () => {
    const w = after(A), g = yard(w, A);
    for (let i = 0; i < 80 * HZ; i++) {
      if (i % 6 === 0) for (const who of [0, 1] as const) as(g, who, () => botStep(g, A[who], { early: false }));
      step(g);
    }
    const there = yard(w, A);
    sitAs(there, 1);
    expect(moveIn(there, JSON.parse(JSON.stringify(as(g, 0, () => wholeYard(g)))), 1)).toBe(true);
    const print = () => [g, there].map((x) => as(x, 0, () => fingerprint(x)));
    expect(print()[0]).toBe(print()[1]);
    for (let i = 0; i < 20 * HZ; i++) for (const x of [g, there]) as(x, 0, () => step(x));
    expect(print()[0]).toBe(print()[1]);
  });

  it("can be held by two who plan it", () => {
    const w = newWeek(3), all = plannedHand(w, FLOCK, 8);
    const h: [FlockId[], FlockId[]] = [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2)];
    const g = yard(w, h);
    while (g.status === "playing" && g.tick < 30 * 60 * HZ) {
      if (g.tick % 6 === 0) for (const who of [0, 1] as const) as(g, who, () => botStep(g, h[who], { early: false }));
      step(g);
    }
    expect(g.status).toBe("won");
  });
});
