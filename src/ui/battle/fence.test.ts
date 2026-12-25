import { describe, expect, it } from "vitest";
import { act, as, birdAt, levelById, newGame, otherEnd, ownerOf, pairLevel, sitAs, step, whyNot, type Act, type FlockId, type Who } from "../../game";
import { put, raider } from "../../game/testkit";
import { CELL, endOf, makeLayout, turnedTo } from "../../render/layout";
import { forPair } from "../../render/pairlayout";
import { bellRect, passRect } from "../../render/yard/duo";
import { Looks } from "../../render/yard/ping";
import { Stage } from "../../render/scene";
import { lossAdvice } from "../../game/guide/loss";
import { fenceNotes, overWords, sidesLine, sideWords } from "./duoWords";
import { handFor, type LiveYard } from "./hand";
import { eyebrowOf, groundNotes, hintFor } from "./words";

const FLOCK: FlockId[] = ["henrietta", "goldie"];

/** One player's device, with a line to nobody: what they do is written down in `sent` and done at once. */
function sitDown(id = 114, me: Who = 0) {
  const g = newGame({ ...pairLevel(levelById(id)), startCorn: 900, lull: 9999, sky: 0 }, 1);
  const place = (who: Who, bird: FlockId, row: number, col: number) => {
    as(g, who, () => (g.recharge[bird] = 0));
    act(g, { k: "place", bird, row, col }, who);
  };
  const ends = !!g.ends;
  const near = ends ? (me ? 11 : 1) : me ? 3 : 1, theirs = ends ? (me ? 1 : 11) : me ? 1 : 3;
  place(me, "henrietta", near, 2);
  place(me ? 0 : 1, "henrietta", theirs, 2);
  sitAs(g, me);
  const layout = ends ? forPair(makeLayout(844, 390, FLOCK.length, 0, true, 15, true)) : makeLayout(844, 390, FLOCK.length, undefined, true);
  layout.look ??= { x: 500, y: 8, w: 70, h: 78 };
  layout.pass ??= passRect(layout.look);
  if (id === 116) layout.bell = bellRect(layout.give!);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null, pal: "Bo", looks: new Looks(me) };
  const lesson = { from: -1, learnt: false, gold: false };
  const sent: Act[] = [], flags: number[] = [];
  const lock = { queue: (a: Act) => {
    sent.push(a);
    act(g, a, me);
  } };
  const yard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock, gone: false, note: { text: "", until: 0 }, lesson, peek: null, stood: [], redraw() {},
  } as unknown as LiveYard;
  const hand = handFor(yard, { showPause() {}, onFast() {}, showLook: ({ row }) => flags.push(row) });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const square = (row: number, col: number) => {
    const end = endOf(layout, row);
    return turnedTo(end, { x: end.fx + (col + 0.5) * CELL, y: end.fy + (row + 0.5) * CELL });
  };
  const at = (p: { x: number; y: number }) => {
    hand.down(touch, p);
    hand.up(touch, p);
  };
  const button = (r: { x: number; y: number; w: number; h: number }) => at({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const drag = (from: [number, number], ...to: [number, number][]) => {
    hand.down(touch, square(...from));
    for (const p of to) hand.move(touch, square(...p));
    hand.up(touch, square(...to[to.length - 1]));
  };
  const dragFrom = (r: { x: number; y: number; w: number; h: number }, ...to: [number, number][]) => {
    // One not ready shakes its head, which wants a canvas.
    yard.stage.refuse = () => {};
    hand.down(touch, { x: r.x + r.w / 2, y: r.y + r.h / 2 });
    for (const p of to) hand.move(touch, square(...p));
    hand.up(touch, square(...to[to.length - 1]));
  };
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  const passes = () => sent.filter((a) => a.k === "pass");
  return { g, yard, sent, flags, passes, near, theirs, tap: (r: number, c: number) => at(square(r, c)), button, drag, dragFrom, key, hint: () => hintFor(g, yard.ui, lesson, layout) };
}

describe("handing a chicken over by hand", () => {
  for (const me of [0, 1] as const) it(`is the button, her, and a square of theirs, for player ${me + 1}`, () => {
    const s = sitDown(114, me);
    s.button(s.yard.layout.pass!);
    expect(s.hint()).toMatch(/lit up/);
    s.tap(s.near, 2);
    expect(s.hint()).toMatch(/dotted square/);
    s.tap(s.theirs, 5);
    expect(s.passes()).toEqual([{ k: "pass", row: s.near, col: 2, toRow: s.theirs, toCol: 5 }]);
    expect(s.yard.ui.passing).toBeFalsy();
  });

  it("can be a drag, which does nothing if it comes back or ends off the yard", () => {
    const s = sitDown();
    s.drag([1, 2], [3, 4], [1, 5]);
    s.drag([1, 2], [3, 4], [7, 4]);
    expect([s.passes(), s.yard.ui.passing]).toEqual([[], null]);
    s.drag([1, 2], [2, 3], [3, 4]);
    expect(s.passes()).toHaveLength(1);
  });

  it("leaves a tap on her to be about her, and a drag on one's own side alone", () => {
    const s = sitDown();
    s.tap(1, 2);
    expect([s.yard.ui.passing ?? null, !!s.yard.ui.focus]).toEqual([null, true]);
    s.drag([1, 2], [0, 4]);
    expect([s.passes(), s.yard.ui.passing ?? null]).toEqual([[], null]);
  });

  it("says why not", () => {
    const s = sitDown();
    s.button(s.yard.layout.pass!);
    s.tap(3, 2);
    expect(s.yard.note.text).toBe("Henrietta is Bo's.");
    s.tap(1, 2);
    s.tap(0, 5);
    expect(s.yard.note.text).toMatch(/Bo's side/);
    s.tap(3, 5);
    s.button(s.yard.layout.pass!);
    expect(s.yard.note.text).toMatch(/another in 5/);
    expect(s.passes()).toHaveLength(1);
  });

  it("is done with the keys as well", () => {
    const s = sitDown();
    s.key("h");
    expect(s.yard.ui.passing).toBe(birdAt(s.g, 1, 2)!.id);
    for (const k of ["ArrowDown", "ArrowDown", "ArrowRight", "Enter"]) s.key(k);
    expect(s.passes()).toEqual([{ k: "pass", row: 1, col: 2, toRow: 3, toCol: 3 }]);
  });
});

describe("the other side of the fence", () => {
  it("has a flag planted on it when it is tapped, with a card in hand or with nothing", () => {
    const s = sitDown();
    s.yard.ui.selected = "henrietta";
    s.tap(4, 5);
    expect(s.sent).toEqual([]);
    expect(s.yard.note.text).toMatch(/Bo's side/);
    expect(s.flags).toEqual([4]);
    s.yard.ui.selected = null;
    s.yard.ui.looks = new Looks(0);
    s.tap(3, 6);
    expect(s.flags).toEqual([4, 3]);
    s.tap(1, 6);
    expect(s.flags).toHaveLength(2);
  });

  it("rings the bell from the plate and with B", () => {
    const s = sitDown(116);
    s.button(s.yard.layout.bell!);
    expect(s.g.duo!.bell!.down[0]).toBeGreaterThan(0);
    act(s.g, { k: "pull" }, 1);
    expect(s.g.duo!.bell!.rung).toBe(1);
    s.key("b");
    expect(s.yard.note.text).toMatch(/humming/);
  });
});

describe("an end each, with the henhouse between", () => {
  for (const me of [0, 1] as const) it(`has a chicken sent through it by the button, by a drag and by the keys, for player ${me + 1}`, () => {
    const s = sitDown(113, me);
    s.button(s.yard.layout.pass!);
    expect(s.hint()).toMatch(/lit up/);
    s.tap(s.near, 2);
    expect(s.hint()).toMatch(/dotted square/);
    s.tap(s.theirs + 2, 4);
    s.drag([s.near, 2], [s.theirs + 1, 0]);
    expect(s.passes()).toEqual([{ k: "pass", row: s.near, col: 2, toRow: s.theirs + 2, toCol: 4 }]);
    const k = sitDown(113, me);
    k.drag([k.near, 2], [k.near, 0], [k.theirs + 1, 0]);
    expect(k.passes()).toEqual([{ k: "pass", row: k.near, col: 2, toRow: k.theirs + 1, toCol: 0 }]);
    const h = sitDown(113, me);
    h.key("h");
    h.key("Enter");
    // Three squares in to the henhouse, whichever way that is, and one more for the other end.
    for (let i = 0; i < 4; i++) h.key(me ? "ArrowRight" : "ArrowLeft");
    h.key("Enter");
    expect(h.passes()).toEqual([{ k: "pass", row: h.near, col: 2, toRow: otherEnd(h.near), toCol: expect.any(Number) }]);
  });

  it("says when there is nobody at the other end to meet her", () => {
    const s = sitDown(113);
    s.g.tally.guest = {};
    s.key("h");
    expect(s.yard.note.text).toBe("Bo has to call out more of their own before you can send another.");
    s.yard.note.until = 0;
    s.button(s.yard.layout.pass!);
    expect(s.hint()).toBe("Bo has to call out more of their own before you can send another.");
    s.drag([s.near, 2], [s.theirs, 0]);
    expect(s.passes()).toEqual([]);
  });

  it("has a flag planted at the other's end when it is tapped or a card is dragged there, and lets neither place there", () => {
    const ways: ((s: ReturnType<typeof sitDown>) => void)[] = [
      (s) => s.tap(s.theirs, 4),
      (s) => {
        s.yard.ui.selected = "henrietta";
        s.tap(s.theirs, 4);
      },
      (s) => s.dragFrom(s.yard.layout.cards[0], [s.near, 1], [s.theirs, 4]),
    ];
    for (const way of ways) {
      const s = sitDown(112);
      for (const k of FLOCK) s.g.recharge[k] = 0;
      way(s);
      expect([s.flags, s.sent.length]).toEqual([[s.theirs], 0]);
      expect(s.yard.note.text).toBe("That is Bo's end. You have shown them where.");
    }
    const s = sitDown(112);
    expect(as(s.g, 0, () => whyNot({ ...s.g, recharge: {} } as typeof s.g, "goldie", s.theirs, 0))).toBe("fence");
  });

  it("is told of a badger on its way round, by whose end it is bound for", () => {
    const s = sitDown(113);
    const r = raider(s.g, "badger", 1, 6, { round: "going", fleeing: true });
    expect(s.hint()).toBe("A badger is on its way round to Bo's end: the second lane. Tell them.");
    Object.assign(r, { row: 11, fleeing: false });
    expect(s.hint()).toBe("A badger is on its way round to Bo's end: the second lane. Tell them.");
    Object.assign(r, { row: 13, fleeing: true });
    expect(s.hint()).toBe("A badger is on its way round to your end: the fourth lane.");
  });

  it("is told of on the sheet before it, with what an olive has left over the roof, and nothing of coming round the back later on", () => {
    for (const id of [112, 113]) {
      const l = pairLevel(levelById(id)), g = newGame(l, 1);
      expect(l.ends!.over).toBeLessThan(1 / 3);
      const notes = groundNotes(l).join(" ");
      expect(notes).toContain("less than a third");
      expect(notes.includes("Badgers")).toBe(id === 113);
      expect(notes).not.toMatch(/wave/);
      expect(sidesLine(g, 0, "Bo")).toMatch(/^You have the right end of the yard, and Bo the left/);
      expect(sidesLine(g, 1, "Ana")).toMatch(/^You have the left end of the yard, and Ana the right/);
    }
  });

  it("is what to do for each other, after a night that was lost", () => {
    const g = newGame({ ...pairLevel(levelById(112)), startCorn: 9999 }, 1);
    g.lostRow = 12;
    expect(lossAdvice(g, FLOCK)).toMatch(/^Nobody at the left end could throw/);
    for (let row = 0; row < 5; row++) put(g, "henrietta", row, 2);
    as(g, 1, () => put(g, "henrietta", 12, 2));
    expect(lossAdvice(g, FLOCK)).toMatch(/^5 who throw were on the right, and only 1 on the left\. Nobody was sent/);
    g.lostRow = 13;
    for (const row of [10, 11, 14]) as(g, 1, () => put(g, "henrietta", row, 2));
    expect(lossAdvice(g, FLOCK)).toMatch(/^Nobody in that lane could throw, and there were 5/);
    as(g, 1, () => put(g, "henrietta", 13, 2));
    as(g, 0, () => (g.corn = 700));
    for (const who of [0, 1] as const) expect(as(g, who, () => lossAdvice(g, FLOCK))).toMatch(/^There were 700 corn unspent on the right/);
    g.duo!.passed = 3;
    expect(overWords(g)).toBe("3 chickens went through the henhouse.");
  });
});

describe("what is said about a fence", () => {
  it("is each player's own side of it, whoever that is", () => {
    const g = newGame(pairLevel(levelById(114)), 1);
    expect(ownerOf(g, 0, 0)).toBe(0);
    expect([sidesLine(g, 0, "Bo"), sidesLine(g, 1, "Ana")]).toEqual(["You have the top two lanes, and Bo the bottom two.", "You have the bottom two lanes, and Ana the top two."]);
    const poor = newGame(pairLevel(levelById(115)), 1);
    expect(sidesLine(poor, 0, "Bo")).not.toBe(sidesLine(poor, 1, "Bo"));
  });

  it("is on the sheet before each of these nights and no other", () => {
    for (const id of [114, 115, 116]) {
      expect(groundNotes(levelById(id)).length).toBeGreaterThan(2);
      expect(eyebrowOf({ level: levelById(id), pair: { me: 0, pal: "Bo" } } as never)).toBe("Made for two");
    }
    expect(fenceNotes(levelById(9))).toEqual([]);
  });

  it("tells whoever's rope is up when the other's is down", () => {
    const { g, yard } = sitDown(116);
    act(g, { k: "pull" }, 1);
    expect(sideWords(g, yard.ui)).toMatch(/Pull yours/);
    act(g, { k: "pull" }, 0);
    expect(overWords(g)).toBe("The bell rang once.");
    step(g);
    expect(sideWords(g, yard.ui)).not.toMatch(/Pull yours/);
  });

  it("is what to do for each other, after a night that was lost", () => {
    const { g } = sitDown(116);
    Object.assign(g, { status: "lost", lostRow: 1, lostTo: "fox", wave: 9 });
    expect(lossAdvice(g, FLOCK)).toMatch(/bell never rang/);
    const split = sitDown(114).g;
    Object.assign(split, { status: "lost", lostRow: 1, lostTo: "fox", wave: 9 });
    expect(lossAdvice(split, FLOCK)).toMatch(/Not one of your chickens/);
  });
});
