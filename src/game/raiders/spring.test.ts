import { describe, expect, it } from "vitest";
import {
  DEN_YARDS, EGG_YARDS, ENDLESS, FLOCK_ORDER, HZ, LEVELS, OTTER, RAIDERS, RAIDER_ORDER, ROUNDS, ROUNDS_FOR_TWO, SPECIALS, STAND_YARDS, STILTS, TOAD,
  VS_PACK, WINTER, birdAt, botStep, dailyLevel, fingerprint, hurt, isBoss, isDucked, isHopping, isReeling, isSwimming, letIn, lossAdvice,
  makeWave, newGame, pairLevel, pickLoadout, placeTool, sandboxLevel, shoo, step, toolAt, type FlockId, type Game, type GameEvent, type Level,
  type RaiderId, type ToolId,
} from "../index";
import { QUIET, Two, botIdeas, put as putDown, raider, run, ticks, yard } from "../testkit";

const NEW: RaiderId[] = ["otter", "toad", "stilts"];
/** The river in some lanes, and staying there. */
const still = (under: number[]) => ({ under, coming: [], was: [], clock: 1e6, seed: 1 });
/** A yard where nothing happens by itself, that tools can be put in, with the river up in some lanes. */
const wet = (under: number[] = [], over: Partial<Level> = {}) => {
  const g = yard({ id: 5, ...(under.length && { flood: { lanes: [0, 1, 2, 3, 4], every: 1e4, lasts: 1e4 } }), ...over });
  // By hand, so that it stays where it is put.
  if (under.length) g.flood = still(under);
  return g;
};
/** Somebody who was there before the river was. */
const put: typeof putDown = (g, ...at) => {
  const river = g.flood;
  g.flood = undefined;
  const b = putDown(g, ...at);
  g.flood = river;
  return b;
};
const stand = (g: Game, kind: ToolId, row: number, col: number) => {
  expect(placeTool(g, kind, row, col)).toBe(true);
  return toolAt(g, row, col)!;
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

describe("an otter", () => {
  const swims = (g: Game, row = 2, x = 7) => {
    const r = raider(g, "otter", row, x);
    ticks(g, 2);
    return r;
  };

  it("is in no hurry on grass, and goes better than twice as quick in a pond or a flooded lane", () => {
    const pace = (g: Game) => {
      const r = swims(g);
      const was = r.x;
      ticks(g, HZ);
      return (was - r.x) / RAIDERS.otter.speed;
    };
    expect(pace(wet())).toBeCloseTo(1, 2);
    expect(pace(wet([2]))).toBeCloseTo(OTTER.swim, 2);
    expect(pace(wet([], { terrain: { pond: [2] } }))).toBeCloseTo(OTTER.swim, 2);
  });

  it("has most of what is thrown go over it with its head under, till it is hit and has to come up", () => {
    const g = wet([2]);
    const r = swims(g);
    expect([isSwimming(r), isDucked(r)]).toEqual([true, true]);
    hurt(g, r, 20);
    expect(r.maxHp - r.hp).toBeCloseTo(20 * OTTER.under, 5);
    ticks(g, 2);
    expect([isSwimming(r), isDucked(r)]).toEqual([true, false]);
    const { hp } = r;
    hurt(g, r, 20);
    expect(hp - r.hp).toBe(20);
    run(g, OTTER.gasp + 0.05);
    expect(isDucked(r)).toBe(true);
  });

  it("takes all of a stone from Puddles, and of anything that goes straight through", () => {
    const g = wet([2]);
    const r = swims(g);
    const puddles = put(yard({ terrain: { pond: [2] } }), "puddles", 2, 0);
    hurt(g, r, 20, false, puddles);
    expect(r.maxHp - r.hp).toBe(20);
    ticks(g, OTTER.gasp * HZ + 2);
    expect(isDucked(r)).toBe(true);
    hurt(g, r, 20, true);
    expect(r.maxHp - r.hp).toBe(40);
  });

  it("comes up near a chicken, with honey on it, and near the henhouse", () => {
    const g = wet([2]);
    const r = swims(g, 2, 5.9);
    put(g, "tom", 2, 4);
    ticks(g, 2);
    expect(isDucked(r)).toBe(false);
    const h = wet([2]);
    const s = swims(h);
    s.slow = 100;
    ticks(h, 2);
    expect(isDucked(s)).toBe(false);
    const i = wet([2]);
    expect(isDucked(swims(i, 2, OTTER.shows - 0.1))).toBe(false);
  });

  it("looks across at water in the next lane, and then slips into it, but stays in water it has", () => {
    const g = wet([3]);
    const r = raider(g, "otter", 2, 7);
    ticks(g, OTTER.look - 1);
    expect([r.row, r.x, r.windup]).toEqual([2, 7, OTTER.look - 1]);
    const log = heard(g, 0.05);
    expect([r.row, of(log, "splash").length]).toEqual([3, 1]);
    run(g, 2);
    expect(r.row).toBe(3);
    const h = wet([2, 3]);
    const s = raider(h, "otter", 2, 7);
    run(h, 4);
    expect(s.row).toBe(2);
  });

  it("does not cross on top of a chicken, for water two lanes off, or once it is eating", () => {
    const g = wet([3]);
    put(g, "henrietta", 3, 6);
    const r = raider(g, "otter", 2, 6.6);
    ticks(g, 20);
    expect([r.row, r.windup]).toEqual([2, 0]);
    const h = wet([4]);
    const s = raider(h, "otter", 2, 7);
    run(h, 3);
    expect(s.row).toBe(2);
    const i = wet([3]);
    put(i, "tom", 2, 5);
    const t = raider(i, "otter", 2, 5.85, { eating: true });
    run(i, 2);
    expect([t.row, t.eating]).toEqual([2, true]);
  });
});

describe("a toad", () => {
  /** One about to crouch. */
  const sat = (g: Game, x = 7, row = 2) => raider(g, "toad", row, x, { shift: 0 });

  it("sits, crouches, and hops, and is still in between", () => {
    const g = wet();
    const r = sat(g);
    ticks(g, TOAD.crouch - 1);
    expect([r.x, r.windup, isHopping(r)]).toEqual([7, TOAD.crouch - 1, false]);
    const log = heard(g, 1);
    expect([of(log, "hop").length, of(log, "plop").length]).toEqual([1, 1]);
    expect(r.x).toBeCloseTo(7 - TOAD.hop, 5);
    const was = r.x;
    ticks(g, HZ);
    expect(r.x).toBe(was);
  });

  it("gets along at a fox's pace or slower", () => {
    const g = wet();
    const r = sat(g, 8.5);
    run(g, 20);
    expect((8.5 - r.x) / 20).toBeGreaterThan(0.12);
    expect((8.5 - r.x) / 20).toBeLessThan(RAIDERS.fox.speed);
  });

  it("has what is thrown go under it while it is up, and hit it when it is down", () => {
    const g = wet();
    const r = sat(g, 5.5);
    put(g, "duke", 2, 0);
    run(g, 2, () => isHopping(r));
    const { hp } = r;
    ticks(g, 60, () => {
      // A corn cob right where it is.
      if (isHopping(r)) g.shots.push({ ...shot(g), row: 2, x: r.x });
      return !isHopping(r);
    });
    expect(r.hp).toBe(hp);
    g.shots = [{ ...shot(g), row: 2, x: r.x - 0.05 }];
    ticks(g, 6);
    expect(r.hp).toBeLessThan(hp);
  });

  it("goes over the first chicken and not the second", () => {
    const g = wet();
    const [a, b] = [put(g, "henrietta", 2, 5), put(g, "henrietta", 2, 2)];
    const r = sat(g, 6.3);
    const log = heard(g, 6, () => r.x < 5.2 && !isHopping(r));
    expect(of(log, "hop").some((e) => e.big)).toBe(true);
    expect([a.hp, r.leapt]).toEqual([a.maxHp, true]);
    run(g, 40, () => r.eating);
    expect([r.eating, r.x > 2.5]).toEqual([true, true]);
    run(g, 2);
    expect(b.hp).toBeLessThan(b.maxHp);
  });

  it("clears fences, mud and a dug-in Shelly, but not Tom", () => {
    const g = wet([], { terrain: { mud: [[2, 6]] } });
    stand(g, "fence", 2, 4);
    const shelly = Object.assign(put(g, "shelly", 2, 2), { armed: true });
    const r = sat(g, 7);
    run(g, 40, () => r.x < 1.9);
    expect([r.x < 1.9, r.hp, birdAt(g, 2, 2), toolAt(g, 2, 4)?.hp, r.leapt]).toEqual([true, r.maxHp, shelly, toolAt(g, 2, 4)!.maxHp, undefined]);
    const h = wet();
    const tom = put(h, "tom", 2, 4);
    const s = sat(h, 6);
    run(h, 12);
    expect([s.x > 4.5, s.eating, tom.hp < tom.maxHp]).toEqual([true, true, true]);
  });

  it("cannot hop with honey on its feet, so it crawls and has to eat its way through", () => {
    const g = wet();
    const hen = put(g, "henrietta", 2, 4);
    const r = sat(g, 5.2);
    const log = heard(g, 12, () => {
      r.slow = 100;
      return r.eating;
    });
    expect([of(log, "hop").length, r.eating]).toEqual([0, true]);
    ticks(g, 60);
    expect(hen.hp).toBeLessThan(hen.maxHp);
  });

  it("is knocked out of the air by a crow", () => {
    const g = wet();
    const rusty = put(g, "rusty", 1, 3);
    rusty.cd = 9999;
    const r = sat(g, 6);
    expect(run(g, 2, () => isHopping(r))).toBe(true);
    rusty.cd = 0;
    ticks(g, 3);
    expect([isHopping(r), r.windup]).toEqual([false, 0]);
    expect(r.shift).toBeGreaterThan(HZ);
  });

  it("is let into the henhouse by its last hop", () => {
    const g = wet();
    sat(g, 0.4);
    run(g, 12);
    expect(g.bales[2].state).not.toBe("ready");
  });
});

/** Something thrown, that is in the air already. */
function shot(g: Game) {
  const h = structuredClone(g);
  h.shots = [];
  raider(h, "fox", 4, 8);
  put(h, "henrietta", 4, 0).cd = 0;
  run(h, 3, () => h.shots.some((s) => s.row === 4));
  return { ...h.shots.find((s) => s.row === 4)!, hit: [] };
}

describe("Stilts", () => {
  /** A quiet yard with her in the middle lane, about to draw her neck back. */
  const pond = (x = 7, over: Partial<Level> = {}, under: number[] = []) => {
    const g = wet(under, over);
    return { g, r: raider(g, "stilts", 2, x, { roar: 1 }) };
  };
  const ready = STILTS.stab / HZ;

  it("stands still with a square marked, and takes whoever is on it", () => {
    const { g, r } = pond();
    put(g, "henrietta", 2, 4);
    ticks(g, STILTS.stab - 1);
    expect([r.x, r.wade!.does, r.wade!.row, r.wade!.col, g.birds.length]).toEqual([7, "stab", 2, 4, 1]);
    const log = heard(g, 0.05);
    expect(of(log, "stab")).toEqual([{ type: "stab", row: 2, col: 4, into: "bird" }]);
    expect([g.birds.length, g.tally.lost, isReeling(r)]).toEqual([0, 1, false]);
  });

  it("gets her beak stuck if there is nobody there any more, or Tom, and everything does more to her", () => {
    for (const how of ["shoo", "tom"] as const) {
      const { g, r } = pond();
      if (how === "tom") put(g, "tom", 2, 4);
      else put(g, "henrietta", 2, 4);
      run(g, ready / 2);
      if (how === "shoo") expect(shoo(g, 2, 4)).toBe(true);
      const log = heard(g, ready / 2 + 0.1);
      expect(of(log, "stab").map((e) => e.into)).toEqual([how === "tom" ? "tom" : "ground"]);
      expect(isReeling(r)).toBe(true);
      const { hp, x } = r;
      hurt(g, r, 100);
      expect(hp - r.hp).toBeGreaterThan(140);
      run(g, 1);
      expect(r.x).toBe(x);
      run(g, STILTS.stuck);
      expect(isReeling(r)).toBe(false);
      if (how === "tom") expect(birdAt(g, 2, 4)!.maxHp - birdAt(g, 2, 4)!.hp).toBe(STILTS.peck);
    }
  });

  it("has her eye on throwers first, on nobody out of reach, and waits till she is out of the hedge", () => {
    const { g, r } = pond();
    put(g, "goldie", 2, 5);
    put(g, "henrietta", 2, 3);
    ticks(g, 2);
    expect([r.wade!.col, r.windup]).toEqual([3, 2]);
    const h = pond(8);
    put(h.g, "henrietta", 2, 0);
    ticks(h.g, 5);
    expect(h.r.windup).toBe(0);
    const i = pond(STILTS.out + 0.5);
    put(i.g, "henrietta", 2, 5);
    ticks(i.g, 10);
    expect(i.r.windup).toBe(0);
  });

  it("is put off by a crow", () => {
    const { g, r } = pond(5.5);
    put(g, "henrietta", 2, 3);
    put(g, "rusty", 1, 3).cd = 30;
    const log = heard(g, ready + 0.2);
    expect([of(log, "hush").length, of(log, "stab").length, g.birds.length]).toEqual([1, 0, 2]);
    expect(r.windup).toBe(0);
  });

  it("steps over two chickens in a lane, not a third, and never Tom", () => {
    const { g, r } = pond(6.3);
    const birds = [5, 4, 3].map((c) => put(g, "goldie", 2, c));
    r.roar = 99999;
    run(g, 60, () => r.eating);
    expect(r.wade!.over).toEqual([birds[0].id, birds[1].id]);
    expect([birds[0].hp, birds[1].hp]).toEqual([birds[0].maxHp, birds[1].maxHp]);
    expect(r.x).toBeCloseTo(3.92, 1);
    const h = pond(6);
    h.r.roar = 99999;
    const tom = put(h.g, "tom", 2, 4);
    run(h.g, 25, () => tom.hp < tom.maxHp);
    expect([h.r.wade!.over, h.r.eating, tom.hp < tom.maxHp]).toEqual([[], true, true]);
  });

  it("sets off an armed Shelly and treads on tools", () => {
    const { g, r } = pond(6);
    r.roar = 99999;
    Object.assign(put(g, "shelly", 2, 4), { armed: true });
    stand(g, "fence", 2, 5);
    run(g, 20);
    expect(r.hp).toBeLessThan(r.maxHp - 800);
    expect(g.kit!.out).toHaveLength(0);
  });

  it("calls the river up once when she is half beaten, if there is one, and then goes from lane to lane by wing", () => {
    const { g, r } = pond(7, {}, [4]);
    Object.assign(r, { roar: 99999, hp: r.maxHp / 2 });
    const log = heard(g, 40);
    expect(of(log, "riverCall")).toHaveLength(1);
    // Out of the lane it was in, and into hers next.
    expect(of(log, "flood").map((e) => [e.what, ...e.rows])).toEqual([["over", 4], ["coming", 2]]);
    const beats = of(log, "wingbeat");
    expect(beats.length).toBeGreaterThanOrEqual(2);
    expect(beats.every((e) => Math.abs(e.row - e.from) === 1)).toBe(true);
    const h = pond(7);
    Object.assign(h.r, { roar: 99999, hp: h.r.maxHp / 2 });
    const dry = heard(h.g, 30);
    expect([of(dry, "riverCall").length, of(dry, "wingbeat").length > 0]).toEqual([0, true]);
  });

  it("shows which lane she is off to first, makes for water, and does not come down on Tom", () => {
    const { g, r } = pond(6, {}, [3]);
    Object.assign(r, { roar: 99999, hp: 4000 });
    Object.assign(r.wade!, { called: true, wings: 1 });
    ticks(g, STILTS.fly - 1);
    expect([r.row, r.wade!.does, r.wade!.row]).toEqual([2, "fly", 3]);
    put(g, "tom", 3, 5);
    ticks(g, 3);
    expect([r.row, r.windup]).toEqual([2, 0]);
    run(g, 20, () => r.row !== 2);
    expect(r.row).toBe(1);
    expect(r.wade!.over).toEqual([]);
  });

  it("is a boss: a bale knocks her back, and no Dolly draws her", () => {
    expect(isBoss("stilts")).toBe(true);
    const { g, r } = pond(-0.25);
    run(g, 2);
    expect([g.bales[2].state, g.status, r.x > 0.5]).toEqual(["gone", "playing", true]);
    const h = pond(6);
    h.r.roar = 99999;
    put(h.g, "dolly", 1, 3);
    run(h.g, 6);
    expect(h.r.row).toBe(2);
  });

  it("can be held off by the stand-in player whichever chicken stays at home", () => {
    const level: Level = {
      ...WINTER[4], cold: undefined, terrain: undefined, boss: "stilts",
      pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], otter: [0.4, 0.1], toad: [0.3, 0.2] },
    };
    const held = (ban: FlockId[]) => {
      const cards = pickLoadout(FLOCK_ORDER, level, ban, 9);
      return [1, 2, 3, 4, 5].filter((n) => {
        const g = newGame(level, n * 7919);
        while (g.status === "playing" && g.tick < 40 * 60 * HZ) {
          botStep(g, cards);
          step(g);
        }
        return g.status === "won";
      }).length;
    };
    const won = [[], ["tom"], ["rusty"]].map((ban) => held(ban as FlockId[]));
    console.log(`Stilts: held ${won[0]}/5, ${won[1]}/5 without Tom and ${won[2]}/5 without Rusty`);
    expect(Math.min(...won)).toBeGreaterThanOrEqual(3);
  }, 90000);
});

