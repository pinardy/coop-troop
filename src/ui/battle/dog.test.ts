import { describe, expect, it, vi } from "vitest";
import { DOG, LEVELS, makeRaider, newGame, type FlockId, type RaiderId } from "../../game";
import { CELL, makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { hintFor } from "./words";

const FLOCK: FlockId[] = ["goldie", "henrietta", "tom"];

function sitDown() {
  const g = newGame(LEVELS[4], 1);
  const layout = makeLayout(844, 390, FLOCK.length);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: true, gold: false, dog: { from: -1, learnt: false } }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause: vi.fn(), onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  /** A place on the stage, in squares from the corner of the grass. */
  const at = (x: number, y: number) => ({ x: layout.fx + x * CELL, y: layout.fy + y * CELL });
  const home = () => at(DOG.home, g.dog!.row + 0.6);
  const tap = (p: { x: number; y: number }) => {
    hand.down(touch, p);
    hand.up(touch, p);
  };
  const drag = (to: { x: number; y: number }) => {
    hand.down(touch, home());
    hand.move(touch, to);
    hand.up(touch, to);
  };
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  const come = (row: number, x = 3, kind: RaiderId = "fox") => {
    const r = makeRaider(g, kind, row, x);
    g.raiders.push(r);
    return r;
  };
  return { yard, g, at, home, tap, drag, key, come };
}

describe("Fern in the hand", () => {
  it("is sent with a tap and a tap anywhere in a lane, in front of the henhouse too", () => {
    for (const x of [7.5, 3, -0.8]) {
      const { yard, g, at, home, tap, come } = sitDown();
      come(1);
      tap(home());
      expect(yard.ui.dogging).toBe(true);
      tap(at(x, 1.5));
      expect(yard.ui.dogging).toBe(false);
      expect(g.dog).toMatchObject({ row: 1, doing: "out" });
    }
  });

  it("can be dragged to a lane, and is let go of at home or off the grass with nothing done", () => {
    const { yard, g, at, drag, come } = sitDown();
    come(4);
    for (const to of [at(DOG.home, 2.2), at(3, -1)]) {
      drag(to);
      expect([yard.ui.dogging, yard.ui.dragging, g.dog!.doing]).toEqual([false, false, "home"]);
    }
    drag(at(4, 4.5));
    expect(g.dog).toMatchObject({ row: 4, doing: "out" });
  });

  it("goes with D as well, and is put back by a second, by a tap on her, by Escape and by whatever is picked up next", () => {
    const { yard, home, tap, key } = sitDown();
    yard.g.corn = 500;
    for (const back of [() => key("d"), () => tap(home()), () => key("escape"), () => key("1")]) {
      key("d");
      expect(yard.ui.dogging).toBe(true);
      back();
      expect(yard.ui.dogging).toBe(false);
    }
    expect(yard.ui.selected).toBe("goldie");
  });

  it("stays in hand when there is nobody in the lane for her, and says why she cannot go", () => {
    const { yard, g, at, home, tap, key, come } = sitDown();
    come(0, 3, "reynard");
    tap(home());
    tap(at(5, 3.5));
    expect(yard.note.text).toMatch(/Nobody on foot is near enough/);
    tap(at(5, 0.5));
    expect(yard.note.text).toMatch(/Reynard takes no notice/);
    expect(yard.ui.dogging).toBe(true);
    key("escape");
    g.dog!.rest = 90;
    tap(home());
    expect([yard.ui.dogging, yard.note.text]).toEqual([false, "Fern is getting her breath back: 2 seconds."]);
  });

  it("leaves corn, a card in hand and a bale to be bought where she sits to be got at", () => {
    const { yard, g, at, home, tap, key, come } = sitDown();
    g.corn = 500;
    come(1);
    g.drops.push({ id: 900, x: 3.5, y: 1.5, vx: 0, vy: 0, restY: 1.5, landed: true, life: 600, value: 25 });
    tap(home());
    tap(at(3.5, 1.5));
    expect([g.corn, g.dog!.doing]).toEqual([525, "out"]);
    Object.assign(g.dog!, { doing: "home", x: DOG.home, row: 2, at: 2 });
    key("1");
    tap(home());
    expect([yard.ui.selected, !!yard.ui.dogging]).toEqual(["goldie", false]);
    key("escape");
    g.bales[2] = { state: "gone", x: 0 };
    tap(home());
    expect([yard.ui.dogging, yard.ui.focus]).toEqual([true, null]);
    tap(home());
    expect([yard.ui.dogging, yard.ui.focus]).toEqual([false, { kind: "bale", row: 2 }]);
    yard.ui.focus = null;
    g.dog!.rest = 500;
    tap(home());
    expect(yard.ui.focus).toEqual({ kind: "bale", row: 2 });
  });

  it("is explained when there is first somebody close, until she has been sent", () => {
    const { yard, g, at, home, tap, come } = sitDown();
    const hint = () => hintFor(g, yard.ui, yard.lesson, yard.layout);
    const r = come(1, 7);
    expect(hint()).toBe("");
    r.x = 3;
    expect(hint()).toMatch(/Fern can help/);
    tap(home());
    expect(hint()).toMatch(/Tap a lane/);
    tap(at(3, 1.5));
    Object.assign(g.dog!, { doing: "home" });
    expect(hint()).toBe("");
    // Nor for ever, if nobody takes it up.
    yard.lesson.dog = { from: 0, learnt: false };
    g.tick = 60 * 60;
    expect(hint()).toBe("");
  });
});
