import { describe, expect, it } from "vitest";
import {
  BOREAS, DAILY_ID, DEN_YARDS, EGG_YARDS, ENDLESS, ENTRY, FLOCK_ORDER, HZ, LEVELS, RAIDERS, RAIDER_ORDER, SLEDGE, SPECIALS, STAND_YARDS, STOAT,
  VS_PACK, botStep, dailyLevel, doPower, fingerprint, hurt, isBoss, isHidden, lossAdvice, makeWave, newGame, pickLoadout, promote, step, type Game,
  type GameEvent, type Level, type Raider, type RaiderId,
} from "../index";
import { playOut, put, raider, run, ticks, yard } from "../testkit";

const COLD: Partial<Level> = { cold: { every: 9999, lasts: 1 } };
const NEW: RaiderId[] = ["stoat", "sledge", "boreas"];
const kinds = (g: Game) => g.raiders.map((r) => r.kind);
/** Runs a yard, keeping every event. */
const heard = (g: Game, seconds: number, log: GameEvent[] = []) => {
  run(g, seconds, () => void log.push(...g.events));
  return log;
};

describe("a stoat", () => {
  it("is not thrown at on snow until it is close to a chicken, and then by all of them", () => {
    const g = yard(COLD);
    put(g, "henrietta", 2, 0);
    put(g, "goldie", 2, 5);
    const r = raider(g, "stoat", 2, 9);
    expect(run(g, 10, () => g.shots.length > 0)).toBe(true);
    expect(r.x).toBeLessThan(5.5 + 1.61);
    expect(r.x).toBeGreaterThan(5.5 + 1.4);
    expect(isHidden(g, r)).toBe(false);
  });

  it("is seen past a certain square whoever is about, and by everyone where there is no snow", () => {
    const g = yard(COLD);
    put(g, "henrietta", 2, 0);
    const r = raider(g, "stoat", 2, 9);
    run(g, 20, () => g.shots.length > 0);
    expect(r.x).toBeCloseTo(STOAT.shows, 1);
    const green = yard();
    put(green, "henrietta", 2, 0);
    const s = raider(green, "stoat", 2, 9);
    run(green, 3, () => green.shots.length > 0);
    expect(s.x).toBeGreaterThan(8);
  });

  it("is hit by what was thrown at somebody else, and seen for some seconds after that", () => {
    const g = yard(COLD);
    put(g, "henrietta", 2, 0);
    const fox = raider(g, "fox", 2, 9);
    const r = raider(g, "stoat", 2, 7.5, { slow: 9999 });
    expect(run(g, 5, () => r.hp < r.maxHp)).toBe(true);
    expect(isHidden(g, r)).toBe(false);
    fox.fled = true;
    ticks(g, STOAT.seen * HZ - 5);
    // Thrown at in its own right by now, which keeps it in sight.
    expect(r.hp).toBeLessThanOrEqual(r.maxHp - 40);
    g.birds = [];
    g.shots = [];
    r.x = 9;
    ticks(g, STOAT.seen * HZ + 2);
    expect(isHidden(g, r)).toBe(true);
  });

  it("is shown up by a lantern, in the lanes either side as well once Dot has been promoted for it", () => {
    const g = yard(COLD);
    put(g, "dot", 2, 0);
    const [own, next] = [raider(g, "stoat", 2, 8.5), raider(g, "stoat", 3, 8.5)];
    expect([isHidden(g, own), isHidden(g, next)]).toEqual([false, true]);
    expect(promote(g, 2, 0, 2)).toBe(true);
    expect(isHidden(g, next)).toBe(false);
  });

  it("is nobody a power can be aimed at either, while it is hidden", () => {
    const g = yard(COLD);
    put(g, "duke", 2, 0);
    promote(g, 2, 0, 1);
    g.birds[0].power = 0;
    const r = raider(g, "stoat", 2, 8);
    expect(doPower(g, 2, 0)).toBe(false);
    hurt(g, r, 1);
    expect(doPower(g, 2, 0)).toBe(true);
  });
});

