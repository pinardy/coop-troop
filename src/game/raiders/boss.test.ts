import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HONEY_TICKS, HZ, LEVELS, RAIDERS, REYNARD, birdAt, botStep, makePlan, newGame, pickLoadout, step,
  type Game, type GameEvent, type Terrain,
} from "../index";
import { playOut, put, raider, run as runOn, yard as quiet } from "../testkit";

/** A quiet yard with Reynard at `x` in lane `row`, about to go down into his first crouch. */
function yard(row: number, x: number, terrain?: Terrain) {
  const g = quiet({ terrain });
  return { g, r: raider(g, "reynard", row, x, { shift: 1 }) };
}

/** Runs the yard, keeping every event, until `until` is true. Returns whether it ever was. */
function run(g: Game, seconds: number, log: GameEvent[] = [], until?: () => boolean) {
  return runOn(g, seconds, () => {
    log.push(...g.events);
    return until?.();
  });
}

const crouch = REYNARD.crouch / HZ;

describe("Reynard", () => {
  it("crouches for a second without moving, then dashes", () => {
    const { g, r } = yard(2, 8);
    run(g, crouch - 0.05);
    expect(r.windup).toBeGreaterThan(50);
    expect(r.x).toBe(8);
    const log: GameEvent[] = [];
    run(g, 0.6, log);
    expect(log.filter((e) => e.type === "dash")).toHaveLength(1);
    expect(r.x).toBeLessThan(8 - REYNARD.dash + 0.01);
    expect(r.x).toBeGreaterThan(8 - REYNARD.dash - 0.2);
    expect(r.landAt).toBeNull();
  });

  it("does not crouch again for some seconds", () => {
    const { g, r } = yard(2, 8.3);
    run(g, 2, [], () => r.windup === 0 && r.x < 7);
    expect(run(g, REYNARD.every - 2.5, [], () => r.windup > 0)).toBe(false);
    expect(run(g, 3, [], () => r.windup > 0)).toBe(true);
  });

  it("pulls up in front of a chicken and never goes through her", () => {
    for (const x of [6.2, 6.8, 7.4]) {
      const { g, r } = yard(2, x);
      // Goldie throws nothing, so there is no quieter lane to tempt him.
      put(g, "goldie", 2, 5);
      expect(run(g, 8, [], () => r.eating)).toBe(true);
      expect(r.x).toBeGreaterThan(5.5);
      expect(birdAt(g, 2, 5)).toBeDefined();
    }
  });

  it("is stopped by a chicken put down in the middle of a dash", () => {
    const { g, r } = yard(2, 8);
    expect(run(g, 3, [], () => r.landAt !== null)).toBe(true);
    put(g, "goldie", 2, 6);
    run(g, 0.5);
    expect(r.x).toBeGreaterThan(6.5);
    expect(r.x).toBeLessThan(6.95);
  });

  it("runs into Tom and sees stars", () => {
    const { g, r } = yard(2, 7.6);
    put(g, "tom", 2, 5);
    expect(run(g, 3, [], () => r.daze > 0)).toBe(true);
    expect(r.x).toBeCloseTo(5.9, 5);
    run(g, REYNARD.bump - 0.1);
    expect(birdAt(g, 2, 5)!.hp).toBe(birdAt(g, 2, 5)!.maxHp);
    run(g, 1.5);
    expect(birdAt(g, 2, 5)!.hp).toBeLessThan(birdAt(g, 2, 5)!.maxHp);
  });

  it("bites hard, but flattens nobody", () => {
    const { g, r } = yard(2, 4.9);
    r.shift = 99999;
    put(g, "tom", 2, 4);
    run(g, 5);
    const left = birdAt(g, 2, 4)!.hp;
    expect(left).toBeLessThan(birdAt(g, 2, 4)!.maxHp - 200);
    expect(left).toBeGreaterThan(birdAt(g, 2, 4)!.maxHp / 2);
  });

  it("a crow spoils the crouch, and he waits before the next", () => {
    const { g, r } = yard(2, 6);
    put(g, "rusty", 1, 3);
    const log: GameEvent[] = [];
    // Rusty takes a second to draw breath, so start the crouch just before he crows.
    r.shift = Math.round(0.6 * HZ);
    expect(run(g, 3, log, () => g.events.some((e) => e.type === "crow"))).toBe(true);
    run(g, 3, log);
    expect(r.windup).toBe(0);
    expect(log.some((e) => e.type === "dash")).toBe(false);
    expect(r.x).toBeGreaterThan(6);
  });

  it("a crow in the middle of a dash ends it", () => {
    const { g, r } = yard(2, 8);
    run(g, 3, [], () => r.landAt !== null);
    r.push = 0.5;
    step(g);
    expect(r.landAt).toBeNull();
  });

  it("honey halves the dash", () => {
    const { g, r } = yard(2, 8);
    r.slow = HONEY_TICKS;
    run(g, crouch + 0.3);
    expect(8 - r.x).toBeGreaterThan(REYNARD.dash * REYNARD.honeyed - 0.05);
    expect(8 - r.x).toBeLessThan(REYNARD.dash * REYNARD.honeyed + 0.2);
  });

  it("an armed Shelly goes off under a dash", () => {
    const { g, r } = yard(2, 8);
    put(g, "shelly", 2, 6);
    g.birds[0].armed = true;
    run(g, crouch + 0.6);
    expect(g.birds).toHaveLength(0);
    expect(r.hp).toBe(r.maxHp - 900);
  });

  it("slips into the next lane with fewer throwers in it", () => {
    const { g, r } = yard(2, 8.2);
    put(g, "henrietta", 2, 1);
    put(g, "henrietta", 2, 2);
    put(g, "henrietta", 1, 2);
    const log: GameEvent[] = [];
    run(g, crouch + 0.2, log);
    expect(log.some((e) => e.type === "dash")).toBe(true);
    expect(r.row).toBe(3);
    expect(r.x).toBeGreaterThan(8.1);
  });

  it("changes his mind if the lane he is eyeing is filled while he is down", () => {
    const { g, r } = yard(4, 8.2);
    put(g, "henrietta", 4, 1);
    run(g, crouch / 2);
    put(g, "henrietta", 3, 1);
    run(g, crouch);
    expect(r.row).toBe(4);
    expect(r.x).toBeLessThan(7);
  });

  it("stays in his lane once he is close, where there would be no answering it", () => {
    const { g, r } = yard(2, REYNARD.slipFrom - 0.1);
    put(g, "henrietta", 2, 0);
    run(g, 6);
    expect(r.row).toBe(2);
  });

  it("never dashes the last squares to the henhouse", () => {
    for (const x of [5, 4, 3.4, 3, 2]) {
      const { g, r } = yard(2, x);
      let was = r.x;
      while (r.x > 0.5) {
        step(g);
        // Anything quicker than a walk is a dash.
        if (was - r.x > 0.02) expect(r.x).toBeGreaterThanOrEqual(REYNARD.floor - 1e-9);
        was = r.x;
      }
    }
  });

  it("keeps out of water, pulls up at mud, and does not dash through either", () => {
    const wet = yard(2, 8.2, { pond: [1, 3] });
    put(wet.g, "henrietta", 2, 1);
    run(wet.g, 6);
    expect(wet.r.row).toBe(2);

    const swimming = yard(1, 8.2, { pond: [1] });
    const log: GameEvent[] = [];
    run(swimming.g, 10, log);
    expect(log.some((e) => e.type === "dash")).toBe(false);
    expect(swimming.r.x).toBeLessThan(8);

    const bog = yard(2, 8.2, { mud: [[2, 6]] });
    run(bog.g, crouch + 0.35);
    expect(bog.r.x).toBeGreaterThan(6.9);
    expect(bog.r.x).toBeLessThanOrEqual(7);
  });

  it("calls two weasels in at half health, once", () => {
    const { g, r } = yard(2, 8);
    r.shift = 99999;
    run(g, 1);
    expect(g.raiders).toHaveLength(1);
    r.hp = r.maxHp / 2;
    const log: GameEvent[] = [];
    run(g, 5, log);
    r.hp = 100;
    run(g, 5, log);
    expect(log.filter((e) => e.type === "roar")).toHaveLength(1);
    expect(g.raiders.filter((w) => w.kind === "weasel").map((w) => w.row)).toEqual([1, 3]);
  });

  it("a bale knocks him back and does not finish him", () => {
    const { g, r } = yard(2, -0.25);
    run(g, 2);
    expect(g.bales[2].state).toBe("gone");
    expect(r.hp).toBeGreaterThan(RAIDERS.reynard.hp / 2);
    expect(r.hp).toBeLessThan(RAIDERS.reynard.hp * 0.6);
    expect(r.x).toBeGreaterThan(1.5);
    expect(g.status).toBe("playing");
  });

  it("comes once, with the last wave of night 5, and on no other night", () => {
    for (const level of LEVELS) {
      for (const seed of [1, 2, 3]) {
        const plan = makePlan(level, seed);
        const at = plan.flatMap((w, i) => w.spawns.filter((s) => s.kind === "reynard").map(() => i));
        expect(at).toEqual(level.id === 5 ? [plan.length - 1] : []);
      }
    }
  });
});

describe("night 5 with Reynard", () => {
  // That it can be held without Shelly or Pepper, and is lost by doing nothing, is checked with every other night in sim.test.ts.
  it("is held most of the time by the stand-in player, but not always", () => {
    const cards = pickLoadout(FLOCK_ORDER.slice(0, 6), LEVELS[4]);
    const seeds = Array.from({ length: 12 }, (_, i) => (i + 1) * 7919);
    const held = seeds.filter((seed) => playOut(newGame(LEVELS[4], seed), (g) => botStep(g, cards)).status === "won").length;
    console.log(`night 5: held ${held}/12`);
    expect(held).toBeGreaterThanOrEqual(8);
    expect(held).toBeLessThan(12);
  }, 60000);
});
