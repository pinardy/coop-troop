import { describe, expect, it } from "vitest";
import {
  BOREAS, CHILL, DEN_YARDS, EGG_YARDS, ENDLESS, HZ, LEVELS, MUD, NOSE, PAIR, RAIDERS, ROAD, RUSH, SHAM, SPECIALS, STAND_YARDS, STRENGTH, TURNING, TUSKER,
  birdAt, dailyLevel, doPower, easyLevel, fingerprint, hardLevel, hurt, isMunching, isMuddy, isShamming, isSnap, levelById, longNight, lossAdvice, newGame,
  pairLevel, promote, shoo, spawn, versusLevel, type Game, type GameEvent, type HalfNews, type Level, type Raider, type RaiderId,
} from "../index";
import { put, raider, run, ticks, yard } from "../testkit";

const BOSS_NIGHTS: [number, RaiderId][] = [[5, "reynard"], [10, "bruin"], [15, "boreas"], [20, "tusker"], [25, "stilts"], [30, "percival"]];
const half = (over: Partial<Level> = {}) => yard({ halfway: true, ...over });
/** One that has just lost half its health. */
const beaten = (g: Game, kind: RaiderId, row = 2, x = 7) => raider(g, kind, row, x, { hp: RAIDERS[kind].hp * 0.5 });
/** One that has turned, and got over it. */
function turned(g: Game, kind: RaiderId, row = 2, x = 7): Raider {
  const r = beaten(g, kind, row, x);
  ticks(g, TURNING + 1);
  expect(r.half?.turn).toBe(0);
  return r;
}
/** Runs a yard, keeping what is told of a boss that has turned. */
function news(g: Game, seconds: number, until?: () => unknown): HalfNews[] {
  const log: HalfNews[] = [];
  run(g, seconds, () => {
    log.push(...g.events.filter((e): e is Extract<GameEvent, { type: "halfway" }> => e.type === "halfway").map((e) => e.what));
    return until?.();
  });
  return log;
}
const corn = (g: Game, row: number, x: number) => g.drops.push({ id: 900 + g.drops.length, x, y: row + 0.7, vx: 0, vy: 0, restY: row + 0.7, landed: true, life: 60 * HZ, value: 25 });

describe("a boss at half its health", () => {
  it("is on the boss nights of the main road, whoever plays them and however hard, with that boss", () => {
    for (const [id, boss] of BOSS_NIGHTS) {
      const l = levelById(id);
      for (const at of [l, pairLevel(l), easyLevel(l), hardLevel(l)]) expect([at.boss, at.halfway]).toEqual([boss, true]);
    }
  });

  it("is so nowhere with a time or a score to be held up against older ones", () => {
    const days = Array.from({ length: 60 }, (_, i) => dailyLevel(`2027-01-${1 + (i % 28)}`.replace(/-(\d)$/, "-0$1")));
    const others = [
      RUSH, pairLevel(RUSH), ENDLESS, ...SPECIALS, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS, ...days, versusLevel(0), versusLevel(1),
      ...ROAD.filter((l) => !BOSS_NIGHTS.some(([id]) => id === l.id)), ...LEVELS.map((_, i) => longNight(i)),
    ];
    for (const l of others) expect(l.halfway, l.name).toBeUndefined();
  });

  it("stands there for as long as it takes to turn, and neither walks nor bites", () => {
    for (const [, kind] of BOSS_NIGHTS) {
      const g = half();
      const r = beaten(g, kind);
      const b = put(g, "tom", 2, 6);
      const { hp } = b;
      expect(news(g, TURNING / HZ)).toEqual(["turn"]);
      expect([r.x, b.hp, g.raiders.length], kind).toEqual([7, hp, 1]);
    }
  });

  it("does not turn before that, nor where the night does not say so", () => {
    for (const [, kind] of BOSS_NIGHTS) {
      const g = half();
      const r = raider(g, kind, 2, 7, { hp: RAIDERS[kind].hp * 0.5 + 1 });
      run(g, 1);
      expect(r.half).toBeUndefined();
      const other = yard();
      const o = beaten(other, kind);
      expect(news(other, 12)).toEqual([]);
      expect(o.half).toBeUndefined();
    }
  });

  it("counts towards whether two yards are the same", () => {
    const [a, b] = [half(), half()];
    for (const g of [a, b]) turned(g, "bruin");
    expect(fingerprint(a)).toBe(fingerprint(b));
    b.raiders[0].half!.next++;
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });

  it("is sent out with as much of its health as is written down for that, on Hard and otherwise", () => {
    for (const [id, kind] of BOSS_NIGHTS) for (const [level, hard] of [[levelById(id), false], [hardLevel(levelById(id)), true]] as const) {
      const [now, before] = [level, { ...level, halfway: undefined }].map((l) => {
        const g = newGame(l, 1);
        spawn(g, kind, 2);
        return g.raiders.find((o) => o.kind === kind)!.maxHp;
      });
      expect(now / before).toBeCloseTo(STRENGTH[kind]?.[hard ? "hard" : "other"] ?? 1, 2);
    }
    expect(STRENGTH.boreas!.hard).toBeLessThan(1);
  });
});

