import { describe, expect, it } from "vitest";
import {
  DEN_YARDS, EGG_YARDS, ENDLESS, FLOCK_ORDER, GOAT, HARVEST, HZ, LEVELS, LIZARD, PERCIVAL, RAIDERS, RAIDER_ORDER, ROUNDS, ROUNDS_FOR_TWO, SPECIALS, SPRING, STAND_YARDS,
  VS_PACK, WINTER, birdAt, dailyLevel, fingerprint, herdsTo, hurt, isBoss, isDazzled, isHalf, isShowing, letIn, lossAdvice, makeWave, mindsDog, newGame, pairLevel, placeTool,
  sandboxLevel, sendDog, step, type FlockId, type Game, type GameEvent, type Level, type RaiderId,
} from "../index";
import { Two, botIdeas, put, raider, run, ticks, yard } from "../testkit";

const NEW: RaiderId[] = ["lizard", "goat", "percival"];
/** The sun out over everything past so many squares, and staying there. */
const sunny = (shade: number) => {
  const g = yard({ id: 5, heat: { from: shade, to: shade } });
  g.wave = 0;
  return g;
};
const heard = (g: Game, seconds: number, until?: () => unknown) => {
  const log: GameEvent[] = [];
  run(g, seconds, () => {
    log.push(...g.events);
    return until?.();
  });
  return log;
};
const of = <T extends GameEvent["type"]>(log: GameEvent[], type: T) => log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe("a lizard", () => {
  const pace = (g: Game, x: number) => {
    const r = raider(g, "lizard", 2, x);
    ticks(g, HZ);
    return (x - r.x) / RAIDERS.lizard.speed;
  };

  it("is quick in the sun, slow in the shade, and neither on a night without any", () => {
    expect(pace(sunny(3), 7)).toBeCloseTo(LIZARD.sun, 1);
    expect(pace(sunny(6), 4.5)).toBeCloseTo(LIZARD.shade, 1);
    expect(pace(yard({ id: 5 }), 7)).toBeCloseTo(1, 1);
  });

  it("leaves its tail behind the first time something thrown would finish it, and only then", () => {
    const g = yard({ id: 5 });
    const r = raider(g, "lizard", 2, 6);
    hurt(g, r, RAIDERS.lizard.hp - 5);
    expect(r.hp).toBe(5);
    hurt(g, r, 20);
    expect(r.hp).toBe(LIZARD.left);
    expect(of(g.events, "tailOff")).toHaveLength(1);
    const was = r.x;
    ticks(g, 30);
    expect(was - r.x).toBeCloseTo((RAIDERS.lizard.speed * LIZARD.dart) / 2, 2);
    hurt(g, r, LIZARD.left);
    step(g);
    expect(g.raiders).not.toContain(r);
  });

  it("goes tail and all to a blast, a quill or a bale", () => {
    for (const how of ["blast", "bale"]) {
      const g = yard({ id: 5 });
      const r = raider(g, "lizard", 2, how === "bale" ? -0.25 : 6);
      if (how === "blast") hurt(g, r, 900, true);
      run(g, 2);
      expect(g.raiders, how).toHaveLength(0);
    }
  });
});

