import { describe, expect, it } from "vitest";
import {
  DOG, ENDLESS, HZ, LEVELS, ROAD, ROWS, RUSH, SPECIALS, USED_TO, act, atDifficulty, botStep, clearSand, dailyLevel, dogReady, fingerprint, isBoss,
  longNight, newGame, pairLevel, pickLoadout, sandboxLevel, sec, takesDog, versusLevel, newWay, wayYard, whyNotDog, FLOCK_ORDER, RAIDERS, type Game,
  type Level, type RaiderId,
} from "../index";
import { PUZZLE_YARDS } from "../../ui/save/save";
import { Two, playOut, put, raider, ticks, yard as quiet } from "../testkit";

/** A yard with her in it and nobody else. The quiet yard's own number is not a night's, so it borrows one that is. */
const yard = (over: Partial<Level> = {}) => quiet({ id: 5, ...over });
const send = (g: Game, row: number) => act(g, { k: "dog", row });
const home = (g: Game) => expect(ticks(g, 20 * HZ, () => g.dog!.doing === "home")).toBe(true);
/** Runs until she barks. */
const bark = (g: Game) => ticks(g, 5 * HZ, () => g.events.some((e) => e.type === "bark"));

describe("the nights she is there for", () => {
  it("are the numbered ones from the second on, those off the road with cards to buy, one long night, the endless one and the sandbox, for one or two", () => {
    for (const l of ROAD) expect(takesDog(l), l.name).toBe(l.id !== 1);
    for (const l of SPECIALS) expect(takesDog(l), l.name).toBe(!l.belt);
    for (const l of [LEVELS[4], ENDLESS]) expect([takesDog(l), takesDog(pairLevel(l)), takesDog(sandboxLevel(l))]).toEqual([true, true, true]);
    for (const d of ["easy", "hard"] as const) expect(takesDog(atDifficulty(LEVELS[6], d))).toBe(true);
    expect(takesDog(longNight(3))).toBe(true);
    expect(takesDog(wayYard(newWay(3)))).toBe(true);
    expect(newGame(LEVELS[4], 1).dog).toMatchObject({ row: 2, doing: "home", rest: 0 });
  });

  it("are not those that are dealt, timed, made by a player or played against one another", () => {
    for (const l of [dailyLevel("2027-01-05"), RUSH, pairLevel(RUSH), versusLevel(0), { ...LEVELS[4], own: true }, ...PUZZLE_YARDS]) {
      expect(takesDog(l), l.name).toBe(false);
      expect(newGame(l, 1)).not.toHaveProperty("dog");
    }
    const vs = newGame(versusLevel(0), 1);
    raider(vs, "fox", 1, 3);
    for (const who of [0, 1] as const) expect(act(vs, { k: "dog", row: 1 }, who)).toBe(false);
  });
});

describe("sending her", () => {
  it("has her run up the lane, bark, trot home to it and rest, and hurts nobody", () => {
    const g = yard();
    const r = raider(g, "fox", 4, 3.5);
    expect(send(g, 4)).toBe(true);
    const seen: string[] = [];
    ticks(g, 20 * HZ, () => {
      const { doing } = g.dog!;
      if (seen[seen.length - 1] !== doing) seen.push(doing);
      return doing === "home";
    });
    expect(seen).toEqual(["out", "bark", "back", "home"]);
    expect(g.dog).toMatchObject({ row: 4, at: 4, x: DOG.home, rest: sec(DOG.rest), runs: 1 });
    expect(r.hp).toBe(r.maxHp);
  });

  it("puts whoever is close in front of her back about a step, and keeps the nearest there a moment", () => {
    const g = yard();
    const near = raider(g, "fox", 1, 3), next = raider(g, "fox", 1, 4), far = raider(g, "fox", 1, 6), beside = raider(g, "fox", 2, 3);
    send(g, 1);
    expect(bark(g)).toBe(true);
    const to = near.x + near.push;
    expect([near.daze > 0, next.daze, far.push, beside.push]).toEqual([true, 0, 0, 0]);
    expect(next.push).toBeGreaterThan(0);
    ticks(g, 40);
    expect(near.x).toBeCloseTo(to, 5);
    expect(g.dog!.x).toBeLessThan(near.x);
  });

  it("gets a chicken out of somebody's teeth", () => {
    const g = yard();
    const b = put(g, "goldie", 3, 1);
    const r = raider(g, "badger", 3, 1.8);
    ticks(g, 20);
    expect(r.eating).toBe(true);
    send(g, 3);
    bark(g);
    const { hp } = b;
    ticks(g, 30);
    expect([r.eating, b.hp]).toEqual([false, hp]);
  });

  it("is refused while she is out or resting, off the grass, and with nobody in the lane for her", () => {
    const g = yard();
    for (const row of [-1, ROWS, 1.5, NaN]) expect(whyNotDog(g, row)).toBe("off");
    expect(whyNotDog(g, 0)).toBe("nobody");
    raider(g, "fox", 0, DOG.reach + 0.5);
    raider(g, "hawk", 1, 3);
    raider(g, "mole", 2, 3);
    raider(g, "magpie", 3, 3);
    expect([0, 1, 2, 3].map((row) => whyNotDog(g, row))).toEqual(["nobody", "nobody", "nobody", "nobody"]);
    raider(g, "fox", 4, 3);
    expect(send(g, 4)).toBe(true);
    expect([whyNotDog(g, 4), send(g, 4)]).toEqual(["out", false]);
    bark(g);
    home(g);
    expect(whyNotDog(g, 4)).toBe("rest");
    ticks(g, sec(DOG.rest) - 5);
    expect(dogReady(g)).toBe(false);
    ticks(g, 10);
    expect(dogReady(g)).toBe(true);
  });

  it("turns her round, with only a short rest, if whoever it was has been seen off", () => {
    const g = yard();
    const r = raider(g, "fox", 2, 4.5);
    send(g, 2);
    ticks(g, 5);
    r.hp = 0;
    home(g);
    expect(g.dog!.rest).toBeGreaterThan(0);
    expect(g.dog!.rest).toBeLessThanOrEqual(sec(DOG.brief));
  });
});

