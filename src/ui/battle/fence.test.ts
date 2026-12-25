import { describe, expect, it } from "vitest";
import { act, as, birdAt, levelById, newGame, ownerOf, pairLevel, sitAs, step, type Act, type FlockId, type Who } from "../../game";
import { CELL, makeLayout } from "../../render/layout";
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
  const near = me ? 3 : 1, theirs = me ? 1 : 3;
  place(me, "henrietta", near, 2);
  place(me ? 0 : 1, "henrietta", theirs, 2);
  sitAs(g, me);
  const layout = makeLayout(844, 390, FLOCK.length, undefined, true);
  layout.look ??= { x: 500, y: 8, w: 70, h: 78 };
  layout.pass = passRect(layout.look);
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
  const square = (row: number, col: number) => ({ x: layout.fx + (col + 0.5) * CELL, y: layout.fy + (row + 0.5) * CELL });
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
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  const passes = () => sent.filter((a) => a.k === "pass");
  return { g, yard, sent, flags, passes, near, theirs, tap: (r: number, c: number) => at(square(r, c)), button, drag, key, hint: () => hintFor(g, yard.ui, lesson, layout) };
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
