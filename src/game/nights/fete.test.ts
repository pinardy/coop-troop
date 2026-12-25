import { describe, expect, it } from "vitest";
import {
  BAND, CALENDAR, CORN_PAYS, COLS, EGG, FLOCK_ORDER, HZ, LEVELS, PANCAKE, ROCKET, SNOWMAN, STAR, SUN, act, atDifficulty, botStep, collect, cornNear, fingerprint, groundFor, handiest,
  isLit, isTuning, lossAdvice, newGame, partners, pickLoadout, place, rechargeOf, sec, shoo, stars, undo, type FeteId, type FeteNews, type Game, type Level,
} from "../index";
import { put, raider, run, ticks, yard } from "../testkit";

const of = (fete: FeteId): Level => CALENDAR.find((l) => l.fete === fete)!;
/** Its yard with nobody coming, and as much corn as anyone could want. */
const quiet = (fete: FeteId, over: Partial<Level> = {}) => yard({ fete, ...over });
/** Runs a yard for so long, and says all that the day had to tell. */
function news(g: Game, seconds: number, each?: () => void) {
  const out: { what: FeteNews; row: number; x: number; n?: number }[] = [];
  run(g, seconds, () => {
    for (const e of g.events) if (e.type === "fete") out.push(e);
    each?.();
  });
  return out;
}
const whats = (all: { what: FeteNews }[]) => all.map((e) => e.what);

describe("snowmen", () => {
  it("stand one to a lane, where no chicken can", () => {
    const g = quiet("snowmen");
    SNOWMAN.cols.forEach((col, row) => {
      expect(groundFor(g, "goldie", row, col)).toBe("taken");
      expect(groundFor(g, "goldie", row, col - 1)).toBe("");
    });
  });

  it("stop a raider on foot until he is over, and not one that flies or is a boss", () => {
    const g = quiet("snowmen");
    const [fox, hawk, bruin] = [raider(g, "fox", 0, 6.5), raider(g, "hawk", 2, 6.5), raider(g, "bruin", 4, 6.5)];
    run(g, 5);
    expect(fox.x).toBeGreaterThan(5.4);
    expect(hawk.x).toBeLessThan(5);
    expect(g.fete!.things.map((t) => t.row)).toEqual([0, 1, 2, 3, 4]);
    expect(run(g, 30, () => fox.x < 5)).toBe(true);
    // He has gone through his without so much as breaking step.
    expect(run(g, 40, () => { expect(bruin.eating).toBe(false); return bruin.x < 5; })).toBe(true);
    expect(g.fete!.things.some((t) => t.row === 0)).toBe(false);
    expect(groundFor(g, "goldie", 0, 5)).toBe("");
  });

  it("are all built again when a cold snap starts, but not where somebody is standing", () => {
    const g = quiet("snowmen", { cold: { every: 5, lasts: 3 } });
    g.fete!.things = g.fete!.things.filter((t) => t.row > 2);
    g.fete!.things[0].hp = 3;
    put(g, "goldie", 1, SNOWMAN.cols[1]);
    const all = news(g, 6);
    expect(whats(all)).toEqual(["built", "built"]);
    expect(g.fete!.things.map((t) => [t.row, t.hp]).sort()).toEqual([[0, SNOWMAN.hp], [2, SNOWMAN.hp], [3, SNOWMAN.hp], [4, SNOWMAN.hp]]);
  });
});

describe("pancakes", () => {
  const one = (g: Game) => {
    expect(run(g, 20, () => g.drops.some((d) => d.landed))).toBe(true);
    return g.drops[0];
  };

  it("pay when they are tapped, and go cold when they are not", () => {
    const g = quiet("pancakes");
    const d = one(g), had = g.corn;
    expect(collect(g, d.id)).toBe(true);
    expect([g.corn - had, g.fete!.had]).toEqual([PANCAKE.pays, 1]);
    const next = one(g);
    expect(run(g, PANCAKE.lies + 1, () => !g.drops.includes(next))).toBe(true);
    expect(g.fete!.had).toBe(1);
  });

  it("have to be meant: a tap beside one is not on it", () => {
    const g = quiet("pancakes");
    const d = one(g);
    expect([cornNear(g, d.x + 0.6, d.y, 0.8), cornNear(g, d.x + 0.3, d.y, 0.8)]).toEqual([false, true]);
  });

  it("stop whoever comes to one for as long as it takes to eat, and two of them for half that", () => {
    const wait = (n: number) => {
      const g = quiet("pancakes");
      const d = one(g), row = Math.floor(d.restY);
      const foxes = Array.from({ length: n }, () => raider(g, "fox", row, d.x + 0.3));
      const from = g.tick;
      expect(run(g, 12, () => !g.drops.includes(d))).toBe(true);
      expect(foxes[0].x).toBeGreaterThan(d.x - 0.5);
      return (g.tick - from) / HZ;
    };
    expect(wait(1)).toBeCloseTo(PANCAKE.eats, 0);
    expect(wait(2)).toBeCloseTo(PANCAKE.eats / 2, 0);
  });

  it("are left till they are nearly cold for somebody who has corn picked up for them", () => {
    const g = Object.assign(newGame({ ...of("pancakes"), sky: 0, lull: 9999 }, 3), { autoCollect: true });
    const d = one(g), had = g.tally.corn;
    run(g, PANCAKE.lies - 1);
    expect(g.drops).toContain(d);
    run(g, 2);
    expect(g.drops).not.toContain(d);
    expect(g.tally.corn).toBeGreaterThanOrEqual(had + PANCAKE.pays);
  });
});

