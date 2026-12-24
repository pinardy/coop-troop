import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, GOLDEN_LINE, GOLDEN_NAME, LEVELS, RAIDERS, RANKS, birdAt, carrier, fogAt, gild, newGame, place, promote, refundOf, shoo, step, whyNotGild,
  type FlockId, type RaiderId,
} from "../index";
import { put, raider, run, yard } from "../testkit";

/** What a bird does to a raider that never gets anywhere, on the row given. */
const dealt = (kind: FlockId, rank: 0 | 1 | 2, foe: RaiderId = "badger", row = 2, seconds = 40) => {
  const g = yard();
  put(g, kind, 2, 1);
  if (rank) promote(g, 2, 1, rank);
  const r = raider(g, foe, row, 6);
  r.hp = r.maxHp = 1e6;
  run(g, seconds, () => { r.x = 6; });
  return 1e6 - r.hp;
};

describe("golden cobs", () => {
  it("come with one raider in every third wave, never a magpie or a boss, and fall where it does", () => {
    const g = newGame(LEVELS[9], 5);
    let n = 0;
    let fell = 0;
    while (g.status === "playing" && g.wave < 12) {
      const before = g.wave;
      step(g);
      if (g.wave !== before) {
        const with1 = g.queue.concat().filter((s) => s.gold).length + g.raiders.filter((r) => r.gold).length;
        if (g.wave % 3 === 0) n++;
        if (g.wave % 3 === 0) expect(with1).toBeGreaterThan(0);
      }
      fell += g.events.filter((e) => e.type === "goldDrop").length;
      for (const s of g.queue) if (s.gold) expect(["magpie", "bruin"]).not.toContain(s.kind);
      for (const r of g.raiders) if (r.x < 6) r.hp = 0;
    }
    expect(n).toBeGreaterThan(2);
    expect(g.tally.downed).toBeGreaterThan(5);
    expect(fell).toBe(3);
  });

  it("go to whoever sees them off, are left alone by magpies, and are kept apart from the corn", () => {
    const g = yard();
    const r = raider(g, "fox", 2, 5);
    r.gold = true;
    r.hp = 0;
    raider(g, "magpie", 2, 6);
    run(g, 4);
    const d = g.drops.find((o) => o.gold)!;
    expect(d.landed).toBe(true);
    const corn = g.corn;
    g.autoCollect = true;
    run(g, 1);
    expect(g.gold).toBe(1);
    expect(g.corn).toBeLessThanOrEqual(corn);
  });

  it("are not on the first night", () => {
    const g = yard({ id: 1 });
    g.wave = 3;
    expect(carrier(g, [{ at: 0, kind: "fox", row: 1 }]).some((s) => s.gold)).toBe(false);
  });

  it("do something worth having for every bird but Pepper", () => {
    for (const kind of FLOCK_ORDER) {
      if (kind === "pepper") continue;
      expect(GOLDEN_NAME[kind], kind).toBeTruthy();
      expect(GOLDEN_LINE[kind], kind).toBeTruthy();
      const tried = (gold: boolean) => {
        const g = yard({ terrain: { fog: 6 } });
        // Olive's goes to whoever has got past her.
        const col = kind === "olive" ? 8 : 2;
        const b = put(g, kind, 2, col);
        b.hp = 20;
        const foes = [0, 1, 2, 3, 4].map((row) => raider(g, "badger", row, 6.5));
        g.gold = 1;
        if (gold) expect(gild(g, 2, col), kind).toBe(true);
        run(g, 5);
        return { hurt: foes.reduce((n, r) => n + 800 - Math.max(0, r.hp), 0), back: foes.reduce((n, r) => n + r.x, 0), corn: g.drops.length, birds: g.birds.length, hp: b.hp, gold: g.gold };
      };
      const [with1, without] = [tried(true), tried(false)];
      expect(with1.gold).toBe(0);
      const gains = with1.hurt > without.hurt + 150 || with1.back > without.back + 0.5 || with1.corn > without.corn + 3 || with1.birds > without.birds + 1 || with1.hp > without.hp;
      expect(gains, kind).toBe(true);
    }
  });

  it("keep Tom safe even from the bear, for a while", () => {
    const g = yard();
    const b = put(g, "tom", 2, 4);
    const r = raider(g, "bruin", 2, 4.7);
    r.shift = r.roar = 1e6;
    g.gold = 1;
    gild(g, 2, 4);
    run(g, 9);
    expect(b.hp).toBe(b.maxHp);
    run(g, 4);
    expect(birdAt(g, 2, 4)).toBeUndefined();
  });

  it("are not wasted on a bird who is going off, or still at it", () => {
    const g = yard();
    g.gold = 3;
    expect(whyNotGild(g, put(g, "pepper", 0, 0))).toBe("going");
    const b = put(g, "henrietta", 1, 1);
    expect(gild(g, 1, 1)).toBe(true);
    expect(whyNotGild(g, b)).toBe("busy");
    expect(gild(g, 4, 4)).toBe(false);
    expect(g.gold).toBe(2);
  });

  it("do not add Shelly's three to the chickens placed", () => {
    const g = yard();
    put(g, "shelly", 2, 2);
    g.gold = 1;
    gild(g, 2, 2);
    expect(g.birds.filter((b) => b.kind === "shelly" && b.armed)).toHaveLength(4);
    expect(g.tally.placed).toBe(1);
  });
});

