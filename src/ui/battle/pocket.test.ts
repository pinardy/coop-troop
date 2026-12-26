import { describe, expect, it, vi } from "vitest";
import { LEVELS, POCKET_ORDER, SPECIALS, airOf, fillPocket, makeRaider, newGame, pocketLeft, takesPocket, type FlockId, type PocketId } from "../../game";
import { CELL, makeLayout, signsOf } from "../../render/layout";
import { Stage } from "../../render/scene";
import { pocketRow } from "../../render/yard/pocket";
import { airBoards } from "../../render/yard/vane";
import { extrasLabel, partsOf } from "./extras";
import { handFor, type LiveYard } from "./hand";
import { layoutOf } from "./opening";
import { airSay, pocketHint, pocketSay, pocketWords } from "./pocket";
import { hintFor } from "./words";

const FLOCK: FlockId[] = ["goldie", "henrietta", "tom"];

function sitDown(id: PocketId | null) {
  const g = newGame(LEVELS[4], 1);
  fillPocket(g, id);
  g.wave = 1;
  const layout = makeLayout(667, 375, FLOCK.length);
  const ui = { flock: FLOCK, selected: null, shooing: false, pointer: null, dragging: false, speed: 1, hint: "", keys: false, hud: true, focus: null };
  const yard: LiveYard = {
    g, ui, layout, stage: new Stage(), phase: "play", lock: null, gone: false,
    note: { text: "", until: 0 }, lesson: { from: -1, learnt: true, gold: false }, peek: null, stood: [], redraw() {},
  };
  const onUsed = vi.fn(), showPause = vi.fn();
  const hand = handFor(yard, { showPause, onFast() {}, showLook() {}, onUsed });
  const touch = { button: 0, buttons: 1, pointerId: 1, pointerType: "touch", isPrimary: true, currentTarget: {} } as unknown as React.PointerEvent;
  const tap = (x: number, y: number) => {
    hand.down(touch, { x, y });
    hand.up(touch, { x, y });
  };
  const button = () => tap(layout.pocket.x + 45, layout.pocket.y + 45);
  const grass = (row: number, col = 4) => tap(layout.fx + (col + 0.5) * CELL, layout.fy + (row + 0.5) * CELL);
  const key = (k: string) => hand.key({ key: k, repeat: false, preventDefault() {} } as KeyboardEvent);
  return { g, yard, ui: yard.ui, onUsed, showPause, tap, button, grass, key };
}

describe("the pocket in the hand", () => {
  it("takes a tap on the button and another on a lane", () => {
    const { g, ui, onUsed, button, grass } = sitDown("firework");
    g.raiders.push(makeRaider(g, "fox", 3, 7));
    button();
    expect([ui.pocketing, g.pocket!.used]).toEqual([true, 0]);
    grass(1);
    expect([ui.pocketing, g.pocket!.used]).toEqual([true, 0]);
    grass(3);
    expect([ui.pocketing, g.pocket!.used, g.pocket!.fly!.row]).toEqual([false, 1, 3]);
    expect(onUsed.mock.calls).toEqual([["firework"]]);
    button();
    expect(ui.pocketing).toBeFalsy();
  });

  it("is never spent by a stutter on the button, and is put back by it, by Escape, off the grass and by a card", () => {
    for (const id of POCKET_ORDER) {
      const { g, yard, ui, button, tap, key, onUsed, showPause } = sitDown(id);
      g.raiders.push(makeRaider(g, "fox", 3, 7));
      const back = [button, () => key("escape"), () => key("k"), () => tap(yard.layout.fx + 9 * CELL + 70, 135 + 30), () => key("1")];
      for (const put of back) {
        button();
        expect(ui.pocketing, id).toBe(true);
        put();
        expect(ui.pocketing, id).toBe(false);
      }
      expect([g.pocket!.used, onUsed.mock.calls.length, showPause.mock.calls.length]).toEqual([0, 0, 0]);
    }
  });

  it("goes by the keys: K, a lane with the arrows, and Enter", () => {
    const { g, ui, key } = sitDown("firework");
    g.raiders.push(makeRaider(g, "fox", 3, 7), makeRaider(g, "fox", 2, 8));
    key("k");
    key("arrowup");
    key("enter");
    expect([ui.pocketing, g.pocket!.fly!.row]).toEqual([false, 2]);
    const other = sitDown("bell");
    other.key("k");
    other.key("enter");
    expect(other.g.pocket!.used).toBe(1);
  });

  it("stays where it is when it is no use, and says why", () => {
    for (const id of ["firework", "flour"] as const) {
      const { g, yard, ui, button } = sitDown(id);
      button();
      expect([ui.pocketing, g.pocket!.used]).toEqual([undefined, 0]);
      expect(yard.note.text).toContain("yet");
    }
    const { g, yard, ui, button } = sitDown("lolly");
    g.wave = 0;
    button();
    expect(ui.pocketing).toBeFalsy();
    expect(yard.note.text).toBe("Nobody is tired yet. Keep the lollies.");
  });

  it("does not come off the shelf a second time after a flag", () => {
    const { g, button, grass, onUsed } = sitDown("bell");
    g.pocket!.paid = true;
    button();
    grass(2);
    expect(g.pocket!.used).toBe(1);
    expect(onUsed).not.toHaveBeenCalled();
  });

  it("has no button on a night with nothing in it", () => {
    const { ui, button, key } = sitDown(null);
    button();
    key("k");
    expect(ui.pocketing).toBeFalsy();
  });
});

