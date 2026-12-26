import { describe, expect, it } from "vitest";
import {
  BELL_HOLDS, ENDLESS, FIREWORK, FLOCK_ORDER, FLOUR, HANDICAPS, HZ, POCKETS, POCKET_ORDER, ROAD, RUSH, SHOWDOWN, SPECIALS,
  act, backInPocket, botStep, callEarly, canCallEarly, checkPocket, dailyLevel, earlyBonus, fillPocket, fingerprint, fogAt, lossAdvice, makeRaider, newGame, nextWave, pickLoadout, place,
  levelById, readPocket, runOf, step, takesPocket, tonight, usePocket, vsMay, waveGap, whyNotPocket, type Game, type HandicapId, type Level, type PocketId, type RaiderId,
} from "../index";

const normal = (id: number) => tonight(levelById(id), { diff: "normal" });
function yard(id: PocketId | null, night = 5, seed = 7) {
  const g = newGame(normal(night), seed);
  fillPocket(g, id);
  return g;
}
const come = (g: Game, kind: RaiderId, row: number, x: number) => {
  const r = makeRaider(g, kind, row, x);
  g.raiders.push(r);
  return r;
};
const run = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(g);
};
/** To just before the next wave is due by itself, with nobody about. */
function nearlyDue(g: Game, left = 60) {
  while (!g.wave) step(g);
  while (g.waveClock < waveGap(g) * HZ - left) {
    g.raiders = [];
    g.queue = [];
    step(g);
  }
}