describe("Reynard, half beaten", () => {
  const down = () => {
    const g = half();
    const r = turned(g, "reynard");
    expect(news(g, SHAM.first + 6, () => isShamming(r))).toEqual(["sign", "does"]);
    return { g, r };
  };

  it("shams dead, mends, and is not thrown at", () => {
    const g = half();
    put(g, "henrietta", 2, 0);
    const r = turned(g, "reynard");
    r.hp = 1000;
    expect(run(g, 8, () => isShamming(r))).toBe(true);
    g.shots.length = 0;
    r.hp = r.half!.was = 1000;
    const { x } = r;
    run(g, SHAM.lies - 0.5);
    expect([g.shots.length, r.x]).toEqual([0, x]);
    expect(r.hp).toBeCloseTo(1000 + SHAM.mends * (SHAM.lies - 0.5), -1);
    expect(news(g, 1)).toEqual(["over"]);
    expect(r.half!.next).toBeGreaterThan(0);
  });

  it("never mends past half", () => {
    const { g, r } = down();
    news(g, SHAM.lies);
    expect(r.hp).toBeLessThanOrEqual(r.maxHp / 2);
  });

  it("is found out by anybody put down beside him, in his lane or the next", () => {
    for (const row of [1, 2, 3]) {
      const { g, r } = down();
      put(g, "goldie", row, Math.floor(r.x) - 1);
      expect(news(g, 0.1)).toEqual(["foiled"]);
      expect([isShamming(r), r.daze > HZ]).toEqual([false, true]);
    }
  });

  it("is not by those who saw him go down, nor by one too far off", () => {
    const g = half();
    const r = turned(g, "reynard");
    put(g, "tom", 2, 6);
    run(g, 0.5);
    expect(run(g, 8, () => isShamming(r))).toBe(true);
    put(g, "goldie", 2, 1);
    expect(news(g, 1)).toEqual([]);
    expect(isShamming(r)).toBe(true);
  });

  it("is by a crow, and by anything that goes off", () => {
    const one = down();
    hurt(one.g, one.r, SHAM.poke + 1, true);
    expect(news(one.g, 0.1)).toEqual(["foiled"]);
    const two = down();
    const b = put(two.g, "rusty", 2, 3);
    promote(two.g, 2, 3, 1);
    b.power = 0;
    expect(doPower(two.g, 2, 3)).toBe(true);
    expect(news(two.g, 1)).toContain("foiled");
  });
});

describe("Bruin, half beaten", () => {
  it("puts his nose up, and goes to corn left lying in the next lane", () => {
    const g = half();
    const r = turned(g, "bruin");
    corn(g, 3, 5);
    expect(news(g, NOSE.first + 0.5)).toEqual(["sign"]);
    const { x } = r;
    ticks(g, NOSE.sign - HZ);
    expect([r.row, r.x, r.half!.to]).toEqual([2, x, 3]);
    expect(run(g, 1.5, () => r.row === 3)).toBe(true);
  });

  it("sits down to it, and is easier hit for as long as he eats", () => {
    const g = half();
    const r = turned(g, "bruin");
    corn(g, 2, r.x - 0.5);
    expect(run(g, 12, () => isMunching(r))).toBe(true);
    expect(g.drops).toHaveLength(0);
    const { hp, x } = r;
    hurt(g, r, 100);
    expect(hp - r.hp).toBeCloseTo(100 * NOSE.soft);
    run(g, NOSE.eats - 0.2);
    expect(r.x).toBe(x);
    // And then he has had enough for a while.
    expect(run(g, 1, () => !isMunching(r))).toBe(true);
    corn(g, 2, r.x);
    run(g, 1);
    expect(isMunching(r)).toBe(false);
  });

  it("goes where less is thrown if there is no corn, and stays where he is if that is there", () => {
    const g = half();
    for (const [row, n] of [[1, 2], [2, 2], [3, 0]]) for (let i = 0; i < n; i++) put(g, "dot", row, i);
    const r = turned(g, "bruin");
    r.hp = 4000;
    expect(run(g, 6, () => r.row !== 2)).toBe(true);
    expect(r.row).toBe(3);
    expect(news(g, 14)).toEqual([]);
    expect(r.row).toBe(3);
  });
});

