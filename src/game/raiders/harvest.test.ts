import { describe, expect, it } from "vitest";
import {
  DEN_YARDS, EGG_YARDS, ENDLESS, ENTRY, FLOCK_ORDER, HZ, LEVELS, RACCOON, RAIDERS, RAIDER_ORDER, ROUNDS, ROUNDS_FOR_TWO, ROWS, SANDBOX_ID, SPECIALS,
  STAND_YARDS, TOOLS, TUSKER, VS_PACK, WINTER, act, birdAt, botStep, carrier, charging, dailyLevel, doPower, fingerprint, hurt, isBoss, letIn,
  lossAdvice, makeWave, newGame, pairLevel, pickLoadout, placeTool, promote, sandboxLevel, step, toolAt, undo, undoLeft, type FlockId, type Game,
  type GameEvent, type Level, type RaiderId, type ToolId,
} from "../index";
import { QUIET, Two, botIdeas, put, raider, run, ticks, yard } from "../testkit";

const NEW: RaiderId[] = ["raccoon", "tusker"];
/** A yard where nothing happens by itself, that tools can be put in. */
const shed = (over: Partial<Level> = {}) => yard({ id: 5, ...over });
const stand = (g: Game, kind: ToolId, row: number, col: number) => {
  expect(placeTool(g, kind, row, col)).toBe(true);
  return toolAt(g, row, col)!;
};
/** Runs a yard, keeping every event. */
const heard = (g: Game, seconds: number, log: GameEvent[] = [], until?: () => unknown) => {
  run(g, seconds, () => {
    log.push(...g.events);
    return until?.();
  });
  return log;
};
const of = <T extends GameEvent["type"]>(log: GameEvent[], type: T) => log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe("a raccoon", () => {
  /** One that has just picked up whatever is on a square. */
  const thief = (g: Game, row: number, col: number) => {
    const r = raider(g, "raccoon", row, col + 1);
    expect(run(g, 4, () => !!r.haul)).toBe(true);
    return r;
  };

  it("goes a lane out of its way for a tool, tugs at it, and carries it off the way it came", () => {
    for (const kind of ["fence", "sprinkler", "scarecrow"] as const) {
      const g = shed();
      const t = stand(g, kind, 1, 4);
      const r = raider(g, "raccoon", 2, 8);
      expect(run(g, 5, () => r.row === 1)).toBe(true);
      expect(r.x - 4.5).toBeCloseTo(RACCOON.over, 1);
      expect(run(g, 14, () => r.windup > 0)).toBe(true);
      ticks(g, RACCOON.tug * HZ - 2);
      expect([r.haul, toolAt(g, 1, 4)]).toEqual([undefined, t]);
      ticks(g, 2);
      expect([r.haul?.tool, g.kit!.out.length, r.turned, r.fleeing]).toEqual([t, 0, undefined, true]);
      // It does not eat what it has.
      const { hp } = t;
      const was = r.x;
      ticks(g, HZ);
      expect(r.x - was).toBeCloseTo(RAIDERS.raccoon.speed * RACCOON.laden, 1);
      const log = heard(g, 40, [], () => !g.raiders.length);
      expect(t.hp).toBe(hp);
      expect([of(log, "madeOff").length, g.kit!.out.length, g.kit!.used[kind], g.tally.downed, g.raiders.length]).toEqual([1, 0, 1, 0, 0]);
    }
  });

  it("keeps to its lane for a tool two away, and takes the nearer of two", () => {
    const g = shed();
    stand(g, "fence", 0, 4);
    const r = raider(g, "raccoon", 2, 8);
    run(g, 12);
    expect(r.row).toBe(2);
    const h = shed();
    stand(h, "fence", 1, 2);
    const near = stand(h, "scarecrow", 3, 5);
    const s = raider(h, "raccoon", 2, 8);
    expect(run(h, 12, () => !!s.haul)).toBe(true);
    expect(s.haul!.tool).toBe(near);
  });

  it("drops a tool where it is seen off, just as it was, and the tool goes on working", () => {
    const g = shed();
    const t = stand(g, "scarecrow", 2, 3);
    t.hp = 70;
    const r = thief(g, 2, 3);
    run(g, 20, () => r.x > 6.5);
    r.hp = 0;
    const log = heard(g, 0.02);
    expect(of(log, "letGo")).toEqual([{ type: "letGo", row: 2, col: 6 }]);
    expect(toolAt(g, 2, 6)).toBe(t);
    expect([t.hp, g.tally.downed, g.raiders.length]).toEqual([70, 1, 0]);
    const hawk = raider(g, "hawk", 2, 9);
    ticks(g, 60);
    expect(hawk.flying).toBe(false);
  });

  it("gives back half its corn where the square is taken, muddy or on the rail", () => {
    const spots: [Partial<Level>, (g: Game) => void][] = [
      [{}, (g) => void put(g, "henrietta", 2, 6)],
      [{}, (g) => void stand(g, "fence", 2, 6)],
      [{ terrain: { mud: [[2, 6]] } }, () => {}],
      [{ terrain: { barrow: 6 } }, () => {}],
    ];
    for (const [over, fill] of spots) {
      const g = shed(over);
      stand(g, "scarecrow", 2, 3);
      const r = thief(g, 2, 3);
      run(g, 30, () => r.x > 6.5);
      fill(g);
      const [corn, out] = [g.corn, g.kit!.out.length];
      r.hp = 0;
      step(g);
      expect([g.corn - corn, g.kit!.out.length]).toEqual([10, out]);
      expect(TOOLS.scarecrow.cost).toBe(25);
    }
  });

  it("lets go of a tool in the last tick of a night, and the night is still held", () => {
    for (const seen of [true, false]) {
      const g = shed();
      stand(g, "fence", 2, 3);
      const r = thief(g, 2, 3);
      Object.assign(g, { wave: g.plan.length, queue: [] });
      if (seen) r.hp = 0;
      else r.x = ENTRY + RACCOON.away;
      ticks(g, 2);
      expect([g.status, g.kit!.out.length]).toEqual(["won", seen ? 1 : 0]);
    }
  });

  it("has a sprinkler's mud dry when it goes, and make more where it is put down", () => {
    const g = shed();
    const t = stand(g, "sprinkler", 2, 1);
    run(g, 4);
    expect(g.mud).toHaveLength(3);
    const r = thief(g, 2, 1);
    ticks(g, 2);
    expect([g.mud.length, g.kit!.wet.length]).toEqual([0, 0]);
    run(g, 20, () => r.x > 5.5);
    r.hp = 0;
    run(g, 5);
    expect([t.col, g.mud.map(([, c]) => c).sort()]).toEqual([5, [6, 7, 8]]);
  });

  it("takes the first chicken it meets where there are no tools, and if it gets away with her she is lost", () => {
    const g = yard();
    put(g, "goldie", 2, 1);
    const hen = put(g, "henrietta", 2, 3);
    const r = thief(g, 2, 3);
    expect([r.haul!.bird, birdAt(g, 2, 3), g.tally.lost, hen.hp]).toEqual([hen, undefined, 0, hen.maxHp]);
    const log = heard(g, 40, [], () => !g.raiders.length);
    expect([of(log, "madeOff").length, g.tally.lost, g.tally.eaten[2], g.tally.downed]).toEqual([1, 1, 1, 0]);
    expect(birdAt(g, 2, 1)).toBeDefined();
  });

  it("puts her down where it is seen off, rank and power and all, or sends her home for half her corn", () => {
    const g = yard();
    const hen = put(g, "henrietta", 2, 3);
    promote(g, 2, 3, 2);
    const r = thief(g, 2, 3);
    run(g, 20, () => r.x > 5.5);
    r.hp = 0;
    step(g);
    expect(birdAt(g, 2, 5)).toBe(hen);
    expect([hen.rank, g.tally.lost, g.tally.placed]).toEqual([2, 0, 1]);
    raider(g, "fox", 2, 9);
    expect(run(g, 3, () => g.shots.length > 0)).toBe(true);
    // Somebody is standing there.
    const h = yard();
    const gone = put(h, "pip", 2, 3);
    const s = thief(h, 2, 3);
    run(h, 20, () => s.x > 5.5);
    put(h, "goldie", 2, 5);
    const { corn } = h;
    s.hp = 0;
    step(h);
    expect(h.corn - corn).toBe(Math.floor(gone.paid / 2 / 5) * 5);
    expect([h.birds.length, h.tally.lost]).toEqual([1, 0]);
  });

  it("cannot lift Tom, so it bites him, and has more sense than to lift a Pepper", () => {
    const g = yard();
    const tom = put(g, "tom", 2, 3);
    const r = raider(g, "raccoon", 2, 4.2);
    run(g, 4);
    expect([r.haul, birdAt(g, 2, 3)]).toEqual([undefined, tom]);
    expect(tom.hp).toBeLessThan(tom.maxHp);
    const h = yard();
    const s = raider(h, "raccoon", 2, 3.7);
    put(h, "pepper", 2, 3);
    run(h, 2);
    expect([s.haul, h.raiders.length]).toEqual([undefined, 0]);
  });

  it("drops what it has and goes home at a crow, whoever's, and one with nothing is only shoved", () => {
    const g = shed();
    const t = stand(g, "fence", 2, 4);
    const r = thief(g, 2, 4);
    const rusty = put(g, "rusty", 1, 3);
    rusty.cd = 0;
    run(g, 0.2);
    expect([r.haul, r.fleeing, g.kit!.out[0]]).toEqual([undefined, true, t]);
    expect(run(g, 40, () => !g.raiders.length)).toBe(true);
    expect([g.kit!.out.length, g.tally.downed]).toEqual([1, 0]);
    const h = shed();
    put(h, "rusty", 1, 3).cd = 0;
    const s = raider(h, "raccoon", 2, 5);
    run(h, 0.5);
    expect([s.fleeing, s.heard, s.x > 5.5]).toEqual([false, 1, true]);
  });

  it("goes over to a Dolly like anyone else, and she cannot call it away from what it is tugging at or has in its arms", () => {
    const g = shed();
    stand(g, "fence", 1, 4);
    const dolly = put(g, "dolly", 2, 3);
    const r = raider(g, "raccoon", 1, 7.5);
    // Hers is the nearer call, and it does not then step back for the tool.
    expect(run(g, 10, () => r.row === 2)).toBe(true);
    expect(run(g, 10, () => !!r.haul || r.row !== 2)).toBe(true);
    expect(r.haul?.bird).toBe(dolly);
    const h = shed();
    stand(h, "fence", 1, 4);
    const s = raider(h, "raccoon", 1, 5);
    expect(run(h, 2, () => s.windup > 0)).toBe(true);
    put(h, "dolly", 2, 3);
    run(h, 5);
    expect([s.row, !!s.haul?.tool]).toEqual([1, true]);
  });

  it("brings Maggie back with her magnet and her bucket as they were, and she has nothing to pull off it", () => {
    const g = yard();
    const m = put(g, "maggie", 2, 3);
    m.tin = 60;
    const r = thief(g, 2, 3);
    m.pull = 100;
    r.hp = 0;
    step(g);
    expect(birdAt(g, 2, 3)).toBe(m);
    expect([m.tin, m.pull]).toEqual([60, 100]);
    const s = raider(g, "raccoon", 2, 6);
    m.pull = 0;
    run(g, 1);
    expect([m.pull, s.armor]).toEqual([0, 0]);
  });

  it("wades home through mud, and is not slid back on to the yard by ice", () => {
    const pace = (terrain: Level["terrain"]) => {
      const g = yard({ terrain });
      const r = raider(g, "raccoon", 2, 4.99, { fleeing: true, haul: { bird: put(yard(), "goldie", 0, 0) } });
      ticks(g, HZ);
      return r.x - 4.99;
    };
    expect(pace({ mud: [[2, 5], [2, 4]] }) / pace({})).toBeCloseTo(0.5, 2);
    expect(pace({ ice: [[2, 5]] })).toBe(pace({}));
    // Coming in, it slides like anyone else.
    const g = yard({ terrain: { ice: [[2, 5]] } });
    const r = raider(g, "raccoon", 2, 6.05);
    expect(run(g, 1, () => !!r.slip)).toBe(true);
  });

  it("comes out of a crossing on the way home in the lane it went in by", () => {
    const g = yard({ terrain: { cross: [[1, 5]] } });
    put(g, "goldie", 2, 3);
    const r = raider(g, "raccoon", 1, 6);
    expect(run(g, 12, () => !!r.haul)).toBe(true);
    expect(r.row).toBe(2);
    expect(run(g, 12, () => r.x > 6)).toBe(true);
    expect(r.row).toBe(1);
  });

  it("is too late to undo once it has a hold of her, and there is no undoing her back out of its arms", () => {
    const g = shed();
    const r = raider(g, "raccoon", 2, 4);
    put(g, "goldie", 2, 3);
    expect(undoLeft(g)).toBeGreaterThan(0);
    ticks(g, 20);
    expect([r.windup > 0, undoLeft(g), undo(g)]).toEqual([true, 0, false]);
    const h = shed();
    const s = raider(h, "raccoon", 2, 4);
    stand(h, "fence", 2, 3);
    expect(undo(h)).toBe(true);
    run(h, 2);
    expect([s.haul, h.kit!.used.fence]).toEqual([undefined, 0]);
  });

  it("has a golden cob on it no more than a magpie has", () => {
    const g = newGame({ ...QUIET, id: 5 }, 1);
    g.wave = 3;
    const wave = (kinds: RaiderId[]) => carrier(g, kinds.map((kind, i) => ({ at: i, kind, row: 0 }))).map((s) => !!s.gold);
    expect(wave(["fox", "raccoon"])).toEqual([true, false]);
    expect(wave(["raccoon", "tusker"])).toEqual([false, false]);
  });

  it("pays back whoever's it was, with two playing, and leaves whose it is alone", () => {
    for (const who of [0, 1] as const) {
      const g = newGame(pairLevel({ ...QUIET, id: 5 }), 1);
      expect(act(g, { k: "tool", tool: "fence", row: 2, col: 3 }, who)).toBe(true);
      const r = thief(g, 2, 3);
      ticks(g, 60);
      put(g, "goldie", 2, Math.floor(r.x));
      const was = [g.corn, g.mate!.corn];
      r.hp = 0;
      step(g);
      const got = [g.corn - was[0], g.mate!.corn - was[1]];
      expect(got).toEqual(who ? [0, 25] : [25, 0]);
      act(g, { k: "tool", tool: "scarecrow", row: 4, col: 3 }, who);
      const s = thief(g, 4, 3);
      s.hp = 0;
      step(g);
      expect(toolAt(g, 4, 3)!.by).toBe(who);
    }
  });

  it("leaves what it had behind when the sandbox is cleared", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    expect(g.level.id).toBe(SANDBOX_ID);
    for (const kind of NEW) expect(letIn(g, kind, 2)).toBe(true);
    g.raiders = [];
    put(g, "henrietta", 1, 3);
    thief(g, 1, 3);
    act(g, { k: "clear", all: false });
    expect([g.raiders.length, birdAt(g, 1, 3)?.kind]).toEqual([0, "henrietta"]);
  });
});