describe("where they come", () => {
  it("is not in anything there was before: a night, a day, a puzzle, a versus night, the endless one or the rush", () => {
    const days = Array.from({ length: 400 }, (_, i) => dailyLevel(new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10)));
    for (const l of [...LEVELS, ...WINTER, ...SPECIALS, ENDLESS, ...days, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS]) {
      expect(NEW.some((k) => l.pool[k] || l.boss === k || l.eggs?.raiders[k] || l.den?.pack.includes(k))).toBe(false);
    }
    for (const r of [...ROUNDS, ...ROUNDS_FOR_TWO]) expect(NEW.some((k) => r.bosses.includes(k) || r.crowd[k])).toBe(false);
    expect(NEW.some((k) => VS_PACK.includes(k))).toBe(false);
    const box = { seed: 5 };
    expect(Array.from({ length: 60 }, (_, i) => makeWave(ENDLESS, i, box).spawns).flat().some((s) => NEW.includes(s.kind))).toBe(false);
    expect(RAIDER_ORDER.slice(RAIDER_ORDER.indexOf("otter")).slice(0, 3)).toEqual(NEW);
  });

  it("is the sandbox, which can let any of them in", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    for (const kind of NEW) expect(letIn(g, kind, 2)).toBe(true);
    expect(g.raiders.map((r) => r.kind)).toEqual(NEW);
  });

  it("has something to say when one of them gets through", () => {
    const g = wet();
    put(g, "henrietta", 2, 0);
    g.flood = still([2]);
    g.corn = 0;
    Object.assign(g, { status: "lost", lostRow: 2 });
    const said = (hand: FlockId[]) => NEW.map((k) => lossAdvice(Object.assign(g, { lostTo: k }), hand));
    const all = said(["henrietta", "tom", "clover", "puddles"]);
    expect([all[0].includes("Puddles"), all[1].includes("honey"), all[2].includes("Tom")]).toEqual([true, true, true]);
    expect(said(["henrietta"])[2]).toContain("Shoo");
    expect([...all, ...said(["henrietta"])].every((s) => !/undefined|null/.test(s))).toBe(true);
  });
});

