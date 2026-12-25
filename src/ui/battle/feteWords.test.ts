import { expect, it } from "vitest";
import { CALENDAR, FLOCK_ORDER, HZ, LEVELS, botStep, newGame, pickLoadout, step } from "../../game";
import type { Ui } from "../../render/scene";
import { feteHint, feteNotes, feteTally } from "./feteWords";
import { eyebrowOf, groundNotes } from "./words";

const ui = { keys: false } as Ui;

it("tells each night's rule once on the sheet before it, and no other night's", () => {
  const all = CALENDAR.map((l) => feteNotes(l));
  expect(all.every((n) => n.length === 1)).toBe(true);
  expect(new Set(all.flat()).size).toBe(CALENDAR.length);
  for (const l of CALENDAR) expect(groundNotes(l)).toContain(feteNotes(l)[0]);
  for (const l of LEVELS) expect(feteNotes(l)).toEqual([]);
  expect(eyebrowOf({ level: CALENDAR[0], hard: false, kept: 0 } as never)).toBe("A night by the calendar");
});

it("has something to say of each as it is played, short enough for a phone, and never of nothing", () => {
  for (const level of CALENDAR) {
    const g = newGame(level, 11), hand = pickLoadout(FLOCK_ORDER, level), said = new Set<string>();
    while (g.status === "playing" && g.tick < 150 * HZ) {
      if (g.tick % 5 === 0) for (const keys of [false, true]) said.add(feteHint(g, { ...ui, keys }));
      botStep(g, hand);
      step(g);
    }
    said.delete("");
    // The snowmen are there to be seen, and speak for themselves.
    if (level.fete !== "snowmen") expect(said.size, level.name).toBeGreaterThan(0);
    for (const line of said) expect(line.length, line).toBeLessThanOrEqual(95);
    for (const line of [...said, feteTally(g)]) expect(line).not.toMatch(/undefined|NaN/);
  }
});
