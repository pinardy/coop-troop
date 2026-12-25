import { describe, expect, it } from "vitest";
import {
  CAT, ENDLESS, FLOCK_ORDER, FRIEND_ORDER, GOOSE, HELPER_HOME, HZ, LEVELS, ROAD, ROWS, RUSH, SPECIALS, STOAT, act, atDifficulty, botStep, bringFriend, clearSand,
  dailyLevel, fingerprint, friendReady, moveIn, newGame, newWay, pairLevel, pickLoadout, readFriend, sandboxLevel, sec, takesDog, takesFriend, versusLevel, wayYard,
  whoHelps, wholeYard, whyNotHelper, type FriendId, type Game, type Level,
} from "../index";
import { PUZZLE_YARDS } from "../../ui/save/save";
import { Two, playOut, put, raider, ticks, yard as quiet } from "../testkit";

/** A quiet yard with somebody in it to help. */
function yard(id: FriendId, over: Partial<Level> = {}) {
  const g = quiet({ id: 5, ...over });
  bringFriend(g, id);
  return g;
}
const send = (g: Game, row: number) => act(g, { k: "dog", row });
const says = (type: string) => (g: Game, n = 6 * HZ) => ticks(g, n, () => g.events.some((e) => e.type === type));
const honk = says("honk"), hiss = says("gooseHiss"), pounce = says("pounce");
const home = (g: Game) => expect(ticks(g, 20 * HZ, () => g.friend!.doing === "home")).toBe(true);

describe("who comes along", () => {
  it("is Fern unless somebody else is asked for, and never two of them", () => {
    const g = quiet({ id: 5 });
    expect([whoHelps(g), g.friend]).toEqual(["fern", undefined]);
    bringFriend(g, "goose");
    expect([whoHelps(g), g.dog, g.friend!.row]).toEqual(["goose", undefined, 2]);
    bringFriend(g, "cat");
    expect(whoHelps(g)).toBe("cat");
    bringFriend(g, "fern", "herd");
    expect(g).not.toHaveProperty("friend");
    expect(g.dog!.trick).toBe("herd");
  });

  it("can only be somebody else where Fern may do a trick, so nowhere that everybody sets out level, nor with a hedge at either end", () => {
    for (const l of [...ROAD, ...SPECIALS]) expect(takesFriend(l), l.name).toBe(takesDog(l) && !l.ends);
    for (const l of [ENDLESS, pairLevel(LEVELS[4]), sandboxLevel(LEVELS[4]), atDifficulty(LEVELS[6], "hard")]) expect(takesFriend(l), l.name).toBe(true);
    for (const l of [LEVELS[0], dailyLevel("2027-01-05"), RUSH, wayYard(newWay(3)), versusLevel(0), { ...LEVELS[4], own: true }, ...PUZZLE_YARDS]) {
      const g = newGame(l, 1);
      const was = whoHelps(g);
      bringFriend(g, "goose");
      expect([takesFriend(l), whoHelps(g)], l.name).toEqual([false, was]);
    }
  });

  it("is read back only if there is such a one", () => {
    expect(FRIEND_ORDER.map(readFriend)).toEqual(FRIEND_ORDER);
    for (const x of [undefined, null, "pig", 2, {}]) expect(readFriend(x)).toBe("fern");
  });
});

