import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, LEVELS, THORNY, act, blowClear, collect, doingWords, dropCorn, hurt, pairLevel, newGame, place, promote, shoo, undo, whoWorked, gild } from "../index";
import { QUIET, put, raider, run, ticks, yard } from "../testkit";

const did = (g: ReturnType<typeof yard>, k: (typeof FLOCK_ORDER)[number]) => g.tally.did[k]!;

describe("who did what", () => {
  it("counts what came off a raider and its bucket, and no more than there was", () => {
    const g = yard();
    const b = put(g, "henrietta", 0, 0);
    const r = raider(g, "bucket", 0, 8, { hp: 50, armor: 30 });
    hurt(g, r, 20, false, b);
    expect([b.did.dealt, r.armor]).toEqual([20, 10]);
    // Through the last of the bucket, and past the end of the fox.
    hurt(g, r, 500, false, b);
    expect(b.did.dealt).toBe(80);
    // It is down already.
    hurt(g, r, 500, false, b);
    expect(b.did.dealt).toBe(80);
    // What goes straight through leaves the bucket out of it.
    hurt(g, raider(g, "bucket", 0, 8, { hp: 50, armor: 30 }), 500, true, b);
    expect(did(g, "henrietta").dealt).toBe(130);
    // And nobody has it if it was nobody's doing.
    hurt(g, raider(g, "fox", 0, 8), 10);
    expect(did(g, "henrietta").dealt).toBe(130);
  });

  it("adds up to everything the raiders have lost, whoever threw it", () => {
    for (const kind of ["henrietta", "pip", "clover", "ziggy", "duke", "puddles", "dot", "rusty", "shelly", "pepper"] as const) {
      const g = yard();
      const rs = [raider(g, "wolf", 1, 4.6), raider(g, "wolf", 1, 5.4), raider(g, "bucket", 2, 5, { hp: 900, maxHp: 900, armor: 900 })];
      const whole = rs.map((r) => r.hp + r.armor);
      put(g, kind, 1, kind === "shelly" || kind === "pepper" ? 4 : 1).armed = kind === "shelly";
      run(g, 9);
      const lost = rs.reduce((n, r, i) => n + whole[i] - Math.max(0, r.hp) - r.armor, 0);
      expect(lost, kind).toBeGreaterThan(0);
      expect(did(g, kind).dealt, kind).toBeCloseTo(lost, 6);
    }
  });

  it("goes on counting for a bird who has gone, to her kind", () => {
    const g = yard();
    raider(g, "wolf", 1, 7);
    put(g, "henrietta", 1, 0);
    ticks(g, 60, () => g.shots.length > 0);
    shoo(g, 1, 0);
    run(g, 3);
    expect(did(g, "henrietta")).toMatchObject({ dealt: 20, n: 1, spent: 100 });
  });

  it("puts corn down to whoever scratched it up once it is picked up, and not before", () => {
    const g = yard();
    const b = put(g, "goldie", 2, 0);
    ticks(g, 20 * HZ, () => g.drops.some((d) => d.landed));
    expect(b.did.earned).toBe(0);
    collect(g, g.drops[0].id);
    expect([b.did.earned, did(g, "goldie").earned]).toEqual([25, 25]);
    // From the sky it is nobody's.
    collect(g, dropCorn(g, 4, 1, 1, 0, 0).id);
    expect(did(g, "goldie").earned).toBe(25);
    expect(whoWorked(g)[0]).toMatchObject({ kind: "goldie", of: "corn", share: 0.5, perCorn: 0.5 });
  });

  it("does not count corn that rots or is stolen", () => {
    const g = yard();
    const b = put(g, "goldie", 2, 0);
    raider(g, "magpie", 2, 3);
    run(g, 40);
    expect(b.did.earned).toBe(0);
  });

  it("has a number for those who are there for something else", () => {
    const g = yard();
    const tom = put(g, "tom", 0, 4);
    promote(g, 0, 4, 2);
    raider(g, "badger", 0, 4.6);
    const rusty = put(g, "rusty", 2, 2);
    raider(g, "badger", 2, 5);
    const clover = put(g, "clover", 4, 1);
    raider(g, "wolf", 4, 6);
    let bites = 0;
    let crows = 0;
    run(g, 6, () => {
      bites += g.events.filter((e) => e.type === "bite" && e.row === 0).length;
      crows += g.events.filter((e) => e.type === "crow").length;
    });
    expect(bites).toBeGreaterThan(1);
    expect(tom.did).toMatchObject({ helped: bites, dealt: bites * THORNY });
    expect(rusty.did.helped).toBe(crows);
    // However many pots land on it while it is stuck already, it has been slowed once.
    expect(clover.did.dealt).toBeGreaterThan(20);
    expect(clover.did.helped).toBe(1);
    expect(doingWords(g, "tom", tom.did)).toBe(`${bites} bites taken, ${bites * THORNY} damage`);
    expect(doingWords(g, "clover", clover.did)).toMatch(/^\d+ damage, slowed 1$/);
  });

  it("thanks Dot for what is thrown by her light, and for what she brings down where there is none to give", () => {
    const g = yard({ terrain: { fog: 6 } });
    const hen = put(g, "henrietta", 1, 1);
    const dot = put(g, "dot", 1, 0);
    raider(g, "wolf", 1, 8);
    run(g, 2);
    expect(hen.did.dealt).toBeGreaterThan(0);
    expect(dot.did.helped).toBeGreaterThan(0);
    // While a crow has the fog off anyway it is none of her doing.
    const was = dot.did.helped;
    blowClear(g, 1);
    run(g, 2);
    expect(dot.did.helped).toBe(was);
    const clear = yard();
    const other = put(clear, "dot", 1, 0);
    raider(clear, "hawk", 1, 5);
    run(clear, 3);
    expect(doingWords(clear, "dot", other.did)).toMatch(/, 1 brought down$/);
  });

  it("puts what a golden cob does down to whoever had it", () => {
    const g = yard();
    const b = put(g, "duke", 2, 0);
    const r = raider(g, "wolf", 0, 7);
    g.gold = 1;
    gild(g, 2, 0);
    run(g, 1);
    expect(r.hp).toBeLessThan(r.maxHp);
    expect(b.did.dealt).toBe(r.maxHp - r.hp);
  });

  it("forgets a bird who is taken back, and only her", () => {
    const g = yard();
    raider(g, "wolf", 1, 4);
    raider(g, "wolf", 2, 4);
    put(g, "henrietta", 1, 1);
    run(g, 4);
    const second = put(g, "henrietta", 2, 1);
    run(g, 2);
    expect(second.did.dealt).toBeGreaterThan(0);
    expect(undo(g)).toBe(true);
    expect(did(g, "henrietta")).toMatchObject({ dealt: g.birds[0].did.dealt, n: 1, spent: 100 });
    const alone = yard();
    place(alone, "tom", 0, 0);
    undo(alone);
    expect(alone.tally.did).toEqual({});
  });

  it("counts for both players together, and what was spent on a promotion", () => {
    const g = newGame(pairLevel({ ...QUIET, startCorn: 1000 }), 1);
    act(g, { k: "place", bird: "henrietta", row: 0, col: 0 }, 0);
    act(g, { k: "place", bird: "henrietta", row: 1, col: 0 }, 1);
    act(g, { k: "promote", row: 1, col: 0, rank: 1 }, 0);
    expect(did(g, "henrietta")).toMatchObject({ n: 2, spent: 400 });
  });

  it("says nothing of the chickens on the foxes' turn", () => {
    const g = newGame({ ...LEVELS[0], den: { rows: ["h", "", "", "", ""], pack: ["fox"] } }, 1);
    expect(g.birds).toHaveLength(1);
    expect(whoWorked(g)).toEqual([]);
  });
});
