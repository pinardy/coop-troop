import { beforeEach, describe, expect, it } from "vitest";
import { ROWS, levelById, makeRaider, newGame, step, type FlockId } from "../../game";
import { raiderAt } from "../../render/hud/detail";
import { bubbleAt } from "../../render/hud/focus";
import { CELL, endOf, makeLayout, signsOf, turnedTo } from "../../render/layout";
import { Stage } from "../../render/scene";
import { handFor, type LiveYard } from "./hand";
import { sendWords } from "./runWords";
import { groundNotes, hintFor } from "./words";

const FLOCK: FlockId[] = ["goldie", "henrietta", "fidget"];

function sitDown(id = 112) {
  const g = newGame(levelById(id), 1);
  g.corn = 5000;
  const layout = makeLayout(667, 375, FLOCK.length, 0, false, ROWS, true);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: false, gold: false }, peek: null, stood: [], redraw() {},
  };
  const hand = handFor(yard, { showPause() {}, onFast() {}, showLook() {} });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", currentTarget: {} } as unknown as React.PointerEvent;
  const at = (row: number, x: number, up = 0.5) => {
    const end = endOf(layout, row);
    return turnedTo(end, { x: end.fx + x * CELL, y: end.fy + (row + up) * CELL });
  };
  const tap = (p: { x: number; y: number }) => {
    hand.down(touch, p);
    hand.up(touch, p);
  };
  const drag = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    hand.down(touch, from);
    hand.move(touch, to);
    hand.up(touch, to);
  };
  return { yard, g, layout, at, tap, drag, key: (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent) };
}

describe("a hand on a yard with two ends", () => {
  let s: ReturnType<typeof sitDown>;
  const birds = () => s.g.birds.map(({ kind, row, col }) => [kind, row, col]);
  beforeEach(() => void (s = sitDown()));

  it("puts a chicken down at either, with a tap", () => {
    for (const [row, col] of [[2, 1], [12, 1], [14, 4], [0, 0]]) {
      s.g.recharge.henrietta = 0;
      s.key("2");
      s.tap(s.at(row, col + 0.5));
    }
    expect(birds()).toEqual([["henrietta", 2, 1], ["henrietta", 12, 1], ["henrietta", 14, 4], ["henrietta", 0, 0]]);
    s.key("1");
    s.tap({ x: s.layout.mid!, y: s.at(2, 0).y });
    expect(s.g.birds).toHaveLength(4);
  });

  it("promotes one at the far end by the bubble, which is not turned round", () => {
    s.key("2");
    s.tap(s.at(13, 2.5));
    s.tap(s.at(13, 2.5));
    expect(s.yard.ui.focus).toMatchObject({ kind: "bird", row: 13, col: 2 });
    const { signs, z } = signsOf(s.layout);
    const [, second] = bubbleAt(signs, s.yard.ui.focus!).buttons;
    // At its left-hand edge, where a turned one would have nothing.
    s.tap({ x: (second.x + 8) * z, y: (second.y + second.h / 2) * z });
    expect(s.g.birds[0].rank).toBe(2);
  });

  it("picks up corn, builds back a bale and asks about a raider at the far end", () => {
    s.g.drops.push({ id: 90, x: 3, y: 11.4, vx: 0, vy: 0, restY: 11.4, landed: true, life: 900, value: 25 } as never);
    const corn = s.g.corn;
    s.tap(s.at(11, 3, 0.4));
    expect(s.g.corn).toBe(corn + 25);
    s.g.bales[14].state = "gone";
    s.tap(s.at(14, -0.6));
    expect(s.yard.ui.focus).toEqual({ kind: "bale", row: 14 });
    s.yard.ui.focus = null;
    const r = makeRaider(s.g, "fox", 10, 3);
    s.g.raiders.push(r);
    const p = s.at(10, 3.5, 0.7);
    expect(raiderAt(s.g, s.layout, p.x, p.y)).toBe(r);
    s.tap(p);
    expect(s.yard.ui.detail).toMatchObject({ kind: "raider", id: r.id });
  });

  it("sends Fern through to the far end, by a tap or by dragging her there", () => {
    for (const go of ["tap", "drag"] as const) {
      s = sitDown();
      s.g.raiders.push(makeRaider(s.g, "fox", 13, 3));
      const home = s.at(s.g.dog!.row, -0.35);
      if (go === "tap") {
        s.tap(home);
        s.tap(s.at(13, 2));
      } else s.drag(home, s.at(13, 2));
      step(s.g);
      expect([go, s.g.dog!.row, s.g.dog!.doing]).toEqual([go, 13, "out"]);
    }
  });

  it("goes over the henhouse with the arrow keys, which are left and right as they are on the screen", () => {
    s.key("3");
    s.tap(s.at(2, 1.5));
    s.g.wave = 1;
    s.key("m");
    for (const k of ["arrowleft", "arrowleft", "arrowleft", "arrowup"]) s.key(k);
    s.key("enter");
    expect(s.g.trots!.map(({ bird }) => [bird.row, bird.col])).toEqual([[11, 1]]);
  });

  it("is told which end is next, and what sort of night it is", () => {
    s.g.wave = 6;
    expect(hintFor(s.g, s.yard.ui, s.yard.lesson, s.layout)).toMatch(/round the back, from the left/);
    expect(sendWords(s.g)).toMatch(/The next raid is by the left\.$/);
    const [gentle, both] = [112, 113].map((id) => groundNotes(levelById(id)).join(" "));
    expect(gentle).toMatch(/from wave 7 .* left/);
    expect(gentle).not.toMatch(/Badgers/);
    expect(both).toMatch(/Badgers/);
    expect(groundNotes(levelById(3)).join(" ")).not.toMatch(/hedge/);
  });
});
