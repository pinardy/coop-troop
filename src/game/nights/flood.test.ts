import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, FLOOD_WARNING, HARVEST, HZ, LEVELS, RAIDER_ORDER, ROAD, SPRING, SUMMER, WADING, WINTER, atDifficulty, botStep, canBurn, challengeMet, clearSand,
  drain, floodComing, floodIn, floodLeft, groundFor, isFlooded, isKeptDry, isSodden, isSpring, isWading, levelById, lossAdvice, newGame, pairLevel, pickLoadout,
  place, placeTool, sandboxLevel, spawn, step, takesHandicaps, takesTools, toolAt, whyNot, as, type BotOptions, type FlockId, type Game, type Level,
} from "../index";
import { botIdeas, playOut, put, raider, run, ticks, Two, yard } from "../testkit";

/** A yard with a river that stays wherever a test puts it. */
const RIVER: Partial<Level> = { flood: { lanes: [1, 2, 3], every: 9999, lasts: 9999 } };
const rise = (g: Game, ...rows: number[]) => Object.assign(g.flood!, { under: rows, clock: 9999 * HZ });
const flooded = (rows = [2], over: Partial<Level> = {}) => {
  const g = yard({ ...RIVER, ...over });
  rise(g, ...rows);
  return g;
};
/** Eggs thrown over so many seconds. */
const thrown = (g: Game, seconds: number) => {
  let n = 0;
  run(g, seconds, () => void (n += g.events.filter((e) => e.type === "throw").length));
  return n;
};

