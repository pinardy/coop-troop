import { describe, expect, it } from "vitest";
import {
  CALENDAR, HZ, PAIR_MORE, PAIR_NIGHTS, ROAD, SECOND_YEAR, YEAR_TWO, act, as, botStep, fingerprint, levelById, newGame, pairLevel, sitAs, step, type Cmd, type Corn, type FlockId, type Game, type Who,
} from "../index";
import { Two, botIdeas } from "../testkit";

// The second year and the nights by the calendar, as two hold them.

const HANDS: [FlockId[], FlockId[]] = [["goldie", "henrietta", "pepper", "ember"], ["goldie", "pip", "rusty", "shelly"]];
const two = (id: number) => pairLevel(levelById(id));

/** Plays a night to its end with these at it. */
function hold(id: number, seed: number, players: readonly Who[]): Game {
  const g = newGame(two(id), seed);
  while (g.status === "playing" && g.tick < 30 * 60 * HZ) {
    if (g.tick % 6 === 0 || g.pedlar?.offer) for (const who of players) as(g, who, () => botStep(g, HANDS[who], { early: false }));
    step(g);
  }
  return g;
}

/** Both do as the stand-in would, and besides that they want the same square, and then the same bit of grass, in the same moment. */
const clashing = () => {
  const bot = botIdeas(HANDS);
  return (g: Game, who: Who, now: number): Cmd[] => {
    // The clock stands still until Mr Pye has his answer, which one of them is to give and both do.
    if (g.pedlar?.offer) return now % 30 ? [] : [{ k: "bargain", id: g.pedlar.offer[who] }];
    const out = bot(g, who, now);
    if (now % 200 === 100) out.push({ k: "place", bird: "goldie", row: (now / 200 | 0) % 5, col: 1 });
    if (now % 45 === 0) for (const d of g.drops) if (d.landed && d.treat) out.push({ k: "corn", x: d.x, y: d.y, r: 0.3 });
    if (now % 900 === 450) for (const b of g.birds.slice(0, 1)) out.push({ k: "shoo", row: b.row, col: b.col });
    return out;
  };
};

describe("the second year and the calendar for two", () => {
  it("are all there, after the rest, with what is fixed about each just as it is for one", () => {
    expect(PAIR_NIGHTS.slice(-PAIR_MORE.length)).toEqual([...SECOND_YEAR, ...CALENDAR]);
    for (const l of PAIR_MORE) {
      const { to, from, pair, challenge, ...rest } = two(l.id);
      const { to: one, from: first, challenge: _, ...same } = l;
      expect(rest).toEqual(same);
      expect([pair, challenge]).toEqual([true, undefined]);
      expect(from).toBeGreaterThan(first);
      expect(to / one).toBeGreaterThan(1.4);
    }
  });

  // One of each sort of thing that is changed: ice, the pedlar, a rail, a river, a cow, no corn from the sky, dearer cards, and snow.
  const SAMPLE = [603, 604, 607, 612, 614, 617, 619, 620, 624, 626, 630];
  for (const { id, name } of [...SAMPLE.map(levelById), ...CALENDAR]) {
    it(`${name} (${id}) stays the same on both devices, near and far, with both after the same things`, () => {
      for (const late of [3, 14]) {
        const t = new Two(late, [newGame(two(id), 41), newGame(two(id), 41)], clashing());
        t.run(100);
        // A long line holds both up a little.
        expect(t.seats[0].g.tick).toBeGreaterThan(80 * HZ);
        expect(t.seats[0].g.birds.some((b) => b.by === 1) && t.seats[0].g.birds.some((b) => b.by === 0)).toBe(true);
        t.expectSame();
        expect(fingerprint(t.seats[0].g)).toBe(fingerprint(t.seats[1].g));
      }
    });
  }
});

describe("what the day brings, for two", () => {
  /** A night with one of its treats lying on the grass. */
  const lying = (id: number) => {
    const g = newGame(two(id), 5);
    while (!g.drops.some((d) => d.treat && d.landed)) {
      step(g);
      if (g.tick > 120 * HZ || g.status !== "playing") throw new Error("nothing came");
    }
    return { g, d: g.drops.find((x) => x.treat && x.landed)! };
  };
  const tap = (d: Corn) => ({ k: "corn", x: d.x, y: d.y, r: 0.3 }) as const;
  const kinds = CALENDAR.filter((l) => ["pancakes", "eggs", "rockets"].includes(l.fete!)).map((l) => l.id);

  it("is had by whoever taps it first, once, and put down to them, whichever of the two they are", () => {
    for (const id of kinds) for (const who of [0, 1] as const) {
      const { g, d } = lying(id);
      const had = g.fete!.had, corn = [g.corn, g.mate!.corn];
      expect(act(g, tap(d), who)).toBe(true);
      expect(act(g, tap(d), who ? 0 : 1)).toBe(false);
      expect(g.fete!.had).toBe(had + 1);
      expect(g.team!.did!.treat).toEqual(who ? [0, 1] : [1, 0]);
      // What it pays goes to both alike.
      expect(g.corn - corn[0]).toBe(g.mate!.corn - corn[1]);
    }
  });

  it("is had by one of them, the same on both devices, when both tap at once", () => {
    for (const id of kinds) {
      const t = new Two(9, [newGame(two(id), 5), newGame(two(id), 5)], (g, _, now) => (now % 30 ? [] : g.drops.filter((d) => d.treat && d.landed).map(tap)));
      t.run(60);
      const did = t.seats.map((s) => as(s.g, 0, () => s.g.team!.did!.treat!));
      expect(did[0]).toEqual(did[1]);
      expect(did[0][0] + did[0][1]).toBe(t.seats[0].g.fete!.had);
      t.expectSame();
    }
  });

  it("pays both the same for corn that is cut, a star that lands on nobody and an egg, whoever's seat it is seen from", () => {
    for (const { id } of CALENDAR) {
      const [a, b] = [0, 1].map((who) => {
        const g = newGame(two(id), 9);
        sitAs(g, who as Who);
        for (let i = 0; i < 90 * HZ; i++) as(g, 0, () => step(g));
        return g;
      });
      expect([a.corn, a.mate!.corn]).toEqual([b.mate!.corn, b.corn]);
      expect(a.corn).toBe(a.mate!.corn);
    }
  });
});

describe("how hard they are for two", () => {
  it("can be held by two stand-ins, and not by one with the other looking on", () => {
    for (const id of [611, 622, 801, 807]) {
      expect([1, 2, 3, 4].some((s) => hold(id, s * 101 + 7, [0, 1]).status === "won")).toBe(true);
      expect(hold(id, 108, [0]).status).toBe("lost");
    }
  });

  it("follow on from the first year's, one for one", () => expect(SECOND_YEAR.map((l) => l.id - YEAR_TWO)).toEqual(ROAD.map((l) => l.id)));
});