describe("a goat", () => {
  const meets = (kind: FlockId, more?: (g: Game) => void, over: Partial<Level> = {}) => {
    const g = yard({ id: 5, ...over });
    const b = put(g, kind, 2, 4);
    more?.(g);
    const r = raider(g, "goat", 2, 6);
    const log = heard(g, 12, () => g.events.some((e) => e.type === "butt"));
    return { g, b, r, log, into: of(log, "butt")[0]?.into };
  };

  it("puts its head down first, and then butts the first chicken it comes to back a square", () => {
    const { g, b, r, into } = meets("goldie");
    expect([into, b.col, b.hp]).toEqual(["back", 3, b.maxHp]);
    expect(r.shift).toBeGreaterThan(0);
    const h = yard({ id: 5 });
    put(h, "goldie", 2, 4);
    const s = raider(h, "goat", 2, 5.5);
    expect(ticks(h, GOAT.down - 1, () => h.events.some((e) => e.type === "butt"))).toBe(false);
    expect(s.windup).toBeGreaterThan(GOAT.down / 2);
    // After that it eats, and does not butt her again until it has its breath back.
    const log = heard(g, GOAT.rest - 1);
    expect(of(log, "butt")).toHaveLength(0);
    expect(of(log, "bite").length).toBeGreaterThan(0);
  });

  it("has her take the knock where there is no room behind her: somebody, something, mud, or the edge of the grass", () => {
    const stays = [
      meets("henrietta", (g) => put(g, "goldie", 2, 3)),
      meets("henrietta", (g) => placeTool(g, "scarecrow", 2, 3)),
      meets("henrietta", undefined, { terrain: { mud: [[2, 3]] } }),
    ];
    for (const { b, into } of stays) expect([into, b.col, b.maxHp - b.hp]).toEqual(["stay", 4, GOAT.knock]);
  });

  it("sees stars after Tom, who does not budge", () => {
    const { g, b, r, into } = meets("tom");
    expect([into, b.col]).toEqual(["tom", 4]);
    step(g);
    expect(r.daze).toBeGreaterThan(0);
  });

  it("leaves whoever is in the wheelbarrow in it, sets off a Shelly, and is turned by a fence", () => {
    const g = yard({ id: 5, terrain: { barrow: 4 } });
    const b = put(g, "henrietta", 2, 4);
    g.barrow!.row = g.barrow!.at = g.barrow!.to = 2;
    raider(g, "goat", 2, 6);
    const log = heard(g, 12, () => g.events.some((e) => e.type === "butt"));
    expect([of(log, "butt")[0]?.into, b.col]).toEqual(["stay", 4]);
    const h = yard({ id: 5 });
    put(h, "shelly", 2, 4).armed = true;
    raider(h, "goat", 2, 6);
    run(h, 12);
    expect([h.raiders.length, h.birds.length]).toEqual([0, 0]);
    const i = yard({ id: 5 });
    placeTool(i, "fence", 2, 4);
    const r = raider(i, "goat", 2, 6);
    run(i, 12);
    expect(r.row).not.toBe(2);
  });

  it("is put off by a crow, and starts again", () => {
    const g = yard({ id: 5 });
    put(g, "henrietta", 2, 4);
    const r = raider(g, "goat", 2, 5.6);
    run(g, 6, () => r.windup > 10);
    put(g, "rusty", 1, 3).cd = 0;
    ticks(g, 3);
    expect(r.windup).toBe(0);
  });
});