describe("two devices", () => {
  it("agree through hops, dives and stabs, and a yard sent over whole in the middle goes on the same", () => {
    const level: Level = pairLevel({
      ...LEVELS[4], boss: "stilts", waves: 3, from: 6, to: 8, lull: 8, gap: 14, startCorn: 900, terrain: { pond: [1] },
      pool: { fox: [0.5, 0], otter: [1, 0], toad: [1, 0] },
    });
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "tom", "puddles"], ["goldie", "pip", "rusty", "pepper"]];
    const two = new Two(7, [newGame(level, 9), newGame(level, 9)], botIdeas(hands));
    const seen: Record<string, number> = { hop: 0, splash: 0, stab: 0 };
    two.run(110, (a) => {
      for (const e of a.g.events) if (e.type in seen) seen[e.type]++;
      if (a.g.tick % 97 === 0) for (const s of two.seats) s.g.raiders = JSON.parse(JSON.stringify(s.g.raiders));
    });
    two.expectSame();
    expect(Object.values(seen).every((n) => n > 0), JSON.stringify(seen)).toBe(true);
  }, 30000);

  it("notice at once if one of them thinks Stilts has her eye on another square", () => {
    const g = wet();
    raider(g, "stilts", 2, 7, { roar: 1 });
    put(g, "henrietta", 2, 4);
    ticks(g, 5);
    const h = structuredClone(g);
    h.raiders[0].wade!.col--;
    expect(fingerprint(h)).not.toBe(fingerprint(g));
  });
});

it("QUIET is a yard with no river, and all three walk up it", () => {
  const g = newGame({ ...QUIET, id: 5 }, 1);
  expect(g.flood).toBeUndefined();
  NEW.forEach((k, i) => raider(g, k, i, 8));
  run(g, 15);
  expect(g.raiders.every((r) => r.x < 7)).toBe(true);
});