describe("a sledge of foxes", () => {
  it("gets up speed until a fox is left standing, and is stopped dead by the first chicken", () => {
    const g = yard();
    put(g, "tom", 2, 1);
    const r = raider(g, "sledge", 2, 9.5);
    const fox = raider(g, "fox", 3, 9.5);
    ticks(g, HZ);
    const early = 9.5 - r.x;
    expect(early).toBeLessThan(RAIDERS.fox.speed * 1.1);
    run(g, SLEDGE.run);
    const was = r.x;
    ticks(g, HZ);
    expect(was - r.x).toBeCloseTo(RAIDERS.sledge.speed, 2);
    expect(r.x).toBeLessThan(fox.x - 0.5);
    expect(run(g, 20, () => r.eating)).toBe(true);
    ticks(g, 2);
    expect(r.x).toBeGreaterThan(1.8);
    expect(r.shift).toBe(SLEDGE.run * HZ);
  });

  it("goes faster over ice", () => {
    const far = (ice?: [number, number][]) => {
      const g = yard({ terrain: { ice } });
      const r = raider(g, "sledge", 2, 6.99, { shift: 0 });
      ticks(g, HZ);
      return 6.99 - r.x;
    };
    expect(far([[2, 6]]) / far()).toBeCloseTo(SLEDGE.ice, 2);
    expect(far([[1, 6]])).toBe(far());
  });

  it("spills three foxes, one to a lane, and no further on than it had got", () => {
    const g = yard();
    raider(g, "sledge", 2, 6, { gold: true, slow: 300 });
    hurt(g, g.raiders[0], g.raiders[0].hp);
    step(g);
    expect(kinds(g)).toEqual(["fox", "fox", "fox"]);
    expect(g.raiders.map((r) => r.row).sort()).toEqual([1, 2, 3]);
    for (const r of g.raiders) expect([r.hp, r.slow, r.gold, r.x > 5.9 && r.x < 6.7]).toEqual([RAIDERS.fox.hp, 0, false, true]);
    expect(g.drops.filter((d) => d.gold)).toHaveLength(1);
    put(g, "pepper", 2, 6);
    run(g, 2);
    expect(g.raiders).toHaveLength(0);
    expect(g.tally.downed).toBe(4);
  });

  it("never lands one behind a chicken's back, off the grass or out in the hedge", () => {
    for (const [row, x] of [[0, 4], [4, 4], [2, 4], [2, -0.2], [0, ENTRY]]) {
      const g = yard();
      put(g, "henrietta", 1, 5);
      raider(g, "sledge", row, x);
      hurt(g, g.raiders[0], g.raiders[0].hp);
      step(g);
      expect(g.raiders).toHaveLength(3);
      for (const r of g.raiders) {
        expect(r.row >= 0 && r.row < 5 && r.x <= ENTRY && r.x >= Math.min(x, 0.1)).toBe(true);
        if (r.row === 1) expect(r.x).toBeGreaterThan(5.5);
      }
    }
  });

  it("goes with all three of them to a Pepper, a Shelly or a bale, and is as tough all the way through", () => {
    for (const set of [
      (h: Game) => put(h, "pepper", 2, 4),
      (h: Game) => { put(h, "shelly", 2, 3).armed = true; },
      (h: Game) => { h.raiders[0].x = 0; },
    ]) {
      const h = yard();
      raider(h, "sledge", 2, 5);
      set(h);
      run(h, 30, () => !h.raiders.length);
      expect(h.raiders).toHaveLength(0);
      expect(h.tally.downed).toBe(4);
    }
    const g = yard();
    raider(g, "sledge", 2, 5, { hp: RAIDERS.sledge.hp * 2, maxHp: RAIDERS.sledge.hp * 2 });
    hurt(g, g.raiders[0], g.raiders[0].hp + 60);
    step(g);
    expect(g.raiders.map((r) => [r.hp, r.maxHp])).toEqual(Array(3).fill([RAIDERS.fox.hp * 2 - 60, RAIDERS.fox.hp * 2]));
  });
});

