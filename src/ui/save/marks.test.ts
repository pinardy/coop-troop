import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, botStep, newGame, pickLoadout, step, type Game } from "../../game";
import { forgetNight, keepNight, nightText, readNight, yardFor } from "./resume";
import { afterAny, readSave } from "./save";
import { codeOf, readCode } from "./savecode";
import type { Outcome } from "../battle/outcome";

beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const YARD = { level: 8, go: 1 };
const cards = pickLoadout(FLOCK_ORDER, yardFor(YARD));
const play = (g: Game, until: (g: Game) => boolean) => {
  while (g.status === "playing" && !until(g)) {
    botStep(g, cards);
    step(g);
  }
};
/** What was kept of a night left with a marked raider on the grass. */
function kept() {
  const g = newGame(yardFor(YARD), 7919);
  play(g, (g) => g.raiders.some((r) => r.mark));
  keepNight(YARD, { g, hard: false, loadout: cards, met: ["fox"] });
  return { g, o: JSON.parse(nightText()!) };
}

describe("a night with marked raiders", () => {
  it("is gone back to with them as they were", () => {
    const { g, o } = kept();
    const back = readNight(JSON.stringify(o))!.g;
    const end = g.tick + 120 * HZ;
    for (const x of [g, back]) play(x, () => x.tick >= end);
    const whole = ({ level: _, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });
    expect(whole(back)).toBe(whole(g));
  });

  it("is gone back to from before there were any, and goes on without", () => {
    const { o } = kept();
    delete o.g.marks;
    for (const s of [...o.g.plan.flatMap((w: { spawns: object[] }) => w.spawns), ...o.g.queue, ...o.g.raiders]) delete s.mark;
    const back = readNight(JSON.stringify(o))!.g;
    expect(back.marks).toEqual({ met: [], down: 0 });
    play(back, () => false);
    expect(back.marks).toEqual({ met: [], down: 0 });
  });

  it("is dropped if a mark makes no sense", () => {
    const spoilt = (how: (g: Game) => void) => {
      const { o } = kept();
      how(o.g);
      return readNight(JSON.stringify(o));
    };
    expect(spoilt(() => {})).not.toBeNull();
    expect(spoilt((g) => { g.raiders[0].mark = "purple" as never; })).toBeNull();
    expect(spoilt((g) => { g.plan[9].spawns[0].mark = 4 as never; })).toBeNull();
    expect(spoilt((g) => { g.marks!.met = ["purple" as never]; })).toBeNull();
    expect(spoilt((g) => { g.marks!.down = -1; })).toBeNull();
  });
});

describe("the marks that have been seen", () => {
  it("are kept, in order and once each, and go with the save's code", async () => {
    const old = readSave({ met: ["fox"] });
    expect(old.marks).toEqual([]);
    const save = readSave({ ...afterAny({ ...old, marks: ["rowdy"] }, { met: [], marks: ["quick", "rowdy"], loadout: [] } as unknown as Outcome), nonsense: 1 });
    expect(save.marks).toEqual(["quick", "rowdy"]);
    expect(readSave({ marks: ["purple", 3, "sneaky"] }).marks).toEqual(["sneaky"]);
    const back = await readCode(await codeOf(save), readSave({}));
    expect(back).toMatchObject({ marks: ["quick", "rowdy"] });
  });
});
