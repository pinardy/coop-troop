import { describe, expect, it } from "vitest";
import {
  BARROW_REST, COLS, FLOCK_ORDER, HZ, LEVELS, ROLL_TICKS, ROWS, SPECIALS, act, birdAt, botStep, canSoak, dailyLevel, fingerprint, gild, groundFor, inBarrow, lossAdvice, newGame,
  pairLevel, pickLoadout, place, promote, railOf, rolling, settle, shoo, undo, wheel, whyNot, type Act, type FlockId, type Game, type Level,
} from "../index";
import { Two, playOut, raider, ticks, yard as quiet } from "../testkit";

const NIGHT = SPECIALS.find((l) => l.id === 103)!;
const yard = (over: Partial<Level> = {}) => quiet({ startCorn: 2000, terrain: { barrow: 2 }, ...over });
/** Puts a bird in the barrow, and wheels her to a lane at once. */
const load = (g: Game, kind: FlockId, row = 2) => {
  settle(g, kind, g.barrow!.row, g.barrow!.col);
  Object.assign(g.barrow!, { row, at: row, to: row });
  const b = g.birds[g.birds.length - 1];
  b.row = row;
  return b;
};

describe("the rail", () => {
  it("is nowhere to stand but in the barrow, which holds one", () => {
    const g = yard();
    for (let row = 0; row < ROWS; row++) expect(groundFor(g, "henrietta", row, 2)).toBe(row === 2 ? "" : "rail");
    expect(whyNot(g, "henrietta", 0, 2)).toBe("rail");
    expect(place(g, "henrietta", 0, 2)).toBe(false);
    expect(place(g, "henrietta", 2, 2)).toBe(true);
    expect(place(g, "goldie", 2, 2)).toBe(false);
    expect(groundFor(g, "tom", 2, 2)).toBe("taken");
    expect(inBarrow(g)!.kind).toBe("henrietta");
  });

  it("is laid over neither water nor mud, nor off the grass, and rain never reaches it", () => {
    expect(railOf({ barrow: 3 })).toBe(3);
    expect(railOf({ barrow: 0 })).toBe(0);
    for (const t of [undefined, {}, { barrow: 3, pond: [1] }, { barrow: 3, mud: [[4, 3]] as [number, number][] }, { barrow: 9 }, { barrow: -1 }, { barrow: 1.5 }]) expect(railOf(t)).toBe(-1);
    expect(yard({ terrain: { barrow: 3, pond: [2] } }).barrow).toBeNull();
    const g = yard({ terrain: { barrow: 3, mud: [[2, 4]] } });
    expect([canSoak(g, 2, 3), canSoak(g, 2, 5)]).toEqual([false, true]);
  });

  it("is walked over, when the barrow is somewhere else", () => {
    const g = yard();
    load(g, "goldie", 0);
    const r = raider(g, "fox", 3, 3);
    ticks(g, 6 * HZ, () => expect(r.eating).toBe(false));
    expect(r.x).toBeLessThan(2);
  });
});

describe("wheeling it", () => {
  it("takes a moment for each lane, takes her along, and then rests", () => {
    const g = yard();
    const b = load(g, "henrietta");
    expect(act(g, { k: "wheel", row: 0 })).toBe(true);
    const seen: number[] = [];
    ticks(g, 1);
    expect(g.events).toContainEqual({ type: "wheel", row: 2, col: 2 });
    ticks(g, ROLL_TICKS * 2, () => {
      expect(b.row).toBe(g.barrow!.row);
      if (seen[seen.length - 1] !== b.row) seen.push(b.row);
    });
    expect(seen).toEqual([2, 1, 0]);
    expect([rolling(g), g.barrow!.at, g.barrow!.rest]).toEqual([false, 0, BARROW_REST]);
    expect(birdAt(g, 0, 2)).toBe(b);
    // Told to go again it waits its turn, and the last word is the one that counts.
    expect(wheel(g, 4)).toBe(true);
    expect(wheel(g, 1)).toBe(true);
    ticks(g, BARROW_REST - 1);
    expect(rolling(g)).toBe(false);
    ticks(g, 2 + ROLL_TICKS);
    expect(b.row).toBe(1);
    expect(g.barrow!.trips).toBe(2);
  });

  it("can be called off while it rests, and is not to be sent where it is, off the grass, or on a yard with none", () => {
    const g = yard();
    g.barrow!.rest = 60;
    expect(wheel(g, 4)).toBe(true);
    expect(wheel(g, 4)).toBe(false);
    expect(wheel(g, 2)).toBe(true);
    ticks(g, 120);
    expect(g.barrow!.row).toBe(2);
    for (const row of [2, -1, ROWS, 1.5, NaN]) expect(wheel(g, row)).toBe(false);
    expect(act(newGame(LEVELS[0], 1), { k: "wheel", row: 1 })).toBe(false);
  });

  it("goes empty too, and takes nobody aboard on the way", () => {
    const g = yard();
    wheel(g, 4);
    ticks(g, 5);
    expect(place(g, "henrietta", 2, 2)).toBe(false);
    expect(groundFor(g, "henrietta", g.barrow!.row, 2)).toBe("rail");
    ticks(g, ROLL_TICKS * 2);
    expect(place(g, "henrietta", 4, 2)).toBe(true);
  });

  it("stops her throwing till it stops, whatever has been given to her", () => {
    const g = yard();
    const b = load(g, "henrietta", 0);
    for (let row = 0; row < ROWS; row++) raider(g, "wolf", row, 8);
    g.gold = 1;
    ticks(g, 60);
    gild(g, 0, 2);
    wheel(g, 4);
    ticks(g, 1);
    const had = g.shots.length;
    const thrown = () => g.events.filter((e) => e.type === "throw").length;
    let n = 0;
    while (rolling(g)) {
      ticks(g, 1);
      n += thrown();
    }
    expect(had).toBeGreaterThan(0);
    expect(n).toBe(0);
    // The rest of the golden cob is still in her.
    expect(b.fury).toBeGreaterThan(60);
    ticks(g, 60, () => (n += thrown()));
    expect(n).toBeGreaterThan(5);
  });

  it("does not make one thrower as good as one in every lane, however it is worked", () => {
    const wave = (g: Game) => {
      for (let row = 0; row < ROWS; row++) for (let i = 0; i < 2; i++) raider(g, "fox", row, 8.5 + i);
    };
    const five = yard({ hard: true });
    for (let row = 0; row < ROWS; row++) settle(five, "henrietta", row, 3);
    wave(five);
    ticks(five, 90 * HZ);
    expect([five.status, five.tally.downed]).toEqual(["playing", 10]);
    // Pip throws twice as much as Henrietta, and is always sent to whoever is nearest.
    const one = yard({ hard: true });
    load(one, "pip");
    wave(one);
    ticks(one, 90 * HZ, () => {
      const near = [...one.raiders].filter((r) => r.x > 2.5).sort((a, b) => a.x - b.x)[0];
      if (near) wheel(one, near.row);
    });
    expect(one.status).toBe("lost");
    expect(one.tally.downed).toBeLessThan(9);
  });
});