describe("Boreas, half beaten", () => {
  const cold = { every: 9999, lasts: 1 };
  const howls = (g: Game, r: Raider) => {
    r.roar = 1;
    ticks(g, BOREAS.windup + 2);
  };

  it("howls the cold in, and nobody comes over the fence", () => {
    const g = half({ cold });
    const r = turned(g, "boreas");
    expect(isSnap(g)).toBe(false);
    howls(g, r);
    expect([isSnap(g), g.raiders.length]).toEqual([true, 1]);
    run(g, CHILL.lasts);
    expect(isSnap(g)).toBe(false);
  });

  it("brings none with Tom in front of him, nor where there is no winter", () => {
    const g = half({ cold });
    const r = turned(g, "boreas", 2, 6);
    put(g, "tom", 2, 5);
    howls(g, r);
    expect(isSnap(g)).toBe(false);
    const warm = half();
    const w = turned(warm, "boreas");
    howls(warm, w);
    expect(warm.raiders.length).toBe(1 + BOREAS.calls);
  });
});

describe("Tusker, half beaten", () => {
  it("rolls in the mud, and half of what is thrown stops there until it dries, but not a blast", () => {
    const g = half();
    const r = turned(g, "tusker");
    expect(news(g, 4, () => isMuddy(r))).toEqual(["sign", "does"]);
    const { hp } = r;
    hurt(g, r, 100);
    expect(hp - r.hp).toBe(100 * MUD.through);
    hurt(g, r, 100, true);
    expect(hp - r.hp).toBe(100 * MUD.through + 100);
    expect(news(g, MUD.dries + 0.1)).toContain("over");
    expect(isMuddy(r)).toBe(false);
  });

  it("gives it up if he is hit hard enough", () => {
    const g = half();
    const r = turned(g, "tusker");
    expect(run(g, 2, () => r.half!.at > 10)).toBe(true);
    hurt(g, r, MUD.spoil + 1);
    expect(news(g, 0.1)).toEqual(["foiled"]);
    expect([r.half!.at, isMuddy(r)]).toEqual([0, false]);
  });

  it("loses it all when he runs into Tom", () => {
    const g = half();
    const r = turned(g, "tusker");
    expect(run(g, 4, () => isMuddy(r))).toBe(true);
    put(g, "tom", 2, 3);
    r.roar = 1;
    expect(run(g, 1 + TUSKER.paw / HZ + 3, () => r.shift > 0)).toBe(true);
    expect(isMuddy(r)).toBe(false);
  });
});

describe("Stilts, half beaten", () => {
  /** Her with her neck back over two of them, having called and flown already. */
  function eyeing(first: "tom" | "henrietta") {
    const g = half();
    const r = turned(g, "stilts", 2, 7);
    Object.assign(r.wade!, { called: true, wings: 9000, over: [1, 2] });
    r.roar = 0;
    r.windup = 0;
    put(g, first, 2, 5);
    // She would sooner have somebody who throws, so with Tom out in front it is another who does not behind him.
    put(g, first === "tom" ? "goldie" : "henrietta", 2, 3);
    expect(run(g, 2, () => r.wade!.does === "stab" && r.windup > 0)).toBe(true);
    expect([r.wade!.col, r.half!.to]).toEqual([5, 3]);
    return { g, r };
  }
  const stabs = (g: Game) => {
    let into = "";
    run(g, 6, () => {
      into = g.events.map((e) => (e.type === "stab" ? `${e.col} ${e.into}` : "")).join("");
      return into !== "";
    });
    return into;
  };

  it("stabs the first if anybody is on it", () => {
    const { g } = eyeing("henrietta");
    expect(stabs(g)).toBe("5 bird");
    expect(birdAt(g, 2, 3)).not.toBeNull();
  });

  it("takes the second if the first has gone home", () => {
    const { g } = eyeing("henrietta");
    shoo(g, 2, 5);
    expect(stabs(g)).toBe("3 bird");
  });

  it("is stuck for longer with nobody on either, and as long as ever on Tom", () => {
    const { g, r } = eyeing("henrietta");
    for (const col of [5, 3]) shoo(g, 2, col);
    expect(stabs(g)).toBe("3 ground");
    expect(r.shift).toBeGreaterThan((PAIR.stuck - 0.2) * HZ);
    const tom = eyeing("tom");
    expect(stabs(tom.g)).toBe("5 tom");
    expect(tom.r.shift).toBeLessThan(PAIR.stuck * HZ - 30);
  });
});

it("says what might have been done about each of them, once it had turned", () => {
  const said = new Set<string>();
  for (const [, kind] of BOSS_NIGHTS) {
    const g = half();
    put(g, "henrietta", 2, 0);
    g.corn = 0;
    const r = raider(g, kind, 2, 5);
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: kind });
    const before = lossAdvice(g, ["henrietta"]);
    r.half = { turn: 0, next: 0, at: 0, on: 0, was: 1, to: -1 };
    const after = lossAdvice(g, ["henrietta"]);
    expect(after).toMatch(/^Half beaten/);
    expect(after).not.toBe(before);
    said.add(after);
  }
  expect(said.size).toBe(BOSS_NIGHTS.length);
});