describe("the river", () => {
  it("gives warning, comes up in a lane the night names, stays, and goes down", () => {
    const g = yard({ flood: { lanes: [1, 3], every: 20, lasts: 8 } });
    g.wave = 1;
    const seen: string[] = [];
    run(g, 60, () => g.events.forEach((e) => {
      if (e.type !== "flood") return;
      expect(e.rows.every((row) => row === 1 || row === 3)).toBe(true);
      seen.push(`${e.what} ${e.rows} ${Math.round(g.tick / HZ)}`);
      expect(e.rows.map((row) => [floodComing(g, row), isFlooded(g, row)])).toEqual([[e.what === "coming", e.what === "on"]]);
      if (e.what === "coming") expect([floodIn(g), floodLeft(g)]).toEqual([FLOOD_WARNING, 0]);
      if (e.what === "on") expect([floodIn(g), floodLeft(g)]).toEqual([0, 8]);
    }));
    const [a, b] = [seen[0].split(" ")[1], seen[3].split(" ")[1]];
    expect(seen).toEqual([`coming ${a} 14`, `on ${a} 20`, `over ${a} 28`, `coming ${b} 42`, `on ${b} 48`, `over ${b} 56`]);
    // Not the same lane twice running, when there is another.
    expect(a).not.toBe(b);
  });

  it("takes lanes that are side by side when it takes two, and waits for the first wave", () => {
    const g = yard({ flood: { lanes: [0, 1, 2, 3, 4], every: 10, lasts: 5, wide: 2 } });
    run(g, 30);
    expect(g.flood!.coming).toEqual([]);
    g.wave = 1;
    const lanes: number[][] = [];
    run(g, 150, () => g.events.forEach((e) => void (e.type === "flood" && e.what === "on" && lanes.push(e.rows))));
    expect(lanes.length).toBeGreaterThan(7);
    for (const [a, b] of lanes) expect(b).toBe(a + 1);
    expect(new Set(lanes.flat()).size).toBeGreaterThan(3);
  });

  it("takes nothing from the yard's own luck", () => {
    const [wet, dry] = [RIVER.flood, undefined].map((flood) => newGame({ ...levelById(8), flood: flood && { ...flood, every: 12, lasts: 1 } }, 5));
    const last = [wet, dry].map((g) => {
      const seen: string[] = [], met = new Set<number>();
      run(g, 45, () => {
        for (const r of g.raiders) if (!met.has(r.id)) {
          met.add(r.id);
          seen.push(`${r.kind} ${r.row}`);
        }
      });
      return [g.seed, seen];
    });
    expect(wet.flood!.was.length).toBeGreaterThan(0);
    expect(last[0]).toEqual(last[1]);
  });

  it("lets only Puddles and Brolly be put down in it", () => {
    const g = flooded();
    for (const kind of FLOCK_ORDER) {
      const swims = kind === "puddles" || kind === "brolly";
      expect(groundFor(g, kind, 2, 3), kind).toBe(swims ? "" : "water");
      expect(groundFor(g, kind, 1, 3), kind).toBe("");
    }
    g.recharge.henrietta = 0;
    expect(whyNot(g, "henrietta", 2, 3)).toBe("water");
    expect(place(g, "henrietta", 2, 3)).toBe(false);
    drain(g);
    expect(place(g, "henrietta", 2, 3)).toBe(true);
  });

  it("does not let Brolly on to a pond, which is deeper than her wellingtons", () => {
    const g = yard({ terrain: { pond: [1] } });
    expect([groundFor(g, "brolly", 1, 3), groundFor(g, "puddles", 1, 3)]).toEqual(["water", ""]);
  });

  it("halves what is thrown and scratched up in it, except by Puddles", () => {
    const eggs = (kind: FlockId, rows: number[]) => {
      const g = yard(RIVER);
      put(g, kind, 2, 1);
      rise(g, ...rows);
      raider(g, "badger", 2, 7, { hp: 1e7, daze: 1e7 });
      return thrown(g, 60);
    };
    expect(eggs("henrietta", [2]) / eggs("henrietta", [0])).toBeCloseTo(0.5, 1);
    expect(eggs("puddles", [2])).toBe(eggs("puddles", [0]));
    const corn = (rows: number[]) => {
      const g = yard(RIVER);
      put(g, "goldie", 2, 1);
      rise(g, ...rows);
      let n = 0;
      run(g, 200, () => { n += g.drops.length; g.drops = []; });
      return n;
    };
    expect(corn([2]) / corn([0])).toBeCloseTo(0.5, 0);
    expect(corn([2])).toBeLessThan(corn([0]));
  });

  it("does nothing to whoever is near a Brolly", () => {
    const g = yard(RIVER);
    const [near, far] = [put(g, "henrietta", 2, 3), put(g, "henrietta", 2, 0)];
    put(g, "brolly", 1, 4);
    rise(g, 2);
    expect([isSodden(g, near), isSodden(g, far), isKeptDry(g, 2, 3), isKeptDry(g, 2, 0)]).toEqual([false, true, true, false]);
    raider(g, "badger", 2, 8, { hp: 1e7, daze: 1e7 });
    const by = [0, 0];
    run(g, 60, () => g.events.forEach((e) => void (e.type === "throw" && by[e.x > 2 ? 0 : 1]++)));
    expect(by[0] / by[1]).toBeCloseTo(2, 0);
  });

  it("has raiders on foot wade at half speed, and leaves those in the air alone", () => {
    const went = (kind: "fox" | "hawk", rows: number[]) => {
      const g = flooded(rows);
      const r = raider(g, kind, 2, 8);
      run(g, 4);
      return [8 - r.x, isWading(g, r)] as const;
    };
    const [wet, dry] = [went("fox", [2]), went("fox", [0])];
    expect([wet[1], dry[1]]).toEqual([true, false]);
    expect(wet[0] / dry[0]).toBeCloseTo(WADING, 1);
    expect(went("hawk", [2])).toEqual(went("hawk", [0]));
  });

  it("keeps a Shelly down until it drains", () => {
    const g = yard(RIVER);
    const shelly = put(g, "shelly", 2, 4);
    rise(g, 2);
    shelly.armed = true;
    raider(g, "fox", 2, 5.2);
    run(g, 2);
    expect([shelly.armed, g.birds.includes(shelly)]).toEqual([true, true]);
    drain(g);
    run(g, 2);
    expect(g.raiders.filter((r) => r.hp > 0)).toHaveLength(0);
  });

  it("brings a mole up, and lets nothing burn", () => {
    const g = flooded([2], { fires: { every: 9999, lasts: 5 }, terrain: {} });
    const mole = raider(g, "mole", 2, 7);
    expect(mole.under).toBeTruthy();
    ticks(g, 2);
    expect(mole.under).toBeFalsy();
    expect([canBurn(g, 2, 3), canBurn(g, 1, 3)]).toEqual([false, true]);
  });

  it("does not trouble a tool that is in it already", () => {
    const g = yard({ ...RIVER, id: 21 });
    expect(placeTool(g, "fence", 2, 5)).toBe(true);
    Object.assign(g.flood!, { under: [2], clock: 9999 });
    run(g, 3);
    expect(toolAt(g, 2, 5)?.kind).toBe("fence");
  });

  it("goes down when the sandbox is cleared", () => {
    const g = newGame(sandboxLevel(levelById(23)), 4);
    Object.assign(g.flood!, { under: [2] });
    clearSand(g, true);
    expect(g.flood!.under).toEqual([]);
  });

  it("can have every raider there is in it, and be got through", () => {
    const g = flooded([0, 1, 2, 3, 4], { flood: { lanes: [0, 1, 2, 3, 4], every: 8, lasts: 6, wide: 2 } });
    g.wave = 1;
    FLOCK_ORDER.forEach((kind, i) => (kind === "pepper" ? 0 : (g.flood!.under = [], put(g, kind, i % 5, Math.floor(i / 5)))));
    RAIDER_ORDER.forEach((kind, i) => spawn(g, kind, i % 5));
    Object.assign(g.flood!, { under: [0, 1], clock: 60 });
    run(g, 60);
    for (const r of g.raiders) expect(Number.isFinite(r.x), r.kind).toBe(true);
    for (const b of g.birds) expect(Number.isFinite(b.cd), b.kind).toBe(true);
  });

  it("says what it had to do with a loss", () => {
    const lost = (hand: FlockId[], ...birds: [FlockId, number][]) => {
      const g = yard(RIVER);
      for (const [kind, col] of birds) put(g, kind, 2, col);
      rise(g, 2);
      Object.assign(g, { corn: 0, wave: 3, status: "lost", lostRow: 2, lostTo: "fox" });
      return lossAdvice(g, hand);
    };
    expect(lost(["henrietta"])).toContain("nobody was there");
    expect(lost(["henrietta", "brolly"], ["henrietta", 1])).toContain("round a Brolly");
    expect(lost(["henrietta", "puddles"], ["henrietta", 1])).toContain("Puddles does not mind");
    expect(lost(["henrietta"], ["henrietta", 1])).toContain("half pace");
  });
});

