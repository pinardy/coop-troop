import { describe, expect, it } from "vitest";
import {
  CALL_TICKS, FLOCK_ORDER, GIFT, HZ, JOINTS, JOINT_REST, LEVELS, POWERS, RUSH, act, answers, as, fingerprint, jointOf, moveIn, newGame, pairLevel, promote, settle, step, versusLevel, wholeYard,
  type Act, type Cmd, type FlockId, type Game, type JointId, type Who,
} from "../index";
import { QUIET, Two, botIdeas, put, raider } from "../testkit";

// What only two can do: corn given from one to the other, and a power that answers a power.

const calm = pairLevel(QUIET);
const night = (over = {}) => newGame({ ...calm, ...over }, 1);

/** Stands one there who has been promoted and whose power is ready. */
function proud(g: Game, kind: FlockId, row: number, col: number) {
  const b = put(g, kind, row, col);
  expect(promote(g, row, col, 1)).toBe(true);
  b.power = 0;
  return b;
}
const power = (g: Game, who: Who, row: number, col: number) => act(g, { k: "power", row, col }, who);
const jointIn = (g: Game) => g.events.flatMap((e) => (e.type === "joint" ? [e.joint] : []));

describe("giving corn", () => {
  it("takes it from the one and gives it to the other, either way round", () => {
    const g = night({ startCorn: 100 });
    expect(act(g, { k: "give", n: GIFT }, 0)).toBe(true);
    expect([g.corn, g.mate!.corn]).toEqual([75, 125]);
    expect(g.events).toEqual([{ type: "give", who: 0, n: 25 }]);
    expect(act(g, { k: "give", n: 125 }, 1)).toBe(true);
    expect([g.corn, g.mate!.corn, g.team!.given]).toEqual([200, 0, [25, 125]]);
  });

  it("is refused unless it is whole, more than nothing, and there to be given", () => {
    const g = night({ startCorn: 100 });
    for (const n of [0, -25, 12.5, NaN, Infinity, 101, "25", null, undefined]) for (const who of [0, 1] as const) expect(act(g, { k: "give", n } as Act, who)).toBe(false);
    expect([g.corn, g.mate!.corn, g.team!.given]).toEqual([100, 100, [0, 0]]);
  });

  it("is not in a boss rush, whose times are held up against older ones, and neither are joint moves", () => {
    const g = newGame(pairLevel(RUSH), 1);
    g.corn = 500;
    expect([act(g, { k: "give", n: 25 }, 0), g.team, g.corn]).toEqual([false, undefined, 500]);
  });

  it("is not for one playing alone, for a versus night, or for a yard that is over or waiting for a boon", () => {
    expect(act(newGame(LEVELS[0], 1), { k: "give", n: 25 })).toBe(false);
    for (const keeper of [0, 1] as const) {
      const g = newGame(versusLevel(keeper), 1);
      const was = [g.corn, g.mate!.corn];
      for (const who of [0, 1] as const) expect(act(g, { k: "give", n: 25 }, who)).toBe(false);
      expect([g.corn, g.mate!.corn, g.team]).toEqual([...was, undefined]);
    }
    for (const over of [{ status: "won" }, { status: "lost" }, { offer: ["sack"] }] as const) {
      const g = Object.assign(night(), over);
      expect(act(g, { k: "give", n: 25 }, 1)).toBe(false);
    }
  });
});

