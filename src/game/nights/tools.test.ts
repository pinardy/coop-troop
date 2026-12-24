import { describe, expect, it } from "vitest";
import {
  COLS, DEN_YARDS, EGG_YARDS, ENDLESS, FENCE_TURNS, HZ, LEVELS, RAIDER_ORDER, ROWS, SCARE, SPECIALS, SPRAY, STAND_YARDS, TOOLS, TOOL_EACH, TOOL_ORDER,
  act, atDifficulty, basketYard, birdAt, botStep, dailyLevel, draftYard, isBoss, longNight, newDraft, newGame, pickLoadout, sandboxLevel, step,
  takesTools, toolAt, toolPrice, toolsLeft, undoLeft, whyNotTool, versusLevel, type Game, type ToolId,
} from "../index";
import { playOut, put, raider, run, ticks, yard } from "../testkit";

/** A quiet yard that has tools. */
const quiet = (over: Parameters<typeof yard>[0] = {}) => yard({ id: 1, ...over });
const tool = (g: Game, kind: ToolId, row: number, col: number) => {
  expect(act(g, { k: "tool", tool: kind, row, col }), `${kind} ${row} ${col}: ${whyNotTool(g, kind, row, col)}`).toBe(true);
  return toolAt(g, row, col)!;
};
const muddy = (g: Game) => g.mud.map(([r, c]) => `${r}${c}`).sort().join(" ");

describe("where there are tools", () => {
  it("is the starred nights, the endless night and the sandbox, at any difficulty, and nowhere else", () => {
    for (const l of [...LEVELS, ...SPECIALS]) for (const d of ["easy", "normal", "hard"] as const) expect(takesTools(atDifficulty(l, d)), l.name).toBe(!l.belt);
    expect(takesTools(ENDLESS)).toBe(true);
    expect(takesTools(sandboxLevel(LEVELS[3]))).toBe(true);
    const none = [dailyLevel("2026-03-04"), ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS, basketYard(3), draftYard(newDraft(5)), longNight(2), versusLevel(0), { ...LEVELS[4], own: true }];
    for (const l of none) {
      const g = newGame(l, 1);
      expect(g.kit, l.name).toBeUndefined();
      g.corn = 9999;
      for (const kind of TOOL_ORDER) expect(act(g, { k: "tool", tool: kind, row: 2, col: 4 }), l.name).toBe(false);
      expect(act(g, { k: "turn", row: 2, col: 4 })).toBe(false);
    }
  });

  it("changes nothing on a night where nobody puts one down", () => {
    // The same night with the kit taken out of it, which is the engine as it was.
    const play = (kit: boolean) => {
      const g = newGame(LEVELS[8], 7919);
      if (!kit) delete g.kit;
      const cards = pickLoadout(["goldie", "henrietta", "tom", "puddles", "pip", "rusty", "dot"], g.level);
      playOut(g, () => botStep(g, cards, { promote: true }));
      return JSON.stringify({ ...g, kit: undefined });
    };
    expect(play(true)).toBe(play(false));
  });
});