describe("Mildred", () => {
  it("honks at a mole in her lane or beside it, so that it comes up a long way out and stands there", () => {
    for (const row of [1, 2, 3]) {
      const g = yard("goose");
      const r = raider(g, "mole", row, 6);
      expect(honk(g)).toBe(true);
      ticks(g, 20);
      expect([r.under, r.x > 5.5, r.daze > 0]).toEqual([false, true, true]);
    }
    const g = yard("goose");
    const far = raider(g, "mole", 4, 6);
    expect(honk(g, 2 * HZ)).toBe(false);
    expect(far.under).toBe(true);
  });

  it("brings a hawk down in front of the flock, and sends a magpie home", () => {
    const g = yard("goose");
    put(g, "tom", 2, 1);
    const hawk = raider(g, "hawk", 2, 6.2);
    honk(g);
    expect([hawk.flying, hawk.x > 5.5]).toEqual([false, true]);
    const h = yard("goose");
    const magpie = raider(h, "magpie", 2, 6);
    honk(h);
    expect(magpie.fleeing).toBe(true);
  });

  it("spots a sneaky one so that it stays in its lane, and a stoat so that it can be thrown at", () => {
    const g = yard("goose");
    const r = raider(g, "fox", 2, 6, { mark: "sneaky" });
    honk(g);
    expect(r.spent).toBe(true);
    ticks(g, 20 * HZ, () => r.x < 3.2);
    expect(r.row).toBe(2);
    const snow = yard("goose", { cold: { every: 1e6, lasts: 1 } });
    const stoat = raider(snow, "stoat", 2, 6);
    honk(snow);
    expect(stoat.shift).toBeGreaterThan(sec(STOAT.seen) - 3);
  });

  it("leaves anybody else alone until they are close and in her own lane, and then hisses", () => {
    const g = yard("goose");
    const beside = raider(g, "fox", 1, 1), fox = raider(g, "fox", 2, 3);
    ticks(g, 5);
    expect(g.friend!.did).toBe("");
    g.raiders.splice(g.raiders.indexOf(beside), 1);
    expect(hiss(g, 20 * HZ)).toBe(true);
    expect(fox.x).toBeLessThan(GOOSE.near + 0.1);
    expect(fox.push).toBeGreaterThan(0);
  });

  it("cannot hold a lane by herself, and nobody big or stubborn minds her", () => {
    const g = yard("goose");
    const fox = raider(g, "fox", 2, 4);
    ticks(g, 90 * HZ, () => fox.x < 0);
    expect(fox.x).toBeLessThan(0);
    const h = yard("goose");
    raider(h, "bruin", 2, 1.5);
    raider(h, "fox", 2, 1.6, { mark: "stubborn" });
    ticks(h, HZ);
    expect(h.friend!.did).toBe("");
  });

  it("can be moved at any time, out of breath or not, and waddles there before she does anything", () => {
    const g = yard("goose");
    raider(g, "mole", 2, 6);
    honk(g);
    expect(g.friend!.rest).toBeGreaterThan(0);
    expect([friendReady(g), whyNotHelper(g, 2), whyNotHelper(g, 0), whyNotHelper(g, 9)]).toEqual([true, "there", "", "off"]);
    g.friend!.rest = 0;
    expect([send(g, 0), send(g, 0)]).toEqual([true, false]);
    const r = raider(g, "mole", 0, 6);
    ticks(g, 20);
    expect([g.friend!.at < 2, r.under]).toEqual([true, true]);
    expect(honk(g)).toBe(true);
    expect(g.friend!.at).toBe(0);
  });
});

