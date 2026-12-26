import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, LEVELS, Lockstep, act, as, cornNear, TURN, hardLevel, newGame, pairLevel, pickLoadout, step, type Cmd, type FlockId } from "../index";
import { Two, botIdeas, playOut } from "../testkit";

const night = pairLevel(LEVELS[5]);
const cards = pickLoadout(FLOCK_ORDER.slice(0, 7), LEVELS[5]);
const HANDS: [FlockId[], FlockId[]] = [cards.slice(0, 4), ["goldie", "puddles", "tom", "clover"]];

describe("two purses", () => {
  it("each pays for their own birds, and either's corn comes to both", () => {
    const g = newGame({ ...night, startCorn: 200 }, 1);
    expect(act(g, { k: "place", bird: "goldie", row: 0, col: 0 }, 0)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual([150, 200]);
    // Each has cards of their own, so one resting for the first player is ready for the second.
    expect(act(g, { k: "place", bird: "goldie", row: 1, col: 0 }, 0)).toBe(false);
    expect(act(g, { k: "place", bird: "goldie", row: 1, col: 0 }, 1)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual([150, 150]);
    g.drops.push({ id: 999, x: 4, y: 2, vx: 0, vy: 0, restY: 2, landed: true, life: 100, value: 25 });
    expect(cornNear(g, 4, 2, 0.5)).toBe(true);
    act(g, { k: "corn", x: 4, y: 2, r: 0.5 }, 1);
    expect([g.corn, g.mate!.corn]).toEqual([175, 175]);
  });

  it("gives a shooed bird's corn back to whoever bought her", () => {
    const g = newGame({ ...night, startCorn: 200 }, 1);
    act(g, { k: "place", bird: "henrietta", row: 0, col: 0 }, 1);
    act(g, { k: "shoo", row: 0, col: 0 }, 0);
    expect([g.corn, g.mate!.corn]).toEqual([200, 150]);
  });

  it("leaves the purses the way round it found them", () => {
    const g = newGame({ ...night, startCorn: 200 }, 1);
    g.corn = 5;
    expect(as(g, 1, () => as(g, 0, () => g.corn) + g.corn)).toBe(205);
    expect([g.who, g.corn, g.mate!.corn]).toEqual([0, 5, 200]);
  });
});

const pair = (late: number) => new Two(late, [newGame(night, 77), newGame(night, 77)], botIdeas(HANDS));

describe("two devices", () => {
  it("play the same yard over a slow line", () => {
    const t = pair(9);
    t.run(150);
    const [a, b] = t.seats;
    expect(a.g.tick).toBeGreaterThan(140 * HZ);
    expect(a.g.birds.length).toBeGreaterThan(12);
    expect(new Set(a.g.birds.map((x) => x.by)).size).toBe(2);
    expect(t.waited).toBeLessThan(60);
    // The same yard, each with their own corn uppermost.
    t.expectSame();
    expect([a.g.who, b.g.who]).toEqual([0, 1]);
  });

  it("wait for each other when the line is too slow, and still agree", () => {
    const t = pair(40);
    t.run(60);
    expect(t.waited).toBeGreaterThan(100);
    expect(t.seats[0].g.birds.length).toBeGreaterThan(3);
    t.expectSame();
  });

  it("come back together if they ever differ", () => {
    const t = pair(9);
    const [a, b] = t.seats;
    t.run(25);
    // Something the host has not got.
    b.g.corn += 1000;
    b.g.birds[0].hp = 1;
    t.run(35);
    expect(b.mended).toBeGreaterThan(0);
    const corn = (s: Lockstep) => as(s.g, 1, () => s.g.corn);
    expect(Math.abs(corn(a) - corn(b))).toBeLessThan(400);
    expect(b.g.birds[0].hp).toBeGreaterThan(1);
  });

  it("take no harm from a message that makes no sense", () => {
    const g = newGame(night, 77);
    const s = new Lockstep(g, 1, 5, () => {});
    const junk = [
      null, 4, {}, { k: "fly" }, { k: "place", bird: "dodo", row: 1, col: 1 }, { k: "place", row: 1, col: 1 }, { k: "place", bird: "tom", col: 1 },
      { k: "card", id: 3 }, { k: "shoo", row: 1.5, col: 1 }, { k: "power", row: 1.5, col: 1 }, { k: "power" },
      { k: "promote", row: 1, col: 1, rank: 3 }, { k: "rebuild" }, { k: "corn" }, { k: "wheel" },
      // Tools, and a boon when there is none to pick. One of the tools makes sense, and is put out.
      { k: "tool", tool: "gnome", row: 1, col: 1 }, { k: "tool", tool: "fence", row: 1 }, { k: "turn", row: 1.5, col: 1 }, { k: "turn" },
      { k: "boon", id: "sack" }, { k: "boon" }, { k: "pocket", row: 1, id: "x" }, { k: "tool", tool: "fence", row: 1, col: 1 },
    ];
    for (let n = 0; n < 4; n++) s.receive({ k: "t", s: 5, n, a: junk as Cmd[] });
    s.receive({ k: "yard", s: 5, n: 0, g: { birds: "none" }, paused: false, speed: 1 });
    for (let i = 0; i < 3 * TURN; i++) expect(s.tick(() => as(g, 0, () => step(g)))).toBe("ran");
    expect([g.tick, g.birds, g.kit!.out.map((t) => t.kind), g.boons, s.mended]).toEqual([3 * TURN, [], ["fence"], [], 0]);
  });

  it("pause and change speed together", () => {
    const t = pair(9);
    const [a, b] = t.seats;
    t.run(5);
    a.queue({ k: "pause", on: true });
    t.run(7);
    b.queue({ k: "pause", on: false });
    t.run(1);
    b.queue({ k: "speed", n: 2 });
    t.run(7);
    expect(a.g.tick).toBeGreaterThan(12 * HZ);
    expect(a.g.tick).toBeLessThan(14 * HZ);
    expect(Math.abs(a.g.tick - b.g.tick)).toBeLessThan(20);
    expect([a.speed, b.speed, a.paused]).toEqual([2, 2, false]);
  });
});

it("a hard night has no bales, and none can be built", () => {
  const g = newGame(hardLevel(LEVELS[0]), 3);
  expect(g.bales.every((b) => b.state === "gone")).toBe(true);
  g.corn = 9999;
  expect(act(g, { k: "rebuild", row: 2 })).toBe(false);
  expect(playOut(g).status).toBe("lost");
});