describe("putting a tool down", () => {
  it("costs corn and takes a square, and there are so many of each and no more", () => {
    const g = quiet();
    const had = g.corn;
    tool(g, "fence", 2, 6);
    expect(g.corn).toBe(had - toolPrice(g, "fence"));
    expect(whyNotTool(g, "fence", 2, 6)).toBe("taken");
    expect(act(g, { k: "place", bird: "henrietta", row: 2, col: 6 })).toBe(false);
    for (let i = 1; i < TOOL_EACH; i++) tool(g, "fence", 3, i);
    expect(whyNotTool(g, "fence", 4, 4)).toBe("spent");
    expect(g.tally).toMatchObject({ placed: 0, lost: 0 });
    tool(g, "scarecrow", 0, 0);
    // Two kinds are the most there are to a night.
    expect(whyNotTool(g, "sprinkler", 1, 1)).toBe("spent");
    g.corn = 0;
    expect(whyNotTool(g, "scarecrow", 1, 1)).toBe("corn");
  });

  it("is not to be done on mud, water, the rail or off the grass, nor under a chicken", () => {
    const g = quiet({ terrain: { mud: [[1, 1]], pond: [3] } });
    put(g, "henrietta", 0, 0);
    expect([[1, 1], [3, 5], [0, 0], [0, COLS], [-1, 3], [0.5, 1]].map(([r, c]) => whyNotTool(g, "fence", r, c))).toEqual(["mud", "water", "taken", "off", "off", "off"]);
    expect(whyNotTool(quiet({ terrain: { barrow: 2 } }), "fence", 0, 2)).toBe("rail");
  });

  it("can be undone for all it cost, and sent home for half, less what has been eaten", () => {
    const g = quiet();
    const had = g.corn;
    tool(g, "scarecrow", 2, 3);
    expect(undoLeft(g)).toBeGreaterThan(0);
    expect(act(g, { k: "undo" })).toBe(true);
    expect([g.corn, g.kit!.out.length, toolsLeft(g, "scarecrow")]).toEqual([had, 0, TOOL_EACH]);
    const t = tool(g, "scarecrow", 2, 3);
    run(g, 4);
    expect(undoLeft(g)).toBe(0);
    t.hp /= 2;
    const before = g.corn;
    act(g, { k: "shoo", row: 2, col: 3 });
    expect(g.corn - before).toBe(Math.floor(toolPrice(g, "scarecrow") / 4 / 5) * 5);
    expect([g.kit!.out.length, toolsLeft(g, "scarecrow")]).toEqual([0, TOOL_EACH - 1]);
  });

  it("goes on in the endless night, with one more of each every ten waves", () => {
    const g = newGame(ENDLESS, 1);
    expect(toolsLeft(g, "fence")).toBe(TOOL_EACH);
    g.wave = 20;
    expect(toolsLeft(g, "fence")).toBe(TOOL_EACH + 2);
  });
});

describe("a fence", () => {
  it("turns raiders on foot into the lane its board points to, and falls down after so many", () => {
    const g = quiet();
    const t = tool(g, "fence", 2, 6);
    act(g, { k: "turn", row: 2, col: 6 });
    expect(t.way).toBe(-1);
    for (let i = 0; i < FENCE_TURNS; i++) {
      expect(toolAt(g, 2, 6)).toBeTruthy();
      const r = raider(g, i % 2 ? "bucket" : "fox", 2, 7);
      expect(run(g, 8, () => r.row !== 2)).toBe(true);
      expect(r.row).toBe(1);
      expect(r.x).toBeGreaterThan(6);
      g.raiders = [];
    }
    ticks(g, 1);
    expect(toolAt(g, 2, 6)).toBeUndefined();
  });

  it("never sends anybody off the grass, and has only one way to point at the edge", () => {
    const g = quiet();
    expect(tool(g, "fence", 0, 5).way).toBe(1);
    expect(tool(g, "fence", ROWS - 1, 5).way).toBe(-1);
    for (const row of [0, ROWS - 1]) expect(act(g, { k: "turn", row, col: 5 })).toBe(false);
  });

  it("starts out pointing at whichever lane has more throwers", () => {
    const g = quiet();
    put(g, "henrietta", 1, 0);
    expect(tool(g, "fence", 2, 6).way).toBe(-1);
    expect(tool(g, "fence", 3, 6).way).toBe(1);
  });

  it("fools nobody twice, so two that face each other hold nobody up for good", () => {
    const g = quiet({ hard: true });
    const [a, b] = [tool(g, "fence", 2, 6), tool(g, "fence", 1, 6)];
    a.way = -1;
    b.way = 1;
    const r = raider(g, "fox", 2, 7);
    expect(run(g, 60, () => !g.kit!.out.includes(b))).toBe(true);
    expect(r.row).toBe(1);
    run(g, 60);
    expect(g.status).toBe("lost");
  });

  it("is trodden down by a boss, who goes straight on, and is nothing to whatever is over or under it", () => {
    for (const kind of RAIDER_ORDER.filter(isBoss)) {
      const g = quiet();
      tool(g, "fence", 2, 6);
      const r = raider(g, kind, 2, 7);
      expect(run(g, 30, () => !toolAt(g, 2, 6)), kind).toBe(true);
      expect(r.turned, kind).toBeUndefined();
    }
    const g = quiet();
    tool(g, "fence", 2, 6);
    const over = raider(g, "hawk", 2, 7), below = raider(g, "mole", 2, 7);
    run(g, 6);
    expect([over.row, below.row]).toEqual([2, 2]);
    expect(toolAt(g, 2, 6)!.hp).toBe(TOOLS.fence.hp);
  });

  it("turns them on a night with a pond and on one where the paths cross, and they still end up somewhere", () => {
    for (const terrain of [{ pond: [2] }, { cross: [[1, 4], [3, 5]] as [number, number][] }]) {
      const g = quiet({ terrain });
      tool(g, "fence", 1, 6);
      const r = raider(g, "fox", 1, 7);
      expect(run(g, 90, () => r.x < 0 || !g.raiders.includes(r))).toBe(true);
      expect(Number.isInteger(r.row) && r.row >= 0 && r.row < ROWS).toBe(true);
    }
  });
});