describe("a weathervane in the hand", () => {
  const board = (yard: LiveYard, i: number) => {
    const { signs, z } = signsOf(yard.layout);
    const r = airBoards(signs)[i];
    return [(r.x + r.w / 2) * z, (r.y + r.h / 2) * z] as const;
  };

  it("is turned by a tap on one of three boards, twice, and comes off the shelf once", () => {
    const { g, yard, ui, onUsed, button, tap } = sitDown("vane");
    g.raiders.push(makeRaider(g, "badger", 3, 7));
    button();
    expect([ui.pocketing, pocketLeft(g.pocket)]).toEqual([true, 2]);
    tap(...board(yard, 1));
    expect([ui.pocketing, airOf(g), pocketLeft(g.pocket)]).toEqual([false, "rain", 1]);
    button();
    tap(...board(yard, 1));
    expect([ui.pocketing, pocketLeft(g.pocket), yard.note.text]).toEqual([true, 1, "It is raining already."]);
    tap(...board(yard, 2));
    expect([ui.pocketing, airOf(g), pocketLeft(g.pocket), yard.note.text]).toEqual([false, "fog", 0, "The rain has gone over to fog."]);
    expect(onUsed.mock.calls).toEqual([["vane"]]);
  });

  it("goes by the keys: K, a board with the arrows, and Enter, each of them read out", () => {
    const { g, yard, ui, key } = sitDown("vane");
    g.raiders.push(makeRaider(g, "badger", 3, 7));
    key("k");
    const heard = [airSay(yard)];
    for (let i = 0; i < 3; i++) {
      key("arrowright");
      heard.push(airSay(yard));
    }
    expect(heard.map((s) => s.split(",")[0])).toEqual(["Wind", "Rain", "Fog", "Wind"]);
    expect(heard[1]).toContain("Against you: Goldies");
    key("arrowleft");
    key("enter");
    expect([ui.pocketing, airOf(g), airSay(yard)]).toEqual([false, "fog", ""]);
    expect(pocketSay(g)).toContain("Fog is down. K takes a weathervane");
    expect(pocketSay(g)).toContain("one go left");
    expect(pocketWords(g)).toBe("The weathervane was turned on wave 1. There is one go left in it.");
    expect(pocketWords(g, true)).toBe("The weathervane was turned on wave 1.");
  });

  it("stays in the pocket until somebody is about, and says so", () => {
    const { g, yard, ui, button } = sitDown("vane");
    button();
    expect([ui.pocketing, g.pocket!.used, yard.note.text]).toEqual([undefined, 0, "Nobody is about yet. Keep the weathervane."]);
  });

  it("has boards on the grass, apart from each other and wide enough for a thumb, on any screen", () => {
    for (const [w, h] of [[667, 375], [844, 390], [1366, 768], [1024, 768]]) for (const rows of [5, 6]) {
      const l = makeLayout(w, h, 7, 3, false, rows);
      const { signs, z } = signsOf(l);
      const all = airBoards(signs);
      all.forEach((r, i) => {
        expect(r.w * z * l.u, `${w} ${rows}`).toBeGreaterThanOrEqual(100);
        expect(r.x).toBeGreaterThanOrEqual(signs.fx);
        expect(r.x + r.w).toBeLessThanOrEqual(signs.fx + signs.cols * signs.cell);
        expect(r.y).toBeGreaterThanOrEqual(signs.fy);
        expect(r.y + r.h).toBeLessThanOrEqual(signs.sh);
        if (i) expect(r.x - all[i - 1].x - all[i - 1].w).toBeGreaterThan(6);
      });
    }
  });
});

