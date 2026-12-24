import { describe, expect, it } from "vitest";
import {
  BELT_SLIDE, COLS, DRY_COLS, FLOCK_ORDER, HZ, KEEP, MIDDLE, ROWS, SPECIALS, THROWS, WET_TICKS, botStep, callEarly, canCallEarly, challengeMet, earlyBonus, isMud,
  newGame, pickLoadout, placeFromBelt, settle, shoo, stars, type FlockId, type Game, type Level,
} from "../index";
import { playOut, ticks } from "../testkit";

const MARKET = SPECIALS.find((l) => l.belt)!;
const STORM = SPECIALS.find((l) => l.storm)!;
/** A night with nobody coming, to look at the belt or the rain alone. */
const quiet = (level: Level): Level => ({ ...level, lull: 9999, sky: 0 });

describe("market day", () => {
  it("brings cards along the belt, stacks them up, and waits when it is full", () => {
    const { holds, every } = MARKET.belt!;
    const g = newGame(quiet(MARKET), 5);
    ticks(g, 1);
    expect(g.belt).toHaveLength(1);
    expect(g.belt![0].x).toBeGreaterThan(holds - 1);
    ticks(g, 60 * HZ * 3, () => {
      expect(g.belt!.length).toBeLessThanOrEqual(holds);
      // Never one on top of another.
      g.belt!.forEach((c, i) => i && expect(c.x - g.belt![i - 1].x).toBeGreaterThanOrEqual(1 - 1e-9));
    });
    expect(g.belt!.map((c) => c.x)).toEqual(Array.from({ length: holds }, (_, i) => i));
    // A card taken off a belt that has been full for a while is not made good at once.
    expect(placeFromBelt(g, g.belt![2].id, 0, 0)).toBe(true);
    ticks(g, HZ);
    expect(g.belt).toHaveLength(holds - 1);
    ticks(g, every * HZ);
    expect(g.belt).toHaveLength(holds);
  });

  it("sets a card's bird down free, and slides the rest up", () => {
    const g = newGame(quiet(MARKET), 5);
    ticks(g, 10 * HZ);
    const [a, b, c] = g.belt!;
    expect(placeFromBelt(g, b.id, 1, 3)).toBe(true);
    expect(g.birds.map((x) => [x.kind, x.row, x.col])).toEqual([[b.kind, 1, 3]]);
    expect(g.corn).toBe(0);
    expect(g.belt!.slice(0, 2).map((x) => x.id)).toEqual([a.id, c.id]);
    // Taken, off the grass, or not a card at all: nothing happens, and the card stays.
    expect(placeFromBelt(g, a.id, 1, 3)).toBe(false);
    expect(placeFromBelt(g, a.id, 0, COLS)).toBe(false);
    expect(placeFromBelt(g, 9999, 0, 0)).toBe(false);
    expect(g.belt![0].id).toBe(a.id);
    ticks(g, Math.ceil(HZ / BELT_SLIDE) + 1);
    expect(g.belt!.slice(0, 2).map((x) => x.x)).toEqual([0, 1]);
    expect(shoo(g, 1, 3)).toBe(true);
  });

  it("deals fairly", () => {
    const seen = new Set<FlockId>();
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame(quiet(MARKET), seed * 7919);
      // Everything is taken as it comes, and sent straight back.
      ticks(g, 400 * HZ, () => {
        const c = g.belt![0];
        if (c && c.x === 0) {
          placeFromBelt(g, c.id, 0, 0);
          shoo(g, 0, 0);
        }
      });
      expect(g.dealt.length).toBeGreaterThan(40);
      expect(g.dealt.slice(0, 2).every((k) => THROWS[k])).toBe(true);
      for (let i = 2; i < g.dealt.length; i++) expect(g.dealt.slice(i - 2, i + 1).some((k) => THROWS[k])).toBe(true);
      g.dealt.forEach((k) => seen.add(k));
    }
    expect([...seen].sort()).toEqual(Object.keys(MARKET.belt!.deal).sort());
    expect(seen.has("goldie")).toBe(false);
  });

  it("never lets a belt left alone fill up with walls", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame(quiet(MARKET), seed);
      ticks(g, 90 * HZ);
      for (const k of ["tom", "shelly", "pepper"]) expect(g.belt!.filter((c) => c.kind === k).length).toBeLessThanOrEqual(2);
    }
  });

  it("pays a card and no corn for a wave sent early, and still counts it", () => {
    const g = newGame(MARKET, 5);
    ticks(g, 6 * HZ);
    const before = g.dealt.length;
    expect(canCallEarly(g)).toBe(true);
    expect(earlyBonus(g)).toBe(0);
    expect(callEarly(g)).toBe(0);
    ticks(g, 1);
    expect(g.dealt).toHaveLength(before + 1);
    expect(g.corn).toBe(0);
    expect(g.tally.early).toBe(1);
    expect(g.wave).toBe(1);
  });

  it("has no corn, nothing that wants corn, and brings Dot", () => {
    expect(MARKET.sky).toBe(0);
    expect(MARKET.pool.magpie).toBeUndefined();
    expect(MARKET.unlock).toBe("dot");
    const g = newGame(MARKET, 3);
    ticks(g, 60 * HZ);
    expect(g.drops).toHaveLength(0);
  });
});

