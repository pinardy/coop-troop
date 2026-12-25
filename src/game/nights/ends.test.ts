import { describe, expect, it } from "vitest";
import {
  ACROSS, BACK_WALL, COLS, FLOCK_ORDER, HARD, HZ, LEVELS, OVER_ROOF, ROAD, ROWS, SPECIALS, act, bellRings, beside, botStep, byEnd, colsOf, easyLevel, endsWords, entryOf, fingerprint,
  handicapsFor, hardLevel, hasDifficulty, isFar, isLane, keptBales, lanesOf, laneName, levelById, lossAdvice, lossReport, makePlan, newGame, otherEnd, pickLoadout, rowsOf,
  sideWords, spentBales, stars, step, takesAgain, trotAt, trotTime, whyNot, type Game, type Level, type RaiderId,
} from "../index";
import { playOut, put, raider } from "../testkit";

const [GENTLE, BOTH] = [levelById(112), levelById(113)];
const NIGHTS = [GENTLE, BOTH];
const LEFT = lanesOf(GENTLE).filter(isFar), RIGHT = lanesOf(GENTLE).filter((r) => !isFar(r));
const night = (level: Level = GENTLE, seed = 1): Game => Object.assign(newGame(level, seed), { corn: 5000 });
/** Runs it with nobody coming but who has been put there. */
function run(g: Game, ticks: number, each?: () => boolean | void) {
  g.waveClock = -1e6;
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    step(g);
    if (each?.()) return i;
  }
  return -1;
}

describe("a yard with a hedge at either end", () => {
  it("is on two nights and no others, which carry no trace of it", () => {
    expect(SPECIALS.filter((l) => l.ends)).toEqual(NIGHTS);
    for (const l of [...ROAD, ...SPECIALS.filter((l) => !l.ends)]) {
      const g = newGame(l, 5);
      for (let i = 0; i < 15 * HZ; i++) {
        botStep(g, FLOCK_ORDER.slice(0, 6));
        step(g);
      }
      const kept = JSON.stringify({ ...g, level: null });
      for (const word of ['"ends"', '"round"', '"over"']) expect([l.id, word, kept.includes(word)]).toEqual([l.id, word, false]);
      expect(g.bales).toHaveLength(rowsOf(l));
      expect(g.plan.flatMap((w) => w.spawns).every((s) => s.row <= ROWS)).toBe(true);
      expect([colsOf(l), byEnd(g.plan[0] ?? { spawns: [] }).far]).toEqual([COLS, 0]);
    }
  });

  it("has five lanes to each end, and nothing at one is ever beside anything at the other", () => {
    expect([RIGHT, LEFT]).toEqual([[0, 1, 2, 3, 4], [10, 11, 12, 13, 14]]);
    expect(LEFT.map(otherEnd)).toEqual(RIGHT);
    for (const r of LEFT) for (const o of beside(r)) expect(isFar(o)).toBe(true);
    for (const r of RIGHT) for (const o of beside(r)) expect(isFar(o)).toBe(false);
    const g = night();
    for (let row = ROWS; row < ACROSS; row++) {
      expect(isLane(GENTLE, row)).toBe(false);
      expect(whyNot(g, "goldie", row, 1)).not.toBe("");
    }
    expect([whyNot(g, "goldie", 14, 4), whyNot(g, "goldie", 14, 5)]).toEqual(["", "off"]);
  });

  it("has ten bales, and three stars are for keeping every one", () => {
    const g = night();
    expect([keptBales(g), stars(g), spentBales(g).filter((r) => isLane(GENTLE, r))]).toEqual([10, 3, []]);
    g.bales[12].state = "gone";
    expect([keptBales(g), stars(g)]).toEqual([9, 2]);
    expect(keptBales(newGame(hardLevel(GENTLE), 1))).toBe(0);
    expect(act(g, { k: "rebuild", row: 12 })).toBe(true);
    expect(act(g, { k: "rebuild", row: 7 })).toBe(false);
  });

  it("begins on the right, then has a whole raid by the left, and after that the big ones by both", () => {
    for (const l of NIGHTS) for (let seed = 1; seed < 30; seed++) {
      const plan = newGame(l, seed).plan;
      const ends = plan.map(byEnd);
      const { from } = l.ends!;
      for (const e of ends.slice(0, from - 1)) expect(e.far).toBe(0);
      expect(ends[from - 1].near).toBe(0);
      plan.forEach((w, i) => {
        expect(w.spawns.every((s) => isLane(l, s.row))).toBe(true);
        if (w.big && i >= from) expect(Math.abs(ends[i].near - ends[i].far)).toBeLessThan(2);
      });
      // Whoever comes, and when, is what it would have been.
      expect(plan.map((w) => w.spawns.map(({ kind, at }) => [kind, at]))).toEqual(makePlan(l, seed).map((w) => w.spawns.map(({ kind, at }) => [kind, at])));
      expect(newGame(l, seed).plan).toEqual(plan);
    }
  });

  it("says when they first come round the back, once", () => {
    const g = newGame(GENTLE, 3);
    let said = 0;
    for (let i = 0; i < 700 * HZ && g.wave < 9; i++) {
      g.raiders.length = 0;
      step(g);
      if (g.events.some((e) => e.type === "bothEnds")) expect([++said, g.wave]).toEqual([1, GENTLE.ends!.from]);
    }
    expect([said, g.ends!.round]).toEqual([1, true]);
  });

  it("is lost by either end, and won with the difficulties there are", () => {
    for (const row of [3, 13]) {
      const g = night();
      g.bales[row].state = "gone";
      raider(g, "fox", row, 1);
      run(g, 20 * HZ);
      expect([g.status, g.lostRow]).toEqual(["lost", row]);
    }
    for (const l of NIGHTS) {
      expect([hasDifficulty(l), takesAgain(l), handicapsFor(l)]).toEqual([true, true, []]);
      expect(hardLevel(l).price).toBeCloseTo(HARD.price);
      const g = newGame(easyLevel(l), 7);
      const cards = pickLoadout(FLOCK_ORDER, l);
      expect(playOut(g, (g) => void (g.tick % 6 || botStep(g, cards))).status).toBe("won");
    }
  });
});

