import { describe, expect, it } from "vitest";
import {
  DOG, HZ, LEVELS, ROWS, RUSH, TRICK_ORDER, act, clearSand, fingerprint, hasCob, herdsTo, newGame, newWay, pairLevel, readTrick, sandboxLevel, sec, takesTrick, teachDog, wayYard, whyNotDog,
  type Game, type Level, type TrickId,
} from "../index";
import { Two, put, raider, ticks, yard as quiet } from "../testkit";

/** A quiet yard with Fern in it, who has been asked for a trick. */
function yard(trick: TrickId | null, over: Partial<Level> = {}) {
  const g = quiet({ id: 5, ...over });
  teachDog(g, trick);
  return g;
}
const send = (g: Game, row: number) => act(g, { k: "dog", row });
const bark = (g: Game) => expect(ticks(g, 5 * HZ, () => g.events.some((e) => e.type === "bark"))).toBe(true);
const home = (g: Game) => expect(ticks(g, 20 * HZ, () => g.dog!.doing === "home")).toBe(true);

describe("Fern's tricks", () => {
  it("are for the nights she is there for, but not the winding road, where everybody sets out level", () => {
    for (const l of [LEVELS[4], pairLevel(LEVELS[4]), sandboxLevel(LEVELS[4])]) expect(takesTrick(l), l.name).toBe(true);
    for (const l of [LEVELS[0], RUSH, wayYard(newWay(3))]) expect(takesTrick(l), l.name).toBe(false);
    const g = newGame(wayYard(newWay(3)), 1);
    teachDog(g, "herd");
    expect(g.dog).not.toHaveProperty("trick");
  });

  it("are read back only if there is such a trick", () => {
    expect(TRICK_ORDER.map(readTrick)).toEqual(TRICK_ORDER);
    for (const x of [undefined, null, "", "roll", 1, {}, ["fetch"]]) expect(readTrick(x)).toBe(null);
  });

  it("can be changed or dropped, and outlast a clearing of the sandbox", () => {
    const g = yard("fetch");
    teachDog(g, "guard");
    expect(g.dog!.trick).toBe("guard");
    teachDog(g, null);
    expect(g.dog).not.toHaveProperty("trick");
    const s = newGame(sandboxLevel(LEVELS[4]), 1);
    teachDog(s, "herd");
    clearSand(s, true);
    expect(s.dog!.trick).toBe("herd");
  });

  it("tell two yards apart", () => {
    expect(fingerprint(yard("fetch"))).not.toBe(fingerprint(yard("herd")));
  });
});

describe("fetch", () => {
  it("brings a cob home after a bark, and she rests longer for it", () => {
    const g = yard("fetch");
    raider(g, "badger", 1, 3);
    send(g, 1);
    bark(g);
    expect(g.dog!.rest).toBe(sec(DOG.rest + 10));
    ticks(g, 2 * HZ, () => g.dog!.doing === "back");
    expect(hasCob(g.dog!)).toBe(true);
    expect(g.drops).toHaveLength(0);
    home(g);
    expect(g.drops).toHaveLength(1);
    expect(g.drops[0]).toMatchObject({ value: 25 });
    expect(Math.floor(g.drops[0].restY)).toBe(1);
  });

  it("brings nothing when there was nobody left to bark at", () => {
    const g = yard("fetch");
    const r = raider(g, "fox", 1, 4);
    send(g, 1);
    r.hp = 0;
    home(g);
    expect(g.drops).toHaveLength(0);
  });
});

describe("guard", () => {
  it("has her go by herself, in her own lane and only when somebody is nearly there", () => {
    const g = yard("guard");
    raider(g, "badger", 2, 3);
    raider(g, "badger", 3, 1);
    ticks(g, HZ);
    expect(g.dog!.runs).toBe(0);
    g.raiders[0].x = 1.2;
    bark(g);
    expect(g.dog).toMatchObject({ runs: 1, row: 2 });
    expect(g.dog!.rest).toBeGreaterThan(sec(DOG.rest));
  });

  it("lets her be moved to an empty lane to wait there, which the others do not", () => {
    for (const trick of [null, "fetch", "herd"] as const) expect(whyNotDog(yard(trick), 4)).toBe("nobody");
    const g = yard("guard");
    expect(whyNotDog(g, 2)).toBe("nobody");
    expect(send(g, 4)).toBe(true);
    home(g);
    expect(g.dog).toMatchObject({ row: 4, at: 4 });
    expect(g.dog!.rest).toBeLessThanOrEqual(sec(DOG.brief));
    ticks(g, sec(DOG.brief) + 1);
    raider(g, "badger", 4, 1.2);
    bark(g);
    expect(g.dog!.row).toBe(4);
  });
});

describe("herd", () => {
  it("sends the first of them into the lane beside it that has more to throw, and only once", () => {
    const g = yard("herd");
    put(g, "henrietta", 3, 0);
    const r = raider(g, "badger", 2, 4);
    const other = raider(g, "badger", 2, 4.8);
    expect(herdsTo(g, r)).toBe(3);
    send(g, 2);
    bark(g);
    expect([r.row, r.herded, r.daze]).toEqual([3, true, 0]);
    expect(other.row).toBe(2);
    expect(herdsTo(g, r)).toBe(null);
  });

  it("goes by the bales when nothing throws in either, and never into water or on top of a chicken", () => {
    const g = yard("herd");
    g.bales[1].state = "gone";
    const r = raider(g, "fox", 2, 4);
    expect(herdsTo(g, r)).toBe(3);
    put(g, "tom", 3, 4);
    expect(herdsTo(g, r)).toBe(1);
    const wet = yard("herd", { terrain: { pond: [1, 3] } });
    expect(herdsTo(wet, raider(wet, "fox", 2, 4))).toBe(null);
    for (const row of [0, ROWS - 1]) expect(herdsTo(g, raider(g, "fox", row, 6))).toBe(row ? row - 1 : 1);
  });

  for (const trick of TRICK_ORDER) it(`is one way or another the same on two devices over a slow line: ${trick}`, () => {
    const night = pairLevel({ ...LEVELS[5], startCorn: 300, from: 6, lull: 3 });
    const games: [Game, Game] = [newGame(night, 77), newGame(night, 77)];
    for (const g of games) teachDog(g, trick);
    const t = new Two(9, games, (_, who, now) => {
      if (now % 45) return [];
      return [{ k: "place", bird: "goldie", row: (now / 45 + who) % ROWS, col: who }, { k: "dog", row: (now / 45 + who * 2) % ROWS }];
    });
    t.run(100);
    expect(t.seats[0].g.dog!.runs).toBeGreaterThan(1);
    t.expectSame();
  });
});
