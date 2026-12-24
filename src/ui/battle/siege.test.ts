import { describe, expect, it, vi } from "vitest";
import { act, birdAt, levelById, newGame, settle, type FlockId, type Game } from "../../game";
import { bubbleAt, sends, stillThere } from "../../render/hud/focus";
import { CELL, inRect, makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { groundNotes } from "./words";

const FLOCK: FlockId[] = ["goldie", "henrietta", "tom"];
/** Dens in the first, third and fourth lanes. */
function sitDown(w = 844, h = 390) {
  const g: Game = newGame(levelById(111), 1);
  const layout = makeLayout(w, h, FLOCK.length);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: false, gold: false }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause: vi.fn(), onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const square = (row: number, col: number) => ({ x: layout.fx + (col + 0.5) * CELL, y: layout.fy + (row + 0.5) * CELL });
  const tap = (p: { x: number; y: number }) => {
    hand.down(touch, p);
    hand.up(touch, p);
  };
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  const button = (n: number) => {
    const b = bubbleAt(layout, yard.ui.focus!).buttons[n - 1];
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  };
  return { yard, g, layout, square, tap, key, button };
}

describe("sending a chicken at a den", () => {
  it("is a button beside the promotions, and calling her home is one on the square she left", () => {
    const { yard, g, square, tap, button } = sitDown();
    settle(g, "henrietta", 2, 3);
    tap(square(2, 3));
    expect([bubbleAt(yard.layout, yard.ui.focus!).buttons.length, [1, 2, 3].map((n) => sends(yard.ui.focus!, n))]).toEqual([3, [false, false, true]]);
    tap(button(3));
    expect([g.siege!.out.length, yard.ui.focus, birdAt(g, 2, 3)]).toEqual([1, null, undefined]);
    tap(square(2, 3));
    expect(yard.ui.focus).toMatchObject({ kind: "bird", row: 2, col: 3, sally: { only: true } });
    expect(stillThere(g, yard.ui.focus!)).toBe(true);
    tap(button(1));
    expect(g.siege!.out[0].doing).toBe("home");
  });

  it("is all there is in the bubble of one who has been promoted, and is not there at all in a lane with no den", () => {
    const { yard, g, square, tap } = sitDown();
    settle(g, "henrietta", 2, 3).rank = 1;
    birdAt(g, 2, 3)!.power = 500;
    settle(g, "henrietta", 1, 3);
    tap(square(2, 3));
    expect(yard.ui.focus).toMatchObject({ sally: { only: true } });
    yard.ui.focus = null;
    tap(square(1, 3));
    expect(yard.ui.focus).toEqual({ kind: "bird", row: 1, col: 3 });
    expect(bubbleAt(yard.layout, yard.ui.focus!).buttons.length).toBe(2);
  });

  it("is the R key too, which says why when she cannot go", () => {
    const { yard, g, square, key } = sitDown();
    const b = settle(g, "tom", 2, 3);
    key("r");
    expect(yard.note.text).toMatch(/Point at a chicken/);
    yard.ui.pointer = square(2, 3);
    b.hp = 10;
    key("r");
    expect([yard.note.text, g.siege!.out.length]).toEqual(["Tom is out of breath. Let him rest first.", 0]);
    b.hp = b.maxHp;
    key("r");
    expect(g.siege!.out.length).toBe(1);
    key("r");
    expect(g.siege!.out[0].doing).toBe("home");
  });

  it("keeps the bubble on the stage and off the square, with room for a finger on every button", () => {
    for (const [w, h] of [[844, 390], [667, 375], [1366, 768]]) {
      const l = makeLayout(w, h, 6);
      for (let row = 0; row < 5; row++) for (let col = 0; col < 9; col++) for (const only of [true, false]) {
        const { box, buttons } = bubbleAt(l, { kind: "bird", row, col, sally: { id: 1, only } });
        expect([box.x >= 0, box.y >= 0, box.x + box.w <= l.sw, box.y + box.h <= l.sh]).toEqual([true, true, true, true]);
        expect(inRect(box, l.fx + (col + 0.5) * CELL, l.fy + (row + 0.5) * CELL)).toBe(false);
        for (const b of buttons) expect(b.h * l.u).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("is explained on the sheet before the night, with the builders only where there are some", () => {
    const said = [110, 111].map((id) => groundNotes(levelById(id)).join(" "));
    expect(said.map((s) => [/Tap a chicken in a lane with one/.test(s), /Builders/.test(s)])).toEqual([[true, false], [true, true]]);
  });

  it("does nothing on a night without dens", () => {
    const g = newGame(levelById(104), 1);
    const b = settle(g, "henrietta", 2, 3);
    expect(act(g, { k: "sally", id: b.id })).toBe(false);
  });
});
