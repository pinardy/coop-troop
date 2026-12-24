import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, LEVELS, POWERS, RANKS, STAND_YARDS, act, birdAt, botStep, callEarly, doPower, firstPower, fogAt, gild, newGame, pairLevel,
  pickLoadout, place, promote, step, versusLevel, whyNotPower, type Cmd, type FlockId, type Game, type RaiderId, type Terrain,
} from "../index";
import { Two, botIdeas, put, raider, run, ticks, yard } from "../testkit";

const ABLE = FLOCK_ORDER.filter((k) => RANKS[k]);

/** A promoted bird whose power is ready. */
function ready(g: Game, kind: FlockId, row = 2, col = 2, rank: 1 | 2 = 1) {
  const b = put(g, kind, row, col);
  expect(promote(g, row, col, rank)).toBe(true);
  b.power = 0;
  return b;
}

describe("a power", () => {
  it("is there for everyone who can be promoted and nobody else, and takes from half a minute to a minute to come back", () => {
    expect(Object.keys(POWERS).sort()).toEqual([...ABLE].sort());
    for (const k of ABLE) {
      expect(POWERS[k]!.every).toBeGreaterThanOrEqual(30);
      expect(POWERS[k]!.every).toBeLessThanOrEqual(60);
      // It has to fit in the strip over the yard.
      expect(`A new power, ${POWERS[k]!.name}: ${POWERS[k]!.line}`.length).toBeLessThan(115);
    }
  });

  it("comes half a wait after she is promoted, a whole one after that, and says when it is there", () => {
    const g = yard();
    const b = put(g, "henrietta", 2, 1);
    const r = raider(g, "badger", 2, 8);
    r.hp = 1e6;
    const hold = () => { r.x = 8; };
    expect(whyNotPower(g, b)).toBe("none");
    expect(doPower(g, 2, 1)).toBe(false);
    promote(g, 2, 1);
    expect(whyNotPower(g, b)).toBe("wait");
    const waits = () => {
      const from = g.tick;
      expect(ticks(g, 90 * HZ, () => { hold(); return g.events.some((e) => e.type === "powerUp"); })).toBe(true);
      return g.tick - from;
    };
    expect(waits()).toBe(firstPower("henrietta"));
    expect(doPower(g, 2, 1)).toBe(true);
    expect(g.events).toContainEqual({ type: "power", row: 2, col: 1, kind: "henrietta" });
    expect(doPower(g, 2, 1)).toBe(false);
    expect(waits()).toBe(POWERS.henrietta!.every * HZ);
  });

  /** What happens in six seconds with a badger in every lane, with nothing, a power or a golden cob. */
  function after(kind: FlockId, how: "" | "power" | "cob", foe: RaiderId = "badger", terrain?: Terrain) {
    const g = yard({ terrain });
    // Olive's is for whoever has got past her.
    const col = kind === "olive" ? 7 : 2;
    const b = ready(g, kind, 2, col);
    b.hp = 20;
    const foes = [0, 1, 2, 3, 4].map((row) => raider(g, foe, row, 5.5, { hp: 1e6, armor: 0 }));
    g.gold = 1;
    if (how === "power") expect(act(g, { k: "power", row: 2, col }), kind).toBe(true);
    if (how === "cob") gild(g, 2, col);
    run(g, 6);
    return { hurt: foes.reduce((n, r) => n + 1e6 - r.hp, 0), back: foes.reduce((n, r) => n + r.x, 0), corn: g.drops.length, hp: b.hp };
  }

  it("does something for every bird, and a good deal less than a golden cob", () => {
    for (const kind of ABLE) {
      // Tom's is only felt by whoever is eating him: see below. Flo's is felt by the flock and Dolly's moves raiders across: see helpers.test.ts. Brolly's is like Tom's: see brolly.test.ts.
      if (kind === "tom" || kind === "flo" || kind === "dolly" || kind === "brolly") continue;
      const [none, power, cob] = [after(kind, ""), after(kind, "power"), after(kind, "cob")];
      const worth = (o: typeof none) => (o.hurt - none.hurt) / 100 + (o.back - none.back) * 2 + (o.corn - none.corn) + (o.hp - none.hp) / 200;
      expect(worth(power), kind).toBeGreaterThan(0.6);
      expect(worth(power), kind).toBeLessThan(worth(cob) * 0.6);
    }
  });

  it("is never more than a third of what a thrower deals anyway while it comes back", () => {
    for (const kind of ["henrietta", "pip", "puddles", "ziggy", "duke"] as const) {
      const extra = after(kind, "power").hurt - after(kind, "").hurt;
      const g = yard();
      ready(g, kind);
      const foes = [1, 2, 3].map((row) => raider(g, "badger", row, 5.5, { hp: 1e6 }));
      run(g, POWERS[kind]!.every, () => foes.forEach((r) => { r.x = 5.5; }));
      const steady = foes.reduce((n, r) => n + 1e6 - r.hp, 0);
      console.log(`${kind}: ${Math.round(extra)} on top of ${Math.round(steady)}`);
      expect(extra, kind).toBeGreaterThan(80);
      expect(extra / steady, kind).toBeLessThan(0.34);
    }
  });

  it("is kept for when there is somebody to use it on", () => {
    for (const kind of ABLE) {
      const g = yard();
      const b = ready(g, kind);
      expect(whyNotPower(g, b), kind).toBe(kind === "goldie" ? "" : "nobody");
      if (kind === "goldie") continue;
      expect(doPower(g, 2, 2)).toBe(false);
      expect(b.power).toBe(0);
    }
  });

  it("Tom's holds off even the bear, but not for long", () => {
    const g = yard();
    const b = ready(g, "tom", 2, 4);
    raider(g, "bruin", 2, 4.7, { shift: 1e6, roar: 1e6 });
    expect(doPower(g, 2, 4)).toBe(true);
    run(g, 3.8);
    expect(b.hp).toBe(b.maxHp);
    run(g, 4);
    expect(birdAt(g, 2, 4)).toBeUndefined();
  });

  it("Rusty's is heard in every lane, and raiders get used to it as they do to any crow", () => {
    const g = yard();
    const b = ready(g, "rusty", 0, 0);
    const foes = [0, 2, 4].map((row) => raider(g, "fox", row, 7));
    const mole = raider(g, "mole", 3, 6);
    const pie = raider(g, "magpie", 4, 6);
    doPower(g, 0, 0);
    const first = foes[2].push;
    expect(foes.every((r) => r.push > 1)).toBe(true);
    expect([mole.under, pie.fleeing]).toEqual([false, true]);
    foes[2].push = b.power = 0;
    doPower(g, 0, 0);
    expect(foes[2].push).toBeCloseTo(first * 0.75);
  });

  it("Duke's goes to the three nearest the henhouse, and lands on them", () => {
    const g = yard();
    ready(g, "duke", 0, 1);
    const foes = [8, 4, 6, 3, 5].map((x, row) => raider(g, "badger", row, x));
    doPower(g, 0, 1);
    expect(g.shots.map((s) => s.row).sort()).toEqual([1, 3, 4]);
    expect(g.shots.every((s) => s.from === birdAt(g, 0, 1)!.id)).toBe(true);
    ticks(g, 1.2 * HZ);
    for (const row of [1, 3, 4]) expect(800 - foes[row].hp, `lane ${row}`).toBeGreaterThanOrEqual(100);
  });

  it("Dot's and Rusty's lift the fog, and nobody throws at what is lost in it", () => {
    const g = yard({ terrain: { fog: 5 } });
    const hen = ready(g, "henrietta", 1, 1);
    raider(g, "badger", 1, 7);
    expect(whyNotPower(g, hen)).toBe("nobody");
    ready(g, "dot", 2, 1);
    doPower(g, 2, 1);
    expect([0, 1, 2, 3, 4].map((row) => fogAt(g, row) > 9)).toEqual([false, true, true, true, false]);
    expect(whyNotPower(g, hen)).toBe("");
  });

  it("waits out a golden cob, a rolling barrow and the setting out of a last stand", () => {
    const g = yard({ terrain: { barrow: 2 } });
    const b = ready(g, "pip", 2, 2);
    raider(g, "badger", 2, 8);
    g.gold = 1;
    gild(g, 2, 2);
    expect(whyNotPower(g, b)).toBe("busy");
    b.fury = 0;
    act(g, { k: "wheel", row: 3 });
    ticks(g, 3);
    expect(whyNotPower(g, b)).toBe("rolling");
    b.power = 50;
    ticks(g, 5);
    expect(b.power).toBe(50);

    const s = newGame(STAND_YARDS[0], 1);
    place(s, "henrietta", 2, 1);
    promote(s, 2, 1);
    const wait = birdAt(s, 2, 1)!.power;
    run(s, 5);
    expect(birdAt(s, 2, 1)!.power).toBe(wait);
    expect(whyNotPower(s, birdAt(s, 2, 1)!)).toBe("still");
    callEarly(s);
    run(s, 5);
    expect(birdAt(s, 2, 1)!.power).toBeLessThan(wait);
  });
});

