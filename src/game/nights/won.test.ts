import { describe, expect, it } from "vitest";
import {
  HZ, LEVELS, POCKETS, RAIDERS, RAIDER_ORDER, act, botStep, canBeWon, fillPocket, fingerprint, fogAt, isBoss, jobOf, jobWords, lossAdvice,
  makeRaider, meantFor, newGame, pickLoadout, place, pocketLeft,
  levelById, step, tonight, toWin, whyNotPocket, whyNotTreat, whyNotWin, WON, type Game, type RaiderId, type Won,
} from "../index";

function yard(night = 5, seed = 7): Game {
  const g = newGame(tonight(levelById(night), { diff: "normal" }), seed);
  fillPocket(g, "treats");
  g.wave = 1;
  g.corn = 5000;
  // Nobody comes but who is asked.
  g.waveClock = -1e6;
  return g;
}
const come = (g: Game, kind: RaiderId, row: number, x: number) => {
  const r = makeRaider(g, kind, row, x);
  g.raiders.push(r);
  return r;
};
const run = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * HZ; i++) step(g);
};
const treat = (g: Game, r: { row: number; id: number }) => act(g, { k: "pocket", row: r.row, id: r.id });
/** Somebody given a treat, and past eating it. */
function over(g: Game, kind: RaiderId, row = 2, x = 4): Won {
  // A mole is up out of the ground by the time anybody can give it anything.
  const r = Object.assign(come(g, kind, row, x), { under: false });
  expect(treat(g, r), kind).toBe(true);
  const w = g.won!.at(-1)!;
  for (let i = 0; i < WON.eats; i++) step(g);
  return w;
}
const downed = (g: Game) => g.tally.downed;

describe("a treat", () => {
  it("goes to the one that was meant, and to the furthest along in a lane if nobody was", () => {
    const g = yard();
    const [first, second] = [come(g, "fox", 2, 4), come(g, "badger", 2, 6)];
    expect(meantFor(g, 2)).toBe(first);
    expect(treat(g, second)).toBe(true);
    expect([g.raiders, g.won!.map((w) => w.kind)]).toEqual([[first], ["badger"]]);
    expect(act(g, { k: "pocket", row: 2 })).toBe(true);
    expect(g.won!.map((w) => w.kind)).toEqual(["badger", "fox"]);
  });

  it("comes two to a tin, and no more", () => {
    const g = yard();
    const rs = [1, 2, 3].map((row) => come(g, "fox", row, 5));
    expect(rs.map((r) => treat(g, r))).toEqual([true, true, false]);
    expect([pocketLeft(g.pocket), g.won!.length, g.raiders.length, POCKETS.treats.goes]).toEqual([0, 2, 1, 2]);
  });

  it("is no use on a boss, on Slink, on one with its mouth full, on a stubborn one, or on anybody who cannot be seen", () => {
    const g = yard();
    const why = (kind: RaiderId, more = {}, x = 5) => {
      const r = Object.assign(come(g, kind, 2, x), more);
      const said = whyNotWin(g, r);
      expect(treat(g, r), kind).toBe(said === "");
      g.raiders = [];
      return said;
    };
    for (const kind of RAIDER_ORDER.filter(isBoss)) expect(why(kind), kind).toBe("boss");
    expect(why("slink")).toBe("slink");
    expect(why("magpie", { loot: 25 })).toBe("full");
    expect(why("fox", { mark: "stubborn" })).toBe("stubborn");
    expect(why("mole", { under: true })).toBe("unseen");
    expect(why("fox", {}, 9.2)).toBe("hedge");
    expect(g.pocket!.used).toBe(0);
    expect(whyNotTreat(g, 2)).toBe("nobody");
    expect(why("fox")).toBe("");
  });

  it("never goes out into the fog", () => {
    const g = yard(LEVELS.find((l) => fogAt(newGame(l, 1), 2) < 8)!.id);
    const r = come(g, "fox", 2, 8);
    expect([whyNotWin(g, r), whyNotPocket(g, 2, undefined, r.id)]).toEqual(["unseen", "unseen"]);
  });

  it("has everybody who would have one do something, and say what", () => {
    for (const kind of RAIDER_ORDER.filter(canBeWon)) {
      const g = yard();
      expect(["hold", "run", "dig", "swoop", "mend"], kind).toContain(jobOf(kind));
      expect(jobWords(g, kind).length, kind).toBeGreaterThan(4);
      const w = over(g, kind);
      expect([w.doing === "eats", w.hp > 0, g.raiders.length], kind).toEqual([false, true, 0]);
      run(g, 5);
    }
  });

  it("counts whoever takes one as seen off, once, and leaves what was on it behind", () => {
    const g = yard();
    const r = Object.assign(come(g, "fox", 2, 4), { gold: true });
    const n = downed(g);
    treat(g, r);
    expect(downed(g)).toBe(n + 1);
    expect(g.drops.some((d) => d.gold)).toBe(true);
    come(g, "wolf", 2, 6);
    run(g, 60);
    expect(downed(g)).toBeLessThanOrEqual(n + 2);
  });
});