describe("whoever she barks at", () => {
  it("does not touch her, and she goes past the bosses, who take no notice", () => {
    for (const kind of ["reynard", "bruin", "boreas"] as RaiderId[]) {
      const g = yard();
      const boss = raider(g, kind, 2, 2, { roar: 1e6, shift: 1e6 });
      expect([isBoss(kind), whyNotDog(g, 2)]).toEqual([true, "nobody"]);
      const fox = raider(g, "fox", 2, 3);
      send(g, 2);
      expect(bark(g)).toBe(true);
      expect([boss.push, boss.daze, boss.heard, fox.heard]).toEqual([0, 0, 0, 1]);
      home(g);
    }
  });

  it("is not wasted on a stubborn one: she goes past it for whoever is behind", () => {
    const g = yard();
    const set = Object.assign(raider(g, "fox", 1, 2), { mark: "stubborn" as const });
    expect(whyNotDog(g, 1)).toBe("nobody");
    const other = raider(g, "fox", 1, 4);
    expect(send(g, 1)).toBe(true);
    expect(bark(g)).toBe(true);
    expect([set.push, set.daze, set.heard]).toEqual([0, 0, 0]);
    expect(other.heard).toBe(1);
  });

  it("minds her less each time, as with a crow, and a heavy one less to begin with", () => {
    const g = yard();
    const fox = raider(g, "fox", 0, 4), badger = raider(g, "badger", 0, 4.2);
    const shoves = [0, 1, 2].map(() => {
      Object.assign(fox, { x: 4, push: 0, daze: 0 });
      Object.assign(badger, { x: 4.2, push: 0 });
      g.dog!.rest = 0;
      send(g, 0);
      bark(g);
      const got = [fox.push, badger.push];
      home(g);
      return got;
    });
    // The tick it happens in has taken a little off each.
    shoves.forEach(([f, b], i) => {
      expect(f).toBeCloseTo(DOG.shove * USED_TO ** i - 0.07, 2);
      expect(b).toBeCloseTo(DOG.shove * USED_TO ** i * RAIDERS.badger.give - 0.07, 2);
    });
  });

  it("gets past her in the end, however often she is sent", () => {
    const g = yard({ hard: true });
    raider(g, "fox", 2, 5);
    ticks(g, 10 * 60 * HZ, () => void send(g, 2));
    expect(g.status).toBe("lost");
    expect(g.dog!.runs).toBeLessThan(5);
  });
});

describe("a night with her", () => {
  const LEVEL = LEVELS[8];
  const cards = pickLoadout(FLOCK_ORDER.slice(0, 10), LEVEL);
  const play = (dog: boolean, seed = 5) => playOut(newGame(LEVEL, seed), (g) => botStep(g, cards, { dog }));

  it("goes the same way twice, and just as it did before she came if she is left at home", () => {
    const [a, b] = [play(true), play(true)];
    expect(a.dog!.runs).toBeGreaterThan(0);
    expect(fingerprint(a)).toBe(fingerprint(b));
    const without = newGame(LEVEL, 5);
    delete without.dog;
    playOut(without, (g) => botStep(g, cards));
    expect({ ...play(false), dog: undefined }).toEqual({ ...without, dog: undefined });
  });

  it("is told apart by where she is", () => {
    const [a, b] = [yard(), yard()];
    b.dog!.x += 0.5;
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });

  it("starts again with her at home when the sandbox is cleared", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    raider(g, "fox", 0, 3);
    send(g, 0);
    ticks(g, 40);
    clearSand(g, true);
    expect(g.dog).toMatchObject({ doing: "home", rest: 0, x: DOG.home });
  });
});

describe("with two playing", () => {
  it("either can send her, there is one between them, and both yards agree over a slow line", () => {
    const night = pairLevel({ ...LEVELS[5], startCorn: 300, from: 6, lull: 3 });
    // Both keep asking, each for lanes of their own choosing, and often at once.
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], (_, who, now) => {
      if (now % 45) return [];
      return [{ k: "place", bird: "goldie", row: (now / 45 + who) % ROWS, col: who }, { k: "dog", row: (now / 45 + who * 2) % ROWS }];
    });
    t.run(100);
    expect(t.seats[0].g.dog!.runs).toBeGreaterThan(1);
    t.expectSame();
    // The second to ask in the same turn is too late.
    const g = newGame(night, 1);
    raider(g, "fox", 0, 3);
    raider(g, "fox", 4, 3);
    expect([act(g, { k: "dog", row: 0 }, 0), act(g, { k: "dog", row: 4 }, 1)]).toEqual([true, false]);
    expect(g.dog!.row).toBe(0);
  });
});