describe("eggs in the grass", () => {
  it("are all the corn there is from anywhere, and every so often one is gold", () => {
    const g = quiet("eggs");
    let gold = 0;
    const seen = new Set<number>();
    run(g, 60, () => {
      for (const d of [...g.drops]) {
        expect(d.treat).toBe("egg");
        if (d.gold) gold++;
        seen.add(d.id);
        collect(g, d.id);
      }
    });
    expect(seen.size).toBeGreaterThan(11);
    expect(gold).toBe(Math.floor(seen.size / EGG.golden));
    expect([g.fete!.had, g.gold]).toEqual([seen.size, gold]);
    expect(g.tally.corn).toBe((seen.size - gold) * EGG.pays);
  });

  it("are pinched by whoever walks over one, who drops it again", () => {
    const g = quiet("eggs");
    run(g, 4, () => g.drops.length > 0);
    const d = g.drops[0], fox = raider(g, "fox", Math.floor(d.restY), d.x + 0.3);
    const all = news(g, 3);
    expect(whats(all)).toContain("pinched");
    expect(fox.loot).toBe(EGG.pays);
    const had = g.drops.length;
    put(g, "pepper", fox.row, Math.max(0, Math.floor(fox.x) - 1));
    expect(run(g, 8, () => !g.raiders.includes(fox))).toBe(true);
    expect(g.drops.length).toBeGreaterThanOrEqual(had);
  });

  it("are picked up almost at once for somebody who has that done", () => {
    const g = Object.assign(newGame({ ...of("eggs"), lull: 9999 }, 3), { autoCollect: true });
    run(g, 30);
    expect(g.fete!.had).toBeGreaterThanOrEqual(g.fete!.n - 1);
  });
});

describe("the band", () => {
  it("has raiders in two lanes change places, after a warning, and says how many", () => {
    const g = quiet("band");
    g.wave = 1;
    g.fete!.clock = sec(BAND.warns) + 5;
    const foxes = [0, 1, 2, 3, 4].map((row) => raider(g, "fox", row, 8, { daze: 1e6 }));
    const [bruin, hawk] = [raider(g, "bruin", 0, 8, { daze: 1e6 }), raider(g, "hawk", 1, 8, { daze: 1e6 })];
    expect(isTuning(g)).toBe(false);
    const all = news(g, 6);
    expect(all[0].what).toBe("soon");
    expect(all.find((e) => e.row < 0)).toMatchObject({ what: "swap", n: 4 });
    expect(foxes.map((r) => r.row)).toEqual([1, 0, 3, 2, 4]);
    expect([bruin.row, hawk.row]).toEqual([0, 1]);
    // And the time after it is the ones below.
    expect(partners(g.fete!)).toEqual([[1, 2], [3, 4]]);
    g.fete!.clock = 1;
    ticks(g, 1);
    expect(foxes.map((r) => r.row)).toEqual([2, 0, 4, 1, 3]);
  });

  it("leaves whoever is nearly in to get on with it, and does not start before anybody has come", () => {
    const g = quiet("band");
    run(g, BAND.first + 5);
    expect(g.fete!.n).toBe(0);
    g.wave = 1;
    g.fete!.clock = 1;
    const fox = raider(g, "fox", 0, 0.5, { daze: 1e6 });
    ticks(g, 1);
    expect([g.fete!.n, fox.row]).toEqual([1, 0]);
  });
});