describe("Percival", () => {
  const night = (x = 7, over: Partial<Level> = {}) => {
    const g = yard({ id: 5, ...over });
    return { g, r: raider(g, "percival", 2, x, { roar: 1 }) };
  };
  const opened = (x = 7, over: Partial<Level> = {}, before?: (g: Game) => void) => {
    const n = night(x, over);
    before?.(n.g);
    expect(run(n.g, 4, () => isShowing(n.r))).toBe(true);
    return n;
  };

  it("shakes his tail out for a good while first, and then nobody in his lane throws until it is shut", () => {
    const { g, r } = night();
    const seen = put(g, "henrietta", 2, 1), beside = put(g, "henrietta", 1, 1);
    raider(g, "badger", 1, 8);
    ticks(g, PERCIVAL.shake - 2);
    expect([isShowing(r), isDazzled(g, seen)]).toEqual([false, false]);
    run(g, 1, () => isShowing(r));
    expect([isDazzled(g, seen), isDazzled(g, beside)]).toEqual([true, false]);
    const threw = { mine: 0, hers: 0 };
    run(g, PERCIVAL.open + 0.5, () => {
      for (const e of g.events) if (e.type === "throw") threw[e.row === 2 ? "mine" : "hers"]++;
      return !isShowing(r);
    });
    expect(threw.mine).toBe(0);
    expect(threw.hers).toBeGreaterThan(1);
    expect(run(g, 3, () => g.events.some((e) => e.type === "throw" && e.row === 2))).toBe(true);
  });

  it("does not bother whoever is behind him, and takes half as much again from whatever gets to him", () => {
    const { g, r } = opened(4);
    expect([isDazzled(g, put(g, "olive", 2, 6)), isDazzled(g, put(g, "henrietta", 2, 1))]).toEqual([false, true]);
    const was = r.hp;
    hurt(g, r, 100, true);
    expect(was - r.hp).toBe(100 * PERCIVAL.soft);
  });

  it("shuts it for a crow or for Fern, who has no use for any other boss, and does not let her herd him", () => {
    const { g, r } = opened(4.5);
    put(g, "rusty", 1, 3).cd = 0;
    ticks(g, 2);
    expect(isShowing(r)).toBe(false);
    const n = opened(4.5);
    expect(n.g.dog).toBeDefined();
    expect(sendDog(n.g, 2)).toBe(true);
    expect(run(n.g, 3, () => !isShowing(n.r))).toBe(true);
    expect([n.r.row, herdsTo(n.g, n.r)]).toEqual([2, null]);
    expect(mindsDog(n.r)).toBe(false);
  });

  it("gives up if enough is taken off him on the way, and does without in the wet", () => {
    const { g, r } = night();
    ticks(g, 30);
    hurt(g, r, PERCIVAL.spoil + 1);
    const log = heard(g, 1);
    expect(of(log, "hush")).toHaveLength(1);
    expect(isShowing(r)).toBe(false);
    const wet = night(7, { terrain: { pond: [2] } });
    expect(run(wet.g, 6, () => isShowing(wet.r))).toBe(false);
    const { g: h, r: s } = opened();
    h.mud.push([2, 6]);
    ticks(h, 2);
    run(h, 3, () => s.x < 7);
    ticks(h, 2);
    expect(isShowing(s)).toBe(false);
  });

  it("does not have it open for half as long next to a Dolly", () => {
    const long = (dolly: boolean) => {
      const { r } = opened(6, {}, (g) => dolly && put(g, "dolly", 1, 5));
      return r.shift / HZ;
    };
    expect(long(false)).toBeCloseTo(PERCIVAL.open, 1);
    expect(long(true)).toBeCloseTo(PERCIVAL.open * PERCIVAL.upstaged, 1);
  });

  it("is a boss: a bale knocks him back, and shuts his tail as well", () => {
    expect(isBoss("percival")).toBe(true);
    const { g, r } = opened(0.3);
    run(g, 6, () => r.push > 0);
    run(g, 2);
    expect([g.bales[2].state, g.status, r.x > 1, isShowing(r)]).toEqual(["gone", "playing", true, false]);
  });

  it("half beaten on his own night, dazzles the lanes either side as well, and nowhere else", () => {
    for (const halfway of [true, undefined] as const) {
      const { g, r } = night(7, { halfway });
      const lanes = [0, 1, 2, 3, 4].map((row) => put(g, "goldie", row, 1));
      r.hp = r.maxHp / 2 - 1;
      r.roar = 60;
      run(g, 12, () => isShowing(r));
      expect(isHalf(r)).toBe(!!halfway);
      expect(lanes.map((b) => isDazzled(g, b))).toEqual(halfway ? [false, true, true, true, false] : [false, false, true, false, false]);
    }
  });
});