describe("who does what where there are two ends", () => {
  /** How much of a raider's health is gone after a while with one chicken in the yard. */
  function hurt(kind: Parameters<typeof put>[1], at: [number, number], who: RaiderId, from: [number, number], secs = 6): number {
    const g = night();
    put(g, kind, ...at);
    const r = raider(g, who, ...from);
    r.maxHp = r.hp = 5000;
    run(g, secs * HZ);
    return 5000 - r.hp;
  }

  it("everyone but Olive minds her own end", () => {
    for (const kind of ["henrietta", "pip", "ziggy", "duke", "clover"] as const) {
      const near = hurt(kind, [2, 0], "badger", [2, 4.5]);
      expect([kind, near > 0]).toEqual([kind, true]);
      expect([kind, hurt(kind, [12, 0], "badger", [12, 4.5])]).toEqual([kind, near]);
      expect([kind, hurt(kind, [2, 0], "badger", [12, 4.5])]).toEqual([kind, 0]);
      expect([kind, hurt(kind, [12, 0], "badger", [2, 4.5])]).toEqual([kind, 0]);
    }
  });

  it("Olive throws behind her in full, and over the roof or ahead at less than half", () => {
    const behind = hurt("olive", [2, 3], "badger", [2, 2]);
    const g = night();
    put(g, "olive", 2, 1);
    const r = raider(g, "badger", 12, 4.5);
    r.maxHp = r.hp = 5000;
    let crossed = 0;
    run(g, 10 * HZ, () => void (crossed += g.shots.filter((s) => s.over && s.row === 12 && s.x < BACK_WALL + 0.2).length ? 1 : 0));
    expect(crossed).toBeGreaterThan(0);
    const [over, ahead] = [hurt("olive", [2, 1], "badger", [12, 4.5], 10), hurt("olive", [2, 1], "badger", [2, 4.5], 10)];
    expect(Math.min(behind, over, ahead)).toBeGreaterThan(0);
    const one = (at: [number, number], from: [number, number]) => {
      const y = night();
      put(y, "olive", ...at);
      const b = raider(y, "badger", ...from);
      b.maxHp = b.hp = 5000;
      run(y, 20 * HZ, () => b.hp < 5000);
      return 5000 - b.hp;
    };
    expect(one([2, 1], [12, 4.5])).toBeCloseTo(one([2, 3], [2, 2.5]) * OVER_ROOF, 5);
    expect(one([2, 1], [2, 4.5])).toBeCloseTo(one([2, 3], [2, 2.5]) * OVER_ROOF, 5);
    // Whoever is nearest the henhouse first.
    const both = night();
    put(both, "olive", 2, 1);
    const far = raider(both, "badger", 12, 2.5), near = raider(both, "badger", 2, 4.5);
    run(both, 3 * HZ);
    expect([far.hp < far.maxHp, near.hp < near.maxHp]).toEqual([true, false]);
  });

  it("a mole comes up behind whoever is at its own end, and a hawk lands there", () => {
    for (const row of [1, 11]) for (const kind of ["mole", "hawk"] as const) {
      const g = night();
      put(g, "tom", otherEnd(row), 3);
      put(g, "henrietta", row, 3);
      const r = raider(g, kind, row, entryOf(GENTLE));
      run(g, 30 * HZ, () => (kind === "mole" ? !r.under : !r.flying) || g.raiders.length === 0);
      expect(r.row).toBe(row);
      expect(r.x).toBeLessThan(3.5);
    }
  });

  it("Fern goes through the henhouse to the other end, and home again", () => {
    const g = night();
    const r = raider(g, "fox", 12, 3);
    expect(act(g, { k: "dog", row: 12 })).toBe(true);
    let furthest = 9, barked = false;
    run(g, 12 * HZ, () => {
      furthest = Math.min(furthest, g.dog!.x);
      barked ||= g.events.some((e) => e.type === "bark" && e.row === 12);
      return g.dog!.doing === "home";
    });
    expect([barked, g.dog!.doing, g.dog!.at]).toEqual([true, "home", g.dog!.row]);
    expect(furthest).toBeLessThan(-1);
    expect(r.row).toBe(12);
    expect(act(g, { k: "dog", row: 7 })).toBe(false);
  });

  it("so does Fidget, out of one pop-hole and in at the other", () => {
    const g = night();
    put(g, "fidget", 1, 2);
    expect(act(g, { k: "trot", row: 1, col: 2, toRow: 13, toCol: 1 })).toBe(true);
    expect(trotTime(1, 2, 13, 1)).toBeGreaterThan(trotTime(1, 2, 3, 1));
    const rows = new Set<number>();
    run(g, 10 * HZ, () => {
      for (const t of g.trots ?? []) rows.add(trotAt(t).row);
      return !g.trots?.length;
    });
    expect([...rows]).toEqual([1, 13]);
    expect(g.birds.map(({ row, col }) => [row, col])).toEqual([[13, 1]]);
  });

  it("corn falls at both ends, on the grass", () => {
    const g = newGame(GENTLE, 9);
    const rows = new Set<boolean>();
    run(g, 120 * HZ, () => void g.drops.forEach((d) => {
      expect(d.x).toBeGreaterThan(0);
      expect(d.x).toBeLessThan(colsOf(GENTLE));
      rows.add(d.restY > ACROSS - 0.5);
    }));
    expect(rows.size).toBe(2);
  });

  it("a badger that is half beaten goes round to the other end, once", () => {
    const g = night(BOTH);
    const r = raider(g, "badger", 1, 3);
    r.hp = r.maxHp / 2 - 1;
    // Not before anybody has been round there at all.
    run(g, HZ);
    expect(r.round).toBeUndefined();
    g.ends!.round = true;
    const print = fingerprint(g);
    r.round = "been";
    expect(fingerprint(g)).not.toBe(print);
    delete r.round;
    run(g, 20 * HZ, () => r.round === "been");
    expect([r.row, r.fleeing]).toEqual([11, false]);
    expect(r.x).toBeCloseTo(entryOf(BOTH), 1);
    run(g, 2 * HZ);
    expect(r.row).toBe(11);
    expect(r.x).toBeLessThan(entryOf(BOTH));
    // And nobody does on the gentle one.
    const mild = night();
    mild.ends!.round = true;
    const b = raider(mild, "badger", 1, 3);
    b.hp = 1;
    run(mild, HZ);
    expect(b.round).toBeUndefined();
  });
});