describe("a joint move", () => {
  for (const [first, then] of [[0, 1], [1, 0]] as const) it(`goes off when player ${then} answers player ${first} in time, and then rests`, () => {
    const g = night();
    proud(g, "henrietta", 1, 1);
    proud(g, "pip", 3, 1);
    for (const row of [1, 3]) raider(g, "badger", row, 8);
    expect(power(g, first, 1, 1)).toBe(true);
    expect(g.team!.call).toMatchObject({ who: first, kind: "henrietta", left: CALL_TICKS });
    expect(answers(g).map((b) => b.kind)).toEqual(["pip"]);
    for (let i = 0; i < CALL_TICKS - 1; i++) step(g);
    expect(power(g, then, 3, 1)).toBe(true);
    expect(jointIn(g)).toEqual(["volley"]);
    expect(g.team).toMatchObject({ call: null, rest: JOINT_REST, done: 1 });
    expect(g.shots.filter((s) => s.x < 0).length).toBeGreaterThanOrEqual(20 - 5);
    // Straight afterwards a power is only a power.
    for (const b of g.birds) b.power = 0;
    power(g, first, 1, 1);
    power(g, then, 3, 1);
    expect(g.team).toMatchObject({ call: null, done: 1 });
    for (let i = 0; i < JOINT_REST; i++) step(g);
    for (const b of g.birds) b.power = 0;
    for (const row of [1, 3]) raider(g, "badger", row, 8);
    power(g, first, 1, 1);
    power(g, then, 3, 1);
    expect(g.team!.done).toBe(2);
  });

  it("does not come of one player using two, whoever's chickens they are, or of an answer that is late", () => {
    const g = night();
    for (const [i, who] of [[1, 0], [2, 1], [3, 1]] as const) as(g, who, () => proud(g, "goldie", i, 0));
    expect(g.birds.map((b) => b.by)).toEqual([0, 1, 1]);
    power(g, 0, 1, 0);
    power(g, 0, 2, 0);
    // The second takes the place of the first, with all its time to run.
    expect(g.team).toMatchObject({ done: 0, call: { row: 2, left: CALL_TICKS } });
    for (let i = 0; i < CALL_TICKS; i++) step(g);
    expect(g.team!.call).toBe(null);
    power(g, 1, 3, 0);
    expect(g.team).toMatchObject({ done: 0, call: { who: 1, row: 3 } });
  });

  it("is not for a versus night", () => {
    const g = newGame({ ...versusLevel(0), startCorn: 5000 }, 1);
    proud(g, "goldie", 1, 0);
    expect(power(g, 0, 1, 0)).toBe(true);
    expect([power(g, 1, 1, 0), g.team, g.events.some((e) => e.type === "call")]).toEqual([false, undefined, false]);
  });

  it("goes by the two chickens, whichever was first, and there is one for any two", () => {
    const kinds = FLOCK_ORDER.filter((k) => POWERS[k]);
    const seen = new Set<JointId>();
    for (const a of kinds) for (const b of kinds) {
      expect(jointOf(a, b)).toBe(jointOf(b, a));
      seen.add(jointOf(a, b));
    }
    expect([...seen].sort()).toEqual(Object.keys(JOINTS).sort());
    expect([
      jointOf("clover", "ember"), jointOf("flo", "tom"), jointOf("rusty", "dot"), jointOf("dot", "duke"), jointOf("rusty", "pip"),
      jointOf("goldie", "goldie"),
    ]).toEqual(["toffee", "wall", "chorus", "volley", "wing", "supper"]);
  });

  /** Two chickens one after the other, with whatever raiders are wanted. */
  const both = (a: FlockId, b: FlockId, set: (g: Game) => void) => {
    const g = night();
    proud(g, a, 1, 2);
    proud(g, b, 3, 2);
    put(g, "henrietta", 2, 3);
    set(g);
    expect([power(g, 0, 1, 2), power(g, 1, 3, 2), g.team!.done]).toEqual([true, true, 1]);
    return g;
  };

  it("does what it says", () => {
    const wing = both("goldie", "henrietta", (g) => raider(g, "badger", 3, 7));
    expect(wing.birds.filter((b) => b.rally > 0).map((b) => b.row)).toEqual([3, 2]);

    const toffee = both("clover", "ember", (g) => { for (let row = 0; row < 5; row++) raider(g, "badger", row, 7); });
    expect(toffee.raiders.every((r) => r.thick > 0 && r.slow > 0 && r.hp < 800)).toBe(true);

    const wall = both("tom", "flo", (g) => { raider(g, "badger", 1, 3.5); g.birds[2].hp -= 40; });
    expect(wall.birds.every((b) => b.proof > 0)).toBe(true);
    expect(wall.birds[2].hp).toBe(wall.birds[2].maxHp);

    const chorus = both("rusty", "dot", (g) => { raider(g, "fox", 4, 5); raider(g, "mole", 3, 6); });
    expect(chorus.raiders.every((r) => r.push > 0 && r.daze > 0 && !r.under)).toBe(true);

    const supper = both("goldie", "goldie", () => {});
    expect(supper.drops.length).toBe(5);
  });

  it("does not clear a full yard by itself", () => {
    const g = both("henrietta", "duke", (g) => { for (let row = 0; row < 5; row++) for (const x of [5, 6, 7, 8]) raider(g, "badger", row, x); });
    for (let i = 0; i < 6 * HZ; i++) step(g);
    expect(g.raiders.length).toBe(20);
  });
});

