import { describe, expect, it } from "vitest";
import {
  COLS, DEN_YARDS, EGG_YARDS, GOLDIE_PAYS, HZ, LINE, ROWS, SEND_PRICE, basketYard, botStep, crack, denRun, groundFor, levelById, newGame, placeFromBelt, promote, send, shoo, step, whyNotSend,
  type Level, type RaiderId,
} from "../index";
import { playOut } from "../testkit";

describe("cracking eggs", () => {
  it("every yard fits its eggs, and holds just who it says", () => {
    for (const level of [...EGG_YARDS, ...Array.from({ length: 40 }, (_, n) => basketYard(n))]) {
      const g = newGame(level, 7);
      const { birds, raiders, sure } = level.eggs!;
      const count = (o: Partial<Record<string, number>>) => Object.values(o).reduce<number>((a, b) => a + (b ?? 0), 0);
      expect(g.eggs).toHaveLength(count(birds) + count(raiders));
      expect(new Set(g.eggs!.map((e) => e.row * 10 + e.col)).size).toBe(g.eggs!.length);
      expect(g.eggs!.every((e) => e.col < COLS && e.row < ROWS && e.col >= level.eggs!.from)).toBe(true);
      expect(g.eggs!.filter((e) => e.sure)).toHaveLength(sure);
      expect(g.eggs!.filter((e) => e.sure).every((e) => e.bird)).toBe(true);
    }
  });

  it("gives a free card for a chicken, and sets a raider off from where it was", () => {
    const g = newGame(EGG_YARDS[0], 3);
    const bird = g.eggs!.find((e) => e.bird)!;
    const fox = g.eggs!.find((e) => e.raider)!;
    expect(groundFor(g, "tom", bird.row, bird.col)).toBe("taken");
    expect(crack(g, bird.id)).toBe(true);
    expect(crack(g, bird.id)).toBe(false);
    expect(g.belt!.map((c) => c.kind)).toEqual([bird.bird]);
    expect(placeFromBelt(g, g.belt![0].id, 0, 0)).toBe(true);
    expect(g.corn).toBe(0);
    crack(g, fox.id);
    expect(g.raiders).toHaveLength(1);
    const { x } = g.raiders[0];
    expect(Math.floor(x)).toBe(fox.col);
    for (let i = 0; i < 0.5 * HZ; i++) step(g);
    expect(g.raiders[0].x).toBe(x);
    for (let i = 0; i < 2 * HZ; i++) step(g);
    expect(g.raiders[0].x).toBeLessThan(x);
  });

  it("is not won while there is an egg left, and is lost if all the raiders are let out at once", () => {
    const g = newGame(EGG_YARDS[3], 3);
    for (let i = 0; i < 30 * HZ; i++) step(g);
    expect(g.status).toBe("playing");
    for (const e of [...g.eggs!]) crack(g, e.id);
    expect(playOut(g).status).toBe("lost");
  });

  it("every yard can be held by a player who only cracks them one at a time, and the basket gets worse", () => {
    const held = (level: Level, n: number) => Array.from({ length: n }, (_, i) => playOut(newGame(level, (i + 1) * 7919), (g) => botStep(g, []))).filter((g) => g.status === "won").length;
    for (const level of EGG_YARDS) expect(held(level, 20), level.name).toBeGreaterThanOrEqual(9);
    expect(held(basketYard(1), 12)).toBeGreaterThanOrEqual(11);
    expect(held(basketYard(14), 12)).toBeLessThan(7);
  });
});

