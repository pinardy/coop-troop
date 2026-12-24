import { COLS, HZ, ROWS } from "../core/grid";
import { LEVELS, SPECIALS } from "../nights/levels";
import { next } from "../core/rng";
import { TUTORIAL, askOf, doIt, dropIn, isOver, isReading, lessonOf, newTutorial, paceOfTutorial, pickCardIn, pickUpIn, promoteIn, sendIn, tapCell, tutorialTick, type Tutorial } from "./tutorial";
import { describe, expect, it } from "vitest";

/** Seconds a player would see go by for one tick, at the pace the yard is going. */
const beat = (t: Tutorial) => 1 / HZ / (paceOfTutorial(t) || 1);

/** Lets it run until it wants something, or is over. Returns how long that took, or fails if it never does. */
function settle(t: Tutorial, most = 60): number {
  let s = 0;
  while (!isOver(t) && (paceOfTutorial(t) > 0 || isReading(t))) {
    s += beat(t);
    tutorialTick(t);
    if (s > most) throw new Error(`stuck in ${t.part}`);
  }
  return s;
}

/** Does as it is told, to the end. */
function finish(t: Tutorial): number {
  let s = 0;
  for (let i = 0; i < 60 && !isOver(t); i++) {
    s += settle(t);
    if (!isOver(t)) doIt(t);
    tutorialTick(t);
  }
  return s;
}

/** One tap at random: anywhere on the grass, on either card, on either button, or on something that is not there. */
function poke(t: Tutorial, box: { seed: number }) {
  const n = (k: number) => Math.floor(next(box) * k);
  switch (n(8)) {
    case 0: return pickCardIn(t, n(2) ? "goldie" : "henrietta");
    case 1: return promoteIn(t, n(2) ? 1 : 2);
    case 2: return sendIn(t);
    case 3: return dropIn(t);
    case 4: return pickUpIn(t, next(box) * COLS, next(box) * ROWS, 0.62);
    default: return tapCell(t, n(ROWS), n(COLS));
  }
}

describe("the tutorial", () => {
  it("gets to the end by doing what is pointed at, in under two minutes", () => {
    const t = newTutorial();
    const seen = new Set<number>();
    let watching = 0;
    for (let i = 0; i < 60 && !isOver(t); i++) {
      watching += settle(t);
      seen.add(lessonOf(t));
      doIt(t);
      tutorialTick(t);
    }
    expect(isOver(t)).toBe(true);
    expect(t.g.status).toBe("won");
    // The lesson about the bale has nothing to do in it but watch.
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 5, 6, 7, 8]);
    expect(t.g.tally).toMatchObject({ lost: 0, promoted: 1, early: 1, downed: 5 });
    expect(t.g.bales.filter((b) => b.state === "gone")).toHaveLength(1);
    // The rest is the player's own time, for a dozen or so taps.
    expect(watching).toBeLessThan(60);
  });

  it("cannot be lost or left stuck, whatever is tapped", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const t = newTutorial();
      const box = { seed };
      let ticks = 0;
      while (!isOver(t)) {
        if (next(box) < 0.2) poke(t, box);
        tutorialTick(t);
        if (t.g.status === "lost" || t.g.corn < 0) throw new Error(`seed ${seed} went wrong in ${t.part}`);
        if (++ticks > 200_000) throw new Error(`seed ${seed} stuck in ${t.part}`);
      }
      expect(t.g.tally.lost).toBe(0);
    }
  });

  it("can be put right from wherever the random taps have left it", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const t = newTutorial();
      const box = { seed: seed * 101 };
      const pokes = Math.floor(next(box) * 400);
      for (let i = 0; i < pokes && !isOver(t); i++) {
        poke(t, box);
        for (let k = Math.floor(next(box) * 40); k >= 0; k--) tutorialTick(t);
      }
      finish(t);
      expect(isOver(t)).toBe(true);
    }
  });

  it("changes nothing for a wrong tap, and always has something to point at while it waits", () => {
    const t = newTutorial();
    for (let i = 0; i < 60 && !isOver(t); i++) {
      settle(t);
      if (isOver(t)) break;
      const ask = askOf(t);
      expect(ask.at.length).toBeGreaterThan(0);
      if (t.hand) {
        const before = JSON.stringify(t);
        // The far column is wrong for everybody.
        for (let row = 0; row < ROWS; row++) expect(tapCell(t, row, COLS - 1)).toMatchObject({ ok: false, say: expect.any(String) });
        expect(JSON.stringify(t)).toBe(before);
      }
      doIt(t);
      tutorialTick(t);
    }
    expect(isOver(t)).toBe(true);
  });

  it("lets the player choose either lane, and the bale has the other", () => {
    for (const pick of [0, 1]) {
      const t = newTutorial();
      while (!(t.part === "choose" && t.hand)) {
        settle(t);
        doIt(t);
        tutorialTick(t);
      }
      const { at } = askOf(t);
      expect(at).toHaveLength(2);
      const [mine, other] = [at[pick], at[1 - pick]] as { row: number; col: number }[];
      expect(tapCell(t, mine.row, 1).ok).toBe(true);
      tutorialTick(t);
      expect(askOf(t).at).toEqual([{ k: "bale", row: other.row }]);
      finish(t);
      expect(t.g.bales[other.row].state).toBe("gone");
      expect(t.g.bales[mine.row].state).toBe("ready");
    }
  });

  it("keeps every fox out of Goldie's lane, wherever she is put", () => {
    for (let row = 0; row < ROWS; row++) for (const col of [0, 1]) {
      const t = newTutorial();
      while (t.hand !== "goldie") {
        doIt(t);
        tutorialTick(t);
      }
      expect(tapCell(t, row, col).ok).toBe(true);
      tutorialTick(t);
      expect(t.lanes).not.toContain(row);
      finish(t);
      expect(t.g.tally.lost).toBe(0);
    }
  });

  it("never asks for more than a dozen words can say", () => {
    const t = newTutorial();
    const said = new Set<string>();
    let wait = 0;
    while (!isOver(t)) {
      said.add(askOf(t).say);
      if (!paceOfTutorial(t) && !isReading(t) && ++wait % 5 === 0) doIt(t);
      tutorialTick(t);
    }
    expect(said.size).toBeGreaterThan(12);
    for (const line of said) expect(line.split(/\s+/).length, line).toBeLessThan(12);
  });

  it("is no night: it is in none of the lists that stars and goals are counted from", () => {
    expect([...LEVELS, ...SPECIALS].map((l) => l.id)).not.toContain(TUTORIAL.id);
  });
});
