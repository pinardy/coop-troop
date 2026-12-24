import { beforeEach, describe, expect, it } from "vitest";
import { GATE_NIGHTS, LEVELS, PADDOCK, newGame, rowsOf, step, type FlockId, type Level } from "../../game";
import { makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { groundNotes, hintFor } from "./words";

const FLOCK: FlockId[] = ["goldie", "henrietta", "tom"];

function sitDown(level: Level) {
  const g = newGame(level, 1);
  g.corn = 500;
  const layout = makeLayout(844, 390, FLOCK.length, 0, false, rowsOf(level));
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: false, gold: false }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause() {}, onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const tap = (p: { x: number; y: number }) => {
    hand.down(touch, p);
    hand.up(touch, p);
  };
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  const { gate, fx, fy } = layout;
  return {
    yard, g, key,
    tapGate: () => tap({ x: gate!.x + gate!.w / 2, y: gate!.y + gate!.h / 2 }),
    tapSquare: (row: number, col: number) => tap({ x: fx + (col + 0.5) * 100, y: fy + (row + 0.5) * 100 }),
  };
}

describe("the gate, to a player's hand", () => {
  let s: ReturnType<typeof sitDown>;
  beforeEach(() => void (s = sitDown(GATE_NIGHTS[0])));

  it("is barred with a tap, or with B", () => {
    s.tapGate();
    expect(s.g.gate).toMatchObject({ barred: true, bars: 1 });
    expect(s.g.corn).toBe(410);
    expect(s.yard.note.text).toMatch(/^Barred/);
    s = sitDown(GATE_NIGHTS[1]);
    s.key("b");
    expect(s.g.gate).toMatchObject({ barred: true, bars: 1 });
  });

  it("says why it cannot be, and takes nothing", () => {
    s.g.corn = 80;
    s.tapGate();
    expect(s.yard.note.text).toBe("A bar across the gate costs 90 corn.");
    expect(s.g).toMatchObject({ corn: 80, gate: { bars: 0 } });
    s.g.corn = 500;
    s.key("b");
    s.key("b");
    expect(s.yard.note.text).toMatch(/already/);
    expect(s.g.gate!.bars).toBe(1);
  });

  it("leaves a card in hand there, and the paddock is a lane to put her in like any other", () => {
    s.key("2");
    s.key("b");
    expect(s.yard.ui.selected).toBe("henrietta");
    s.tapSquare(PADDOCK, 2);
    expect(s.g.birds.map(({ kind, row, col }) => [kind, row, col])).toEqual([["henrietta", PADDOCK, 2]]);
  });

  it("means nothing on a night without one", () => {
    s = sitDown(LEVELS[1]);
    s.key("b");
    expect(s.yard.note.text).toBe("");
    expect(s.g.corn).toBe(500);
  });
});

describe("what is said of it", () => {
  it("is on the sheet before the night, and at the foot of the tray when it is about to open on nobody", () => {
    expect(groundNotes(GATE_NIGHTS[0]).join(" ")).toMatch(/paddock/);
    expect(groundNotes(LEVELS[0]).join(" ")).not.toMatch(/paddock/);
    const { g, yard } = sitDown(GATE_NIGHTS[0]);
    while (!g.gate!.t) {
      for (const b of g.bales) b.state = "ready";
      step(g);
    }
    expect(hintFor(g, yard.ui, yard.lesson, yard.layout)).toMatch(/^The gate opens in \d+, and nobody in the paddock can throw\.$/);
  });
});