describe("what is in it", () => {
  it("is bitten only in the lane she is in, and can be wheeled out from under a nose", () => {
    const g = yard();
    const b = load(g, "goldie", 2);
    const r = raider(g, "fox", 2, 2.8);
    ticks(g, 60);
    expect(r.eating).toBe(true);
    expect(b.hp).toBeLessThan(b.maxHp);
    wheel(g, 0);
    ticks(g, ROLL_TICKS);
    const hp = b.hp;
    ticks(g, 220);
    expect(b.hp).toBe(hp);
    expect([r.eating, r.x < 2]).toEqual([false, true]);
    // Eaten, she leaves the barrow for the next.
    b.hp = 0;
    ticks(g, 1);
    expect([inBarrow(g), groundFor(g, "tom", 0, 2)]).toEqual([undefined, ""]);
  });

  it("goes from under Bruin's paw if she goes in time", () => {
    const g = yard();
    const b = load(g, "henrietta", 2);
    const r = raider(g, "bruin", 2, 2.8);
    r.shift = r.roar = 1e6;
    ticks(g, 40);
    expect(r.windup).toBeGreaterThan(30);
    wheel(g, 4);
    ticks(g, 60);
    expect([b.hp, r.windup]).toEqual([b.maxHp, 0]);
    const slow = yard();
    load(slow, "henrietta", 2);
    Object.assign(raider(slow, "bruin", 2, 2.8), { shift: 1e6, roar: 1e6 });
    ticks(slow, 70);
    expect(slow.birds).toHaveLength(0);
    expect(slow.barrow!.row).toBe(2);
  });

  it("stops Reynard's dash, if it is Tom", () => {
    const g = yard({ terrain: { barrow: 4 } });
    load(g, "tom", 1);
    const r = raider(g, "reynard", 2, 7);
    r.landAt = 4.1;
    wheel(g, 2);
    ticks(g, 30);
    expect([g.barrow!.row, r.landAt]).toEqual([2, null]);
    expect(r.x).toBeGreaterThan(4.8);
    expect(r.daze).toBeGreaterThan(0);
  });

  it("digs in as she would in the grass, and goes off under whoever is in the lane she is taken to", () => {
    const g = yard();
    const b = load(g, "shelly", 2);
    ticks(g, 7 * HZ);
    expect(b.armed).toBe(true);
    const r = raider(g, "badger", 4, 3.2);
    wheel(g, 4);
    ticks(g, 2 * HZ);
    expect(r.hp).toBeLessThanOrEqual(0);
    expect(g.raiders).toHaveLength(0);
    expect(g.birds).toHaveLength(0);
  });

  it("goes off on the way, if she is a Pepper, wherever she has got to", () => {
    const g = yard();
    place(g, "pepper", 2, 2);
    const r = raider(g, "badger", 4, 2.6);
    wheel(g, 4);
    ticks(g, HZ);
    expect(g.birds).toHaveLength(0);
    expect(r.hp).toBeLessThanOrEqual(0);
    expect(g.barrow!.at).toBe(4);
  });

  it("can be taken back, sent home, promoted and given a cob, in whichever lane she has got to", () => {
    const g = yard();
    const corn = g.corn;
    place(g, "henrietta", 2, 2);
    wheel(g, 0);
    ticks(g, 60);
    expect(undo(g)).toBe(true);
    expect([g.corn, g.birds.length, g.tally.placed]).toEqual([corn, 0, 0]);
    ticks(g, 8 * HZ);
    place(g, "henrietta", 0, 2);
    // The tap was on the second lane, and by the time it is heard about she is in the first.
    g.gold = 1;
    expect(act(g, { k: "promote", row: 1, col: 2, rank: 1 })).toBe(true);
    expect(act(g, { k: "gild", row: 1, col: 2 })).toBe(true);
    expect(act(g, { k: "shoo", row: 1, col: 2 })).toBe(true);
    expect(g.birds).toHaveLength(0);
    // Anywhere else a square is that square.
    settle(g, "tom", 3, 5);
    expect(act(g, { k: "shoo", row: 2, col: 5 })).toBe(false);
    expect(promote(g, 3, 5)).toBe(true);
    expect(shoo(g, 3, 5)).toBe(true);
  });

  it("is not where a golden Shelly puts more of them, unless it is empty and next to her", () => {
    const g = yard();
    settle(g, "shelly", 1, 1);
    g.gold = 1;
    gild(g, 1, 1);
    expect(g.birds.filter((b) => b.col === 2).every((b) => b.row === g.barrow!.row)).toBe(true);
    expect(g.birds).toHaveLength(4);
  });
});