describe("Tusker", () => {
  /** A quiet yard with him in the middle lane, about to paw the ground. */
  const den = (x = 7.5, over: Partial<Level> = {}) => {
    const g = shed(over);
    return { g, r: raider(g, "tusker", 2, x, { roar: 1 }) };
  };
  const paw = TUSKER.paw / HZ;

  it("stands and paws the ground, then charges down his lane, and walks between one charge and the next", () => {
    const { g, r } = den();
    ticks(g, TUSKER.paw - 1);
    expect([r.x, r.windup, charging(r)]).toEqual([7.5, TUSKER.paw - 1, false]);
    const log = heard(g, 0.05);
    expect([of(log, "charge").length, charging(r)]).toEqual([1, true]);
    run(g, 2, () => !charging(r));
    expect(r.x).toBeCloseTo(7.5 - TUSKER.run, 1);
    const was = r.x;
    ticks(g, HZ);
    expect(was - r.x).toBeCloseTo(RAIDERS.tusker.speed, 2);
  });

  it("does nothing till he is out of the hedge, and never charges past the last squares", () => {
    const g = yard();
    const r = raider(g, "tusker", 2, ENTRY);
    expect(of(heard(g, (ENTRY - TUSKER.out) / RAIDERS.tusker.speed), "charge")).toHaveLength(0);
    r.x = TUSKER.last + 0.5;
    r.roar = 1;
    run(g, paw + 1);
    expect(r.x).toBeGreaterThan(TUSKER.floor - 0.2);
    r.x = TUSKER.last - 0.1;
    expect(of(heard(g, TUSKER.every + 3), "charge")).toHaveLength(0);
  });

  it("knocks the first chicken back a square, and those right behind her budge up", () => {
    const { g, r } = den();
    const [a, b, c] = [put(g, "henrietta", 2, 4), put(g, "pip", 2, 3), put(g, "goldie", 2, 0)];
    const log = heard(g, paw + 1);
    expect(of(log, "shove")).toEqual([{ type: "shove", row: 2, col: 4, back: true }]);
    expect([a.col, b.col, c.col, g.birds.length]).toEqual([3, 2, 0, 3]);
    expect(r.x).toBeCloseTo(4.9, 1);
    expect(r.shift).toBeGreaterThan(0);
  });

  it("tramples her where there is nowhere to go: the end of the row, mud, or the rail", () => {
    for (const [over, cols] of [[{}, [0, 1, 2]], [{ terrain: { mud: [[2, 1]] } }, [2]], [{ terrain: { barrow: 1 } }, [2]]] as [Partial<Level>, number[]][]) {
      const { g, r } = den(5, over);
      if (g.barrow) Object.assign(g.barrow, { row: 0, at: 0, to: 0 });
      for (const c of cols) put(g, "goldie", 2, c);
      const log = heard(g, paw + 1);
      expect(of(log, "shove").map((e) => e.back)).toEqual([false]);
      expect([g.birds.length, g.tally.lost, r.hp]).toEqual([cols.length - 1, 1, r.maxHp]);
      expect(birdAt(g, 2, 2)).toBeUndefined();
    }
  });

  it("reels after Tom, a fence, mud or honey on his feet, and everything does more to him till he is over it", () => {
    const ways: [string, Partial<Level>, (g: Game) => void][] = [
      ["tom", {}, (g) => void put(g, "tom", 2, 4)],
      ["fence", {}, (g) => void stand(g, "fence", 2, 4)],
      ["mud", { terrain: { mud: [[2, 4]] } }, () => {}],
      ["mud", {}, (g) => void stand(g, "sprinkler", 2, 3)],
      ["honey", {}, (g) => void (g.raiders[0].slow = 9999)],
    ];
    for (const [into, over, set] of ways) {
      const { g, r } = den(7.9, over);
      set(g);
      if (into === "mud" && !over.terrain) r.roar = 4 * HZ;
      const log = heard(g, 12, [], () => r.shift > 0);
      expect(of(log, "crash").map((e) => e.into)).toEqual([into]);
      const was = r.x;
      ticks(g, 5);
      expect(r.x).toBe(was);
      const hp = r.hp;
      hurt(g, r, 100);
      expect(hp - r.hp).toBeCloseTo(100 * TUSKER.soft, 5);
      run(g, TUSKER.reel);
      expect(r.shift).toBe(0);
      const left = r.hp;
      hurt(g, r, 100);
      expect(left - r.hp).toBe(100);
    }
  });

  it("costs Tom some health and the fence its life, and any other tool is only trodden on", () => {
    const { g } = den();
    const tom = put(g, "tom", 2, 4);
    run(g, paw + 0.8);
    expect(tom.maxHp - tom.hp).toBe(TUSKER.butt);
    expect(tom.col).toBe(4);
    const h = den();
    stand(h.g, "fence", 2, 3);
    stand(h.g, "scarecrow", 2, 5);
    const log = heard(h.g, paw + 1);
    expect([of(log, "crash").length, of(log, "toolDown").map((e) => e.kind)]).toEqual([1, ["scarecrow", "fence"]]);
  });

  it("minds a fence or a Tom put in his way while he paws the ground", () => {
    for (const late of ["fence", "tom"] as const) {
      const { g } = den();
      run(g, paw / 2);
      if (late === "tom") put(g, "tom", 2, 5);
      else stand(g, "fence", 2, 5);
      expect(of(heard(g, paw / 2 + 0.6), "crash").map((e) => e.into)).toEqual([late]);
    }
  });

  it("backs off for a run-up when there is somebody in his face", () => {
    const { g, r } = den(5.9);
    const tom = put(g, "tom", 2, 5);
    expect(run(g, 4, () => r.windup > 0)).toBe(true);
    expect(r.x - (tom.col + 0.9)).toBeCloseTo(TUSKER.room, 1);
    expect(of(heard(g, paw + 1), "crash")).toHaveLength(1);
  });

  it("is only put off for a moment by a crow, and hears nothing once he is running", () => {
    const { g, r } = den(5.5);
    const rusty = put(g, "rusty", 1, 3);
    rusty.cd = 30;
    const log = heard(g, 1);
    expect([of(log, "hush").length, r.windup]).toEqual([1, 0]);
    rusty.cd = 9999;
    expect(of(heard(g, TUSKER.again + paw + 1), "charge")).toHaveLength(1);
    const h = den(5.5);
    run(h.g, paw + 0.03);
    expect(charging(h.r)).toBe(true);
    put(h.g, "rusty", 1, 3).cd = 0;
    ticks(h.g, 2);
    expect([charging(h.r), h.r.push]).toEqual([true, 0]);
  });

  it("goes over an armed Shelly, who goes off, and does not slide on ice he runs across", () => {
    const { g, r } = den(7.5, { terrain: { ice: [[2, 5]] } });
    Object.assign(put(g, "shelly", 2, 4), { armed: true });
    run(g, paw + 1.5);
    expect(r.hp).toBeLessThan(r.maxHp - 800);
    expect(r.x).toBeCloseTo(3, 0);
    expect(r.slip).toBeUndefined();
  });

  it("is a boss: a bale knocks him back, no Dolly draws him, and no fence turns him", () => {
    expect(isBoss("tusker")).toBe(true);
    const { g, r } = den(-0.25);
    run(g, 2);
    expect([g.bales[2].state, g.status]).toEqual(["gone", "playing"]);
    expect(r.x).toBeGreaterThan(0.5);
    const h = den(6);
    h.r.roar = 9999;
    stand(h.g, "fence", 2, 5);
    put(h.g, "dolly", 1, 3);
    run(h.g, 6);
    expect([h.r.row, h.g.kit!.out.length]).toEqual([2, 0]);
  });

  it("can be held off by the stand-in player whichever chicken stays at home", () => {
    const level: Level = {
      ...WINTER[4], cold: undefined, terrain: undefined, boss: "tusker",
      pool: { fox: [1, 0], bucket: [0.45, 0.1], weasel: [0.45, 0.1], badger: [0.4, 0.2], raccoon: [0.2, 0.2] },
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
    console.log(`Tusker: held ${won[0]}/5, ${won[1]}/5 without Tom and ${won[2]}/5 without Rusty`);
    expect(Math.min(...won)).toBeGreaterThanOrEqual(3);
  }, 90000);
});

describe("where they come", () => {
  it("is not in anything dealt by date or by seed, a puzzle, a versus night or the boss rush", () => {
    const days = Array.from({ length: 400 }, (_, i) => dailyLevel(new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10)));
    for (const l of [...LEVELS, ...WINTER, ...SPECIALS, ENDLESS, ...days, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS]) {
      expect(NEW.some((k) => l.pool[k] || l.boss === k || l.eggs?.raiders[k] || l.den?.pack.includes(k))).toBe(false);
    }
    for (const r of [...ROUNDS, ...ROUNDS_FOR_TWO]) expect(NEW.some((k) => r.bosses.includes(k) || r.crowd[k])).toBe(false);
    expect(NEW.some((k) => VS_PACK.includes(k))).toBe(false);
    const box = { seed: 5 };
    expect(Array.from({ length: 60 }, (_, i) => makeWave(ENDLESS, i, box).spawns).flat().some((s) => NEW.includes(s.kind))).toBe(false);
    expect(NEW.every((k) => RAIDER_ORDER.includes(k))).toBe(true);
  });

  it("has something to say when one of them gets through", () => {
    const g = yard();
    put(g, "henrietta", 2, 0);
    g.corn = 0;
    Object.assign(g, { status: "lost", lostRow: 2 });
    const said = (hand: FlockId[]) => NEW.map((k) => lossAdvice(Object.assign(g, { lostTo: k }), hand));
    expect(said(["henrietta", "tom"]).map((s) => /Tom|him/.test(s))).toEqual([true, true]);
    expect(said(["henrietta", "clover"])[1]).toContain("honey");
    expect(said(["henrietta"])[1]).toContain("fence");
  });
});

