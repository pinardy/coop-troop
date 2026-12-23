import { describe, expect, it, vi } from "vitest";
import { LEVELS, newGame, type FlockId } from "../../game";
import { CELL, makeLayout } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";

const FLOCK: FlockId[] = ["goldie", "henrietta", "tom"];

function sitDown() {
  const g = newGame(LEVELS[1], 1);
  g.corn = 500;
  const layout = makeLayout(844, 390, FLOCK.length);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: false, gold: false }, peek: null, stood: [], redraw() {},
  };
  const showPause = vi.fn();
  const hand = handFor(yard, { showPause, onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const card = (i: number) => ({ x: layout.cards[i].x + 40, y: layout.cards[i].y + 40 });
  const square = (row: number, col: number) => ({ x: layout.fx + (col + 0.5) * CELL, y: layout.fy + (row + 0.5) * CELL });
  const key = (k: string, repeat = false) => hand.key({ key: k, repeat, preventDefault() {} } as KeyboardEvent);
  return { yard, hand, touch, card, square, key, showPause };
}

describe("The player's hand", () => {
  it("puts a chicken down where she is dragged to, and keeps hold of her if she is let go anywhere else", () => {
    const { yard, hand, touch, card, square } = sitDown();
    hand.down(touch, card(1));
    hand.move(touch, card(2));
    hand.up(touch, card(2));
    expect(yard.ui.selected).toBe("henrietta");
    hand.down(touch, card(2));
    hand.move(touch, square(2, 3));
    hand.up(touch, square(2, 3));
    expect(yard.g.birds.map(({ kind, row, col }) => [kind, row, col])).toEqual([["tom", 2, 3]]);
    expect(yard.ui.selected).toBe(null);
  });

  it("is as it was after a card has been held to be read about, whatever was in it", () => {
    const { yard, hand, touch, card, key } = sitDown();
    key("s");
    expect(yard.ui.shooing).toBe(true);
    hand.down(touch, card(1));
    yard.ui.detail = { kind: "card", card: yard.peek!.card, hover: false, until: Infinity };
    hand.up(touch, card(1));
    expect(yard.ui).toMatchObject({ shooing: true, selected: null });
  });

  it("lets a second finger pick up corn without letting go of what the first is dragging", () => {
    const { yard, hand, touch, card, square } = sitDown();
    const { g } = yard;
    g.drops.push({ id: 900, x: 5.5, y: 1.5, vx: 0, vy: 0, restY: 1.5, landed: true, life: 600, value: 25 });
    const second = { ...touch, pointerId: 2, isPrimary: false };
    hand.down(touch, card(1));
    hand.move(touch, square(3, 2));
    hand.down(second, square(1, 5));
    hand.up(second, square(1, 5));
    hand.leave(second);
    expect(g.corn).toBe(525);
    hand.up(touch, square(3, 2));
    expect(g.birds.map(({ kind, row, col }) => [kind, row, col])).toEqual([["henrietta", 3, 2]]);
  });

  it("swaps the bird in hand for another whose number is pressed, even one there is not the corn for yet", () => {
    const { yard, key, hand, touch, square } = sitDown();
    yard.stage.refuse = () => {};
    yard.g.corn = 60;
    key("2");
    expect(yard.ui.selected).toBe(null);
    key("1");
    key("3");
    expect(yard.ui.selected).toBe("tom");
    key("2");
    expect(yard.ui.selected).toBe("henrietta");
    // She is held, but cannot go down until there is the corn.
    hand.down(touch, square(2, 3));
    hand.up(touch, square(2, 3));
    expect(yard.g.birds).toEqual([]);
    expect(yard.ui.selected).toBe("henrietta");
    key("2");
    expect(yard.ui.selected).toBe(null);
  });

  it("takes a key that is held down as pressed once", () => {
    const { showPause, key } = sitDown();
    key("p");
    for (let i = 0; i < 5; i++) key("p", true);
    expect(showPause).toHaveBeenCalledTimes(1);
  });
});