/** Runs of raiders that do it, found by a search: the lane, then who, all sent at once. Each waits for the one before. */
const ANSWERS: Record<number, [number, RaiderId[]][]> = {
  301: [[0, ["fox"]], [4, ["fox"]], [2, ["fox", "fox"]], [1, ["bucket"]], [3, ["bucket"]]],
  302: [[1, ["fox"]], [4, ["fox", "fox"]], [2, ["fox", "bucket"]], [3, ["fox"]], [3, ["bucket"]], [0, ["fox", "fox", "fox", "fox"]]],
  303: [[4, ["mole"]], [2, ["fox", "fox"]], [0, ["mole"]], [3, ["fox", "fox"]], [3, ["fox"]], [1, ["mole"]], [1, ["mole"]]],
  304: [[0, ["fox", "fox"]], [4, ["bucket"]], [2, ["weasel"]], [2, ["fox", "bucket"]], [3, ["fox", "fox", "fox", "fox"]], [1, ["bucket", "bucket", "bucket"]]],
  305: [[1, ["fox"]], [2, ["mole"]], [4, ["mole"]], [0, ["mole"]], [3, ["fox", "fox"]], [3, ["fox", "fox", "fox"]]],
  306: [[0, ["mole"]], [1, ["mole"]], [3, ["fox", "fox", "fox"]], [4, ["mole", "mole"]], [2, ["mole"]], [2, ["mole"]]],
};

describe("the foxes' turn", () => {
  it("every yard can be robbed with the corn there is", () => {
    for (const level of DEN_YARDS) {
      const g = newGame(level, 1);
      for (const [row, who] of ANSWERS[level.id]) {
        for (const kind of who) expect(send(g, kind, row, LINE), `${level.name}, lane ${row + 1}`).toBe(true);
        for (let i = 0; i < 200 * HZ && g.raiders.length && g.status === "playing"; i++) step(g);
      }
      expect(g.status, level.name).toBe("won");
    }
  });

  it("only takes who is in the pack, past the line, down a lane with its eggs still in, and paid for", () => {
    const g = newGame(DEN_YARDS[0], 1);
    expect(whyNotSend(g, "badger", 0, 7)).toBe("over");
    expect(whyNotSend(g, "fox", 0, LINE - 1)).toBe("line");
    expect(whyNotSend(g, "fox", 0, 9)).toBe("off");
    g.nests![0] = true;
    expect(whyNotSend(g, "fox", 0, 7)).toBe("robbed");
    g.corn = 49;
    expect(whyNotSend(g, "fox", 1, 7)).toBe("corn");
    g.corn = 50;
    expect(send(g, "fox", 1, 7)).toBe(true);
    expect(g.corn).toBe(0);
    // None of the chickens' side of things works here.
    expect(shoo(g, 0, 0)).toBe(false);
    expect(promote(g, 0, 0)).toBe(false);
  });

  it("pays for a Goldie, takes the eggs, and does not end while someone is still out there", () => {
    const g = newGame({ ...DEN_YARDS[0], startCorn: 50 }, 1);
    send(g, "fox", 0, 7);
    for (let i = 0; i < 20 * HZ; i++) step(g);
    expect(g.status).toBe("playing");
    while (g.raiders.length) step(g);
    expect(g.nests).toEqual([true, false, false, false, false]);
    expect(g.corn).toBe(GOLDIE_PAYS);
    expect(g.drops).toHaveLength(0);
  });

  it("is lost once there is nobody out and not the corn for anyone", () => {
    const g = newGame({ ...DEN_YARDS[0], startCorn: 60 }, 1);
    send(g, "fox", 1, 8);
    expect(playOut(g).status).toBe("lost");
  });

  it("the run lays out twenty-five squares, always with eight Goldies, the same from the same seed", () => {
    for (let n = 0; n < 40; n++) {
      const rows = denRun(n, 5, 200).den!.rows;
      expect(rows).toHaveLength(ROWS);
      expect(rows.every((r) => r.length === 5)).toBe(true);
      expect(rows.join("").split("g")).toHaveLength(9);
      expect(denRun(n, 5, 200).den!.rows).toEqual(rows);
    }
    expect(Object.keys(SEND_PRICE)).toHaveLength(6);
  });

  it("each yard is found by its number", () => {
    for (const l of [...EGG_YARDS, ...DEN_YARDS]) expect(levelById(l.id)).toBe(l);
  });
});
