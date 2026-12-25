import { describe, expect, it, vi } from "vitest";
import { HELPER_HOME, LEVELS, bringFriend, makeRaider, newGame, type FlockId, type RaiderId } from "../../game";
import { CELL, makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { hintFor } from "./words";

const FLOCK: FlockId[] = ["goldie", "henrietta", "tom"];

function sitDown(id: "goose" | "cat") {
  const g = newGame(LEVELS[4], 1);
  bringFriend(g, id);
  const layout = makeLayout(844, 390, FLOCK.length);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false, note: { text: "", until: 0 },
    lesson: { from: -1, learnt: true, gold: false, dog: { from: -1, learnt: false }, friend: { from: -1, learnt: {} } }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause: vi.fn(), onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const at = (x: number, y: number) => ({ x: layout.fx + x * CELL, y: layout.fy + y * CELL });
  const home = () => at(HELPER_HOME, g.friend!.at + 0.6);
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
  const come = (row: number, x = 3, kind: RaiderId = "fox") => g.raiders.push(makeRaider(g, kind, row, x));
  const hint = () => hintFor(g, yard.ui, yard.lesson, yard.layout);
  return { yard, g, at, home, tap, drag, key, come, hint };
}

describe("Mildred in the hand", () => {
  it("is moved with two taps, a drag, or D and a tap, whether or not there is anybody about", () => {
    const { yard, g, at, home, tap, drag, key } = sitDown("goose");
    tap(home());
    expect(yard.ui.dogging).toBe(true);
    tap(at(5, 0.5));
    expect([yard.ui.dogging, g.friend!.row]).toEqual([false, 0]);
    g.friend!.at = 0;
    drag(at(4, 3.5));
    expect(g.friend!.row).toBe(3);
    g.friend!.rest = 300;
    key("d");
    tap(at(4, 1.5));
    expect(g.friend!.row).toBe(1);
  });

  it("stays in hand over the lane she is in already, and says so", () => {
    const { yard, at, key, tap } = sitDown("goose");
    key("d");
    tap(at(5, 2.5));
    expect([yard.ui.dogging, yard.note.text]).toEqual([true, "Mildred is standing there already."]);
  });

  it("is explained at the start of the first night she comes, until she has been moved", () => {
    const { g, at, key, tap, hint } = sitDown("goose");
    expect(hint()).not.toMatch(/Mildred/);
    g.wave = 1;
    expect(hint()).toBe("Mildred is on guard in the middle lane. Tap her, then a lane, to move her.");
    key("d");
    expect(hint()).toMatch(/^Tap a lane\. Mildred/);
    tap(at(5, 0.5));
    expect(hint()).toBe("");
  });
});

describe("Tibbs in the hand", () => {
  it("is called to a lane, for a fox or for nobody at all", () => {
    const { g, at, key, tap, come } = sitDown("cat");
    key("d");
    tap(at(5, 1.5));
    expect(g.friend).toMatchObject({ row: 1, doing: "home" });
    come(3);
    key("d");
    tap(at(5, 3.5));
    expect(g.friend).toMatchObject({ row: 3, doing: "out" });
  });

  it("says when he is asleep, when he is out, and whom he wants nothing to do with", () => {
    const { yard, g, at, key, tap, come } = sitDown("cat");
    g.friend!.rest = 90;
    key("d");
    expect([!!yard.ui.dogging, yard.note.text]).toEqual([false, "Tibbs is asleep: 2 seconds."]);
    Object.assign(g.friend!, { rest: 0, doing: "out" });
    key("d");
    expect(yard.note.text).toBe("Tibbs is out already.");
    g.friend!.doing = "home";
    key("d");
    tap(at(5, 2.5));
    expect(yard.note.text).toMatch(/there is nobody to trip up/);
    come(2, 3, "badger");
    tap(at(5, 2.5));
    expect(yard.note.text).toBe("Tibbs wants nothing to do with a badger.");
    g.raiders = [];
    come(2, 3, "reynard");
    tap(at(5, 2.5));
    expect(yard.note.text).toBe("Tibbs wants nothing to do with Reynard.");
  });
});
