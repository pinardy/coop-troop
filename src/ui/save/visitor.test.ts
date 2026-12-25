import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FLOCK_ORDER, HZ, VISITORS, botStep, levelById, newGame, pickLoadout, sandboxLevel, step, visited, visitorKinds, type Game, type Level, type VisitorId,
} from "../../game";
import { groundNotes } from "../battle/words";
import { nearPost, visitorWords } from "../battle/visitorWords";
import { readSetup } from "../sandbox/setup";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night somebody has dropped by on, kept while she is about, and those kept from before anybody did.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const cards = (l: Level) => pickLoadout(FLOCK_ORDER, l);

function play(g: Game, ticks: number, until?: (g: Game) => boolean) {
  for (let i = 0; i < ticks && g.status === "playing" && !until?.(g); i++) {
    if (g.tick % 6 === 0) botStep(g, cards(g.level));
    step(g);
  }
}
const keep = (g: Game) => {
  keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: cards(g.level), met: [] });
  return nightText()!;
};
type Kept = { visitor?: unknown; g: { visitor?: Record<string, unknown> } };
const changed = (text: string, how: (o: Kept) => void) => {
  const o = JSON.parse(text) as Kept;
  how(o);
  return readNight(JSON.stringify(o));
};
/** Played until she is there, doing one thing or another. */
function about(id: number, who: VisitorId, at: string) {
  const g = newGame(visited(levelById(id), who), 7919);
  play(g, 900 * HZ, (g) => g.visitor!.at === at);
  expect(g.visitor!.at).toBe(at);
  return g;
}

describe("a night somebody drops by on, kept", () => {
  it("goes on with her where she was, and comes out the same", () => {
    for (const [id, who, at] of [[18, "cow", "in"], [12, "cow", "grazing"], [7, "cow", "home"], [8, "owl", "up"], [20, "owl", "away"]] as const) {
      const g = about(id, who, at);
      const back = readNight(keep(g))!;
      expect(back, `${id} ${at}`).not.toBeNull();
      expect(back.g.level.visitor).toBe(who);
      expect(whole(back.g)).toBe(whole(g));
      for (const x of [g, back.g]) play(x, 25 * HZ);
      expect(whole(back.g)).toBe(whole(g));
    }
  }, 60_000);

  it("opens as it did if it is from before there were any", () => {
    const g = newGame(levelById(12), 5);
    play(g, 20 * HZ);
    const text = keep(g);
    expect(text).not.toContain("visitor");
    expect(readNight(text)!.g.visitor).toBeUndefined();
  });

  it("is dropped if anything about her is not as it should be", () => {
    const cow = keep(about(12, "cow", "grazing"));
    const bad: [string, unknown][] = [["id", "owl"], ["at", "flying"], ["row", 7], ["row", 1.5], ["x", 40], ["x", null], ["way", 0], ["stay", -1], ["next", 2], ["calls", 9], ["seed", "a"], ["goes", 1]];
    for (const [k, v] of bad) expect(changed(cow, ({ g }) => (g.visitor![k] = v)), `${k} ${v}`).toBeNull();
    const owl = keep(about(8, "owl", "up"));
    for (const [k, v] of [["at", "grazing"], ["col", 1], ["row", 0], ["cd", -2], ["prey", 0.5], ["y", "up"]] as const) expect(changed(owl, ({ g }) => (g.visitor![k] = v)), `${k} ${v}`).toBeNull();
    expect(changed(cow, ({ g }) => delete g.visitor)).toBeNull();
    for (const v of ["owl", "goat", 3, undefined]) expect(changed(cow, (o) => (o.visitor = v)), String(v)).toBeNull();
  }, 60_000);
});

describe("what is said of her", () => {
  it("is on the sheet before the night, and no other", () => {
    expect(groundNotes(visited(levelById(12), "cow"))).toContain(VISITORS.cow.line);
    expect(groundNotes(visited(levelById(8), "owl"))).toContain(VISITORS.owl.line);
    expect(groundNotes(levelById(12)).join()).not.toContain("Gladys");
  });

  it("is which lane the cow is coming down, and which squares the owl wants", () => {
    const g = newGame(visited(levelById(12), "cow"), 5);
    Object.assign(g.visitor!, { at: "coming", row: 0 });
    expect(visitorWords(g, g.visitor!)).toBe("Gladys is coming down the top lane.");
    const o = newGame(visited(levelById(8), "owl"), 5);
    const { row, col } = o.visitor as { row: number; col: number };
    expect(visitorWords(o, o.visitor!)).toContain("wants that post");
    expect(nearPost(o, { row, col: col - 1 })).toContain("will not come");
    expect([nearPost(o, { row: row + 1, col: col - 1 }), nearPost(o, null), nearPost(g, { row, col })]).toEqual(["", "", ""]);
  });

  it("is kept for the sandbox, where it makes sense", () => {
    expect(readSetup(JSON.stringify({ from: 12, visitor: "cow" })).visitor).toBe("cow");
    expect(readSetup(JSON.stringify({ from: 12, visitor: "goat" })).visitor).toBeUndefined();
    expect(visitorKinds(sandboxLevel(levelById(7)))).toEqual(["cow", "owl"]);
  });
});
