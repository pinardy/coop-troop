import { describe, expect, it } from "vitest";
import { HZ, SPECIALS, THROWS, UNDO_TICKS, act, as, callEarly, newGame, pairLevel, place, shoo, step, undo, undoLeft, type FlockId, type Game } from "../index";
import { QUIET, raider, ticks, yard as quiet } from "../testkit";

const yard = () => quiet({ startCorn: 1000 });

describe("taking a chicken back", () => {
  it("leaves the yard as if she had never been put down", () => {
    const g = yard();
    place(g, "goldie", 2, 0);
    ticks(g, 600);
    const before = structuredClone({ corn: g.corn, tally: g.tally, birds: g.birds.map((b) => b.id), recharge: g.recharge });
    place(g, "henrietta", 1, 3);
    expect(g.tally.used).toContain("henrietta");
    expect(act(g, { k: "undo" })).toBe(true);
    expect({ corn: g.corn, tally: g.tally, birds: g.birds.map((b) => b.id), recharge: g.recharge }).toEqual(before);
    // Her card is ready at once, and there is nothing more to take back.
    expect(undo(g)).toBe(false);
    expect(place(g, "henrietta", 2, 3)).toBe(true);
  });

  it("can be done for three seconds, and then not", () => {
    const g = yard();
    place(g, "tom", 0, 0);
    ticks(g, UNDO_TICKS - 1);
    expect(undoLeft(g)).toBe(1);
    step(g);
    expect(undoLeft(g)).toBe(0);
    expect(undo(g)).toBe(false);
    // Shoo is there again, at half.
    expect(shoo(g, 0, 0)).toBe(true);
    expect(g.corn).toBe(975);
  });

  it("keeps a kind in the tally if there was one before", () => {
    const g = yard();
    place(g, "henrietta", 0, 0);
    ticks(g, 7 * HZ);
    place(g, "henrietta", 1, 0);
    undo(g);
    expect(g.tally).toMatchObject({ placed: 1, used: ["henrietta"], calls: { henrietta: 1 } });
  });

  it("is only for the last one", () => {
    const g = yard();
    place(g, "goldie", 0, 0);
    place(g, "tom", 0, 4);
    undo(g);
    expect(g.birds.map((b) => b.kind)).toEqual(["goldie"]);
    expect(undo(g)).toBe(false);
  });

  it("is not for Pepper, nor for the one before her", () => {
    const g = yard();
    place(g, "tom", 0, 4);
    place(g, "pepper", 2, 4);
    expect(undoLeft(g)).toBe(0);
  });

  it("is too late once she is bitten, promoted, given a cob or shooed", () => {
    const spoilers: ((g: Game) => void)[] = [
      (g) => { raider(g, "fox", 1, 3.6); ticks(g, HZ); expect(g.birds[0].hp).toBeLessThan(g.birds[0].maxHp); },
      (g) => { act(g, { k: "promote", row: 1, col: 3, rank: 1 }); },
      (g) => { g.gold = 1; act(g, { k: "gild", row: 1, col: 3 }); },
      (g) => { shoo(g, 1, 3); },
    ];
    for (const spoil of spoilers) {
      const g = yard();
      place(g, "goldie", 1, 3);
      spoil(g);
      const corn = g.corn;
      expect(undo(g)).toBe(false);
      expect(g.corn).toBe(corn);
    }
  });

  it("takes her eggs out of the air with her", () => {
    const g = yard();
    const fox = raider(g, "fox", 1, 8);
    place(g, "henrietta", 1, 0);
    ticks(g, HZ);
    expect(g.shots.length).toBeGreaterThan(0);
    undo(g);
    expect(g.shots).toEqual([]);
    ticks(g, 2 * HZ);
    expect(fox.hp).toBe(fox.maxHp);
  });

  it("is too late once Rusty has crowed or a boot of Duke's has landed", () => {
    for (const kind of ["rusty", "duke"] as FlockId[]) {
      const g = yard();
      raider(g, "badger", 1, 4.5);
      place(g, kind, 1, 2);
      expect(undoLeft(g)).toBeGreaterThan(0);
      ticks(g, 2 * HZ);
      expect([kind, undoLeft(g)]).toEqual([kind, 0]);
    }
  });

  it("puts a card back on the belt where it was", () => {
    const g = newGame({ ...SPECIALS[0], pool: { fox: [1, 0] } }, 5);
    ticks(g, 40 * HZ);
    const before = g.belt!.map((c) => c.id);
    expect(before.length).toBeGreaterThan(3);
    const card = g.belt![1];
    expect(act(g, { k: "card", id: card.id, row: 0, col: 0 })).toBe(true);
    ticks(g, HZ);
    expect(act(g, { k: "undo" })).toBe(true);
    expect(g.belt!.map((c) => c.id).slice(0, before.length)).toEqual(before);
    expect(g.belt![1]).toMatchObject({ id: card.id, kind: card.kind, x: 1 });
    // Nobody is on top of anybody else.
    g.belt!.forEach((c, i) => i && expect(c.x).toBeGreaterThanOrEqual(g.belt![i - 1].x + 1 - 1e-9));
    expect(g.tally).toMatchObject({ placed: 0, used: [], calls: {} });
    expect(g.tally.calls).toEqual({});
    expect(g.corn).toBe(0);
  });

  it("holds the belt back while a card that was put back has filled it", () => {
    const g = newGame(SPECIALS[0], 5);
    while (g.belt!.length < SPECIALS[0].belt!.holds) step(g);
    act(g, { k: "card", id: g.belt![0].id, row: 0, col: 0 });
    if (callEarly(g) < 0) g.beltClock = 0;
    ticks(g, 2);
    expect(g.belt!.length).toBe(7);
    act(g, { k: "undo" });
    ticks(g, 30 * HZ);
    expect(g.belt!.length).toBe(8);
  });

  it("is each player's own, with two", () => {
    const g = newGame(pairLevel({ ...QUIET, startCorn: 1000 }), 1);
    act(g, { k: "place", bird: "henrietta", row: 0, col: 0 }, 0);
    act(g, { k: "place", bird: "henrietta", row: 1, col: 0 }, 1);
    expect(act(g, { k: "undo" }, 0)).toBe(true);
    expect(g.birds.map((b) => b.row)).toEqual([1]);
    // The other player's Henrietta still counts.
    expect(g.tally.used).toEqual(["henrietta"]);
    expect([g.corn, g.mate!.corn, g.recharge.henrietta]).toEqual([1000, 900, 0]);
    expect(as(g, 1, () => undoLeft(g))).toBe(UNDO_TICKS);
    expect(act(g, { k: "undo" }, 1)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual([1000, 1000]);
    expect(g.tally.used).toEqual([]);
  });

  it("survives being written down and read back", () => {
    const g = yard();
    place(g, "tom", 3, 3);
    const copy: Game = JSON.parse(JSON.stringify(g));
    expect(undo(copy)).toBe(true);
    expect(copy.birds).toEqual([]);
  });

  it("knows who throws what is in the air", () => {
    const g = yard();
    raider(g, "wolf", 1, 7);
    place(g, "pip", 1, 0);
    ticks(g, HZ);
    expect(THROWS.pip).toBeTruthy();
    expect(g.shots.every((s) => s.from === g.birds[0].id)).toBe(true);
  });
});
