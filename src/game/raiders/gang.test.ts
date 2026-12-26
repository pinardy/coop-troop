import { describe, expect, it } from "vitest";
import {
  ACTS, ACT_ORDER, FLOCK_ORDER, GANG_ID, GANG_NIGHTS, HOWL, HZ, RAIDER_ORDER, actsAt, actsOf, atDifficulty, difficultiesOf, isHowling, isRidden, isUp, levelById, makePlan, newGame,
  pairLevel, partnerOf, placeTool, sendDog, shoo, spawn, takesAgain, takesMarks, wake, whoComes, type ActId, type FlockId, type Game, type GangNews, type Raider, type RaiderId,
} from "../index";
import { Two, botIdeas, put, raider, run, ticks, yard } from "../testkit";

const quiet = () => yard({ gang: [], set: "gang" });

/** Has a pair come out of the hedge, and puts them where they are wanted. */
function send(g: Game, act: ActId, x: number, row = 2, kind: RaiderId = ACTS[act].lead): [Raider, Raider] {
  spawn(g, kind, row, false, undefined, act);
  const o = g.raiders[g.raiders.length - 1];
  const r = partnerOf(g, o) ?? o;
  r.x = x;
  if (o !== r) o.x = x + ACTS[act].gap;
  return [r, o];
}
/** Plays on until something is said of an act, and says whether it was. */
const until = (g: Game, what: GangNews, seconds: number) => run(g, seconds, () => g.events.some((e) => e.type === "gang" && e.what === what));
/** Everybody who is left is an ordinary raider, and can be got at. */
function expectOrdinary(...left: Raider[]) {
  for (const r of left) {
    expect(r.with, r.kind).toBeUndefined();
    expect(r.under, r.kind).toBe(false);
  }
}

describe("the nights", () => {
  it("are six, on a page of their own, with an Easy but no Hard", () => {
    expect(GANG_NIGHTS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6].map((n) => GANG_ID + n));
    for (const l of GANG_NIGHTS) {
      expect(levelById(l.id)).toBe(l);
      expect(l.set).toBe("gang");
      expect(l.gang).toHaveLength(l.waves);
      expect(difficultiesOf(l)).toEqual(["easy", "normal"]);
      expect(takesMarks(l)).toBe(false);
      expect(takesAgain(l)).toBe(true);
    }
  });

  it("teach an act each before they are mixed", () => {
    expect(GANG_NIGHTS.slice(0, 4).map(actsOf)).toEqual([["rider"], ["ladder"], ["howl"], ["hole"]]);
    for (const l of GANG_NIGHTS.slice(4)) expect(actsOf(l)).toEqual(ACT_ORDER);
  });

  it("put what is arranged on top of the raid there would have been, one pair to a lane", () => {
    for (const l of GANG_NIGHTS) for (const seed of [1, 2, 3, 4, 5]) {
      const { plan } = newGame(l, seed);
      makePlan(l, seed).forEach((w, i) => {
        const pairs = plan[i].spawns.filter((s) => s.act && s.kind !== "bruin");
        expect(pairs.map((s) => s.act).sort()).toEqual([...actsAt(l, i)].sort());
        expect(new Set(pairs.map((s) => s.row)).size).toBe(pairs.length);
        for (const s of pairs) expect(s.kind).toBe(ACTS[s.act!].lead);
        expect(plan[i].spawns.filter((s) => !s.act || s.kind === "bruin").map(({ act: _, ...s }) => s)).toEqual(w.spawns);
      });
    }
  });

  it("have one fewer to a raid on Easy, and never none", () => {
    const [l] = GANG_NIGHTS, easy = atDifficulty(l, "easy");
    l.gang!.forEach((acts, i) => expect(actsAt(easy, i).length).toBe(acts.length > 1 ? acts.length - 1 : acts.length));
  });

  it("show a pair as a pair in what is next", () => {
    const wave = { big: false, spawns: [{ at: 0, kind: "badger" as const, row: 1 }, { at: 1, kind: "badger" as const, row: 2, act: "rider" as const }, { at: 2, kind: "fox" as const, row: 2 }] };
    expect(whoComes(wave)).toEqual([{ kind: "fox", n: 1 }, { kind: "badger", n: 1 }, { kind: "badger", n: 1, act: "rider" }]);
  });

  it("have a line for every act, and know raiders and chickens that there are", () => {
    for (const act of ACT_ORDER) {
      const a = ACTS[act];
      expect(a.id).toBe(act);
      for (const k of a.good) expect(FLOCK_ORDER).toContain(k);
      for (const k of [a.lead, a.second]) if (k) expect(RAIDER_ORDER).toContain(k);
      for (const s of [a.line, a.answer, a.short]) expect(s).not.toMatch(/[—–]/);
    }
  });
});

