import { describe, expect, it } from "vitest";
import {
  GRAND, HZ, SHOWDOWN, VISITS, actsFor, acted, atDifficulty, handicapsFor, hasDifficulty, hurt, isBig, levelById, mindsDog, newGame, planOf, readActs,
  rivalNight, spawn, step, takesDog, takesMarks, takesRival, takesTools, takesTraits, weathered, LEVELS, SLINK, type Game, type Raider,
  type RivalRecord,
} from "../index";
import { RIVAL_PLANS } from "./rival";

// Slink's own night: the order he does things in, when he comes, and how the last raid goes.

const knows = (birds: RivalRecord["birds"], lanes = [10, 20, 20, 20, 10]): RivalRecord => ({ birds, lanes, beaten: 12 });
const many = <T>(of: (seed: number) => T) => Array.from({ length: 80 }, (_, s) => of(s));

/** His night in its last raid, with nobody else about and him in the yard. */
function last(): { g: Game; r: Raider } {
  const g = newGame(SHOWDOWN, 5);
  g.wave = g.plan.length;
  g.recharge.goldie = 0;
  spawn(g, "slink", 2);
  return { g, r: g.raiders[0] };
}

describe("the order he does his tricks in", () => {
  it("has every one of them once, whatever he knows", () => {
    for (const record of [null, knows({ goldie: 40, tom: 20, henrietta: 40 }, [2, 20, 20, 20, 2]), knows({ ziggy: 30 })]) {
      for (const acts of many((s) => actsFor(SHOWDOWN, record, s))) expect(acts.map((a) => a.plan).sort()).toEqual([...RIVAL_PLANS].sort());
    }
  });

  it("keeps what would suit the player's habits best for last, and is not always the same without any", () => {
    expect(new Set(many((s) => actsFor(SHOWDOWN, knows({ goldie: 8, henrietta: 30, ziggy: 10 }), s)[4].plan))).toEqual(new Set(["bucket"]));
    expect(new Set(many((s) => actsFor(SHOWDOWN, knows({ goldie: 8, tom: 30, ziggy: 10 }), s)[4].plan))).toEqual(new Set(["spade"]));
    expect(new Set(many((s) => actsFor(SHOWDOWN, null, s)[4].plan)).size).toBe(5);
  });

  it("is read back as it was, or not at all", () => {
    const acts = actsFor(SHOWDOWN, knows({ goldie: 8, henrietta: 30 }), 3);
    expect(readActs(JSON.parse(JSON.stringify(acts)))).toEqual(acts);
    for (const bad of [undefined, null, "acts", [], acts.slice(1), [...acts.slice(1), acts[1]], acts.map((a) => ({ ...a, row: 9 }))]) expect(readActs(bad)).toBeUndefined();
  });

  it("is only for his own night", () => {
    const acts = actsFor(SHOWDOWN, null, 3);
    expect(acted(SHOWDOWN, acts).showdown).toBe(acts);
    expect(acted(LEVELS[8], acts)).toBe(LEVELS[8]);
  });
});

describe("the night", () => {
  it("has him in four raids and then the last, with a trick each time", () => {
    const g = newGame(SHOWDOWN, 9);
    expect(g.plan.flatMap((w, i) => (w.spawns.some((s) => s.kind === "slink") ? [i] : []))).toEqual([...VISITS, g.plan.length - 1]);
    VISITS.forEach((at, i) => {
      const o = newGame(SHOWDOWN, 9);
      o.wave = at + 1;
      spawn(o, "slink", SHOWDOWN.showdown![i].row);
      expect(planOf(o, o.raiders[0])).toBe(SHOWDOWN.showdown![i].plan);
      expect(o.raiders[0].grand).toBeUndefined();
      expect(isBig(o.raiders[0])).toBe(false);
    });
  });

  it("is played as an ordinary one is, but for handicaps, weather, marks and his own visits", () => {
    expect(levelById(SHOWDOWN.id)).toBe(SHOWDOWN);
    expect([hasDifficulty, takesDog, takesTools, takesTraits].every((takes) => takes(SHOWDOWN))).toBe(true);
    expect(takesMarks(SHOWDOWN) || takesRival(SHOWDOWN)).toBe(false);
    expect(handicapsFor(SHOWDOWN)).toEqual([]);
    expect(weathered(SHOWDOWN, "wind").weather).toBeUndefined();
    expect(atDifficulty(SHOWDOWN, "hard").hard).toBe(true);
    expect(rivalNight(newGame(SHOWDOWN, 1))).toBeUndefined();
  });

  it("does not have two of him out at once", () => {
    const { g } = last();
    spawn(g, "slink", 1);
    expect(g.raiders.filter((r) => r.kind === "slink")).toHaveLength(1);
    expect(g.queue.filter((s) => s.kind === "slink")).toHaveLength(1);
    g.raiders = [];
    for (let i = 0; i < 3 * HZ; i++) step(g);
    expect(g.raiders.filter((r) => r.kind === "slink")).toHaveLength(1);
  });
});

describe("the last raid", () => {
  it("has all five in order, and no blow takes more than one", () => {
    const { g, r } = last();
    expect(r).toMatchObject({ grand: 0, hp: GRAND.hp, plan: SHOWDOWN.showdown![0].plan });
    const seen = [r.plan];
    for (let n = 1; n < 5; n++) {
      hurt(g, r, 1e5, true);
      step(g);
      expect(r).toMatchObject({ grand: n, hp: (GRAND.hp * (5 - n)) / 5 });
      expect(r.armor).toBe(r.plan === "bucket" ? SLINK.bucket : 0);
      seen.push(r.plan);
    }
    expect(seen).toEqual(SHOWDOWN.showdown!.map((a) => a.plan));
    hurt(g, r, 1e5, true);
    step(g);
    expect(g.raiders).not.toContain(r);
    expect(g.rival).toBe("beaten");
  });

  it("sends him back and brings two of his friends with each trick", () => {
    const { g, r } = last();
    r.x = 5;
    hurt(g, r, 1e5, true);
    for (let i = 0; i < HZ; i++) step(g);
    expect(r.x).toBeGreaterThan(6);
    expect(g.raiders.filter((o) => o.kind === "weasel").map((o) => o.row).sort()).toEqual([1, 3]);
  });

  it("takes more than a bale, and no notice of a dog", () => {
    const { g, r } = last();
    expect(isBig(r)).toBe(true);
    expect(mindsDog(r)).toBe(false);
    Object.assign(r, { row: 2, x: 0 });
    for (let i = 0; i < 2 * HZ; i++) step(g);
    expect(g.status).toBe("playing");
    expect(g.bales[2].state).toBe("gone");
    expect(g.raiders).toContain(r);
    expect(r.grand).toBe(1);
  });

  it("does not have him off home with a full sack", () => {
    const { g, r } = last();
    Object.assign(r, { plan: "sack", roar: 1, x: 6, row: 2 });
    g.drops.push({ id: 900, x: 5.6, y: 2.5, vx: 0, vy: 0, restY: 2.5, landed: true, life: 900, value: 25 });
    for (let i = 0; i < 4 * HZ; i++) step(g);
    expect(r.loot).toBe(25);
    expect(r.fleeing).toBe(false);
    expect(r.x).toBeLessThan(5.6);
  });
});