describe("Tibbs", () => {
  it("goes after a weasel by himself, bowls it over, comes back to his own lane and sleeps", () => {
    const g = yard("cat");
    const r = raider(g, "weasel", 3, 4.8);
    const seen: string[] = [];
    ticks(g, 20 * HZ, () => {
      const { doing } = g.friend!;
      if (seen[seen.length - 1] !== doing) seen.push(doing);
      return doing === "home";
    });
    expect(seen).toEqual(["stalk", "out", "act", "back", "home"]);
    expect(g.friend).toMatchObject({ row: 2, at: 2, x: HELPER_HOME, n: 1, did: "over", rest: sec(CAT.sleep) });
    expect(r.hp).toBe(r.maxHp - CAT.dmg);
    expect([friendReady(g), whyNotHelper(g, 0)]).toEqual([false, "rest"]);
  });

  it("carries off every third he catches and no other, whatever it is, rats and all", () => {
    const g = yard("cat");
    const left: number[] = [];
    for (let i = 0; i < 6; i++) {
      g.raiders = [];
      const r = raider(g, i === 2 ? "rats" : "newt", 2, 4);
      g.friend!.rest = 0;
      expect(pounce(g)).toBe(true);
      ticks(g, 2);
      left.push(g.raiders.includes(r) ? 1 : g.raiders.length);
      home(g);
    }
    expect(left).toEqual([1, 1, 0, 1, 1, 0]);
    expect(g.tally.downed).toBeGreaterThanOrEqual(2);
  });

  it("takes no notice of anyone bigger, but gets under a fox's feet if he is called to it, and not under a badger's", () => {
    const g = yard("cat");
    const fox = raider(g, "fox", 1, 3), badger = raider(g, "badger", 3, 3);
    ticks(g, 10);
    expect(g.friend!.doing).toBe("home");
    expect(send(g, 1)).toBe(true);
    expect(pounce(g)).toBe(true);
    ticks(g, 2);
    expect([fox.hp, fox.daze > sec(1.5), g.friend!.n]).toEqual([fox.maxHp, true, 0]);
    home(g);
    g.friend!.rest = 0;
    // He goes and sits there, and that is all.
    expect(send(g, 3)).toBe(true);
    ticks(g, 2 * HZ);
    expect([g.friend!.doing, g.friend!.at, badger.daze]).toEqual(["home", 3, 0]);
    expect(whyNotHelper(g, 3)).toBe("there");
  });

  it("goes home if there is nobody left when he gets there", () => {
    const g = yard("cat");
    raider(g, "fox", 4, 4);
    send(g, 4);
    ticks(g, 5);
    g.raiders = [];
    ticks(g, 2);
    expect(g.friend).toMatchObject({ doing: "back", rest: sec(CAT.brief) });
    home(g);
    expect(g.friend!.at).toBe(4);
  });
});

describe("a night with either", () => {
  const LEVEL = ROAD[15];
  const cards = pickLoadout(FLOCK_ORDER.slice(0, 10), LEVEL);
  for (const id of ["goose", "cat"] as const) {
    it(`goes the same way twice: ${id}`, () => {
      const [a, b] = [0, 1].map(() => {
        const g = newGame(LEVEL, 6);
        bringFriend(g, id);
        return playOut(g, (y) => botStep(y, cards, { dog: true }));
      });
      expect(a.friend!.n).toBeGreaterThan(0);
      expect(fingerprint(a)).toBe(fingerprint(b));
      b.friend!.rest += 30;
      expect(fingerprint(a)).not.toBe(fingerprint(b));
    });

    it(`is the same on two devices over a slow line: ${id}`, () => {
      const night = pairLevel({ ...LEVELS[5], startCorn: 300, from: 6, lull: 3 });
      const games: [Game, Game] = [newGame(night, 77), newGame(night, 77)];
      for (const g of games) bringFriend(g, id);
      const t = new Two(9, games, (_, who, now) => {
        if (now % 45) return [];
        return [{ k: "place", bird: "goldie", row: (now / 45 + who) % ROWS, col: who }, { k: "dog", row: (now / 45 + who * 2) % ROWS }];
      });
      t.run(100);
      t.expectSame();
      // A device that comes back to it has the same helper, and not Fern as well.
      const late = newGame(night, 77);
      expect(moveIn(late, wholeYard(t.seats[0].g), 1)).toBe(true);
      expect([late.dog, late.friend]).toEqual([undefined, t.seats[0].g.friend]);
    });
  }

  it("starts again with it at home when the sandbox is cleared", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    bringFriend(g, "cat");
    raider(g, "fox", 0, 3);
    send(g, 0);
    ticks(g, 20);
    clearSand(g, true);
    expect(g.friend).toMatchObject({ id: "cat", doing: "home", row: 2, x: HELPER_HOME });
  });
});
