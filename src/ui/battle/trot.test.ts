import { describe, expect, it } from "vitest";
import { LEVELS, birdAt, newGame, place, step, whyNotGo, type FlockId } from "../../game";
import { CELL, makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { hintFor } from "./words";

const FLOCK: FlockId[] = ["henrietta", "fidget"];

function sitDown() {
  const g = newGame(LEVELS[0], 1);
  g.corn = 500;
  place(g, "fidget", 2, 3);
  place(g, "henrietta", 1, 1);
  const layout = makeLayout(844, 390, FLOCK.length);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const lesson = { from: -1, learnt: false, gold: false };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false, note: { text: "", until: 0 }, lesson, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause() {}, onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const square = (row: number, col: number) => ({ x: layout.fx + (col + 0.5) * CELL, y: layout.fy + (row + 0.5) * CELL });
  const tap = (row: number, col: number) => {
    hand.down(touch, square(row, col));
    hand.up(touch, square(row, col));
  };
  const drag = (from: [number, number], to: [number, number]) => {
    hand.down(touch, square(...from));
    hand.move(touch, square(...to));
    hand.up(touch, square(...to));
  };
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  const bound = () => g.trots?.map((t) => [t.bird.row, t.bird.col]) ?? [];
  return { g, yard, hand, tap, drag, key, bound, hint: () => hintFor(g, yard.ui, lesson, layout) };
}

describe("Sending Fidget", () => {
  it("takes one tap on her and one on the grass", () => {
    const { yard, tap, bound, hint } = sitDown();
    tap(2, 3);
    expect(yard.ui.trotting).toBeTruthy();
    expect(yard.ui.focus).toBe(null);
    expect(hint()).toMatch(/empty square/);
    tap(4, 6);
    expect(bound()).toEqual([[4, 6]]);
    expect(yard.ui.trotting).toBe(null);
  });

  it("can be a drag, and one that ends off the grass or back where she stands does nothing", () => {
    const { g, yard, drag, bound } = sitDown();
    drag([2, 3], [-3, 3]);
    expect([bound(), yard.ui.trotting]).toEqual([[], null]);
    drag([2, 3], [0, 5]);
    expect(bound()).toEqual([[0, 5]]);
    expect(g.birds).toHaveLength(1);
  });

  it("leaves promoting to a second tap on her", () => {
    const { yard, tap } = sitDown();
    tap(2, 3);
    tap(2, 3);
    expect(yard.ui.trotting).toBe(null);
    expect(yard.ui.focus).toMatchObject({ kind: "bird", row: 2, col: 3 });
  });

  it("puts her down when somebody else is tapped, and is about them", () => {
    const { yard, tap, bound } = sitDown();
    tap(2, 3);
    tap(1, 1);
    expect(yard.ui.trotting).toBe(null);
    expect(yard.ui.focus).toMatchObject({ kind: "bird", row: 1, col: 1 });
    expect(bound()).toEqual([]);
  });

  it("says how long she has to rest, and a tap on her then is about promoting", () => {
    const { g, yard, tap } = sitDown();
    tap(2, 3);
    tap(2, 4);
    while (g.trots!.length) step(g);
    expect(whyNotGo(g, birdAt(g, 2, 4)!)).toBe("wait");
    tap(2, 4);
    expect(yard.ui.trotting).toBeFalsy();
    expect(yard.ui.focus).toMatchObject({ kind: "bird", row: 2, col: 4 });
    expect(yard.note.text).toMatch(/12 seconds/);
  });

  it("can all be done with the keys", () => {
    const { yard, key, bound } = sitDown();
    key("m");
    expect(yard.ui.trotting).toBeTruthy();
    key("Escape");
    expect(yard.ui.trotting).toBeFalsy();
    key("m");
    for (const k of ["ArrowRight", "ArrowRight", "ArrowUp", "Enter"]) key(k);
    expect(bound()).toEqual([[1, 5]]);
    key("m");
    expect(yard.ui.trotting).toBeFalsy();
  });
});