describe("a rider", () => {
  it("hurries him along, and is second to be hit", () => {
    const g = quiet();
    const [r, o] = send(g, "rider", 8);
    const alone = raider(g, "badger", 0, 8);
    put(g, "henrietta", 2, 1);
    run(g, 6);
    expect(8 - r.x).toBeGreaterThan((8 - alone.x) * 1.4);
    expect(isUp(o) && isRidden(r)).toBe(true);
    expect(r.hp).toBeLessThan(r.maxHp);
    expect(o.hp).toBe(o.maxHp);
    expect(o.x).toBeCloseTo(r.x + ACTS.rider.gap);
  });

  it("can be got at past him by quills, a stone, a boot and an olive", () => {
    for (const kind of ["ziggy", "puddles", "duke"] as const) {
      const g = quiet();
      const [, o] = send(g, "rider", 5);
      put(g, kind, 2, 1);
      expect(run(g, 12, () => o.hp < o.maxHp), kind).toBe(true);
    }
    const g = quiet();
    const [r, o] = send(g, "rider", 2);
    put(g, "olive", 2, 4);
    expect(run(g, 5, () => o.hp < o.maxHp)).toBe(true);
    expect(r.hp).toBe(r.maxHp);
  });

  it("goes over whoever stopped him when he drops, and is a weasel from there on", () => {
    const g = quiet();
    const b = put(g, "henrietta", 2, 3);
    b.proof = 1e6;
    const [r, o] = send(g, "rider", 4.2);
    run(g, 3);
    expect(r.eating).toBe(true);
    r.hp = 0;
    expect(until(g, "vault", 1)).toBe(true);
    expect(o.x).toBeLessThan(b.col);
    expectOrdinary(o);
    // Somebody further back is the answer to her.
    put(g, "henrietta", 2, 0);
    expect(run(g, 8, () => !g.raiders.length)).toBe(true);
    expect(g.bales[2].state).toBe("ready");
  });

  it("does not go over Tom", () => {
    const g = quiet();
    const b = put(g, "tom", 2, 3);
    const [r, o] = send(g, "rider", 4.2);
    run(g, 3);
    r.hp = 0;
    expect(until(g, "hop", 1)).toBe(true);
    expect(o.x).toBeGreaterThan(b.col + 0.5);
    expectOrdinary(o);
    expect(run(g, 1, () => o.eating)).toBe(true);
  });

  it("is had off by a crow, a bark and a fence, and he is slow again", () => {
    for (const how of ["crow", "bark", "fence"] as const) {
      const g = quiet();
      const [r, o] = send(g, "rider", 4.4);
      if (how === "crow") put(g, "rusty", 2, 1);
      else if (how === "bark") expect(sendDog(g, 2)).toBe(true);
      else expect(placeTool(g, "fence", 2, 3)).toBe(true);
      expect(until(g, "off", 6), how).toBe(true);
      expectOrdinary(r, o);
    }
  });

  it("is seen off by herself, and leaves an ordinary badger", () => {
    const g = quiet();
    const [r, o] = send(g, "rider", 6);
    o.hp = 0;
    run(g, 0.1);
    expect(g.raiders).toEqual([r]);
    expectOrdinary(r);
  });
});