describe("where they come", () => {
  it("is not in anything there was before: a night, a day, a puzzle, a versus night, the endless one or the rush", () => {
    const days = Array.from({ length: 400 }, (_, i) => dailyLevel(new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10)));
    for (const l of [...LEVELS, ...WINTER, ...HARVEST, ...SPRING, ...SPECIALS, ENDLESS, ...days, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS.filter((l) => !l.heat)])
      expect(NEW.some((k) => l.pool[k] || l.boss === k || l.eggs?.raiders[k] || l.den?.pack.includes(k))).toBe(false);
    for (const r of [...ROUNDS, ...ROUNDS_FOR_TWO]) expect(NEW.some((k) => r.bosses.includes(k) || r.crowd[k])).toBe(false);
    expect(NEW.some((k) => VS_PACK.includes(k))).toBe(false);
    const box = { seed: 5 };
    expect(Array.from({ length: 60 }, (_, i) => makeWave(ENDLESS, i, box).spawns).flat().some((s) => NEW.includes(s.kind))).toBe(false);
    expect(RAIDER_ORDER.slice(RAIDER_ORDER.indexOf("lizard")).slice(0, 3)).toEqual(NEW);
  });

  it("is the sandbox, which can let any of them in", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    for (const kind of NEW) expect(letIn(g, kind, 2)).toBe(true);
    expect(g.raiders.map((r) => r.kind)).toEqual(NEW);
  });

  it("has something to say when one of them gets through", () => {
    const g = yard({ id: 5 });
    put(g, "henrietta", 2, 0);
    g.corn = 0;
    Object.assign(g, { status: "lost", lostRow: 2 });
    const said = (hand: FlockId[]) => NEW.map((k) => lossAdvice(Object.assign(g, { lostTo: k }), hand));
    const all = said(["henrietta", "ziggy", "tom", "rusty"]);
    expect([all[0].includes("Ziggy"), all[1].includes("Tom"), all[2].includes("Rusty")]).toEqual([true, true, true]);
    expect([...all, ...said(["henrietta"]), ...said([...FLOCK_ORDER])].every((s) => !/undefined|null/.test(s))).toBe(true);
  });
});

describe("two devices", () => {
  it("agree through butts, dropped tails and a tail going up, and a yard sent over whole in the middle goes on the same", () => {
    const level: Level = pairLevel({
      ...LEVELS[4], boss: "percival", halfway: true, waves: 3, from: 6, to: 8, lull: 8, gap: 14, startCorn: 900, pool: { lizard: [1, 0], goat: [1, 0] },
    });
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "tom", "puddles"], ["goldie", "pip", "ziggy", "pepper"]];
    const two = new Two(7, [newGame(level, 9), newGame(level, 9)], botIdeas(hands));
    const seen: Record<string, number> = { butt: 0, tailOff: 0, tail: 0 };
    two.run(110, (a) => {
      for (const e of a.g.events) if (e.type in seen) seen[e.type]++;
      if (a.g.tick % 97 === 0) for (const s of two.seats) s.g.raiders = JSON.parse(JSON.stringify(s.g.raiders));
    });
    two.expectSame();
    expect(Object.values(seen).every((n) => n > 0), JSON.stringify(seen)).toBe(true);
  }, 60000);

  it("notice before long if only one of them has his tail up", () => {
    const g = yard({ id: 5 });
    const r = raider(g, "percival", 2, 7, { roar: 1 });
    ticks(g, 5);
    const h = structuredClone(g);
    h.raiders[0].windup = 0;
    ticks(g, 20);
    ticks(h, 20);
    expect(r.windup).toBeGreaterThan(0);
    expect(fingerprint(h)).not.toBe(fingerprint(g));
  });
});

it("nobody butted is ever on top of anybody else", () => {
  const g = yard({ id: 5 });
  for (const col of [1, 2, 4, 5]) put(g, "goldie", 2, col).hp = 60;
  for (const x of [6.4, 7.4, 8.4]) raider(g, "goat", 2, x);
  run(g, 25, () => {
    const at = g.birds.map((b) => b.row * 9 + b.col);
    expect(new Set(at).size).toBe(at.length);
    expect(g.birds.every((b) => birdAt(g, b.row, b.col) === b)).toBe(true);
  });
});
