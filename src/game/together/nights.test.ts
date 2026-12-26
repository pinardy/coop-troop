import { describe, expect, it } from "vitest";
import {
  BOONS, CALENDAR, DUO_NIGHTS, ENDLESS, HZ, LEVELS, LOADOUT, PAIR_NIGHTS, ROAD, ROUNDS, ROUNDS_FOR_TWO, RUSH, SECOND_YEAR, SPECIALS, TOOLS, act, as, boonPicker, botStep, fingerprint, levelById,
  makePlan, makeWave, moveIn, newGame, pairLevel, sitAs, step, takesTools, versusLevel, wholeYard, type FlockId, type Game, type Level,
} from "../index";
import { Two, botIdeas } from "../testkit";

// The nights that came to be for two after the first ten: the winter, the boss rush and the one with no end, and the tools they share.

const HANDS: [FlockId[], FlockId[]] = [["goldie", "henrietta", "pepper", "ember"], ["goldie", "pip", "rusty", "tom"]];
const two = (id: number, over: Partial<Level> = {}) => ({ ...pairLevel(levelById(id)), ...over });

/** Both players' hands in one yard, picking whatever boon comes first, until `end` or the end. */
function hold(g: Game, end = () => false): Game {
  for (let i = 0; i < 40 * 60 * HZ && g.status === "playing" && !end(); i++) {
    if (g.offer) act(g, { k: "boon", id: g.offer[0] }, boonPicker(g));
    for (const who of [0, 1] as const) as(g, who, () => botStep(g, HANDS[who], { early: false }));
    step(g);
  }
  return g;
}

describe("the nights there are for two", () => {
  it("are every night on the road, those off it, those made for two, the boss rush, the endless night, the second year and those by the calendar", () => {
    expect(PAIR_NIGHTS.map((l) => l.id)).toEqual([...ROAD, ...SPECIALS, ...DUO_NIGHTS, RUSH, ENDLESS, ...SECOND_YEAR, ...CALENDAR].map((l) => l.id));
    expect(HANDS.every((h) => h.length < LOADOUT)).toBe(true);
  });

  it("leaves the first ten as they were", () => {
    for (const l of LEVELS) expect([pairLevel(l).from, pairLevel(l).to]).toEqual([l.from * 1.6, l.to * 1.75]);
  });

  for (const id of [11, 13, 15]) it(`night ${id} can be held by two, and not by nobody`, () => {
    expect([7919, 15838].some((s) => hold(newGame(two(id), s)).status === "won")).toBe(true);
    const g = newGame(two(id), 7919);
    for (let i = 0; i < 20 * 60 * HZ && g.status === "playing"; i++) step(g);
    expect(g.status).toBe("lost");
  });

  it("has a boss rush of the same rounds with more in them, which can be won", () => {
    expect(ROUNDS_FOR_TWO.map((r) => r.name)).toEqual(ROUNDS.map((r) => r.name));
    const [one, both] = [RUSH, two(RUSH.id)].map((l) => makePlan(l, 5).map((w) => w.spawns.length));
    both.forEach((n, i) => expect(n).toBeGreaterThan(one[i]));
    const won = [1, 2, 3, 4, 5, 6].filter((s) => hold(newGame(two(RUSH.id), s * 7919)).status === "won").length;
    expect(won).toBeGreaterThanOrEqual(1);
    expect(won).toBeLessThan(6);
  });

  it("has an endless night that grows faster", () => {
    const size = (l: Level, i: number) => makeWave(l, i, { seed: 9 }).spawns.length;
    for (const i of [1, 6, 11]) expect(size(two(0), i)).toBeGreaterThan(size(ENDLESS, i));
  });
});