describe("a ladder", () => {
  it("goes up against the first in the lane, Tom or not, and they come down behind her", () => {
    for (const kind of ["tom", "goldie"] as const) {
      const g = quiet();
      const b = put(g, kind, 2, 4);
      const [r, o] = send(g, "ladder", 5.2);
      expect(until(g, "prop", 3)).toBe(true);
      expect(until(g, "over", 3)).toBe(true);
      expect(run(g, 3, () => !r.with)).toBe(true);
      expect(b.hp).toBe(b.maxHp);
      expect(Math.max(r.x, o.x)).toBeLessThan(b.col + 0.15);
      expectOrdinary(r, o);
      const [a, c] = [r.x, o.x];
      run(g, 2);
      expect(r.x < a && o.x < c).toBe(true);
    }
  });

  it("is dropped if either is seen off, and the other is left in front", () => {
    for (const who of [0, 1]) for (const wait of [0.5, 1.9, 2.4]) {
      const g = quiet();
      const b = put(g, "tom", 2, 4);
      const pair = send(g, "ladder", 5.2);
      expect(until(g, "prop", 3)).toBe(true);
      run(g, wait);
      expect(pair[0].with).toBeDefined();
      pair[who].hp = 0;
      expect(until(g, "drop", 0.5)).toBe(true);
      const left = pair[1 - who];
      expectOrdinary(left);
      expect(left.x).toBeGreaterThan(b.col + 0.5);
      expect(run(g, 8, () => left.eating), `${who} ${wait}`).toBe(true);
    }
  });

  it("has to be put up again after a crow, by the pair of them", () => {
    const g = quiet();
    put(g, "tom", 2, 4);
    const [r, o] = send(g, "ladder", 5.2);
    until(g, "prop", 3);
    run(g, 1);
    wake(g, r, 1, 1);
    run(g, 0.2);
    expect(r.with).toMatchObject({ t: 0 });
    expect(o.x).toBeCloseTo(r.x + ACTS.ladder.gap);
    expect(until(g, "prop", 10)).toBe(true);
  });

  it("comes down with nobody to lean it on, and they carry on", () => {
    for (const wait of [0.5, 2]) {
      const g = quiet();
      put(g, "goldie", 2, 4);
      const [r, o] = send(g, "ladder", 5.2);
      until(g, "prop", 3);
      run(g, wait);
      shoo(g, 2, 4);
      const was = r.x;
      run(g, 2);
      expect(r.x).toBeLessThan(was);
      expect(o.x).toBeGreaterThan(r.x);
    }
  });

  it("goes round by the next lane with both of them, for a fence or for Dolly", () => {
    const g = quiet();
    expect(placeTool(g, "fence", 2, 4)).toBe(true);
    const [r, o] = send(g, "ladder", 5.6);
    expect(run(g, 6, () => r.row !== 2)).toBe(true);
    ticks(g, 2);
    expect(o.row).toBe(r.row);
    const h = quiet();
    put(h, "dolly", 1, 4);
    const [p, q] = send(h, "ladder", 5.6);
    expect(run(h, 3, () => p.row === 1)).toBe(true);
    ticks(h, 2);
    expect(q.row).toBe(1);
  });

  it("feels the same honey at both ends", () => {
    const g = quiet();
    const [r, o] = send(g, "ladder", 6);
    r.slow = 100;
    ticks(g, 2);
    expect(o.slow).toBe(r.slow);
  });
});

