import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HZ, WAY_STEPS, WINDING_ID, botStep, canTake, newGame, newWay, spentBales, step, wayAhead, wayMove, wayPlace, type Game, type Way } from "../../game";
import type { Outcome } from "../battle/outcome";
import { forgetNight, keepBetween, keepNight, nightText, nightWords, readNight, waitingNight, wayIn, yardFor, type Yard } from "./resume";
import { afterNight, readSave } from "./save";
import { codeOf, compare, readCode } from "./savecode";

// A run along the winding road, as the save and the kept night see it.

function storage() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
}
beforeEach(() => vi.stubGlobal("localStorage", storage()));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

/** The run, moved on by the first thing there is to do until `when`. */
function until(when: (w: Way) => boolean, seed = 4242): Way {
  let w = newWay(seed);
  while (!when(w)) {
    if (w.at === "road") w = wayMove(w, { k: "go", to: wayAhead(w)[0].across });
    else if (w.at === "yard") w = wayMove(w, { k: "held", gone: w.held ? [1, 3] : [], corn: 50, score: 1000 });
    else {
      const n = w.stock.findIndex((d, i) => !w.took.includes(i) && canTake(w, d));
      w = wayMove(w, n < 0 ? { k: "on" } : { k: "take", n });
    }
  }
  return w;
}
const yardOf = (way: Way): Yard => ({ level: WINDING_ID, go: 77, streak: way.held, way });
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const play = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, g.level.given!, { promote: true });
    step(g);
  }
};
const out = (o: Partial<Outcome>): Outcome => ({ won: true, stars: 3, bales: 5, waves: 6, met: [], feat: false, hard: false, corn: 0, score: 0, loadout: [], ...o });

describe("the winding road, left and gone back to", () => {
  it("plays a yard out as it would have, with its flock, its boons and its spent bales", () => {
    const yard = yardOf(until((w) => w.at === "yard" && w.held === 3));
    for (const at of [3, 45, 150]) {
      const g = newGame(yardFor(yard), 99, { upgrades: ["henrietta"] });
      expect([g.upgrades, spentBales(g)]).toEqual([yard.way!.ups, yard.way!.gone]);
      play(g, at * HZ + 7);
      keepNight(yard, { g, hard: false, loadout: [...g.level.given!], met: ["fox"] });
      const back = readNight(nightText()!)!;
      expect(back.yard).toEqual(yard);
      expect(nightWords(back)).toMatch(/^The winding road, step \d of 8: .+, (wave \d|before the first wave)$/);
      expect(whole(back.g)).toBe(whole(g));
      play(g, 400 * HZ);
      play(back.g, 400 * HZ);
      expect([back.g.tick, back.g.status]).toEqual([g.tick, g.status]);
      expect(whole(back.g)).toBe(whole(g));
    }
  });

  it("waits wherever it is between two yards, with the same things on offer", () => {
    const at: [(w: Way) => boolean, RegExp][] = [
      [(w) => w.at === "yard" && w.held === 0, /^The winding road, step 1 of 8: .+, not begun$/],
      [(w) => w.at === "stop" && w.held === 2 && !!wayPlace(w)!.level, /held, with something to pick$/],
      [(w) => w.at === "road" && w.held === 2, /with a way to pick$/],
      [(w) => w.at === "stop" && wayPlace(w)!.kind === "trader", /at the trader$/],
      [(w) => w.at === "stop" && wayPlace(w)!.kind === "trader" && w.took.length > 0, /at the trader$/],
      [(w) => w.at === "stop" && ["rest", "meet"].includes(wayPlace(w)!.kind), /stopped by the road$/],
    ];
    for (const [when, words] of at) {
      const seed = Array.from({ length: 60 }, (_, i) => i).find((s) => until((w) => when(w) || w.at === "end", s).at !== "end")!;
      const yard = yardOf(until(when, seed));
      keepBetween(yard);
      const back = waitingNight()!;
      expect([back.between, back.yard]).toEqual([true, yard]);
      expect(nightWords(back)).toMatch(words);
    }
  });

  it("begins as a run whose seed is when it was opened", () => {
    expect(wayIn({ level: WINDING_ID, go: 123456789, streak: 0 })).toEqual(newWay(123456789 & 0x7fffffff));
  });

  it("drops a run that could not have been", () => {
    const yard = yardOf(until((w) => w.at === "stop" && w.held === 2));
    keepBetween(yard);
    const o = JSON.parse(nightText()!);
    const bent = (more: object, way: object = {}) => readNight(JSON.stringify({ ...o, yard: { ...o.yard, ...more, way: { ...o.yard.way, ...way } } }));
    expect(bent({})).not.toBeNull();
    for (const more of [{ streak: 1 }, { streak: undefined }, { level: 0 }, { level: -2 }, { level: 500, bales: 3 }]) expect(bent(more), JSON.stringify(more)).toBeNull();
    for (const way of [{ seed: 1 }, { seed: "x" }, { log: [] }, { log: 4 }, { log: o.yard.way.log.slice(1) }]) expect(bent({}, way), JSON.stringify(way)).toBeNull();
    expect(readNight(JSON.stringify({ ...o, yard: { ...o.yard, way: undefined } }))).toBeNull();
    // With something to pick, it is not in a yard. And a run that is over is over.
    const g = newGame(yardFor(yard), 1);
    keepNight(yard, { g, hard: false, loadout: [...g.level.given!], met: [] });
    expect(waitingNight()).toBeNull();
    keepBetween(yardOf(until((w) => w.at === "end")));
    expect(waitingNight()).toBeNull();
  });
});

describe("the winding road and the save", () => {
  const none = readSave({});
  const at = (held: number) => yardFor(yardOf(until((w) => w.at === "yard" && w.held === held)));

  it("keeps the run that went furthest, and the better score of two that went as far", () => {
    const [first, third] = [at(0), at(2)];
    const one = afterNight(none, first, out({ score: 1200 }), 0, 0);
    expect(one.way).toEqual({ steps: 1, score: 1200 });
    const three = afterNight(one, third, out({ score: 300 }), 2, 0);
    expect(three.way).toEqual({ steps: third.way!.path.length, score: 2300 });
    // The yard that is lost is not passed, though what was seen off in it counts.
    expect(afterNight(none, third, out({ won: false, score: 200 }), 2, 0).way).toEqual({ steps: third.way!.path.length - 1, score: 2200 });
    expect(afterNight(three, first, out({ score: 9000 }), 0, 0)).toEqual(three);
    expect([three.stars, three.draft]).toEqual([{}, { score: 0, yards: 0 }]);
  });

  it("reads an old save, or a bent one, as having none", () => {
    for (const way of [undefined, null, 4, "x", [], { score: "a" }, { score: -2, steps: NaN }]) expect(readSave({ way } as object).way).toEqual({ steps: 0, score: 0 });
    expect(readSave({ way: { score: 9420.7, steps: 99 } }).way).toEqual({ score: 9420, steps: WAY_STEPS });
    expect(readSave({ stars: { 1: 3 }, draft: { score: 5, yards: 1 } })).toMatchObject({ stars: { 1: 3 }, draft: { score: 5, yards: 1 }, way: { steps: 0, score: 0 } });
  });

  it("goes along in a code", async () => {
    const save = readSave({ stars: { 1: 2 }, way: { score: 8800, steps: 6 } });
    expect(await readCode(await codeOf(save), none)).toMatchObject({ way: { score: 8800, steps: 6 } });
    expect(compare(save, none).find((l) => l.what === "Steps along the winding road")).toMatchObject({ here: 6, there: 0, of: WAY_STEPS });
  });
});
