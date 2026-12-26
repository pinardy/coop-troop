import { expect, it } from "vitest";
import { CALENDAR, CART_NIGHTS, FLOCK, FLOCK_ORDER, HZ, LEVELS, botStep, newGame, pickLoadout, step, type FlockId } from "../../game";
import { makeLayout } from "../../render/layout";
import type { Ui } from "../../render/scene";
import { cartHint, cartNotes, cartTally } from "./cartWords";
import { eyebrowOf, groundNotes } from "./words";

const l = makeLayout(844, 390, 6);
const ui = { keys: false } as Ui;
const over = (row: number, col: number, selected: FlockId) => ({ ...ui, selected, pointer: { x: l.fx + (col + 0.5) * l.cell, y: l.fy + (row + 0.5) * l.cell } }) as Ui;

it("tells what is on the road on the sheet before it, and says nothing of one anywhere else", () => {
  for (const level of CART_NIGHTS) {
    expect(cartNotes(level).length, level.name).toBeLessThanOrEqual(3);
    expect(groundNotes(level)).toEqual(expect.arrayContaining(cartNotes(level)));
    expect(cartNotes(level)[0]).toContain(`${level.cart!.every} seconds`);
  }
  expect(cartNotes(CART_NIGHTS[2]).join(" ")).toContain("Tom");
  for (const other of [...LEVELS, ...CALENDAR]) expect(cartNotes(other)).toEqual([]);
  expect(eyebrowOf({ level: CART_NIGHTS[1], hard: false, kept: 0 } as never)).toContain("2 of 5");
});

it("says what is on its way to a square a card is held over, and what becomes of her", () => {
  const g = newGame(CART_NIGHTS[2], 11), t = { kind: "bough" as const, row: 1, col: 5 };
  g.cart!.things = [t];
  const said = (kind: FlockId) => cartHint(g, over(t.row, t.col - 2, kind), l);
  expect(said("henrietta")).toBe(`A low bough gets here in 2 moves. It will sweep ${FLOCK.henrietta.name} off.`);
  expect(said("tom")).toContain("Tom will break it.");
  expect(said("pip")).toContain("Pip will duck.");
});

it("has something to say as each is played, short enough for a phone, and never of nothing", () => {
  for (const level of CART_NIGHTS) {
    const g = newGame(level, 11), hand = pickLoadout(FLOCK_ORDER, level), said = new Set<string>();
    while (g.status === "playing" && g.tick < 150 * HZ) {
      if (g.tick % 60 === 0) {
        said.add(cartHint(g, ui, l));
        for (const kind of ["henrietta", "tom", "puddles", "pip"] as const) for (let col = 0; col < 9; col++) said.add(cartHint(g, over(g.tick % 5, col, kind), l));
      }
      botStep(g, hand);
      step(g);
    }
    said.delete("");
    expect(said.size, level.name).toBeGreaterThan(3);
    for (const line of said) expect(line.length, line).toBeLessThanOrEqual(110);
    for (const line of [...said, cartTally(g)]) expect(line).not.toMatch(/undefined|NaN/);
  }
});