describe("a howl", () => {
  const sat = () => {
    const g = quiet();
    const [r] = send(g, "howl", 8.25);
    // Somebody to sing to, who is nowhere near being any trouble.
    const [near, far] = [raider(g, "badger", 1, 9.5), raider(g, "badger", 4, 9.5)];
    expect(until(g, "howl", 4)).toBe(true);
    return { g, r, near, far };
  };

  it("hurries his lane and the ones beside it, and nobody else", () => {
    const { g, r, near, far } = sat();
    const [a, b, c] = [near.x, far.x, r.x];
    run(g, 5);
    expect(a - near.x).toBeGreaterThan((b - far.x) * 1.4);
    expect(r.x).toBe(c);
  });

  it("stops for good once enough has been taken off him, half the wolf he was", () => {
    const { g, r, near } = sat();
    const had = r.hp - HOWL.takes;
    r.hp = had;
    expect(until(g, "rise", 0.2)).toBe(true);
    expect(r.hp).toBe(Math.ceil(had * HOWL.heart));
    expectOrdinary(r);
    run(g, 1);
    expect(near.keen).toBe(0);
    expect(r.x).toBeLessThan(8.2);
  });

  it("is shut up for a bit by being shoved", () => {
    const { g, r } = sat();
    wake(g, r, 1, 1);
    expect(until(g, "shush", 0.5)).toBe(true);
    expect(isHowling(r)).toBe(false);
    expect(until(g, "howl", 12)).toBe(true);
  });

  it("does not go on for ever, nor to an empty yard", () => {
    const { g, r, near, far } = sat();
    const had = r.hp;
    expect(until(g, "rise", HOWL.most + 5)).toBe(true);
    // He has sung all he wanted to, and there is nothing the matter with him.
    expect(r.hp).toBe(had);
    const h = quiet();
    const [only] = send(h, "howl", 8.25);
    expect(until(h, "rise", HOWL.least + 3)).toBe(true);
    expectOrdinary(r, only);
    expect(near.x < 9 && far.x < 9).toBe(true);
  });
});

describe("a hole", () => {
  it("lets the fox out a little after the mole", () => {
    const g = quiet();
    const [r, o] = send(g, "hole", 2.2);
    // The mole has his hands full.
    put(g, "tom", 2, 1);
    expect(run(g, 3, () => !r.under)).toBe(true);
    expect(o.under).toBe(true);
    const at = o.x;
    expect(until(g, "out", 5)).toBe(true);
    expect(o.x).toBeCloseTo(at, 1);
    expectOrdinary(r, o);
  });

  it("falls in if he is seen off first, and she starts again from the hedge", () => {
    const g = quiet();
    const [r, o] = send(g, "hole", 2.2);
    run(g, 3, () => !r.under);
    r.hp = 0;
    expect(until(g, "cavein", 0.5)).toBe(true);
    expect(o.x).toBeGreaterThan(9);
    expectOrdinary(o);
    const x = o.x;
    run(g, 2);
    expect(o.x).toBeLessThan(x);
  });

  it("is given up when something has them up early", () => {
    const g = quiet();
    const [r, o] = send(g, "hole", 4);
    put(g, "rusty", 2, 1);
    expect(run(g, 8, () => !r.under)).toBe(true);
    ticks(g, 2);
    expectOrdinary(r, o);
  });
});

describe("Bruin with somebody up", () => {
  it("is quicker, and is steered to whoever throws least", () => {
    const g = quiet();
    const [r, o] = send(g, "rider", 9, 2, "bruin");
    const [a] = [raider(g, "bruin", 0, 9)];
    for (const col of [0, 1]) put(g, "henrietta", 1, col);
    put(g, "henrietta", 2, 0);
    r.roar = a.roar = 1e6;
    a.shift = 1e6;
    run(g, 5);
    expect(9 - r.x).toBeGreaterThan((9 - a.x) * 1.2);
    r.shift = 1;
    ticks(g, 2);
    expect(r.row).toBe(3);
    expect(o.row).toBe(3);
  });

  it("calls for another when he roars, who has to run for it", () => {
    const g = quiet();
    const [r, o] = send(g, "rider", 6, 2, "bruin");
    o.hp = 0;
    ticks(g, 2);
    expect(r.with).toBeUndefined();
    r.roar = 1;
    ticks(g, 2);
    const next = partnerOf(g, r)!;
    expect(next.kind).toBe("weasel");
    expect(isUp(next)).toBe(false);
    expect(next.x).toBeGreaterThan(9);
    expect(until(g, "up", 6)).toBe(true);
    expect(isUp(next) && isRidden(r)).toBe(true);
  });
});