describe("the sun", () => {
  it("goes to another lane every so often, the one it said it would", () => {
    const g = quiet("sun");
    for (let i = 0; i < 12; i++) {
      const { at, then } = g.fete!;
      expect(then).not.toBe(at);
      run(g, SUN.every);
      expect(g.fete!.at).toBe(then);
    }
  });

  it("has a chicken throw half as fast again, and her card come back in half the time", () => {
    const eggs = (row: number) => {
      const g = quiet("sun");
      expect(isLit(g, 2)).toBe(true);
      put(g, "henrietta", row, 1);
      raider(g, "fox", row, 7, { daze: 1e6, hp: 1e6 });
      let n = 0;
      run(g, SUN.every - 1, () => { n += g.events.filter((e) => e.type === "throw").length; });
      return n;
    };
    expect(eggs(2) / eggs(1)).toBeGreaterThan(1.3);
    const g = quiet("sun");
    place(g, "goldie", 2, 0);
    const lit = g.recharge.goldie!;
    g.recharge.goldie = 0;
    place(g, "goldie", 1, 0);
    expect(g.recharge.goldie).toBe(sec(rechargeOf(g, "goldie")));
    expect(lit).toBe(sec(rechargeOf(g, "goldie") / 2));
  });
});

describe("falling stars", () => {
  const marked = () => {
    const g = quiet("stars");
    expect(run(g, STAR.first + 1, () => g.fete!.things.length > 0)).toBe(true);
    return { g, at: g.fete!.things[0] };
  };

  it("give a chicken in the ring what a golden cob would, and take none", () => {
    const { g, at } = marked();
    put(g, "henrietta", at.row, at.col);
    const all = news(g, STAR.falls);
    expect(whats(all)).toContain("wish");
    expect([g.gold, g.fete!.had]).toEqual([0, 1]);
  });

  it("burn whoever is by one that comes down on the grass, and leave some corn", () => {
    const { g, at } = marked();
    const fox = raider(g, "fox", at.row, at.col + 0.5, { daze: 1e6, hp: 1000 });
    const far = raider(g, "fox", (at.row + 1) % 5, at.col + 0.5, { daze: 1e6, hp: 1000 });
    const had = g.corn;
    expect(whats(news(g, STAR.falls))).toContain("fizzle");
    expect([fox.hp, far.hp, g.corn - had]).toEqual([1000 - STAR.dmg, 1000, STAR.pays]);
  });

  it("land as long after the ring shows as the ring says", () => {
    const { g, at } = marked();
    const left = at.t;
    run(g, 20, () => !g.fete!.things.includes(at));
    expect(left).toBeLessThanOrEqual(sec(STAR.falls));
    expect(left).toBeGreaterThan(sec(STAR.falls) - 5);
  });
});

describe("tall corn on the harvest moon", () => {
  const corn = () => quiet("corn", { terrain: { stalks: [[2, 5], [2, 6]] } });

  it("pays whoever cuts it, once", () => {
    const g = corn();
    put(g, "goldie", 2, 5);
    const had = g.corn;
    ticks(g, 2);
    expect(g.corn - had).toBe(CORN_PAYS);
    ticks(g, 60);
    expect([g.fete!.had, g.fete!.things.length]).toEqual([1, 1]);
  });

  it("does not pay again for a square when a chicken is taken back and put down anew", () => {
    const g = corn();
    const had = g.corn;
    place(g, "goldie", 2, 5);
    ticks(g, 2);
    undo(g);
    ticks(g, 2);
    put(g, "goldie", 2, 5);
    ticks(g, 2);
    shoo(g, 2, 5);
    expect(g.fete!.had).toBe(1);
    expect(g.corn).toBeLessThanOrEqual(had + CORN_PAYS);
  });
});

describe("ghosts", () => {
  it("go through the first chicken they meet, and are eaten up with the second like anybody", () => {
    const g = quiet("sheets");
    const fox = raider(g, "fox", 2, 5, { sheet: 0, hp: 1e6 });
    const [front, back] = [put(g, "goldie", 2, 4), put(g, "goldie", 2, 1)];
    const all = news(g, 20);
    expect(whats(all)).toEqual(["through", "unsheet"]);
    expect(front.hp).toBe(front.maxHp);
    expect([g.birds.includes(front), g.birds.includes(back) && back.hp === back.maxHp]).toEqual([true, false]);
    expect(fox.sheet).toBe(-1);
  });

  it("are some of those on foot, and never a boss, nor anybody who flies", () => {
    const g = quiet("sheets");
    const all = Array.from({ length: 60 }, (_, i) => raider(g, i < 40 ? "fox" : i < 50 ? "hawk" : "bruin", i % 5, COLS + 1));
    ticks(g, 1);
    const ghosts = all.filter((r) => r.sheet === 0);
    expect(ghosts.length).toBeGreaterThan(8);
    expect(ghosts.length).toBeLessThan(28);
    expect(ghosts.every((r) => r.kind === "fox")).toBe(true);
  });
});