describe("boons for two", () => {
  const offered = (wave: number) => {
    const g = newGame(two(0), 3);
    Object.assign(g, { wave, offered: wave, offer: ["sack", "cobs", "wings"] });
    return g;
  };

  it("are picked by turns, and by nobody out of turn", () => {
    for (const [wave, whose] of [[5, 0], [10, 1], [15, 0], [20, 1]] as const) {
      const g = offered(wave);
      expect(act(g, { k: "boon", id: "cobs" }, whose ? 0 : 1)).toBe(false);
      expect([g.offer?.length, g.boons]).toEqual([3, []]);
      expect(act(g, { k: "boon", id: "cobs" }, whose)).toBe(true);
      expect([g.offer, g.boons]).toEqual([null, ["cobs"]]);
    }
  });

  it("give a sack of corn to each", () => {
    const g = offered(10);
    const was = [g.corn, g.mate!.corn];
    expect(BOONS.sack.spent && act(g, { k: "boon", id: "sack" }, 1)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual(was.map((n) => n + 500));
  });

  it("stop both yards until they are picked, and both go on alike", () => {
    const night = two(0, { startCorn: 2500, lull: 4, gap: 6 });
    const bot = botIdeas(HANDS);
    const t = new Two(9, [newGame(night, 77), newGame(night, 77)], (g, who, now) => (g.offer ? (now % 240 ? [] : [{ k: "boon", id: g.offer[who] }]) : bot(g, who, now)));
    t.run(240);
    const [a] = t.seats;
    expect(a.g.boons.length).toBeGreaterThanOrEqual(2);
    expect(a.g.tick).toBeLessThan(238 * HZ);
    t.expectSame();
  });

  it("are still to be picked after the link has gone and come back", () => {
    const g = offered(10);
    sitAs(g, 1);
    const there = newGame(two(0), 3);
    expect(moveIn(there, JSON.parse(JSON.stringify(wholeYard(g))), 0)).toBe(true);
    expect([there.offer, boonPicker(there)]).toEqual([g.offer, 1]);
  });
});

describe("tools for two", () => {
  it("are to be had where they are for one, and never in a versus night", () => {
    expect(PAIR_NIGHTS.filter((l) => takesTools(pairLevel(l))).map((l) => l.id)).toEqual([...ROAD, ...SPECIALS.filter((l) => !l.belt), ENDLESS, ...SECOND_YEAR, ...CALENDAR].map((l) => l.id));
    expect(takesTools(versusLevel(0))).toBe(false);
  });

  it("are shared: there are two of a kind between them, and whoever puts one out pays and is paid back", () => {
    const g = newGame(two(12, { startCorn: 500 }), 1);
    const { cost } = TOOLS.fence;
    expect(act(g, { k: "tool", tool: "fence", row: 1, col: 4 }, 0)).toBe(true);
    expect(act(g, { k: "tool", tool: "fence", row: 2, col: 4 }, 1)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual([500 - cost, 500 - cost]);
    expect([0, 1].map((who) => act(g, { k: "tool", tool: "fence", row: 3, col: 4 }, who as 0 | 1))).toEqual([false, false]);
    // The other sends home the second one, and the corn goes back to whoever bought it.
    expect(act(g, { k: "shoo", row: 2, col: 4 }, 0)).toBe(true);
    expect(g.corn).toBe(500 - cost);
    expect(g.mate!.corn).toBeGreaterThan(500 - cost);
  });

  it("count towards whether two yards are the same", () => {
    const [a, b] = [1, 2].map(() => newGame(two(12), 1));
    for (const g of [a, b]) act(g, { k: "tool", tool: "fence", row: 2, col: 4 }, 0);
    expect(fingerprint(a)).toBe(fingerprint(b));
    act(b, { k: "turn", row: 2, col: 4 }, 1);
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });

  it("stay alike on two devices on a winter night, turned and sent home by either", () => {
    const night = two(14, { startCorn: 1200 });
    const bot = botIdeas(HANDS);
    const t = new Two(9, [newGame(night, 7), newGame(night, 7)], (g, who, now) => [
      ...bot(g, who, now),
      ...(now % 600 === who * 300 ? [{ k: "tool", tool: who ? "fence" : "sprinkler", row: (now / 300) % 5, col: 4 } as const] : []),
      ...(now % 1500 === 750 + who ? (g.kit?.out ?? []).slice(0, 1).map((o) => ({ k: who ? "turn" : "shoo", row: o.row, col: o.col }) as const) : []),
    ]);
    t.run(150);
    expect(Object.values(t.seats[0].g.kit!.used).reduce((a, b) => a + b, 0)).toBeGreaterThan(1);
    t.expectSame();
  });
});
