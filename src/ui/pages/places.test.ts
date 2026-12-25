import { describe, expect, it } from "vitest";
import { DAILY_ID, DRAFT_ID, ENDLESS, HARVEST, LEVELS, LONG_ID, ROAD, RUSH_ID, SPECIALS, SPRING, SUMMER, WINDING_ID, WINTER } from "../../game";
import { readSave, type Save } from "../save/save";
import { nextGoal } from "./goals";
import { groupsOf, isSecondFrom, offerOf, tabFor, tabOf } from "./places";

const TODAY = "2026-12-24";
const upTo = (n: number) => Object.fromEntries(ROAD.slice(0, n).map((l) => [l.id, 2]));
const save = (s: object = {}): Save => readSave({ taught: true, ...s });

describe("the title's big button", () => {
  it("is for the night that is waiting, before anything else", () => {
    for (const s of [readSave({}), save({ stars: upTo(5) }), save({ stars: upTo(20) })]) expect(offerOf(s, TODAY, true)).toEqual({ kind: "waiting" });
  });

  it("is the way in for somebody who has yet to hold a night, until they have been taught", () => {
    expect(offerOf(readSave({}), TODAY, false)).toEqual({ kind: "first" });
    expect(offerOf(readSave({ met: ["fox"] }), TODAY, false)).toEqual({ kind: "first" });
    expect(offerOf(save(), TODAY, false)).toMatchObject({ kind: "next", word: "Play", line: `Night 1: ${LEVELS[0].name}`, start: { level: 1 } });
  });

  it("is the next night on the road, and says so when that begins the winter, the harvest or the spring", () => {
    const at = (n: number) => offerOf(save({ stars: upTo(n) }), TODAY, false);
    expect(at(5)).toMatchObject({ word: "Carry on", start: { level: 6 } });
    expect(at(10)).toMatchObject({ word: "Winter is here", icon: "winter", start: { level: 11 } });
    expect(at(11)).toMatchObject({ word: "Carry on", start: { level: 12 } });
    expect(at(15)).toMatchObject({ word: "Harvest is here", icon: "harvest", start: { level: 16 } });
    expect(at(20)).toMatchObject({ word: "Spring is here", icon: "spring", start: { level: 21 } });
    expect(at(21)).toMatchObject({ word: "Carry on", start: { level: 22 } });
    expect(at(25)).toMatchObject({ word: "Summer is here", icon: "summer", start: { level: 26 } });
    expect(at(26)).toMatchObject({ word: "Carry on", start: { level: 27 } });
    // A night that was gone past is the next to hold.
    expect(offerOf(save({ stars: { 1: 3, 3: 3 } }), TODAY, false)).toMatchObject({ start: { level: 2 } });
  });

  it("is the best goal there is once every night has been held", () => {
    const s = save({ stars: upTo(30) });
    expect(offerOf(s, TODAY, false)).toMatchObject({ kind: "next", word: "Next", line: nextGoal(s, TODAY).line, start: nextGoal(s, TODAY).start });
  });
});

describe("the groups on the title", () => {
  it("leave the farmyard out for somebody who has done nothing yet, and never what there is to play", () => {
    expect(groupsOf(readSave({}))).toEqual(["play"]);
  });

  it("have it for anybody who has anything there, or has done anything at all", () => {
    const some = [{ taught: true }, { met: ["fox"] }, { stars: { 1: 1 } }, { together: { 1: 2 } }, { puzzles: [201] }, { hats: { goldie: "none" } }, { barn: { corn: 40, gift: 0, farm: {} } }];
    for (const s of some) expect(groupsOf(readSave(s)), JSON.stringify(s)).toEqual(["play", "farmyard"]);
  });
});

describe("the tab the Nights page opens on", () => {
  it("is where the next night is, and the ten once all of them are held", () => {
    expect([0, 9, 10, 14, 15, 19, 20, 24, 25, 29, 30].map((n) => tabFor(save({ stars: upTo(n) })))).toEqual(["ten", "ten", "winter", "winter", "harvest", "harvest", "spring", "spring", "summer", "summer", "ten"]);
  });

  it("is the one the yard just come away from is on, whatever has been held", () => {
    for (const s of [save(), save({ stars: upTo(12) }), save({ stars: upTo(20) })]) {
      expect(tabFor(s, 3)).toBe("ten");
      expect(tabFor(s, WINTER[1].id)).toBe("winter");
      expect(tabFor(s, HARVEST[3].id)).toBe("harvest");
      expect(tabFor(s, SPRING[2].id)).toBe("spring");
      expect(tabFor(s, SUMMER[4].id)).toBe("summer");
      for (const id of [...SPECIALS.map((l) => l.id), DAILY_ID, ENDLESS.id, LONG_ID, DRAFT_ID, WINDING_ID, RUSH_ID]) expect(tabFor(s, id), String(id)).toBe("special");
    }
  });

  it("goes on to what comes next after the last of ten, of winter, of the harvest and of the spring", () => {
    expect(tabFor(save({ stars: upTo(10) }), LEVELS.length)).toBe("winter");
    expect(tabFor(save({ stars: upTo(15) }), WINTER[WINTER.length - 1].id)).toBe("harvest");
    expect(tabFor(save({ stars: upTo(20) }), HARVEST[HARVEST.length - 1].id)).toBe("spring");
    expect(tabFor(save({ stars: upTo(25) }), SPRING[SPRING.length - 1].id)).toBe("summer");
    // And stays put if the last of ten was lost.
    expect(tabFor(save({ stars: upTo(9) }), LEVELS.length)).toBe("ten");
  });

  it("has every night of the road on a tab of its own chapter", () => {
    expect(ROAD.map((l) => tabOf(l.id))).toEqual([...LEVELS.map(() => "ten"), ...WINTER.map(() => "winter"), ...HARVEST.map(() => "harvest"), ...SPRING.map(() => "spring"), ...SUMMER.map(() => "summer")]);
  });
});

describe("the second year on the Nights page", () => {
  it("is on the tab of its season, and is what is shown to whoever has just come away from it", () => {
    expect([601, 610, 611, 616, 625, 630].map(tabOf)).toEqual(["ten", "ten", "winter", "harvest", "spring", "summer"]);
    expect([undefined, 1, 30, 101, 0, 601, 630].map(isSecondFrom)).toEqual([false, false, false, false, false, true, true]);
    // From the last of ten it stays where it was. It is only the first year that leads on.
    expect(tabFor(save({ stars: upTo(30) }), 610)).toBe("ten");
  });
});