describe("the second promotion", () => {
  it("is there for every bird who has a first", () => {
    for (const kind of FLOCK_ORDER) if (RANKS[kind]) expect(new Set(RANKS[kind]!.map((r) => r.name)).size, kind).toBe(2);
  });

  it("Henrietta's heavy eggs hold a fox up, but however many throw them they never stop it", () => {
    const reaches = (rank: 0 | 2, throwers: number) => {
      const g = yard();
      for (let c = 0; c < throwers; c++) { put(g, "henrietta", 2, c); if (rank) promote(g, 2, c, 2); }
      const r = raider(g, "fox", 2, 9);
      r.hp = 1e6;
      run(g, 12);
      return r.x;
    };
    expect(reaches(2, 1)).toBeGreaterThan(reaches(0, 1) + 0.5);
    expect(reaches(2, 5)).toBeLessThan(8);
  });

  it("Pip's side eggs reach the lanes beside, though nothing is in her own", () => {
    expect(dealt("pip", 0, "badger", 1)).toBe(0);
    expect(dealt("pip", 2, "badger", 1)).toBeGreaterThan(300);
    expect(dealt("pip", 2, "badger", 3)).toBeGreaterThan(300);
  });

  it("Ziggy breaks buckets", () => {
    const g = yard();
    put(g, "ziggy", 2, 1);
    promote(g, 2, 1, 2);
    const r = raider(g, "bucket", 2, 6);
    r.hp = 1e6;
    run(g, 6);
    expect(r.armor).toBe(0);
  });

  it("Tom gives back what bites him", () => {
    const g = yard();
    put(g, "tom", 2, 4);
    promote(g, 2, 4, 2);
    const r = raider(g, "badger", 2, 4.8);
    run(g, 10);
    expect(r.hp).toBeLessThan(700);
  });

  it("a mother hen heals those round her and nobody further off", () => {
    const g = yard();
    put(g, "goldie", 2, 1);
    promote(g, 2, 1, 2);
    const [near, far] = [put(g, "henrietta", 1, 2), put(g, "pip", 2, 4)];
    near.hp = far.hp = 10;
    run(g, 5);
    expect(near.hp).toBeGreaterThan(30);
    expect(far.hp).toBe(10);
  });

  it("a rallying cry hurries the throwers near him", () => {
    const eggs = (rank: 0 | 2) => {
      const g = yard();
      put(g, "rusty", 2, 3);
      if (rank) promote(g, 2, 3, 2);
      put(g, "henrietta", 1, 1);
      const r = raider(g, "badger", 1, 6);
      r.hp = 1e6;
      let n = 0;
      run(g, 30, () => { r.x = 6; r.push = 0; n += g.events.filter((e) => e.type === "throw").length; });
      return n;
    };
    expect(eggs(2)).toBeGreaterThan(eggs(0) * 1.2);
  });

  it("thick honey slows more, long skips go further, and a big lantern lights three lanes", () => {
    const walked = (rank: 1 | 2) => {
      const g = yard();
      put(g, "clover", 2, 1);
      promote(g, 2, 1, rank);
      const r = raider(g, "fox", 2, 9);
      r.hp = 1e6;
      run(g, 20);
      return 9 - r.x;
    };
    expect(walked(2)).toBeLessThan(walked(1) * 0.8);

    const g = yard({ terrain: { fog: 6 } });
    put(g, "puddles", 2, 1);
    promote(g, 2, 1, 2);
    const row = [3, 4, 5, 6, 7].map((x) => raider(g, "badger", 2, x));
    run(g, 2.4, () => row.forEach((r, i) => { r.x = 3 + i; }));
    expect(row.filter((r) => r.hp < 800).length).toBe(5);
    put(g, "dot", 3, 0);
    expect(fogAt(g, 2)).toBe(6);
    promote(g, 3, 0, 2);
    expect([fogAt(g, 1) < 99, fogAt(g, 2) < 99, fogAt(g, 3) < 99, fogAt(g, 4) < 99]).toEqual([true, false, false, false]);
  });
});

describe("shooing", () => {
  it("gives back half of all that was spent, less for what has been eaten, and nothing for a Pepper", () => {
    const g = yard();
    const b = put(g, "duke", 0, 0);
    expect(refundOf(b, g)).toBe(150);
    promote(g, 0, 0);
    expect(refundOf(b, g)).toBe(450);
    b.hp = b.maxHp / 2;
    expect(refundOf(b, g)).toBe(225);
    const corn = g.corn;
    shoo(g, 0, 0);
    expect(g.corn).toBe(corn + 225);
    expect(refundOf(put(g, "pepper", 1, 0), g)).toBe(0);
  });

  it("never pays more than it cost, so there is nothing to be made by it", () => {
    for (const kind of FLOCK_ORDER) {
      const g = yard();
      g.corn = 5000;
      place(g, kind, 0, 0);
      shoo(g, 0, 0);
      expect(g.corn, kind).toBeLessThan(5000);
    }
  });
});

it("Reynard still has more to him than the first wolf", () => expect(RAIDERS.reynard.hp).toBeGreaterThan(RAIDERS.wolf.hp));