/** What a player who has held everything before a night has to take into it. */
const flockFor = (level: Level) => FLOCK_ORDER.filter((k) => !ROAD.some((l) => l.unlock === k && l.id >= level.id));
const cards = (level: Level) => pickLoadout(flockFor(level), level);
const nights = [1, 2, 3, 4, 5, 6].map((n) => n * 7919);
const played = (level: Level, seed: number, opts?: BotOptions) => playOut(newGame(level, seed), (g) => botStep(g, cards(level), opts));

describe("the five nights", () => {
  it("come after the harvest, are numbered on from it, and bring Brolly", () => {
    expect(ROAD).toEqual([...LEVELS, ...WINTER, ...HARVEST, ...SPRING, ...SUMMER]);
    expect(SPRING.map((l) => l.id)).toEqual([21, 22, 23, 24, 25]);
    expect(SPRING.map((l) => l.unlock)).toEqual(["brolly", undefined, undefined, undefined, undefined]);
    expect(ROAD.filter((l) => l.flood)).toEqual(SPRING);
    expect([20, 21, 25, 26].map(isSpring)).toEqual([false, true, true, false]);
    for (const l of SPRING) expect([takesTools(l), takesHandicaps(l), !!l.challenge], l.name).toEqual([true, true, true]);
  });

  for (const level of SPRING) {
    it(`${level.id} can be held most nights, on Easy as well, and not by doing nothing`, () => {
      expect(nights.filter((s) => played(level, s).status === "won").length).toBeGreaterThanOrEqual(4);
      expect(played(atDifficulty(level, "easy"), 7919).status).toBe("won");
      expect(playOut(newGame(level, 7919)).status).toBe("lost");
    }, 60_000);

    it(`${level.id} can be held on Hard, by a flock with its upgrades`, () => {
      const cards = pickLoadout(FLOCK_ORDER, level);
      const won = [...nights, 55433, 63352].some((s) => playOut(newGame(atDifficulty(level, "hard"), s, { upgrades: FLOCK_ORDER }), (g) => botStep(g, cards, { promote: true })).status === "won");
      expect(won).toBe(true);
    }, 60_000);

    it(`${level.id}'s challenge can be met`, () => {
      const c = level.challenge!;
      const hand = pickLoadout(FLOCK_ORDER, level, c.kind === "without" ? c.birds : []);
      const bot = { cap: c.kind === "maxBirds" ? c.n - 2 : undefined, eager: c.kind === "early" ? 3 : 0 };
      const met = [1, 2, 3, 4, 5, 6, 7, 8].some((s) => challengeMet(playOut(newGame(level, s * 104729), (g) => botStep(g, hand, bot))));
      expect(met).toBe(true);
    }, 60_000);
  }

  it("are held by two, and are the same on both their devices", () => {
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "pepper", "brolly"], ["goldie", "pip", "rusty", "tom"]];
    for (const level of SPRING) {
      const won = nights.slice(0, 3).some((s) => {
        const g = playOut(newGame(pairLevel(level), s), (y) => { for (const who of [0, 1] as const) as(y, who, () => botStep(y, hands[who], { early: false })); });
        return g.status === "won";
      });
      expect(won, level.name).toBe(true);
    }
    const night = pairLevel(levelById(24));
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], botIdeas(hands));
    t.run(100);
    expect(t.seats[0].g.flood!.was.length).toBeGreaterThan(0);
    t.expectSame();
  }, 60_000);

  it("go the same way every time, wet or dry", () => {
    const [a, b] = [0, 0].map(() => newGame(levelById(25), 4));
    for (const g of [a, b]) for (let i = 0; i < 90 * HZ; i++) { botStep(g, cards(g.level)); step(g); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