describe("Boreas", () => {
  /** A quiet yard with him in the middle lane, about to put his head back. */
  const den = (x = 7) => {
    const g = yard();
    return { g, r: raider(g, "boreas", 2, x, { roar: 1 }) };
  };
  const howls = (log: GameEvent[]) => log.flatMap((e) => (e.type === "howl" ? [e.short] : []));
  const wind = BOREAS.windup / HZ;

  it("stands still with his head going back, howls, hurries whoever is near, and calls for more", () => {
    const { g, r } = den();
    const near = raider(g, "fox", 1, 8);
    const far = raider(g, "fox", 1, 1.5);
    ticks(g, BOREAS.windup - 1);
    expect([r.x, r.windup]).toEqual([7, BOREAS.windup - 1]);
    expect(near.keen).toBeUndefined();
    const log = heard(g, 0.1);
    expect(howls(log)).toEqual([false]);
    expect(g.raiders).toHaveLength(3 + BOREAS.calls);
    expect(kinds(g).slice(3).every((k) => k === "fox" || k === "weasel")).toBe(true);
    const was = [near.x, far.x];
    ticks(g, HZ);
    expect((was[0] - near.x) / (was[1] - far.x)).toBeCloseTo(BOREAS.hurry, 2);
    run(g, BOREAS.lasts);
    expect(near.keen).toBe(0);
  });

  it("does it again after a while, and never while he is still in the hedge", () => {
    const g = yard();
    raider(g, "boreas", 2, ENTRY);
    const log = heard(g, (ENTRY - BOREAS.out) / RAIDERS.boreas.speed);
    expect(howls(log)).toEqual([]);
    heard(g, BOREAS.first + BOREAS.every + 2 * wind + 1, log);
    expect(howls(log)).toHaveLength(2);
  });

  it("is spoilt by a crow, and by enough damage at once, and he waits before the next", () => {
    const crow = den(5);
    put(crow.g, "rusty", 1, 3).cd = Math.round(0.6 * HZ);
    const pepper = den();
    run(pepper.g, 0.3);
    put(pepper.g, "pepper", 2, 6);
    for (const { g, r } of [crow, pepper]) {
      const log = heard(g, BOREAS.every - 1);
      expect(howls(log)).toEqual([]);
      expect(log.filter((e) => e.type === "hush")).toHaveLength(1);
      expect([r.windup, g.raiders.length]).toEqual([0, 1]);
    }
    // One lane's worth of eggs is not enough.
    const { g } = den();
    for (const c of [1, 2, 3]) put(g, "henrietta", 2, c);
    expect(howls(heard(g, wind + 0.1))).toEqual([false]);
  });

  it("is cut short by a Tom in front of him, put there in time or there already", () => {
    for (const late of [false, true]) {
      const { g } = den();
      const near = raider(g, "fox", 1, 8);
      if (late) run(g, wind / 2);
      put(g, "tom", 2, 5);
      const log = heard(g, late ? wind / 2 + 0.05 : wind + 0.05);
      expect(howls(log)).toEqual([true]);
      expect(kinds(g)).toEqual(["boreas", "fox"]);
      expect(near.keen).toBeLessThanOrEqual((BOREAS.lasts * HZ) / 2);
      expect(near.keen).toBeGreaterThan(0);
    }
  });

  it("is a boss: a bale knocks him back and does not finish him", () => {
    expect(isBoss("boreas")).toBe(true);
    const { g, r } = den(-0.25);
    r.roar = 9999;
    run(g, 2);
    expect(g.bales[2].state).toBe("gone");
    expect(r.hp).toBeGreaterThan(RAIDERS.boreas.hp / 2);
    expect(r.x).toBeGreaterThan(0.5);
    expect(g.status).toBe("playing");
  });

  it("can be held off by the stand-in player about as often as Bruin, but not without an answer to the howl", () => {
    const night = (boss: RaiderId): Level => ({
      ...LEVELS[9], ...COLD, to: 30, boss, terrain: undefined,
      pool: { fox: [1, 0], bucket: [0.5, 0.1], weasel: [0.4, 0.1], badger: [0.4, 0.2], stoat: [0.1, 0.3] },
    });
    const held = (level: Level, ban: ("rusty" | "tom")[] = []) => {
      const cards = pickLoadout(FLOCK_ORDER, level, ban);
      return [1, 2, 3, 4, 5, 6].filter((n) => playOut(newGame(level, n * 7919), (g) => botStep(g, cards)).status === "won").length;
    };
    const [him, without] = [held(night("boreas")), held(night("boreas"), ["rusty", "tom"])];
    console.log(`Boreas: held ${him}/6, and ${without}/6 with neither Rusty nor Tom`);
    expect(him).toBeGreaterThanOrEqual(4);
    expect(without).toBeLessThan(him);
  }, 60000);
});

describe("where they come", () => {
  it("is nowhere yet but the sandbox: no night, no daily yard, no puzzle and no versus", () => {
    const days = Array.from({ length: 200 }, (_, i) => dailyLevel(new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10)));
    expect(days[0].id).toBe(DAILY_ID);
    for (const l of [...LEVELS, ...SPECIALS, ENDLESS, ...days, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS]) {
      expect(NEW.some((k) => l.pool[k] || l.boss === k || l.eggs?.raiders[k] || l.den?.pack.includes(k))).toBe(false);
    }
    expect(NEW.some((k) => VS_PACK.includes(k))).toBe(false);
    const box = { seed: 5 };
    expect(Array.from({ length: 60 }, (_, i) => makeWave(ENDLESS, i, box).spawns).flat().some((s) => NEW.includes(s.kind))).toBe(false);
    expect(NEW.every((k) => RAIDER_ORDER.includes(k))).toBe(true);
  });

  it("has something to say when one of them gets through", () => {
    const g = yard(COLD);
    put(g, "henrietta", 2, 0);
    g.corn = 0;
    Object.assign(g, { status: "lost", lostRow: 2 });
    const said = NEW.map((k) => lossAdvice(Object.assign(g, { lostTo: k }), ["henrietta", "rusty", "tom", "dot"]));
    expect(said[0]).toContain("Dot");
    expect(said[1]).toContain("Tom");
    expect(said[2]).toContain("Rusty");
  });

  it("plays the same twice over, howls and all", () => {
    const level: Level = { ...LEVELS[9], ...COLD, boss: "boreas", waves: 4, terrain: { ice: [[2, 5], [1, 4]] }, pool: { fox: [1, 0], stoat: [1, 0], sledge: [1, 0] } };
    const play = () => {
      const g = newGame(level, 11);
      const seen = new Set<Raider["kind"]>();
      ticks(g, 200 * HZ, () => { botStep(g, pickLoadout(FLOCK_ORDER, level)); for (const r of g.raiders) seen.add(r.kind); });
      return [fingerprint(g), [...seen].sort().join()];
    };
    expect(play()).toEqual(play());
    expect(play()[1]).toMatch(/boreas.*sledge.*stoat/);
  });
});