describe("on two devices", () => {
  const LEVEL = { ...pairLevel(LEVELS[5]), startCorn: 3000 };
  const HANDS: [FlockId[], FlockId[]] = [["goldie", "henrietta", "tom", "rusty"], ["goldie", "pip", "clover", "duke"]];
  const bot = botIdeas(HANDS);
  /** Both play, promote what they can, use every power there is as it comes, and hand corn about. */
  const busy = (g: Game, who: Who, now: number): Cmd[] => [
    ...bot(g, who, now),
    ...(now % 30 === who * 15
      ? g.birds.filter((b) => b.by === who).slice(0, 12).map((b): Act => (b.rank ? { k: "power", row: b.row, col: b.col } : { k: "promote", row: b.row, col: b.col, rank: 1 }))
      : []),
    ...(now % 200 === who * 90 ? [{ k: "give", n: who ? 25 : 50 } as const] : []),
  ];

  for (const late of [9, 40]) it(`it all comes out the same over a line ${late} ticks slow`, () => {
    const t = new Two(late, [newGame(LEVEL, 77), newGame(LEVEL, 77)], busy);
    t.run(150);
    const { team } = t.seats[0].g;
    expect(team!.done).toBeGreaterThan(0);
    expect(team!.given.every((n) => n > 100)).toBe(true);
    t.expectSame();
  });

  /** A yard with a promoted Goldie each, and what each of them does at a given tick. */
  const ready = () => {
    const g = newGame(calm, 1);
    for (const [row, by] of [[1, 0], [3, 1]] as const) as(g, by, () => Object.assign(settle(g, "goldie", row, 0), { rank: 1 }));
    return g;
  };
  const at = (when: [number, number]) => (_: Game, who: Who, now: number): Cmd[] => (now === when[who] ? [{ k: "power", row: who ? 3 : 1, col: 0 }] : []);

  for (const [name, when] of [["the host first", [60, 200]], ["the guest first", [200, 60]], ["both in one moment", [60, 60]]] as const) it(`one answers the other, ${name}`, () => {
    const t = new Two(20, [ready(), ready()], at([when[0], when[1]]));
    t.run(8);
    expect(t.seats.map((s) => [s.g.team!.done, s.g.team!.call])).toEqual([[1, null], [1, null]]);
    t.expectSame();
  });

  it("nothing is given and nobody answers while the yard is paused, and the countdown waits", () => {
    const t = new Two(9, [ready(), ready()], (_, who, now) =>
      now === 60 && !who ? [{ k: "power", row: 1, col: 0 }]
        : now === 120 && who ? [{ k: "pause", on: true }]
        : now === 300 && who ? [{ k: "power", row: 3, col: 0 }, { k: "give", n: 25 }]
        : now === 1200 && !who ? [{ k: "pause", on: false }]
        : now === 1260 && who ? [{ k: "power", row: 3, col: 0 }] : []);
    t.run(15);
    const [a] = t.seats;
    expect([a.g.team!.done, a.g.team!.call?.who, a.g.team!.given]).toEqual([0, 0, [0, 0]]);
    const { left } = a.g.team!.call!;
    t.run(4);
    expect(a.g.team!.call!.left).toBe(left);
    t.run(5);
    expect(a.g.team!.done).toBe(1);
    t.expectSame();
  });

  it("a countdown is still running after the link has gone and been made again", () => {
    const g = ready();
    power(g, 0, 1, 0);
    act(g, { k: "give", n: 50 }, 1);
    for (let i = 0; i < 100; i++) step(g);
    const kept = JSON.stringify(wholeYard(g));
    const [host, guest] = [newGame(calm, 1), newGame(calm, 1)];
    expect([moveIn(host, JSON.parse(kept), 0), moveIn(guest, JSON.parse(kept), 1)]).toEqual([true, true]);
    expect([host.team, fingerprint(host)]).toEqual([g.team, fingerprint(g)]);
    expect(guest.team).toMatchObject({ given: [0, 50], call: { who: 0, left: CALL_TICKS - 100 } });
    const t = new Two(9, [host, guest], at([-1, 30]));
    t.run(5);
    expect(t.seats[1].g.team!.done).toBe(1);
    t.expectSame();
  });

  it("counts towards whether two yards are the same", () => {
    const [a, b] = [ready(), ready()];
    a.team!.rest = 5;
    expect(fingerprint(a)).not.toBe(fingerprint(b));
    b.team!.rest = 5;
    expect(fingerprint(a)).toBe(fingerprint(b));
    a.team!.given[1] = 25;
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });
});
