import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, LEVELS, RAIDER_ORDER, dailyLevel, newGame, pairLevel, type FlockId, type Level } from "../../game";
import { BriefHereCtx } from "./briefHere";
import { Brief } from "./Sheets";

const SIX = FLOCK_ORDER.slice(0, 6), OTHER = FLOCK_ORDER.slice(6, 12);

/** The sheet as it first comes up, in letters. */
function sheet(level: Level, { flock = FLOCK_ORDER, most = 6, pair, met = RAIDER_ORDER }: { flock?: readonly FlockId[]; most?: number; pair?: object; met?: typeof RAIDER_ORDER } = {}) {
  const choosing = !level.given && flock.length > most;
  const props = {
    about: { level, hard: false, kept: 0, pair }, game: newGame(level, 1), before: { best: 0, featDone: false, prize: null }, flock, loadout: level.given ?? SIX.slice(0, most), most, choosing,
    upgraded: false, setOut: false, other: { cards: [], tools: [], ready: false, trick: null }, ready: false,
  } as unknown as Parameters<typeof Brief>[0];
  return renderToStaticMarkup(createElement(BriefHereCtx.Provider, { value: { met, lineups: [], heldWith: { [level.id]: OTHER } } }, createElement(Brief, props)));
}

describe("The sheet before a night", () => {
  it("has line-ups wherever there are cards to pick, and nowhere else", () => {
    expect(sheet(LEVELS[8])).toContain("Line-ups: none kept, and the one this night was last held with");
    // Everybody comes, the cards are dealt, or there are two playing.
    expect(sheet(LEVELS[2], { flock: SIX.slice(0, 4) })).not.toContain("Line-ups");
    expect(sheet(dailyLevel("2026-12-24"))).not.toContain("Line-ups");
    expect(sheet(pairLevel(LEVELS[8]), { most: 4, pair: { me: 0, pal: "Pal" } })).not.toContain("Line-ups");
  });

  it("can be asked about whoever is coming, with two playing and with cards that are dealt as well", () => {
    const quills = "Ziggy&#x27;s quills go straight through it.";
    for (const html of [sheet(LEVELS[8]), sheet(pairLevel(LEVELS[8]), { most: 4, pair: { me: 0, pal: "Pal" } }), sheet({ ...LEVELS[8], given: ["goldie", "ziggy"] })]) {
      expect(html).toMatch(/<button class="ask" aria-pressed="false" aria-label="Bucket fox"/);
      expect(html).toContain(quills);
    }
    // Nobody is told of a chicken they have not got, or of a raider they have not met.
    expect(sheet(LEVELS[8], { flock: OTHER.filter((k) => k !== "ziggy") })).not.toContain(quills);
    const unmet = sheet(LEVELS[8], { met: ["fox"] });
    expect(unmet).not.toContain("break the bucket");
    expect(unmet).toContain("You have yet to meet.");
  });
});