describe("a treat in the hand", () => {
  it("goes to whoever is tapped, or to the first in the lane, and is off the shelf after one", () => {
    const { g, ui, onUsed, button, grass } = sitDown("treats");
    g.raiders.push(makeRaider(g, "fox", 3, 3), makeRaider(g, "badger", 3, 6), makeRaider(g, "fox", 1, 5));
    button();
    grass(3, 6);
    expect([g.won!.map((w) => w.kind), ui.pocketing]).toEqual([["badger"], false]);
    button();
    grass(1, 0);
    expect(g.won!.map((w) => [w.kind, w.row])).toEqual([["badger", 3], ["fox", 1]]);
    expect(onUsed.mock.calls).toEqual([["treats"]]);
    button();
    expect(ui.pocketing).toBeFalsy();
  });

  it("stays there when it is held out to somebody who will not have it, and says why", () => {
    const { g, yard, ui, button, grass } = sitDown("treats");
    g.raiders.push(makeRaider(g, "bruin", 2, 5), makeRaider(g, "fox", 0, 5));
    button();
    grass(2, 5);
    expect([ui.pocketing, g.won, yard.note.text]).toEqual([true, undefined, "Bruin has not come all this way for a biscuit."]);
    grass(4);
    expect([ui.pocketing, yard.note.text]).toEqual([true, "Nobody there to give a treat to."]);
  });

  it("goes by the keys, which say who is meant and go on meaning it as it walks", () => {
    const { g, yard, key } = sitDown("treats");
    g.raiders.push(makeRaider(g, "fox", 2, 3), makeRaider(g, "goat", 2, 6), makeRaider(g, "newt", 3, 5));
    key("k");
    expect(yard.runSaid!.text).toMatch(/^Red fox|^Fox/);
    key("ArrowRight");
    expect(yard.runSaid!.text).toMatch(/goat: stands in the lane and bites back/i);
    g.raiders[1].x = 3.4;
    key("Enter");
    expect(g.won!.map((w) => w.kind)).toEqual(["goat"]);
    key("k");
    key("ArrowDown");
    key("Enter");
    expect(g.won!.map((w) => w.kind)).toEqual(["goat", "newt"]);
  });
});

describe("the button", () => {
  it("is clear of everything else that is tapped, and big enough for a thumb", () => {
    for (const [w, h] of [[667, 375], [844, 390], [1366, 768], [1024, 768]]) for (const rows of [5, 6]) {
      const l = makeLayout(w, h, 7, 3, false, rows);
      const { pocket: p } = l;
      expect(p.w * l.u, `${w} ${rows}`).toBeGreaterThanOrEqual(40);
      expect(p.x + p.w).toBeLessThanOrEqual(l.sw);
      expect(p.y).toBeGreaterThan(l.bar + 60);
      for (const r of [l.gold, l.gate].filter((r) => !!r)) expect(p.y + p.h, `${w} ${rows}`).toBeLessThan(r!.y);
      expect(p.x).toBeGreaterThanOrEqual(l.fx + 9 * CELL - 10);
    }
  });
});

describe("the button on a night with dens", () => {
  it("is at the end of a lane that has none", () => {
    const nights = SPECIALS.filter((l) => l.siege);
    expect(nights.length).toBeGreaterThan(0);
    for (const level of nights) {
      const l = layoutOf(level, 667, 375, { flock: FLOCK, tools: [] }, undefined, false);
      expect(level.siege!.dens, level.name).not.toContain(pocketRow(l));
      expect(l.pocket.y + l.pocket.h).toBeLessThan(l.gold.y);
    }
  });
});

describe("what is said of it", () => {
  it("is on the panel of extras", () => {
    const parts = partsOf({ pocket: { on: "flour", shelf: { flour: 2 } } });
    expect(parts).toEqual([{ id: "pocket", name: "Pocket", word: "Bag of flour", on: true }]);
    expect(extrasLabel(parts)).toBe("Extras: Pocket, Bag of flour");
    expect(partsOf({ pocket: { on: null, shelf: {} } })[0]).toMatchObject({ word: "Empty", on: false });
  });

  it("is under the tray, on the sheets and for a screen reader", () => {
    const { g, yard, ui, button } = sitDown("bell");
    expect(pocketWords(g)).toBe("In your pocket: a supper bell.");
    expect(pocketWords(g, true)).toBe("");
    expect(pocketSay(g)).toContain("a supper bell");
    button();
    expect(hintFor(g, ui, yard.lesson, yard.layout)).toBe(pocketHint("bell"));
    g.pocket!.used = 4;
    expect(pocketWords(g, true)).toBe("The supper bell was rung on wave 4.");
    const tin = sitDown("treats").g;
    expect(pocketSay(tin)).toContain("There are two in it");
    Object.assign(tin.pocket!, { used: 3, had: 1 });
    expect([pocketSay(tin).includes("There is one in it"), pocketWords(tin), pocketWords(tin, true)]).toEqual([
      true, "A treat was given on wave 3. There is one go left in it.", "A treat was given on wave 3.",
    ]);
    tin.pocket!.had = 2;
    expect([pocketSay(tin), pocketWords(tin)]).toEqual(["", "Both treats were given, the first on wave 3."]);
    expect(pocketSay(g)).toBe("");
  });

  it("is offered on the nights off the road as well", () => {
    expect(SPECIALS.some((l) => takesPocket(l))).toBe(true);
  });
});
