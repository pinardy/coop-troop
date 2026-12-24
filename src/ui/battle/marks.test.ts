import { describe, expect, it } from "vitest";
import { LEVELS, MARK_ORDER } from "../../game";
import { raider, put, yard } from "../../game/testkit";
import { markLines } from "../../render/hud/detail";
import { makeLayout } from "../../render/layout";
import type { Ui } from "../../render/scene";
import { hintFor, meetMark, type Lesson } from "./words";

const ui = { flock: ["goldie"], selected: null, shooing: false, pointer: null, focus: null } as unknown as Ui;

describe("being told about a mark", () => {
  it("is under the tray the first time one is out of the hedge, for a while, and not again", () => {
    const g = yard({ pool: LEVELS[5].pool });
    const lesson: Lesson = { from: -1, learnt: true, gold: false, marks: ["quick"], mark: null };
    const line = () => (meetMark(g, lesson), hintFor(g, ui, lesson, makeLayout(844, 390, 6)));
    raider(g, "fox", 1, 6, { mark: "quick" });
    const r = raider(g, "bucket", 2, 9.5, { mark: "rowdy" });
    expect(line()).toBe("");
    r.x = 8.9;
    expect(line()).toBe("A rowdy bucket fox: see it off first.");
    g.tick += 600;
    expect(line()).toBe("");
    expect(lesson.marks).toEqual(["quick", "rowdy"]);
  });

  it("is on the panel, for the cards there are, with where a sneaky one is going and what it is worth", () => {
    const g = yard();
    for (const mark of MARK_ORDER) {
      const lines = markLines(g, raider(g, "fox", 2, 7, { mark }), ["goldie"]);
      expect(lines).toHaveLength(3);
      expect(lines[2]).toBe("Worth 50 corn when it is seen off.");
    }
    expect(markLines(g, raider(g, "fox", 2, 7, { mark: "quick" }), ["clover"])[1]).toBe("Honey takes all of that off it.");
    put(g, "henrietta", 1, 0);
    const r = raider(g, "fox", 2, 7, { mark: "sneaky" });
    expect(markLines(g, r, [])[0]).toBe("Half way along, it slips into the fourth lane.");
    r.spent = true;
    expect(markLines(g, r, [])[0]).toBe("It has changed lanes, and will not again.");
    expect(markLines(g, raider(g, "fox", 2, 7), [])).toEqual([]);
  });
});
