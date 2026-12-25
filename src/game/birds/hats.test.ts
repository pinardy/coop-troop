import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HATS, hatOn, hatsWon, readWorn, type Deeds, type HatId } from "..";
import { setHats, setTheirHats, wornBy } from "../../render/figures/hats";

const none: Deeds = {
  stars: 0, feats: 0, hard: 0, roadStars: 0, roadFeats: 0, roadHard: 0, nights: 10, eggs: 0, eggYards: 5, den: 0, denYards: 6, waves: 0, days: 0, together: 0, second: 0, nightsAgain: 30, dates: 0,
};
const all: Deeds = { ...none, stars: 36, feats: 12, hard: 12, roadStars: 30, roadFeats: 10, roadHard: 10, eggs: 5, den: 6, waves: 20, days: 5, together: 1, second: 30, dates: 4 };

describe("winning hats", () => {
  it("starts with the straw one, and ends with them all", () => {
    expect(hatsWon(none)).toEqual(["straw"]);
    expect(hatsWon(all)).toEqual(HATS.map((h) => h.id));
    expect(new Set(HATS.map((h) => h.id)).size).toBe(HATS.length);
  });

  it("gives each for its own goal, and not a step before", () => {
    const at: [HatId, Partial<Deeds>, Partial<Deeds>][] = [
      ["cap", { stars: 9 }, { stars: 10 }], ["bobble", {}, { together: 1 }], ["daisies", { feats: 2 }, { feats: 3 }], ["nightcap", {}, { hard: 1 }],
      ["party", { days: 4 }, { days: 5 }], ["nest", { eggs: 4 }, { eggs: 5 }], ["ears", { den: 5 }, { den: 6 }], ["wizard", { waves: 19 }, { waves: 20 }],
      ["topper", { roadStars: 29 }, { roadStars: 30 }], ["crown", { roadFeats: 9 }, { roadFeats: 10 }], ["bucket", { roadHard: 9 }, { roadHard: 10 }],
      ["acorn", { second: 9 }, { second: 10 }],
      ["pumpkin", { dates: 3 }, { dates: 4 }],
    ];
    // Whoever has held the whole second year has held ten of it on the way.
    expect(hatsWon({ ...none, second: 29 })).toEqual(["straw", "acorn"]);
    expect(hatsWon({ ...none, second: 30 })).toEqual(["straw", "acorn", "sapling"]);
    expect(at.length).toBe(HATS.length - 2);
    for (const [id, short, enough] of at) {
      expect(hatsWon({ ...none, ...short }), id).toEqual(["straw"]);
      expect(hatsWon({ ...none, ...enough }), id).toEqual(["straw", id]);
    }
  });
});

describe("wearing them", () => {
  it("has Goldie in her straw until it is taken off", () => {
    expect(hatOn({}, "goldie")).toBe("straw");
    expect(hatOn({ goldie: "none" }, "goldie")).toBeNull();
    expect(hatOn({}, "tom")).toBeNull();
    expect(hatOn({ tom: "crown" }, "tom")).toBe("crown");
  });

  it("drops what is not a hat, not a bird or not won", () => {
    expect(readWorn({ goldie: "none", tom: "crown", pip: "fez", fox: "cap", duke: 3 }, FLOCK_ORDER)).toEqual({ goldie: "none", tom: "crown" });
    expect(readWorn({ goldie: "none", tom: "crown", duke: "cap" }, FLOCK_ORDER, ["straw", "cap"])).toEqual({ goldie: "none", duke: "cap" });
    for (const junk of [null, undefined, 4, "crown", [], { __proto__: { tom: "crown" } }]) expect(readWorn(junk, FLOCK_ORDER)).toEqual({});
  });

  it("keeps the two players' hats apart", () => {
    setHats({ henrietta: "cap" });
    setTheirHats({ goldie: "none", henrietta: "crown" });
    expect([wornBy("henrietta"), wornBy("henrietta", true), wornBy("goldie"), wornBy("goldie", true)]).toEqual(["cap", "crown", "straw", null]);
    setHats({});
    setTheirHats({});
  });
});

it("changes nothing about a night: no rule knows there are hats", () => {
  const dir = new URL("..", import.meta.url).pathname;
  const rules = readdirSync(dir, { encoding: "utf8", recursive: true }).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  expect(rules.filter((f) => /["']\.[^"']*\/hats["']|\bwornBy\b/.test(readFileSync(dir + f, "utf8")))).toEqual(["index.ts"]);
});
