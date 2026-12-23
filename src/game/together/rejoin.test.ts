import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, LEVELS, TURN, as, fingerprint, moveIn, newGame, pairLevel, pickLoadout, step, wholeYard, type FlockId, type Game } from "../index";
import { Two, botIdeas } from "../testkit";

// A link that stops and comes back, and one that goes for good and is made again.

const night = pairLevel(LEVELS[7]);
const cards = pickLoadout(FLOCK_ORDER.slice(0, 8), LEVELS[7]);
const HANDS: [FlockId[], FlockId[]] = [cards.slice(0, 4), ["goldie", "tom", "clover", "henrietta"]];

const link = (...games: [Game, Game]) => new Two(9, games, botIdeas(HANDS));
const fresh = () => newGame(night, 77);

describe("a link that wobbles", () => {
  it("holds the yard still, and goes on where it was with nothing lost", () => {
    const t = link(fresh(), fresh());
    t.run(40);
    t.line = "held";
    t.run(1);
    const [a, b] = t.seats;
    const at = [a.g.tick, b.g.tick];
    t.run(14);
    expect([a.g.tick, b.g.tick]).toEqual(at);
    expect(Math.abs(at[0] - at[1])).toBeLessThanOrEqual(3 * TURN);
    t.line = "good";
    t.run(40);
    expect(a.g.tick).toBeGreaterThan(at[0] + 38 * HZ);
    t.expectSame();
  });
});

describe("a link that goes for good", () => {
  for (const [who, closed] of [["whose page stayed open", false], ["who closed the page", true]] as const) {
    it(`is made again from the host's yard, for a guest ${who}`, () => {
      const t = link(fresh(), fresh());
      t.run(50);
      t.line = "cut";
      t.run(5);
      const [host, guest] = t.seats;
      const kept = JSON.stringify(wholeYard(host.g));
      const sum = fingerprint(host.g);
      const was = host.g.tick;
      const back = [fresh(), closed ? fresh() : guest.g];
      expect(moveIn(back[0], JSON.parse(kept), 0)).toBe(true);
      expect(moveIn(back[1], JSON.parse(kept), 1)).toBe(true);
      expect([back[0].who, back[1].who]).toEqual([0, 1]);
      expect(back.map(fingerprint)).toEqual([sum, sum]);
      // Each still has their own corn.
      expect([back[0].corn, back[1].corn]).toEqual([as(host.g, 0, () => host.g.corn), as(host.g, 1, () => host.g.corn)]);

      const again = link(back[0], back[1]);
      again.run(60);
      again.expectSame();
      const { g } = again.seats[0];
      expect(g.tick).toBeGreaterThan(was + 55 * HZ);
      expect(new Set(g.birds.map((x) => x.by)).size).toBe(2);
    });
  }

  it("can be made again and again, and the night plays out as it would have", () => {
    // The same night with nobody touching it: one straight through, one put away and taken out every ten seconds.
    const plain = newGame(night, 9);
    let moved = newGame(night, 9);
    for (let i = 0; i < 90 * HZ; i++) {
      as(plain, 0, () => step(plain));
      as(moved, 0, () => step(moved));
      if (i % (10 * HZ) === 0) {
        const next = newGame(night, 9);
        moveIn(next, wholeYard(moved), (i / (10 * HZ)) % 2 ? 1 : 0);
        moved = next;
      }
    }
    expect(fingerprint(moved)).toBe(fingerprint(plain));
  });

  it("fits in one message, and is refused if it is not a yard", () => {
    const t = link(fresh(), fresh());
    t.run(120);
    // The least a browser will take in one message is a quarter of a million.
    expect(JSON.stringify(wholeYard(t.seats[0].g)).length).toBeLessThan(120_000);
    const g = newGame(night, 1);
    const before = fingerprint(g);
    for (const junk of [null, 4, "yard", {}, { tick: 4, birds: [] }, { ...(wholeYard(g) as object), raiders: "many" }]) expect(moveIn(g, junk, 0)).toBe(false);
    expect(fingerprint(g)).toBe(before);
  });
});
