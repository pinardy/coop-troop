import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, botStep, bringFriend, makeRaider, newGame, pickLoadout, step, type Game } from "../../game";
import { forgetNight, keepNight, nightText, readNight, yardFor, type Yard } from "./resume";
import { befriends, friendsOf, readSave } from "./save";
import { codeOf, readCode } from "./savecode";

const heldTo = (n: number) => readSave({ stars: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])) });

describe("who there is to help", () => {
  it("goes by the nights held, and is told of once", () => {
    expect([1, 8, 9, 13, 14, 25].map((n) => friendsOf(heldTo(n)).length)).toEqual([1, 1, 2, 2, 3, 3]);
    expect([befriends(heldTo(8), 9), befriends(heldTo(13), 14), befriends(heldTo(0), 16)]).toEqual(["goose", "cat", "cat"]);
    expect([befriends(heldTo(9), 9), befriends(heldTo(9), 10), befriends(heldTo(3), 101), befriends(heldTo(3), 1)]).toEqual([null, null, null, null]);
  });

  it("is kept, is Fern in an older save or a spoilt one, and stays with the device", async () => {
    expect(readSave({ friend: "cat" }).friend).toBe("cat");
    for (const friend of [undefined, "pig", 4]) expect(readSave({ friend }).friend).toBe("fern");
    const there = { ...heldTo(14), friend: "goose" as const };
    expect(await readCode(await codeOf(there), { ...heldTo(3), friend: "cat" })).toMatchObject({ friend: "cat" });
  });
});

const YARD: Yard = { level: 16, go: 1 };
const cards = pickLoadout(FLOCK_ORDER, yardFor(YARD));
const play = (g: Game, ticks: number, dog = true) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, cards, { dog });
    step(g);
  }
};
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
function kept(id: "goose" | "cat", after: number) {
  const g = newGame(yardFor(YARD), 4242);
  bringFriend(g, id);
  play(g, 20 * HZ);
  g.raiders.push(makeRaider(g, id === "cat" ? "weasel" : "mole", 2, 4.5));
  // Left to himself, so that he is seen at everything he does.
  play(g, after, false);
  keepNight(YARD, { g, hard: false, loadout: cards, met: [] });
  return g;
}

describe("a night with one of them in it, gone back to", () => {
  beforeEach(() => {
    const box = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) });
  });
  afterEach(() => {
    forgetNight();
    vi.unstubAllGlobals();
  });

  it("has it just as it was, whatever it was up to, and goes on as it would have", () => {
    const seen = new Set<string>();
    for (const [id, after] of [["goose", 10], ["cat", 10], ["cat", 50], ["cat", 85], ["cat", 130], ["cat", 6 * HZ]] as const) {
      const g = kept(id, after);
      seen.add(g.friend!.doing);
      const back = readNight(nightText()!)!;
      expect(back.g.friend).toEqual(g.friend);
      expect(back.g).not.toHaveProperty("dog");
      for (const y of [g, back.g]) play(y, 60 * HZ);
      expect(whole(back.g)).toBe(whole(g));
    }
    expect([...seen].sort()).toEqual(["act", "back", "home", "out", "stalk"]);
  });

  it("is dropped if there is something about it that could not be", () => {
    kept("goose", 10);
    const text = nightText()!;
    const spoilt = (over: object, more: object = {}) => {
      const n = JSON.parse(text);
      n.g.friend = { ...n.g.friend, ...over };
      Object.assign(n.g, more);
      return readNight(JSON.stringify(n));
    };
    expect(spoilt({})).not.toBeNull();
    const all = [{ row: 7 }, { to: -1 }, { doing: "out" }, { x: -4 }, { x: 40 }, { rest: -1 }, { t: 0.5 }, { at: null }, { n: "two" }, { prey: null }, { did: "sing" }, { id: "pig" }, { id: "fern" }];
    for (const over of all) expect(spoilt(over), JSON.stringify(over)).toBeNull();
    // Nor are there ever two of them, nor one where none may be.
    expect(spoilt({}, { dog: newGame(yardFor(YARD), 1).dog })).toBeNull();
    const n = JSON.parse(text);
    n.g.friend = null;
    expect(readNight(JSON.stringify(n))).toBeNull();
    const first: Yard = { level: 1, go: 1 };
    keepNight(first, { g: newGame(yardFor(first), 1), hard: false, loadout: ["goldie"], met: [] });
    const one = JSON.parse(nightText()!);
    one.g.friend = JSON.parse(text).g.friend;
    expect(readNight(JSON.stringify(one))).toBeNull();
  });
});