describe("a power with two playing", () => {
  it("finds whoever is in the barrow, wherever she was when it was tapped", () => {
    const g = yard({ terrain: { barrow: 2 } });
    ready(g, "henrietta", 2, 2);
    raider(g, "badger", 2, 8);
    expect(act(g, { k: "power", row: 4, col: 2 })).toBe(true);
  });

  it("is the keeper's to use in a versus night, and not the den's", () => {
    const g = newGame(versusLevel(0), 1);
    g.corn = 5000;
    ready(g, "henrietta", 2, 1);
    raider(g, "badger", 2, 6);
    expect(act(g, { k: "power", row: 2, col: 1 }, 1)).toBe(false);
    expect(act(g, { k: "power", row: 2, col: 1 }, 0)).toBe(true);
  });

  it("goes off the same on both devices", () => {
    const night = pairLevel({ ...LEVELS[5], startCorn: 3000 });
    const hands: [FlockId[], FlockId[]] = [["goldie", "henrietta", "rusty", "duke"], ["goldie", "puddles", "pip", "clover"]];
    const bot = botIdeas(hands);
    let used = 0;
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], (g, who, now): Cmd[] => {
      const out = bot(g, who, now);
      if (now % 60 === 0) for (const b of g.birds) {
        if (b.by !== who) continue;
        if (!b.rank) out.push({ k: "promote", row: b.row, col: b.col, rank: b.id % 2 ? 1 : 2 });
        else if (!whyNotPower(g, b)) out.push({ k: "power", row: b.row, col: b.col });
      }
      return out;
    });
    // One that has just gone off is a tick into its wait.
    t.run(120, (a) => { used += a.g.birds.filter((b) => b.rank && b.power === POWERS[b.kind]!.every * HZ - 1).length; });
    expect(used).toBeGreaterThan(5);
    t.expectSame();
  });
});

describe("the stand-in player", () => {
  it("leaves powers alone unless it is told to use them", () => {
    const play = (powers?: boolean) => {
      const g = newGame({ ...LEVELS[7], startCorn: 2000 }, 7919);
      const cards = pickLoadout(FLOCK_ORDER, LEVELS[7]);
      let n = 0;
      while (g.status === "playing" && g.tick < 200 * HZ) {
        botStep(g, cards, { promote: true, powers });
        n += g.events.filter((e) => e.type === "power").length;
        step(g);
      }
      return n;
    };
    expect(play()).toBe(0);
    expect(play(true)).toBeGreaterThan(3);
  });
});