describe("advice after a loss", () => {
  const lost = (g: Game) => {
    Object.assign(g, { status: "lost", lostRow: 0, lostTo: "fox", wave: 3 });
    return lossAdvice(g, ["goldie", "henrietta"]);
  };
  it("is about the wheelbarrow when that is what was missing", () => {
    expect(lost(yard())).toMatch(/wheelbarrow was empty/);
    const g = yard();
    load(g, "pip", 3);
    expect(lost(g)).toMatch(/furthest along/);
    expect(lost(yard({ terrain: {} }))).not.toMatch(/wheelbarrow/);
  });
});

describe("Meals on wheels", () => {
  const cards = pickLoadout(FLOCK_ORDER.slice(0, 8), NIGHT);
  const play = (seed: number, still: boolean) => playOut(newGame(NIGHT, seed * 7919), (g) => botStep(g, cards, { still })).status === "won";

  it("starts with somebody in the barrow and little corn", () => {
    const g = newGame(NIGHT, 1);
    expect(inBarrow(g)).toMatchObject({ kind: NIGHT.rider, row: 2, paid: 0 });
    expect(g.corn).toBeLessThan(100);
    expect(g.put).toEqual([null, null]);
  });

  it("is a night for wheeling her about: left where she is, it is lost", () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(seeds.filter((s) => play(s, false)).length).toBeGreaterThanOrEqual(6);
    expect(seeds.filter((s) => play(s, true)).length).toBeLessThanOrEqual(1);
  });
});

describe("the daily yards", () => {
  const day = (m: number, d: number, y = 2026) => dailyLevel(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  it("are as they were up to the day the barrow came", () => {
    let h = 0;
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= (m === 12 ? 23 : 28); d++) for (const c of JSON.stringify(day(m, d))) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
    expect(h).toBe(2133930126);
  });
  it("have one now and then after that, clear of the mud and the water", () => {
    const with_ = Array.from({ length: 200 }, (_, i) => day(1 + Math.floor(i / 28), 1 + (i % 28), 2027)).filter((l) => l.terrain!.barrow !== undefined);
    expect(with_.length).toBeGreaterThan(20);
    expect(with_.length).toBeLessThan(80);
    for (const l of with_) expect(railOf(l.terrain)).toBe(l.terrain!.barrow);
  });
});

describe("with two playing", () => {
  it("both can wheel it, and both yards agree over a slow line", () => {
    const night = pairLevel({ ...NIGHT, startCorn: 300 });
    const birds: FlockId[] = ["goldie", "henrietta", "tom", "pepper"];
    // Each has ideas of their own about where it should be, and what should be put down.
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], (_, who, now) => {
      const out: Act[] = [];
      if (now % (who ? 170 : 230) === 0) out.push({ k: "wheel", row: (now / 10 + who * 3) % ROWS });
      if (now % 240 === who * 60) out.push({ k: "place", bird: birds[(now / 60) % 4 | 0], row: (now / 60) % ROWS | 0, col: 1 + ((now / 240) % (COLS - 3) | 0) });
      return out;
    });
    const rows = new Set<number>();
    t.run(100, (a) => rows.add(a.g.barrow!.row));
    t.expectSame();
    const { g } = t.seats[0];
    expect(g.tick).toBeGreaterThan(60 * HZ);
    expect(g.barrow!.trips).toBeGreaterThan(8);
    expect(rows.size).toBe(ROWS);
  });

  it("is part of the fingerprint, so a barrow that is not where it should be is noticed", () => {
    const [a, b] = [yard({ pair: true }), yard({ pair: true })];
    expect(fingerprint(a)).toBe(fingerprint(b));
    wheel(b, 0);
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });
});
