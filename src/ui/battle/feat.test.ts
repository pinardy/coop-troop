import { describe, expect, it } from "vitest";
import { HZ, UNDO_TICKS, challengeStands, undo, type Challenge, type Game } from "../../game";
import { put, ticks, yard } from "../../game/testkit";
import { makeLayout } from "../../render/layout";
import type { Ui } from "../../render/scene";
import { featLine, hintFor, meetFeat, type Lesson } from "./words";

const ui = { flock: ["goldie"], selected: null, shooing: false, pointer: null, focus: null } as unknown as Ui;
const night = (challenge: Challenge, done = false) => {
  const g = yard({ challenge });
  const lesson: Lesson = { from: -1, learnt: true, gold: false };
  const line = () => (meetFeat(g, lesson, done), hintFor(g, ui, lesson, makeLayout(844, 390, 6)));
  return { g, line };
};
const said = (g: Game, done = false) => Object.values(featLine(g, challengeStands(g)!, done)).join(" / ");

describe("being told of the challenge", () => {
  it("is under the tray when it is met, for a while, and not again", () => {
    const { g, line } = night({ kind: "early", n: 2 });
    g.plan = Array.from({ length: 5 }, () => ({ big: false, spawns: [] }));
    expect(line()).toBe("");
    g.tally.early = 2;
    expect(line()).toBe("That is the challenge met: 2 waves sent early. Now hold the yard.");
    g.tick += 5 * HZ;
    expect(line()).toBe("");
    g.tally.early = 3;
    expect(line()).toBe("");
  });

  it("says that it can still be put right, and then that it cannot", () => {
    const { g, line } = night({ kind: "maxBirds", n: 1 });
    line();
    put(g, "goldie", 0, 0);
    expect(line()).toBe("");
    put(g, "tom", 0, 4);
    expect(line()).toBe("One over the 1. Undo, or the challenge is missed.");
    undo(g);
    expect(line()).toBe("");
    put(g, "tom", 0, 4);
    expect(line()).not.toBe("");
    ticks(g, UNDO_TICKS);
    expect(line()).toBe("More than 1 chickens. That is the challenge missed.");
  });

  it("is not news when a night is taken up again, nor when it was met another night", () => {
    const kept = night({ kind: "without", birds: ["tom"] });
    put(kept.g, "tom", 0, 4);
    expect(kept.line()).toBe("");
    const again = night({ kind: "without", birds: ["tom"] }, true);
    again.line();
    put(again.g, "tom", 0, 4);
    expect(again.line()).toBe("");
  });
});

it("the pause sheet says how far along it is", () => {
  const { g } = night({ kind: "maxBirds", n: 2 });
  expect(said(g)).toBe("Challenge / 0 so far.");
  put(g, "goldie", 0, 0);
  put(g, "tom", 0, 4);
  expect(said(g)).toBe("Challenge / 2 so far: no more.");
  put(g, "tom", 1, 4);
  expect(said(g)).toBe("Challenge / 3 now: undo one.");
  ticks(g, UNDO_TICKS);
  expect(said(g)).toBe("Challenge missed / That is 3.");
  expect(said(g, true)).toBe("Already met / That is 3.");
  g.level = { ...g.level, challenge: { kind: "early", n: 4 } };
  g.plan = Array.from({ length: 9 }, () => ({ big: false, spawns: [] }));
  expect(said(g)).toBe("Challenge / 0 of 4 so far.");
});