describe("cloudburst", () => {
  it("shows a square wet before it takes it", () => {
    const g = newGame(quiet(STORM), 4);
    const turn = STORM.storm!.every * HZ;
    ticks(g, turn - WET_TICKS - 1);
    expect(g.wet).toBeNull();
    ticks(g, 1);
    const [row, col] = g.wet!;
    expect(isMud(g, row, col)).toBe(false);
    ticks(g, WET_TICKS);
    expect(isMud(g, row, col)).toBe(true);
    expect(g.events).toContainEqual({ type: "mud", row, col });
    expect(g.wet).toBeNull();
  });

  it("is kept off a square by a chicken, even one set down on the wet patch", () => {
    const g = newGame(quiet(STORM), 4);
    ticks(g, STORM.storm!.every * HZ - 30);
    const [row, col] = g.wet!;
    settle(g, "goldie", row, col);
    ticks(g, 200 * HZ, () => expect(isMud(g, row, col)).toBe(false));
    expect(g.mud.length).toBeGreaterThan(5);
  });

  it("stops at its most, spreads square by square, and leaves every lane somewhere to stand", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = newGame(quiet({ ...STORM, storm: { every: 3, most: 99 } }), seed);
      ticks(g, 200 * HZ);
      for (const [, c] of g.mud) expect(c).toBeGreaterThanOrEqual(DRY_COLS);
      expect(new Set(g.mud.map(String)).size).toBe(g.mud.length);
      g.mud.slice(1).forEach(([r, c], i) => expect(g.mud.slice(0, i + 1).some(([a, b]) => Math.abs(a - r) + Math.abs(b - c) === 1)).toBe(true));
      for (let row = 0; row < ROWS; row++) {
        let dry = 0;
        for (let c = MIDDLE[0]; c <= MIDDLE[1]; c++) if (!isMud(g, row, c)) dry++;
        expect(dry).toBeGreaterThanOrEqual(KEEP);
      }
      const h = newGame(quiet(STORM), seed);
      ticks(h, 400 * HZ);
      // It can run out of squares it is allowed before it gets there.
      expect(h.mud.length).toBeLessThanOrEqual(STORM.storm!.most);
      expect(h.mud.length).toBeGreaterThanOrEqual(12);
    }
  });

  it("leaves the level itself as it was, for the next time it is played", () => {
    const before = JSON.stringify(STORM.terrain);
    ticks(newGame(quiet(STORM), 1), 100 * HZ);
    expect(JSON.stringify(STORM.terrain)).toBe(before);
    expect(newGame(STORM, 1).mud).toEqual(STORM.terrain!.mud);
  });
});

describe("the nights off the main road, played by the stand-in player", () => {
  for (const level of SPECIALS) {
    // One more bird for each night held, on top of the first two.
    const flock = FLOCK_ORDER.slice(0, level.after! + 2);
    const play = (seed: number, tick?: (g: Game) => void) => playOut(newGame(level, seed * 7919), tick);
    const cards = pickLoadout(flock, level);
    it(`${level.name} can be held, and not by doing nothing`, () => {
      const out = Array.from({ length: 12 }, (_, i) => play(i + 1, (g) => botStep(g, cards)));
      const won = out.filter((g) => g.status === "won").length;
      console.log([
        `${level.name}: won ${won}/12`, `stars ${out.map((g) => (g.status === "won" ? stars(g) : "x")).join("")}`,
        `secs ${out.map((g) => Math.round(g.tick / 60)).join(" ")}`, `lost birds ${out.map((g) => g.tally.lost).join(" ")}`,
        `placed ${out.map((g) => g.tally.placed).join(" ")}`, `mud ${out.map((g) => g.mud.length).join(" ")}`,
      ].join(", "));
      expect(won).toBeGreaterThanOrEqual(8);
      expect(play(99).status).toBe("lost");
    });
    it(`${level.name}'s challenge can be met`, () => {
      const c = level.challenge!;
      // A belt brings what it likes, and the cards are left on it. Anywhere else they are left out of the hand.
      const hand = c.kind === "without" && !level.belt ? pickLoadout(flock, level, c.birds) : cards;
      const out = Array.from({ length: 12 }, (_, i) => play(i + 1, (g) => {
        // It goes on buying Peppers past its cap, and a bounty or two pays for a third.
        botStep(g, hand, { leave: c.kind === "without" ? c.birds : [], cap: c.kind === "maxBirds" ? c.n - 3 : undefined });
      }));
      const met = out.filter((g) => challengeMet(g)).length;
      console.log(`${level.name} challenge (${c.kind}): met ${met}/12`);
      expect(met).toBeGreaterThanOrEqual(3);
    });
  }
});