describe("two devices", () => {
  it("agree about who has what, through thefts and charges, and a yard sent over whole in the middle of one goes on the same", () => {
    const level: Level = pairLevel({ ...LEVELS[4], boss: "tusker", waves: 3, from: 6, to: 8, lull: 8, gap: 14, startCorn: 900, pool: { fox: [1, 0], raccoon: [2, 0] } });
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "tom", "clover"], ["goldie", "pip", "rusty", "pepper"]];
    const ideas = botIdeas(hands);
    const two = new Two(7, [newGame(level, 9), newGame(level, 9)], (g, who, now) => [
      ...ideas(g, who, now),
      ...(now % 300 === 100 + who * 150 ? [{ k: "tool", tool: who ? "scarecrow" : "fence", row: (now / 50 + who) % ROWS | 0, col: 6 } as const] : []),
    ]);
    let lifts = 0;
    let charges = 0;
    two.run(90, (a) => {
      for (const e of a.g.events) if (e.type === "lift") lifts++; else if (e.type === "charge") charges++;
      // Half way through both, as if the page had been closed and opened.
      if (a.g.tick % 97 === 0) for (const s of two.seats) s.g.raiders = JSON.parse(JSON.stringify(s.g.raiders));
    });
    two.expectSame();
    expect([lifts > 0, charges > 0]).toEqual([true, true]);
  }, 30000);

  it("notice at once if one of them thinks a raccoon has something else", () => {
    const g = yard();
    put(g, "goldie", 2, 3);
    raider(g, "raccoon", 2, 4);
    run(g, 2);
    expect(g.raiders[0].haul?.bird).toBeDefined();
    const h = structuredClone(g);
    delete h.raiders[0].haul;
    expect(fingerprint(h)).not.toBe(fingerprint(g));
  });
});

it("a raccoon can be hit by powers with something in its arms", () => {
  const g = yard();
  put(g, "goldie", 2, 4);
  const duke = put(g, "duke", 2, 0);
  promote(g, 2, 0, 1);
  duke.power = 0;
  duke.cd = 9999;
  const r = raider(g, "raccoon", 2, 5);
  run(g, 1.5, () => !!r.haul);
  expect(doPower(g, 2, 0)).toBe(true);
  run(g, 1.5);
  expect(r.hp).toBeLessThan(r.maxHp);
});