/** How many in a row one lane sees off, with Tom out in front, before anybody is at the bale. */
function holds(act: ActId, birds: [FlockId, number][]): number {
  for (let n = 1; n <= 12; n++) {
    const g = quiet();
    g.corn = 9000;
    for (const [kind, col] of [...birds, ["tom", 4]] as [FlockId, number][]) put(g, kind, 2, col);
    let near = 9;
    const step = () => {
      for (const r of g.raiders) if (r.hp > 0 && !r.under) near = Math.min(near, r.x);
    };
    for (let i = 0; i < n; i++) {
      spawn(g, ACTS[act].lead, 2, false, undefined, act);
      run(g, 5, step);
    }
    run(g, 150, () => (step(), near <= 0.05 || g.raiders.every((r) => r.hp <= 0)));
    if (near <= 0.05) return n - 1;
  }
  return 12;
}

describe("whoever is good against them", () => {
  const HENS = [0, 1, 2, 3].map((col): [FlockId, number] => ["henrietta", col]);
  it("holds more of them in a lane than four Henriettas do, for the same corn", () => {
    for (const [act, kind, col, hens] of [
      ["rider", "ziggy", 2, 2], ["rider", "rusty", 3, 3], ["ladder", "ziggy", 2, 2], ["ladder", "rusty", 3, 3], ["ladder", "olive", 5, 3],
      ["hole", "rusty", 3, 3], ["hole", "olive", 5, 3],
    ] as const) {
      expect(ACTS[act].good).toContain(kind);
      expect(holds(act, [...HENS.slice(0, hens), [kind, col]]), `${kind} against a ${act}`).toBeGreaterThan(holds(act, HENS));
    }
  });
});

describe("everywhere", () => {
  it("nobody is left tied to somebody who has gone, on any of the six", () => {
    for (const l of GANG_NIGHTS) {
      const g = newGame({ ...l, lull: 1 }, 7);
      const cards = [[0, 1], [1, 2], [2, 1], [3, 3], [4, 1]];
      run(g, 260, () => {
        if (g.tick % (6 * HZ) === 0) {
          const [row, col] = cards[(g.tick / (6 * HZ)) % 5];
          g.corn = 5000;
          if (!g.birds.some((b) => b.row === row && b.col === col)) put(g, (["ziggy", "tom", "rusty", "pepper", "shelly", "henrietta"] as const)[g.tick % 6], row, col);
        }
        if (g.tick % 40 === 0) g.bales.forEach((b) => Object.assign(b, { state: "ready", x: -0.62 }));
        for (const r of g.raiders) {
          if (r.with && !r.with.lead) expect(partnerOf(g, r)?.with?.id).toBe(r.id);
          if (r.under && r.kind !== "mole") expect(r.with?.act).toBe("hole");
        }
      });
      expect(g.wave).toBeGreaterThan(4);
    }
  });

  it("two devices agree about all of it", () => {
    const l = pairLevel({ ...GANG_NIGHTS[4], lull: 3, gap: 12, gang: GANG_NIGHTS[4].gang!.map(() => ["rider", "ladder", "howl", "hole"] as const) });
    const two = new Two(4, [newGame(l, 5), newGame(l, 5)], botIdeas([["goldie", "henrietta", "ziggy"], ["goldie", "tom", "rusty"]]));
    two.run(80);
    two.expectSame();
  });
});
