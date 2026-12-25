import { describe, expect, it } from "vitest";
import { readNest } from "../../game";
import { extrasLabel, partsOf } from "./extras";

describe("extras before a night", () => {
  it("have only the parts the night takes, in one order", () => {
    expect(partsOf({})).toEqual([]);
    expect(partsOf({ handicaps: { on: [], open: ["fog"], best: 0 } }).map((p) => p.id)).toEqual(["handicaps"]);
    const all = partsOf({
      sky: { id: "wind", on: true }, caller: { on: true }, handicaps: { on: [], open: [], best: 0 }, trick: { on: null, open: [] },
      friend: { on: "fern", open: ["fern", "goose"] }, tools: [],
    });
    expect(all.map((p) => p.id)).toEqual(["tools", "friend", "trick", "handicaps", "weather", "pedlar"]);
    expect(partsOf({ caller: { on: false } })).toEqual([{ id: "pedlar", name: "Pedlar", word: "Turned away", on: false }]);
    expect(partsOf({ guest: { id: "owl", on: true }, caller: { on: true } }).map((p) => p.word)).toEqual(["Mr Pye calls", "Mrs Tidmarsh comes"]);
  });

  it("say what is on in each", () => {
    const parts = partsOf({
      tools: ["fence", "scarecrow"], trick: { on: "herd", open: ["fetch", "herd"] },
      handicaps: { on: ["fog", "goldie"], open: ["fog", "goldie"], best: 9 }, sky: { id: "moon", on: true },
    });
    expect(parts.map((p) => p.word)).toEqual(["Fence and scarecrow", "Herd", "✚ 4", "Clear moon"]);
    expect(parts.every((p) => p.on)).toBe(true);
    expect(extrasLabel(parts)).toBe("Extras: Tools, Fence and scarecrow; Fern's trick, Herd; Handicaps, worth 4; Weather, Clear moon");
  });

  it("name whoever comes along to help, and Fern is nothing out of the way", () => {
    const helper = (on: "fern" | "goose" | "cat") => partsOf({ friend: { on, open: ["fern", "goose", "cat"] } })[0];
    expect(helper("goose")).toEqual({ id: "friend", name: "Helper", word: "Mildred the goose", on: true });
    expect([helper("cat").word, helper("fern").on]).toEqual(["Tibbs the barn cat", false]);
  });

  it("have the chicks there are by name, and only those who go along", () => {
    const chick = (kind: string, name: number, along: boolean) => ({ kind, name, along, age: 1, traits: ["steady", "keen"] });
    const { chicks } = readNest({ chicks: [chick("henrietta", 0, true), chick("pip", 1, true), chick("duke", 2, false)] });
    expect(chicks).toHaveLength(3);
    expect(partsOf({ chicks })).toEqual([{ id: "chicks", name: "Chicks", word: "Button and Biscuit", on: true }]);
    expect(partsOf({ chicks: chicks.map((c) => ({ ...c, along: true })) })[0].word).toBe("3 of them");
    expect(partsOf({ chicks: chicks.slice(2) })[0]).toMatchObject({ word: "None", on: false });
  });

  it("say so when there is nothing on, with the best there has been in handicaps", () => {
    const parts = partsOf({ tools: [], trick: { on: null, open: ["fetch"] }, handicaps: { on: [], open: ["fog"], best: 5 }, sky: { id: "wind", on: false } });
    expect(parts.map((p) => p.word)).toEqual(["None", "None", "None, best 5", "None"]);
    expect(extrasLabel(parts)).toBe("Extras: none on");
  });
});
