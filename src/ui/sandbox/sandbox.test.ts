import { describe, expect, it } from "vitest";
import { FLOCK_ORDER, HZ, LEVELS, PLENTY, SAND_YARDS, TOOL_ORDER, act, layOut, newGame, sandboxLevel, standTools, toolsOut } from "../../game";
import { put, raider, ticks } from "../../game/testkit";
import { CARD_KEYS } from "../../render/hud/card";
import { sandLayout } from "../../render/hud/sand";
import { makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "../battle/hand";
import { hintFor } from "../battle/words";
import { asItStands, readSetup } from "./setup";

function sitDown(w = 844, h = 340) {
  const g = newGame(sandboxLevel(LEVELS[0]), 1);
  const layout = sandLayout(makeLayout(w, h, FLOCK_ORDER.length), FLOCK_ORDER.length);
  const ui = { flock: FLOCK_ORDER, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const lesson = { from: -1, learnt: false, gold: false };
  const yard: LiveYard = { g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false, note: { text: "", until: 0 }, lesson, peek: null, stood: [], redraw() {} };
  const hand = handFor(yard, { showPause() {}, onFast() {}, showLook() {} });
  return { yard, g, hint: () => hintFor(g, yard.ui, lesson, layout), key: (k: string) => hand.key({ key: k, preventDefault() {} } as KeyboardEvent) };
}

describe("The tray in the sandbox", () => {
  it("has room for the whole flock, on a phone and on a desk, with nothing over anything else", () => {
    // What is left of each screen above the strip.
    for (const n of [12, 16, FLOCK_ORDER.length, 19]) for (const [w, h] of [[844, 340], [667, 325], [1280, 750], [1024, 718]]) {
      const l = sandLayout(makeLayout(w, h, n), n);
      const across = [l.corn, ...l.cards, l.shoo, l.speed, l.pause];
      across.forEach((r, i) => i && expect(r.x, `${w}: ${i}`).toBeGreaterThanOrEqual(across[i - 1].x + across[i - 1].w));
      expect(l.pause.x + l.pause.w).toBeLessThanOrEqual(l.sw);
      if (w >= 844) expect(l.cards[0].w * l.u).toBeGreaterThan(n > 16 ? 36 : n > 12 ? 39 : 44);
    }
  });

  it("has a key for every one of them", () => {
    const { yard, key } = sitDown();
    expect(CARD_KEYS.length).toBeGreaterThanOrEqual(FLOCK_ORDER.length);
    FLOCK_ORDER.forEach((kind, i) => {
      key(CARD_KEYS[i]);
      expect(yard.ui.selected).toBe(kind);
    });
  });

  it("sends the picked wave at the press of the space bar", () => {
    const { g, key } = sitDown();
    act(g, { k: "wave", n: 4 });
    key(" ");
    ticks(g, 2);
    expect(g).toMatchObject({ wave: 4, corn: PLENTY });
  });
});

describe("What the sandbox says", () => {
  it("is who got in and down which lane, and then how the wave went", () => {
    const { g, hint } = sitDown();
    expect(hint()).toMatch(/until you send them/);
    act(g, { k: "wave", n: 1 });
    act(g, { k: "early" });
    ticks(g, 2);
    g.raiders = [];
    g.queue = [];
    g.bales[4].state = "gone";
    raider(g, "reynard", 4, -0.9, { shift: 9999 });
    ticks(g, 10 * HZ, () => !!g.sand!.last);
    expect(hint()).toBe("Reynard got in down the bottom lane.");
    ticks(g, 2);
    expect(hint()).toBe("Wave 1 is over. Got in: 1 down the bottom lane.");
  });
});

describe("How the sandbox was left", () => {
  it("is there again the next time", () => {
    const g = newGame(sandboxLevel(LEVELS[8]), 1);
    put(g, "duke", 0, 3);
    act(g, { k: "promote", row: 0, col: 3, rank: 2 });
    act(g, { k: "wave", n: 11 });
    const back = readSetup(JSON.stringify(asItStands({ from: 9, pick: 1, bare: true, flock: [], tools: [] }, g)));
    expect(back).toEqual({ from: 9, pick: 11, bare: true, flock: [{ kind: "duke", row: 0, col: 3, rank: 2 }], tools: [] });
  });

  it("has the tools standing where they stood, and all of them to hand on a tray of their own", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    for (const [i, tool] of [...TOOL_ORDER, "fence", "fence"].entries()) expect(act(g, { k: "tool", tool: tool as "fence", row: 2, col: i })).toBe(true);
    act(g, { k: "turn", row: 2, col: 0 });
    const back = newGame(sandboxLevel(LEVELS[4]), 1);
    standTools(back, readSetup(JSON.stringify(asItStands({ from: 5, pick: 1, bare: true, flock: [], tools: [] }, g))).tools);
    expect(toolsOut(back)).toEqual(toolsOut(g));
    act(back, { k: "clear", all: true });
    expect(toolsOut(back)).toEqual([]);
    const l = sandLayout(makeLayout(844, 340, 12), TOOL_ORDER.length, true);
    expect([l.cards.length, l.tools!.length]).toEqual([0, 3]);
    expect(l.shoo.x).toBeGreaterThan(l.tools![2].x + l.tools![2].w);
  });

  it("is as it was the first time where what was kept makes no sense", () => {
    const first = { from: SAND_YARDS[0].id, pick: 1, bare: false, flock: [], tools: [] };
    for (const text of [null, "", "null", "{", "[]", '{"from":101,"pick":"x","flock":7}', '{"flock":[null,{"kind":"fox","row":0,"col":0,"rank":0}]}']) expect(readSetup(text)).toEqual(first);
    const g = newGame(sandboxLevel(LEVELS[0]), 1);
    layOut(g, [{ kind: "tom", row: 99, col: -4, rank: 0 }, { kind: "tom", row: 0, col: 0, rank: 0 }]);
    expect(g.birds.length).toBe(1);
  });
});
