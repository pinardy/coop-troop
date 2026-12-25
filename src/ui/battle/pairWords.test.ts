import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, LEVELS, PAIR_SPECIALS, RAIDER_ORDER, act, newGame, pairLevel, type Game } from "../../game";
import { put } from "../../game/testkit";
import { BriefHereCtx } from "./briefHere";
import { shareNotes, shareWords } from "./pairWords";
import { Brief } from "./Sheets";
import type { About } from "./words";
import { teamWords } from "./words";

const odd = (id: number) => pairLevel(PAIR_SPECIALS.find((l) => l.id === id)!);
const PAL = { me: 0, pal: "Sam" } as About["pair"];
const brief = (id: number, loadout = FLOCK_ORDER.slice(0, 4)) => {
  const level = odd(id);
  const props = {
    about: { level, hard: false, kept: 0, pair: PAL }, game: newGame(level, 1), before: { best: 0, featDone: false, prize: null }, flock: FLOCK_ORDER, loadout, most: 4, choosing: !level.belt,
    upgraded: false, setOut: false, other: { cards: [], tools: [], ready: false, trick: null }, ready: false,
  } as unknown as Parameters<typeof Brief>[0];
  return renderToStaticMarkup(createElement(BriefHereCtx.Provider, { value: { met: RAIDER_ORDER, lineups: [], heldWith: {} } }, createElement(Brief, props)));
};

describe("what two are told of a night off the road", () => {
  it("says who may do what, wherever there is something to do, and nothing of it anywhere else", () => {
    expect(PAIR_SPECIALS.filter((l) => shareNotes(pairLevel(l)).length).map((l) => l.id)).toEqual(PAIR_SPECIALS.filter((l) => ![102, 104].includes(l.id)).map((l) => l.id));
    expect(LEVELS.flatMap((l) => shareNotes(pairLevel(l)))).toEqual([]);
    expect(shareNotes(odd(110))[0]).toContain("Four can be out at once.");
    for (const { id } of PAIR_SPECIALS) expect(brief(id)).toContain("Off the main road, for two");
  });

  it("has no cards to pick on market day, and can be begun without any", () => {
    const html = brief(101, []);
    expect(html).not.toContain("Take four");
    expect(html).not.toContain("your own corn");
    expect(html).toContain("a belt each");
    expect(html).toContain("Sam is not ready");
    expect(html).not.toMatch(/disabled=""[^>]*>[^<]*<[^>]*>[^<]*(<[^>]*>)*Ready/);
    expect(brief(105)).toContain("Take four");
  });

  it("says afterwards who did what, from either end", () => {
    const g: Game = newGame({ ...odd(106), startCorn: 1000 }, 1);
    (g.aim as { oil: number }).oil = 20;
    put(g, "goldie", 0, 0);
    act(g, { k: "place", bird: "henrietta", row: 1, col: 1 }, 1);
    act(g, { k: "oil" }, 1);
    expect(shareWords({ me: 0, pal: "Sam" }, g)).toBe("Chickens called: you 1, Sam 1. Cans of oil: you 0, Sam 1.");
    expect(teamWords({ pair: { ...PAL!, me: 1, pal: "Jo" } }, g)).toBe("Chickens called: you 1, Jo 1. Cans of oil: you 1, Jo 0.");
    expect(shareWords({ me: 0, pal: "Sam" }, newGame(pairLevel(LEVELS[2]), 1))).toBe("");
  });
});