describe("a sprinkler", () => {
  it("makes mud of the free squares in front of it, a square at a time, and it dries when the sprinkler goes", () => {
    const g = quiet({ terrain: { mud: [[2, 5]] } });
    const b = put(g, "henrietta", 2, 4);
    tool(g, "sprinkler", 2, 2);
    run(g, 0.5);
    expect(muddy(g)).toBe("25");
    run(g, 6);
    // Whoever stands there keeps her square dry, and is none the worse for it.
    expect(muddy(g)).toBe("23 25");
    expect(b.hp).toBe(b.maxHp);
    expect(birdAt(g, 2, 4)).toBe(b);
    act(g, { k: "shoo", row: 2, col: 2 });
    ticks(g, 1);
    // What was mud before is mud still.
    expect(muddy(g)).toBe("25");
    expect(g.kit!.dried).toBe(1);
  });

  it("stops at the hedge and leaves other lanes, tools and the rail alone", () => {
    const g = quiet({ terrain: { barrow: 5 } });
    tool(g, "sprinkler", 1, COLS - 2);
    tool(g, "fence", 3, 6);
    tool(g, "sprinkler", 3, 4);
    run(g, SPRAY * 2 + 1);
    expect(muddy(g)).toBe(["18", "37"].join(" "));
  });

  it("slows raiders to half their pace", () => {
    const walked = (wet: boolean) => {
      const g = quiet();
      if (wet) tool(g, "sprinkler", 2, 3);
      run(g, 5);
      const r = raider(g, "fox", 2, 6.9);
      run(g, 5);
      return 6.9 - r.x;
    };
    expect(walked(true)).toBeCloseTo(walked(false) / 2, 1);
  });
});

describe("a scarecrow", () => {
  it("brings hawks down before they are over it, in its own lane and the ones beside", () => {
    for (const [row, kept] of [[2, true], [1, true], [3, true], [4, false]] as const) {
      const g = quiet();
      put(g, "goldie", row, 5);
      tool(g, "scarecrow", 2, 4);
      const r = raider(g, "hawk", row, 9);
      expect(run(g, 40, () => !r.flying)).toBe(true);
      expect(r.x > 5.5, `lane ${row}`).toBe(kept);
      if (kept) expect(r.x).toBeCloseTo(4.5 + SCARE.reach, 0);
    }
  });

  it("sends magpies home without anything", () => {
    const g = quiet();
    tool(g, "scarecrow", 2, 3);
    const had = g.corn;
    const r = raider(g, "magpie", 2, 8);
    expect(run(g, 60, () => !g.raiders.includes(r))).toBe(true);
    expect([r.loot, g.corn]).toEqual([0, had]);
  });

  it("is eaten by a fox like anything else", () => {
    const g = quiet();
    tool(g, "scarecrow", 2, 3);
    const r = raider(g, "fox", 2, 4.5);
    expect(run(g, 3, () => r.eating)).toBe(true);
    expect(run(g, 30, () => !toolAt(g, 2, 3))).toBe(true);
    expect(run(g, 30, () => r.x < 3)).toBe(true);
  });
});

describe("a night with tools in it", () => {
  it("plays out the same from the same acts", () => {
    const play = () => {
      const g = newGame(LEVELS[8], 3);
      const cards = pickLoadout(["goldie", "henrietta", "tom", "puddles", "pip", "rusty"], g.level);
      for (let i = 0; i < 180 * HZ && g.status === "playing"; i++) {
        botStep(g, cards);
        if (i % 600 === 300) for (const kind of ["fence", "sprinkler"] as const) act(g, { k: "tool", tool: kind, row: (i / 300) % ROWS, col: 6 });
        step(g);
      }
      expect(g.kit!.used.fence).toBeGreaterThan(0);
      return JSON.stringify(g);
    };
    expect(play()).toBe(play());
  });
});
