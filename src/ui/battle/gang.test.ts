import { describe, expect, it } from "vitest";
import { ACTS, ACT_ORDER, FLOCK_ORDER, GANG_NIGHTS, lossAdvice, newGame, partnerOf, spawn, type ActId, type Game, type RaiderId } from "../../game";
import { ticks, yard } from "../../game/testkit";
import { actLines, actTitle, adviceOnAct } from "../../render/hud/gangadvice";
import { makeLayout } from "../../render/layout";
import type { Ui } from "../../render/scene";
import { hintFor, meetAct, type Lesson } from "./words";

const ui = { flock: ["goldie"], selected: null, shooing: false, pointer: null, focus: null } as unknown as Ui;
const quiet = () => yard({ gang: [], set: "gang" });
const send = (g: Game, act: ActId, x: number, kind: RaiderId = ACTS[act].lead) => {
  spawn(g, kind, 2, false, undefined, act);
  const r = g.raiders.find((o) => o.with?.lead && o.with.act === act)!;
  r.x = x;
  return r;
};

describe("being told about raiders who have arranged something", () => {
  it("is under the tray the first time one is out of the hedge, and not again", () => {
    const g = quiet();
    const lesson: Lesson = { from: -1, learnt: true, gold: false };
    const line = () => (meetAct(g, lesson), hintFor(g, ui, lesson, makeLayout(844, 390, 6)));
    const r = send(g, "ladder", 9.5);
    expect(line()).toBe("");
    r.x = 8.9;
    expect(line()).toBe("Foxes with a ladder: see one of them off and it is dropped.");
    g.tick += 600;
    expect(line()).toBe("");
    send(g, "howl", 8.5);
    expect(line()).toBe("A wolf who sings: throw enough at him and he stops.");
  });

  it("is on the panel, by the cards there are, for either of them and only while it lasts", () => {
    for (const act of ACT_ORDER) for (const hand of [[], ["ziggy", "shelly"], [...FLOCK_ORDER]] as const) {
      const g = quiet();
      const r = send(g, act, 6);
      for (const o of [r, partnerOf(g, r) ?? r]) {
        const lines = actLines(g, o, hand)!;
        expect(lines.length, act).toBeGreaterThan(0);
        for (const s of lines) expect(s.length, s).toBeLessThan(90);
      }
      delete r.with;
      expect(actLines(g, r, hand)).toBeNull();
    }
    const g = quiet();
    expect(actLines(g, send(g, "rider", 6), ["rusty"])![1]).toBe("Rusty's crow has her off.");
    expect(actLines(g, send(g, "rider", 6), ["goldie"])![1]).toBe("Keep somebody further back who throws.");
  });

  it("is called the same whichever of the two is asked about", () => {
    for (const [kind, name] of [["badger", "Badger with a rider"], ["bruin", "Bruin with a rider"]] as const) {
      const g = quiet();
      const r = send(g, "rider", 6, kind);
      expect([r, partnerOf(g, r)!].map((o) => actTitle(g, o))).toEqual([name, name]);
    }
  });

  it("says how much more a wolf will take, and how long there is before a fox is out", () => {
    const g = quiet();
    const wolf = send(g, "howl", 8.2);
    ticks(g, 5);
    wolf.hp -= 100;
    expect(actLines(g, wolf, [])![0]).toContain("Another 320 off him");
    const mole = send(g, "hole", 1.9);
    ticks(g, 2);
    expect(actLines(g, mole, [])![0]).toContain("The fox is out in 4.");
  });

  it("is on the sheet beforehand, with only those who are to be had", () => {
    for (const act of ACT_ORDER) expect(adviceOnAct(act, ["ziggy", "goldie"]).good).toEqual(ACTS[act].good.includes("ziggy") ? ["ziggy"] : []);
  });
});

describe("a night lost to a pair", () => {
  const lost = (act: ActId, kind: RaiderId, hand: Parameters<typeof lossAdvice>[1]) => {
    const g = newGame(GANG_NIGHTS[4], 1);
    g.tally.eaten[2] = 1;
    const r = send(g, act, 3);
    const o = [r, partnerOf(g, r)].find((a) => a?.kind === kind)!;
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: kind, corn: 0 });
    o.x = -1.1;
    return lossAdvice(g, hand);
  };
  it("says which it was, and what would have broken it up with the cards there were", () => {
    expect(lost("rider", "weasel", ["ziggy"])).toContain("Ziggy's quills");
    expect(lost("rider", "badger", [])).toContain("With a weasel up on his back");
    expect(lost("ladder", "fox", ["puddles"])).toContain("Puddles's stones");
    expect(lost("hole", "mole", ["shelly"])).toContain("Shelly in the second square");
    for (const act of ["rider", "ladder", "hole"] as const) expect(lost(act, ACTS[act].second!, [])).not.toMatch(/Ziggy|Puddles|Rusty|Pepper|Shelly|Olive/);
  });

  it("says so when it was the wolf's doing", () => {
    const g = newGame(GANG_NIGHTS[2], 1);
    g.tally.eaten[2] = 1;
    const wolf = send(g, "howl", 8.2);
    wolf.with = { act: "howl", id: 0, lead: true, t: 200, sat: 200, at: wolf.hp };
    spawn(g, "fox", 2);
    g.raiders[1].x = -1.1;
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0 });
    expect(lossAdvice(g, ["goldie"])).toContain("A wolf was howling");
  });
});
