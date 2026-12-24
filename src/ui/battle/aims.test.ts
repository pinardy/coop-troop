import { describe, expect, it, vi } from "vitest";
import { LAMP, SPECIALS, act, newGame, oilPrice, type Baskets, type ChickLine, type FlockId, type Game, type Lamp } from "../../game";
import { CELL, makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { aimKey, aimTap } from "./aims";

const night = (kind: string) => newGame({ ...SPECIALS.find((l) => l.aim?.kind === kind)!, lull: 9999, sky: 0 }, 1);
const l = makeLayout(844, 390, 6);
const at = (row: number, x: number): [number, number] => [l.fx + x * CELL, l.fy + (row + 0.6) * CELL];
const tap = (g: Game, row: number, x: number, held = false) => aimTap(g, l, ...at(row, x), held);

describe("the signpost", () => {
  it("goes to whichever lane is tapped at the hedge end, and nowhere for a tap on the grass", () => {
    const g = night("chicks");
    expect(tap(g, 4, 9.4)).toEqual({ act: { k: "post", row: 4 } });
    expect(tap(g, 4, 6)).toBeNull();
    expect(tap(g, (g.aim as ChickLine).post, 9.4)).toBeNull();
  });

  it("leaves the last square to a card in the hand", () => {
    const g = night("chicks");
    expect(tap(g, 4, 8.8)).toEqual({ act: { k: "post", row: 4 } });
    expect(tap(g, 4, 8.8, true)).toBeNull();
  });

  it("is turned by the arrows, and stops at the last lane", () => {
    const g = night("chicks");
    (g.aim as ChickLine).post = 0;
    expect(aimKey(g, "arrowup")).toBeNull();
    expect(aimKey(g, "arrowdown")).toEqual({ act: { k: "post", row: 1 } });
  });
});

describe("the lantern", () => {
  it("is filled by a tap or by O, and says why when it cannot be", () => {
    const g = night("lantern");
    const a = g.aim as Lamp;
    expect(aimKey(g, "o")).toHaveProperty("say");
    a.oil = 30;
    expect(tap(g, LAMP.row, LAMP.col + 0.5)).toEqual({ act: { k: "oil" } });
    expect(aimKey(g, "o")).toEqual({ act: { k: "oil" } });
    g.corn = 0;
    expect(tap(g, LAMP.row, LAMP.col + 0.5)).toEqual({ say: `A can of oil costs ${oilPrice(a)} corn.` });
    expect(tap(g, LAMP.row, LAMP.col + 1.5)).toBeNull();
  });
});

describe("the basket", () => {
  it("is fetched by a tap near it or by O, once nobody has hold of it", () => {
    const g = night("basket");
    const a = g.aim as Baskets;
    a.at = { row: 2, x: 5.5, held: true, lain: 0 };
    expect([tap(g, 2, 5.5), aimKey(g, "o")]).toEqual([null, null]);
    a.at.held = false;
    expect(tap(g, 2, 5.7)).toEqual({ act: { k: "basket" } });
    expect(aimKey(g, "o")).toEqual({ act: { k: "basket" } });
    expect(tap(g, 2, 7)).toBeNull();
  });
});

it("means nothing on any other night", () => {
  const g = newGame(SPECIALS[1], 1);
  expect(tap(g, 2, 9.4)).toBeNull();
  for (const key of ["arrowup", "arrowdown", "o"]) expect(aimKey(g, key)).toBeNull();
});

it("is done by the player's hand, with a card in it or without", () => {
  const g = night("basket");
  const flock: FlockId[] = ["goldie", "henrietta", "tom"];
  const layout = makeLayout(844, 390, 3);
  const ui = { flock, selected: "tom" as FlockId | null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: false, gold: false }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause: vi.fn(), onFast() {}, showLook() {} });
  const a = g.aim as Baskets;
  Object.assign(a, { come: 1, at: { row: 3, x: 4.5, held: false, lain: 0 } });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const p = { x: layout.fx + 4.5 * CELL, y: layout.fy + 3.6 * CELL };
  hand.down(touch, p);
  hand.up(touch, p);
  expect(a).toMatchObject({ at: null, home: 1 });
  expect(g.birds).toEqual([]);
  expect(act(g, { k: "basket" })).toBe(false);
});
