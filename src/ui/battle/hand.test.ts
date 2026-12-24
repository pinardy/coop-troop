import { describe, expect, it, vi } from "vitest";
import { LEVELS, act, birdAt, makeRaider, newGame, pairLevel, settle, type FlockId } from "../../game";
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

  describe("on a promoted chicken", () => {
    function withPower(row = 2, col = 2, terrain?: { barrow: number }) {
      const it = sitDown();
      const { yard, hand, touch, square } = it;
      const g = terrain ? (yard.g = newGame({ ...LEVELS[1], terrain }, 1)) : yard.g;
      const b = birdAt(g, row, col) ?? settle(g, "henrietta", row, col);
      b.rank = 1;
      g.raiders.push(makeRaider(g, "badger", row, 7));
      const tap = (p = square(row, col)) => {
        hand.down(touch, p);
        hand.up(touch, p);
      };
      const used = () => g.events.filter((e) => e.type === "power").length;
      return { ...it, g, b, tap, used };
    }

    it("one tap uses a power that is ready, and closes any bubble", () => {
      const { yard, g, b, tap, used } = withPower();
      settle(g, "tom", 4, 8);
      yard.ui.focus = { kind: "bird", row: 4, col: 8 };
      tap();
      expect([used(), b.power > 0, yard.ui.focus]).toEqual([1, true, null]);
      // The next says how long there is to wait, and does nothing else.
      tap();
      expect(used()).toBe(1);
      expect(yard.note.text).toMatch(/ready in 40 seconds/);
    });

    it("lets a raider standing over her be asked about while she waits", () => {
      const { yard, g, b, tap, used } = withPower();
      b.power = 500;
      const fox = makeRaider(g, "fox", 2, 2.4);
      g.raiders.push(fox);
      tap();
      expect(used()).toBe(0);
      expect(yard.ui.detail).toMatchObject({ kind: "raider", id: fox.id });
    });

    it("comes after a golden cob, Shoo, a card in hand, and corn right under the finger", () => {
      const { yard, g, b, tap, key, used, square } = withPower();
      yard.stage.refuse = () => {};
      key("2");
      tap();
      key("q");
      expect([used(), yard.ui.selected]).toEqual([0, "henrietta"]);
      key("escape");
      g.gold = 1;
      key("g");
      tap();
      expect([used(), g.gold, b.fury > 0]).toEqual([0, 0, true]);
      b.fury = 0;
      const { x, y } = square(2, 2);
      g.drops.push({ id: 900, x: 2.5, y: 2.6, vx: 0, vy: 0, restY: 2.6, landed: true, life: 600, value: 25 });
      tap();
      expect([used(), g.drops.length]).toEqual([0, 0]);
      // Corn that is only near her is not in the way.
      g.drops.push({ id: 901, x: 2.95, y: 2.8, vx: 0, vy: 0, restY: 2.8, landed: true, life: 600, value: 25 });
      tap({ x: x - 10, y: y - 10 });
      expect(used()).toBe(1);
      b.power = g.drops.length = 0;
      key("s");
      tap();
      expect([used(), g.birds.includes(b)]).toEqual([1, false]);
    });

    it("goes off with Q under the mouse, which says so when it cannot", () => {
      const { yard, key, used, square } = withPower();
      key("q");
      expect(yard.note.text).toMatch(/Point at/);
      yard.ui.pointer = square(2, 2);
      key("q");
      expect(used()).toBe(1);
      key("u");
      expect(yard.note.text).toMatch(/once is all/);
    });

    it("in the wheelbarrow takes the first tap when it is ready, and leaves her to be dragged", () => {
      const { yard, g, b, hand, touch, square, tap, used } = withPower(2, 3, { barrow: 3 });
      hand.down(touch, square(2, 3));
      hand.move(touch, square(3, 3));
      hand.up(touch, square(3, 3));
      expect([used(), g.barrow!.want]).toEqual([0, 3]);
      act(g, { k: "wheel", row: 2 });
      tap();
      expect([used(), !!yard.ui.wheeling]).toEqual([1, false]);
      expect(b.power).toBeGreaterThan(0);
      tap();
      expect([used(), yard.ui.wheeling]).toEqual([1, true]);
    });
  });
});