describe("rockets", () => {
  const left = (n = 1) => {
    const g = quiet("rockets");
    expect(run(g, 120, () => g.drops.length === n)).toBe(true);
    return g;
  };

  it("keep, one to a lane, and no more than there is room for", () => {
    const g = left(ROCKET.most);
    run(g, 60);
    expect(g.drops.length).toBe(ROCKET.most);
    expect(new Set(g.drops.map((d) => Math.floor(d.restY))).size).toBe(ROCKET.most);
  });

  it("send everybody up the lane back, dazed, and nobody in another", () => {
    const g = left();
    const d = g.drops[0], row = Math.floor(d.restY);
    const [fox, other, past] = [raider(g, "fox", row, 6, { hp: 1000 }), raider(g, "fox", (row + 1) % 5, 6, { hp: 1000 }), raider(g, "fox", row, d.x - 1.2, { hp: 1000 })];
    const had = g.corn;
    expect(act(g, { k: "corn", x: d.x, y: d.y, r: 0.05 })).toBe(true);
    expect([fox.hp, fox.daze > 0]).toEqual([1000 - ROCKET.dmg, true]);
    expect([other.hp, past.hp, g.corn - had, g.fete!.had]).toEqual([1000, 1000, 0, 1]);
    run(g, 1);
    expect(fox.x).toBeCloseTo(6 + ROCKET.push, 0);
  });

  it("go off under whoever treads on one, which does not count as the player's", () => {
    const g = left();
    const d = g.drops[0], fox = raider(g, "fox", Math.floor(d.restY), d.x + 0.5, { hp: 1000 });
    expect(whats(news(g, 3))).toContain("rocket");
    expect([fox.hp, g.fete!.had]).toEqual([1000 - ROCKET.dmg, 0]);
  });

  it("are lit from the keys where somebody is nearest", () => {
    const g = left(3);
    const rows = g.drops.map((d) => Math.floor(d.restY));
    raider(g, "fox", rows[2], 7);
    raider(g, "fox", rows[1], 8);
    expect(Math.floor(handiest(g)!.restY)).toBe(rows[2]);
  });

  it("are what the loss was for want of, if one was lying in the lane", () => {
    const g = left();
    const row = Math.floor(g.drops[0].restY);
    put(g, "henrietta", row, 0);
    g.corn = 0;
    g.status = "lost";
    g.lostRow = row;
    g.lostTo = "fox";
    expect(lossAdvice(g, [...FLOCK_ORDER])).toContain("rocket");
  });
});

describe("every one of them", () => {
  const play = (level: Level, seed: number, seconds: number) => {
    const g = newGame(level, seed);
    const hand = pickLoadout(FLOCK_ORDER, level);
    ticks(g, seconds * HZ, () => { botStep(g, hand, { promote: true }); });
    return g;
  };

  it("is the same twice over from the same seed, and not from another", () => {
    for (const l of CALENDAR) {
      const [a, b, c] = [play(l, 7, 90), play(l, 7, 90), play(l, 8, 90)];
      expect(fingerprint(a), l.name).toBe(fingerprint(b));
      expect(fingerprint(a), l.name).not.toBe(fingerprint(c));
    }
  });

  it("takes nothing from the yard's own luck: the same raiders come as would have", () => {
    for (const l of CALENDAR) {
      const [a, b] = [newGame(l, 5), newGame({ ...l, fete: undefined }, 5)];
      run(a, 40);
      run(b, 40);
      expect([a.seed, a.queue.map((s) => [s.kind, s.row, s.at])], l.name).toEqual([b.seed, b.queue.map((s) => [s.kind, s.row, s.at])]);
    }
  });

  it("can be told apart by what the day has on when two devices compare yards", () => {
    for (const l of CALENDAR.filter((o) => o.fete !== "sheets")) {
      const g = play(l, 3, 40), before = fingerprint(g);
      g.fete!.clock++;
      expect(fingerprint(g), l.name).not.toBe(before);
    }
  });

  it("is worth one star on Easy, and is itself on what would be Hard", () => {
    for (const l of CALENDAR) {
      const g = newGame(atDifficulty(l, "easy"), 1);
      g.status = "won";
      expect(stars(g), l.name).toBe(1);
      expect(atDifficulty(l, "hard")).toBe(l);
    }
  });
});

it("is nowhere to be seen in any other night", () => {
  const g = newGame(LEVELS[9], 1);
  run(g, 30);
  expect("fete" in g).toBe(false);
  expect(g.raiders.every((r) => !("sheet" in r))).toBe(true);
});