describe("what is said of the two ends", () => {
  const cards = pickLoadout(FLOCK_ORDER, GENTLE);

  it("which one it was, on the sheet and in the advice", () => {
    expect([laneName(0), laneName(12), laneName(0, GENTLE)]).toEqual(["the top lane", "the middle lane on the left", "the top lane on the right"]);
    const g = night();
    for (const row of RIGHT) put(g, "henrietta", row, 1);
    Object.assign(g, { status: "lost", lostRow: 12, lostTo: "fox", wave: 5 });
    expect(lossReport(g, cards).head).toBe("A fox got through the middle lane on the left.");
    expect(lossAdvice(g, cards)).toMatch(/Nobody at the left end could throw/);
    g.status = "playing";
    put(g, "henrietta", 10, 1);
    g.status = "lost";
    expect(lossAdvice(g, cards)).toMatch(/5 who throw were on the right, and only 1 on the left/);
    expect(lossAdvice(Object.assign(newGame(LEVELS[3], 1), { status: "lost", lostRow: 2, lostTo: "fox" }), cards)).not.toMatch(/left|right/);
  });

  it("where the next raid is by, ahead of time", () => {
    const g = night();
    put(g, "henrietta", 1, 1);
    expect(sideWords(g)).toBe("The next raid is by the right.");
    expect(endsWords(g)).toBe("");
    g.wave = GENTLE.ends!.from - 1;
    expect(sideWords(g)).toBe("The next raid is by the left.");
    expect(endsWords(g)).toMatch(/round the back/);
    put(g, "henrietta", 11, 1);
    expect(endsWords(g)).toBe("");
    g.wave = 9;
    expect(g.plan[9].big).toBe(true);
    expect(sideWords(g)).toMatch(/both ends/);
    const bell = bellRings({ ...g, level: { ...g.level, farm: { bell: 1 } } } as Game);
    if (bell) expect(bell.filter((n, row) => n && !isLane(GENTLE, row))).toEqual([]);
  });

  it("sees the stand-in send Fidget round to the other end when that is the one in trouble", () => {
    for (const [from, to] of [[1, 12], [12, 1]]) {
      const g = night();
      put(g, "fidget", from, 1);
      for (let i = 0; i < 4; i++) raider(g, "badger", to, 5);
      for (let i = 0; i < 2 * HZ && !g.trots?.length; i++) botStep(g, ["fidget"]);
      expect(g.trots?.[0].bird.row).toBe(to);
    }
  });
});