describe("one that has come over", () => {
  it("stands clear of the chickens and holds whoever comes, and bites them for it", () => {
    const g = yard();
    place(g, "goldie", 2, 2);
    const w = over(g, "badger", 2, 2.6);
    const r = come(g, "fox", 2, 8);
    const bird = g.birds[0];
    run(g, 20);
    expect(r.hp).toBeLessThan(RAIDERS.fox.hp);
    expect(bird.hp).toBe(bird.maxHp);
    expect(w.x).toBeCloseTo(2 + WON.clear, 1);
  });

  it("is let alone by whatever is thrown, and by whoever flies over it", () => {
    const g = yard();
    for (let col = 0; col < 3; col++) {
      g.recharge.henrietta = 0;
      place(g, "henrietta", 2, col);
    }
    const w = over(g, "badger", 2, 5);
    const hawk = come(g, "hawk", 2, 8);
    hawk.flying = true;
    run(g, 4);
    expect(w.hp).toBe(w.maxHp);
  });

  it("is beaten in the end, and goes home over the hedge", () => {
    const g = yard();
    const w = over(g, "newt", 2, 4);
    for (let i = 0; i < 5; i++) come(g, "wolf", 2, 6 + i * 0.4);
    run(g, 40);
    expect(w.hp).toBe(0);
    expect(g.won).toEqual([]);
  });

  it("sees off three if it is a quick one, in its own lane or one beside, and then has had enough", () => {
    const g = yard();
    const w = over(g, "fox", 2, 4);
    const all = [come(g, "weasel", 2, 7), come(g, "weasel", 3, 7), come(g, "weasel", 3, 8), come(g, "weasel", 2, 8.9)];
    for (let i = 0; i < 40 * HZ && w.doing !== "off"; i++) step(g);
    expect([w.left, w.doing, w.hp > 0]).toEqual([0, "off", true]);
    expect(all.filter((r) => r.hp <= 0)).toHaveLength(3);
  });

  it("goes nowhere near a boss", () => {
    const g = yard();
    const w = over(g, "fox", 2, 3);
    come(g, "bruin", 2, 8.9);
    run(g, 4);
    expect([w.prey, w.hp]).toEqual([0, w.maxHp]);
  });

  it("turns up corn if it digs, or if it flies off with things", () => {
    for (const kind of ["mole", "magpie"] as const) {
      const g = yard();
      over(g, kind);
      const { corn } = g.tally;
      for (let i = 0; i < 40 * HZ; i++) {
        step(g);
        act(g, { k: "corn", x: 0.6, y: 2.7, r: 1 });
      }
      expect(g.tally.corn, kind).toBeGreaterThan(corn);
    }
  });

  it("drops on whoever flies before anybody else, if it is a hawk", () => {
    const g = yard();
    const w = over(g, "hawk", 2, 5);
    const fox = come(g, "fox", 1, 4);
    const bird = Object.assign(come(g, "hawk", 3, 8), { flying: true });
    for (let i = 0; i < 8 * HZ && w.left === WON.goes; i++) step(g);
    expect([bird.hp < RAIDERS.hawk.hp, fox.hp]).toEqual([true, RAIDERS.fox.hp]);
  });

  it("has a leaf for whoever is worst hurt, if it is a hedgehog", () => {
    const g = yard();
    place(g, "goldie", 1, 1);
    g.recharge.goldie = 0;
    place(g, "goldie", 2, 1);
    const [a, b] = g.birds;
    a.hp = a.maxHp * 0.7;
    b.hp = b.maxHp * 0.2;
    over(g, "hedgehog", 2, 2);
    for (let i = 0; i < 8 * HZ && b.hp === b.maxHp * 0.2; i++) step(g);
    expect([a.hp / a.maxHp, b.hp]).toEqual([0.7, b.maxHp * 0.2 + WON.leaf]);
  });

  it("does not keep a night going, and is not needed to end one", () => {
    const g = yard();
    over(g, "badger");
    g.wave = g.plan.length;
    g.queue = [];
    g.raiders = [];
    run(g, 6);
    expect(g.status).toBe("won");
  });

  it("is the same on two devices, and makes a difference to what they are told apart by", () => {
    const night = (id?: number) => {
      const g = yard(14, 5);
      g.waveClock = 0;
      const hand = pickLoadout(["goldie", "henrietta", "tom"], g.level);
      for (let i = 0; i < 90 * HZ; i++) {
        if (i % 6 === 0) botStep(g, hand);
        if (id && i >= 40 * HZ && !g.won && toWin(g).length) act(g, { k: "pocket", row: toWin(g)[0].row });
        step(g);
      }
      return fingerprint(g);
    };
    expect(night(1)).toBe(night(1));
    expect(night(1)).not.toBe(night());
  });

  it("takes nothing from the yard's own luck", () => {
    const g = yard();
    const w = over(g, "badger");
    const { seed } = g;
    run(g, 3);
    expect([g.seed, w.hp > 0]).toEqual([seed, true]);
  });
});

describe("a night lost with one still in the tin", () => {
  it("says so, whether or not the other was used", () => {
    const g = yard();
    place(g, "henrietta", 2, 0);
    Object.assign(g, { corn: 0, status: "lost", lostRow: 2, lostTo: "fox" });
    const said = () => lossAdvice(g, ["goldie", "henrietta"]);
    expect(said()).toContain("a tin of treats in your pocket. The fox that got in");
    Object.assign(g, { lostTo: "bruin" });
    expect(said()).toContain("Somebody near the front");
    Object.assign(g.pocket!, { used: 1, had: 1 });
    expect(said()).toContain("a treat left in the tin");
    g.pocket!.had = 2;
    expect(said()).not.toContain("treat");
  });
});