describe("Tools in the hand", () => {
  /** The same, with two kinds of tool after the cards. */
  function packed() {
    const it = sitDown();
    const { yard } = it;
    yard.ui.tools = ["fence", "scarecrow"];
    yard.layout = makeLayout(844, 390, FLOCK.length, 2);
    const at = (i: number) => ({ x: yard.layout.tools![i].x + 30, y: yard.layout.tools![i].y + 30 });
    const tap = (p: { x: number; y: number }) => {
      it.hand.down(it.touch, p);
      it.hand.up(it.touch, p);
    };
    return { ...it, at, tap };
  }

  it("go down with a tap and a tap, a drag, or the number after the last card's", () => {
    const { yard, hand, touch, square, key, at, tap } = packed();
    tap(at(0));
    expect(yard.ui.tool).toBe("fence");
    tap(square(2, 6));
    expect(yard.ui.tool).toBeFalsy();
    hand.down(touch, at(1));
    hand.move(touch, square(1, 3));
    hand.up(touch, square(1, 3));
    key("4");
    expect(yard.ui.tool).toBe("fence");
    tap(square(3, 6));
    expect(yard.g.kit!.out.map(({ kind, row, col }) => [kind, row, col])).toEqual([["fence", 2, 6], ["scarecrow", 1, 3], ["fence", 3, 6]]);
    // There were only two of those.
    yard.stage.refuse = vi.fn();
    key("4");
    expect(yard.ui.tool).toBeFalsy();
    expect(yard.note.text).toBe("No more fences tonight.");
    expect(yard.stage.refuse).toHaveBeenCalledWith("fence");
  });

  it("are put back by whatever is picked up next, and by Escape", () => {
    const { yard, key } = packed();
    key("5");
    expect(yard.ui.tool).toBe("scarecrow");
    key("2");
    expect(yard.ui).toMatchObject({ tool: null, selected: "henrietta" });
    key("4");
    expect(yard.ui).toMatchObject({ tool: "fence", selected: null });
    key("escape");
    expect(yard.ui.tool).toBe(null);
  });

  it("turn round at a tap if they are a fence, and go home with Undo and with Shoo", () => {
    const { yard, square, key, at, tap } = packed();
    const { g } = yard;
    tap(at(0));
    tap(square(2, 6));
    const [fence] = g.kit!.out;
    const was = fence.way;
    tap(square(2, 6));
    expect(fence.way).toBe(-was);
    expect(yard.note.text).toMatch(/Raiders turn up a lane here/);
    key("z");
    expect([g.kit!.out.length, g.corn]).toEqual([0, 500]);
    tap(at(1));
    tap(square(2, 6));
    g.put = [null, null];
    key("s");
    tap(square(2, 6));
    expect([g.kit!.out.length, g.corn]).toEqual([0, 485]);
  });

  it("have room in the tray beside six cards, on a phone and on a desk", () => {
    for (const [w, h] of [[844, 390], [800, 360], [667, 375], [1280, 800], [1024, 768], [1920, 1080]]) {
      const l = makeLayout(w, h, 6, 2);
      const across = [l.corn, ...l.cards, ...l.tools!, l.shoo, l.early, l.speed, l.pause];
      across.forEach((r, i) => i && expect(r.x, `${w}: ${i}`).toBeGreaterThanOrEqual(across[i - 1].x + across[i - 1].w));
      expect(l.cards[0].w * l.u, `${w}`).toBeGreaterThan(44);
      expect(l.tools![0].w * l.u, `${w}`).toBeGreaterThan(37);
      // And with none the tray is as it always was.
      expect(makeLayout(w, h, 6, 0)).toEqual(makeLayout(w, h, 6));
    }
  });
});

describe("Corn for the other of two", () => {
  it("is handed over from the plate at the foot of the yard or with a key, and never by a tap on the bottom lane or for corn that lies on its edge", () => {
    const { yard, hand, touch, square, key } = sitDown();
    const g = (yard.g = newGame({ ...pairLevel(LEVELS[1]), startCorn: 60 }, 1));
    const l = (yard.layout = makeLayout(844, 390, 4, 2, true));
    const tap = (p: { x: number; y: number }) => { hand.down(touch, p); hand.up(touch, p); };
    const { x, y, w, h } = l.give!;
    tap({ x: x + w / 2, y: y + h - 3 });
    expect([g.corn, g.mate!.corn]).toEqual([35, 85]);
    for (const col of [4, 5]) tap({ ...square(4, col), y: l.fy + 498 });
    expect(g.corn).toBe(35);
    g.drops.push({ id: 900, x: 5, y: 4.9, vx: 0, vy: 0, restY: 4.9, landed: true, life: 600, value: 25 });
    tap({ x: l.fx + 5 * CELL, y: y + 5 });
    expect([g.corn, g.mate!.corn, g.drops.length]).toEqual([60, 110, 0]);
    key("c");
    key("c");
    expect([g.corn, g.mate!.corn]).toEqual([10, 160]);
    key("c");
    expect([g.corn, yard.note.text]).toEqual([10, "You need 25 corn to give any."]);
  });
});
