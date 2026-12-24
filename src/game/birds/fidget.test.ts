import { describe, expect, it } from "vitest";
import { COLS, DEALT, FLOCK_ORDER, HZ, LEVELS, ROWS, SPECIALS, act, birdAt, newGame, place, promote, undoLeft, type Bird, type Game } from "../index";
import { fingerprint } from "../together/lockstep";
import { put, raider, run, ticks, yard } from "../testkit";
import { GOOD_SHOES, TROT_REST, trot, trotTime, whyNotGo, whyNotStop } from "./fidget";

const go = (g: Game, b: Bird, toRow: number, toCol: number) => act(g, { k: "trot", row: b.row, col: b.col, toRow, toCol });
const there = (g: Game, b: Bird) => ticks(g, 20 * HZ, () => g.birds.includes(b));

describe("Fidget", () => {
  it("trots to any empty square, and rests before she goes again", () => {
    const g = yard();
    const b = put(g, "fidget", 0, 0);
    expect(go(g, b, 4, 8)).toBe(true);
    expect(g.birds).toHaveLength(0);
    expect(there(g, b)).toBe(true);
    expect(birdAt(g, 4, 8)).toBe(b);
    expect(whyNotGo(g, b)).toBe("wait");
    expect(go(g, b, 3, 8)).toBe(false);
    run(g, TROT_REST - 0.2);
    expect(go(g, b, 3, 8)).toBe(false);
    run(g, 0.4);
    expect(go(g, b, 3, 8)).toBe(true);
  });

  it("rests less with good shoes, and less again with the second promotion", () => {
    const rest = (shoes: boolean, rank: 0 | 2) => {
      const g = newGame({ ...LEVELS[0], sky: 0, lull: 1e5, startCorn: 5000 }, 1, shoes ? { upgrades: ["fidget"], second: ["fidget"] } : {});
      const b = put(g, "fidget", 1, 1);
      if (rank) promote(g, 1, 1, rank);
      go(g, b, 1, 2);
      there(g, b);
      return Math.round(b.legs! / HZ);
    };
    expect(rest(false, 0)).toBe(TROT_REST);
    expect(rest(true, 0)).toBe(GOOD_SHOES);
    expect(rest(false, 2)).toBe(TROT_REST / 2);
  });

  it("is nowhere to be bitten on the way, and has nowhere to throw from", () => {
    const g = yard();
    const b = put(g, "fidget", 2, 4);
    const foe = raider(g, "badger", 2, 4.6, { hp: 1e5, maxHp: 1e5 });
    run(g, 0.5);
    b.hp = 50;
    expect(go(g, b, 2, 0)).toBe(true);
    g.shots = [];
    const hp = foe.hp;
    const way = trotTime(2, 4, 2, 0);
    ticks(g, way - 2);
    expect([b.hp, foe.hp, g.shots.length]).toEqual([50, hp, 0]);
    expect(foe.x).toBeLessThan(4.5);
  });

  it("has her square kept for her, and cannot be put on somebody or in the mud", () => {
    const g = yard();
    g.mud = [[0, 0]];
    const b = put(g, "fidget", 2, 4);
    put(g, "tom", 3, 3);
    expect(whyNotStop(g, 3, 3)).toBe("taken");
    expect(whyNotStop(g, 0, 0)).toBe("mud");
    expect(go(g, b, 3, 3)).toBe(false);
    expect(go(g, b, 0, 0)).toBe(false);
    for (const [r, c] of [[-1, 2], [ROWS, 2], [2, COLS], [2, -1]]) expect(go(g, b, r, c)).toBe(false);
    expect(go(g, b, 1, 1)).toBe(true);
    g.recharge.henrietta = 0;
    expect(place(g, "henrietta", 1, 1)).toBe(false);
    // The one she has left is anybody's.
    expect(place(g, "henrietta", 2, 4)).toBe(true);
  });

  it("takes the nearest square if hers is under water or mud by the time she is there, and goes home if there is none", () => {
    const g = yard();
    const b = put(g, "fidget", 2, 4);
    go(g, b, 1, 1);
    g.mud = [[1, 1]];
    expect(there(g, b)).toBe(true);
    expect(Math.hypot(b.row - 1, b.col - 1)).toBe(1);
    b.legs = 0;
    go(g, b, 4, 8);
    g.mud = Array.from({ length: ROWS * COLS }, (_, i) => [Math.floor(i / COLS), i % COLS] as [number, number]);
    const corn = g.corn;
    ticks(g, 20 * HZ, () => !g.trots!.length);
    expect(g.birds).not.toContain(b);
    expect(g.corn).toBeGreaterThan(corn);
  });

  it("cannot be taken back for all her corn once she has been sent", () => {
    const g = yard();
    const b = put(g, "fidget", 2, 4);
    expect(undoLeft(g)).toBeGreaterThan(0);
    go(g, b, 2, 5);
    expect(undoLeft(g)).toBe(0);
    there(g, b);
    expect(undoLeft(g)).toBe(0);
  });

  it("stays out of the wheelbarrow and off its rail", () => {
    const g = yard({ terrain: { barrow: 2 } });
    const b = put(g, "fidget", 1, 4);
    for (let row = 0; row < ROWS; row++) expect(whyNotStop(g, row, 2)).toBe("rail");
    expect(go(g, b, 1, 2)).toBe(false);
    const rider = put(g, "fidget", g.barrow!.row, 2);
    expect(whyNotGo(g, rider)).toBe("rail");
  });

  it("is the only one who can go anywhere", () => {
    for (const kind of FLOCK_ORDER) {
      if (kind === "fidget" || kind === "pepper") continue;
      const g = yard();
      put(g, kind, 2, 4);
      expect(trot(g, 2, 4, 2, 5), kind).toBe(false);
    }
  });

  it("holds a lane against foxes, and cannot hold two by running between them", () => {
    const bales = (rows: number[], each: (g: Game) => void) => {
      const g = yard();
      put(g, "fidget", rows[0], 1);
      for (let n = 0; n < 5; n++) for (const row of rows) raider(g, "fox", row, 9 + n * 4);
      run(g, 140, () => each(g));
      return rows.filter((row) => g.bales[row].state === "ready").length;
    };
    /** Goes to whichever lane has somebody furthest along, whenever she can. */
    const runs = (g: Game) => {
      const b = g.birds[0];
      const next = [...g.raiders].filter((r) => r.hp > 0).sort((a, c) => a.x - c.x)[0];
      if (b && next && next.row !== b.row && !whyNotGo(g, b)) go(g, b, next.row, 1);
    };
    expect(bales([1], () => {})).toBe(1);
    expect(bales([1, 3], runs)).toBeLessThan(2);
  });

  it("is part of what two devices check that they agree on", () => {
    const g = yard();
    const b = put(g, "fidget", 2, 4);
    go(g, b, 1, 1);
    const was = fingerprint(g);
    g.trots![0].t++;
    expect(fingerprint(g)).not.toBe(was);
  });
});

describe("Olive and Fidget", () => {
  it("are not dealt to anybody, in a yard or on a belt", () => {
    for (const k of ["olive", "fidget"] as const) {
      expect(DEALT).not.toContain(k);
      for (const l of [...LEVELS, ...SPECIALS]) expect(l.belt?.deal[k], l.name).toBeUndefined();
    }
  });
});