describe("the nights there may be something in a pocket", () => {
  it("are those with stars, on Easy and Normal, but for the ones with a hedge at either end", () => {
    for (const l of [...ROAD, ...SPECIALS]) {
      expect(takesPocket(tonight(l, { diff: "normal" })), l.name).toBe(!l.stand && !l.ends);
      expect(takesPocket(tonight(l, { diff: "easy" })), l.name).toBe(!l.stand && !l.ends);
      expect(takesPocket(tonight(l, { diff: "hard" })), l.name).toBe(false);
    }
    expect(takesPocket(tonight(levelById(5), { diff: "normal", handicaps: [Object.keys(HANDICAPS)[0] as HandicapId] }))).toBe(false);
    for (const l of [ENDLESS, RUSH, SHOWDOWN, dailyLevel("2026-05-04")]) expect(takesPocket(l), l.name).toBe(false);
    for (const run of [{ leg: 3 }, { draft: {} }, { way: {} }, { own: true }, { pair: true }, { versus: true }, { sandbox: true }])
      expect(takesPocket({ ...levelById(5), ...run } as unknown as Level)).toBe(false);
  });

  it("have one thing in it, or nothing, and only until it is changed", () => {
    const g = yard("bell");
    expect(g.pocket).toEqual({ id: "bell", used: 0 });
    fillPocket(g, "lolly");
    expect(g.pocket!.id).toBe("lolly");
    fillPocket(g, null);
    expect("pocket" in g).toBe(false);
    const hard = newGame(tonight(levelById(5), { diff: "hard" }), 1);
    fillPocket(hard, "bell");
    expect(hard.pocket).toBeUndefined();
    for (const x of [null, 3, "whistle", {}]) expect(readPocket(x)).toBeNull();
  });

  it("are just as they were with nothing used", () => {
    const [a, b] = [yard(null, 9, 40), yard("firework", 9, 40)];
    for (const g of [a, b]) {
      const hand = pickLoadout(FLOCK_ORDER, g.level);
      for (let i = 0; i < 150 * HZ && g.status === "playing"; i++) {
        botStep(g, hand);
        step(g);
      }
      delete g.pocket;
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe("a firework", () => {
  it("clears its lane and no other, and hurts and startles a boss", () => {
    const g = yard("firework");
    come(g, "bucket", 2, 8);
    come(g, "badger", 2, 4);
    const other = come(g, "fox", 1, 5), boss = come(g, "bruin", 2, 6);
    const [x, hp] = [boss.x, boss.hp];
    expect(usePocket(g, 2)).toBe(true);
    run(g, Math.ceil(((FIREWORK.to - FIREWORK.from) / FIREWORK.pace) * HZ) + 1);
    expect(g.raiders.filter((r) => r.row === 2 && r.hp > 0)).toEqual([boss]);
    expect(boss.hp).toBe(hp - FIREWORK.boss);
    expect(boss.daze + boss.push).toBeGreaterThan(0);
    run(g, 60);
    expect(boss.x).toBeGreaterThan(x);
    expect(other.hp).toBe(other.maxHp);
    expect(g.pocket!.fly).toBeUndefined();
  });

  it("goes past nobody twice", () => {
    const g = yard("firework");
    const boss = come(g, "bruin", 0, 9);
    usePocket(g, 0);
    run(g, 120);
    expect(boss.hp).toBe(boss.maxHp - FIREWORK.boss);
  });

  it("wants a lane with somebody in it, and is kept without", () => {
    const g = yard("firework");
    expect(whyNotPocket(g)).toBe("nobody");
    come(g, "fox", 1, 5);
    expect([whyNotPocket(g), whyNotPocket(g, 1), whyNotPocket(g, 2), whyNotPocket(g, 9), whyNotPocket(g, 0.5)]).toEqual(["", "", "nobody", "off", "off"]);
    for (const row of [undefined, 2, 9, -1]) expect(usePocket(g, row)).toBe(false);
    expect(g.pocket!.used).toBe(0);
  });
});

describe("the supper bell", () => {
  it("holds the next raid back once, and not the one after", () => {
    const [a, b] = [yard(null), yard("bell")];
    for (const g of [a, b]) nearlyDue(g);
    expect(usePocket(b)).toBe(true);
    const ticks = (g: Game) => {
      const { wave } = g;
      let n = 0;
      for (; g.wave === wave; n++) step(g);
      return n;
    };
    expect(ticks(b) - ticks(a)).toBe(BELL_HOLDS * HZ);
    for (const g of [a, b]) nearlyDue(g);
    expect(ticks(b)).toBe(ticks(a));
  });

  it("pays nothing for sending a wave early that it has not paid for already, and one that comes late still ends a run", () => {
    const g = yard("bell");
    nearlyDue(g, 20 * HZ);
    const was = earlyBonus(g);
    usePocket(g);
    expect(earlyBonus(g)).toBe(was);
    nearlyDue(g, -HZ);
    expect(canCallEarly(g)).toBe(true);
    expect(earlyBonus(g)).toBe(0);
    g.run = { n: 3, paid: 30, best: 3 } as Game["run"];
    const { corn } = g;
    callEarly(g);
    run(g, 2);
    expect(g.corn - corn).toBeLessThanOrEqual(0);
    expect(runOf(g)?.n ?? 0).toBeLessThan(2);
  });

  it("is not for before the first raid, for the last, or for one that has been sent for", () => {
    const g = yard("bell");
    expect(whyNotPocket(g)).toBe("early");
    nearlyDue(g);
    expect(whyNotPocket(g)).toBe("");
    g.called = true;
    expect(whyNotPocket(g)).toBe("sent");
    g.called = false;
    g.wave = g.plan.length;
    expect(nextWave(g)).toBeNull();
    expect(whyNotPocket(g)).toBe("last");
  });
});

describe("lollies and flour", () => {
  it("make every card and power ready, and hurry whoever throws", () => {
    const g = yard("lolly");
    g.corn = 900;
    place(g, "henrietta", 0, 0);
    place(g, "goldie", 1, 0);
    expect(whyNotPocket(g)).toBe("early");
    nearlyDue(g);
    g.recharge.henrietta = g.recharge.tom = 400;
    g.birds[0].power = 500;
    g.birds.forEach((b) => (b.rally = 0));
    expect(usePocket(g)).toBe(true);
    expect(Object.values(g.recharge).every((n) => n === 0)).toBe(true);
    expect(g.birds[0].power).toBe(0);
    expect(g.birds.map((b) => b.rally > 0)).toEqual([true, false]);
  });

  it("stop everybody for a moment, bring them up and down, and lift the fog", () => {
    const g = yard("flour", 14);
    const fox = come(g, "fox", 0, 5), mole = come(g, "mole", 1, 6), hawk = come(g, "hawk", 2, 7), stoat = come(g, "stoat", 3, 8);
    const foggy = fogAt(g, 0);
    expect(usePocket(g)).toBe(true);
    expect([mole.under, hawk.flying]).toEqual([false, false]);
    expect(stoat.shift).toBeGreaterThan(0);
    expect(g.bales.every((_, row) => fogAt(g, row) > foggy)).toBe(true);
    const { x } = fox;
    run(g, (FLOUR.sneeze - 1) * HZ);
    expect(fox.x).toBeCloseTo(x, 1);
    run(g, 3 * HZ);
    expect(fox.x).toBeLessThan(x);
  });
});

describe("what is in a pocket", () => {
  it("is used once, through what a player does, and never by the raiders' side", () => {
    for (const id of POCKET_ORDER) {
      const g = yard(id);
      nearlyDue(g);
      come(g, "fox", 1, 5);
      const was = fingerprint(g);
      // Only a weathervane asks which way, and it does not go the same way twice while that lasts.
      expect(act(g, { k: "pocket", row: 1, to: "rain" }), id).toBe(true);
      expect(g.pocket!.used).toBe(g.wave);
      expect(fingerprint(g)).not.toBe(was);
      expect(act(g, { k: "pocket", row: 1, to: "rain" })).toBe(false);
    }
    const g = yard("bell");
    expect([0, 1].map((who) => vsMay(g, { k: "pocket" }, who as 0 | 1))).toEqual([false, false]);
    expect(act(yard(null), { k: "pocket", row: 1 })).toBe(false);
  });

  it("is there again at a flag if it was used after it, and is not paid for twice", () => {
    const used = (id: PocketId): Game => Object.assign(yard(id), { pocket: { id, used: 7 } });
    const back = yard("bell");
    backInPocket(back, used("bell"));
    expect(back.pocket).toEqual({ id: "bell", used: 0, paid: true });
    const further = yard("bell");
    backInPocket(further, back);
    expect(further.pocket!.paid).toBe(true);
    const after = used("bell");
    backInPocket(after, used("bell"));
    expect(after.pocket).toEqual({ id: "bell", used: 7 });
    const not = yard("bell");
    backInPocket(not, yard("bell"));
    expect(not.pocket).toEqual({ id: "bell", used: 0 });
  });

  it("is gone from a night that waited if there are none left, unless it had been paid for or used", () => {
    const g = yard("bell");
    checkPocket(g, { bell: 1 });
    expect(g.pocket).toBeDefined();
    const paid = yard("bell");
    paid.pocket!.paid = true;
    checkPocket(paid, {});
    expect(paid.pocket).toBeDefined();
    checkPocket(g, { flour: 2 });
    expect(g.pocket).toBeUndefined();
  });

  it("costs no more than two nights bring", () => {
    for (const id of POCKET_ORDER) expect(POCKETS[id].cost).toBeLessThanOrEqual(100);
  });

  it("is mentioned when a night is lost with it still there", () => {
    for (const id of POCKET_ORDER) {
      const g = yard(id);
      g.corn = 0;
      place(Object.assign(g, { corn: 100 }), "henrietta", 2, 0);
      Object.assign(g, { corn: 0, status: "lost", lostRow: 2, lostTo: "fox" });
      expect(lossAdvice(g, ["goldie", "henrietta"])).toContain("in your pocket");
      g.pocket!.used = 3;
      expect(lossAdvice(g, ["goldie", "henrietta"])).not.toContain("in your pocket");
    }
  });
});
