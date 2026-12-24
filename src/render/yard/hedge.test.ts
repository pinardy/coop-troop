import { describe, expect, it } from "vitest";
import { DEN_YARDS, HZ, LEVELS, STAND_YARDS, callEarly, clearSand, letIn, newGame, raid, sandboxLevel, step, versusLevel, type Game, type Spawn } from "../../game";
import { raider, ticks, yard } from "../../game/testkit";
import { AHEAD, stirring } from "./hedge";

const lanes = (g: Game) => stirring(g).flatMap((on, row) => (on ? [row] : []));
/** A yard with a raid under way, and these still to come. */
const raided = (...queue: Spawn[]) => Object.assign(yard(), { wave: 1, queue });

describe("the hedge stirring", () => {
  it("is in the lane of whoever is next, a second and a half ahead, and stops when they are out", () => {
    const g = raided({ at: 300, kind: "fox", row: 3 }, { at: 700, kind: "mole", row: 1 });
    const seen: string[] = [];
    ticks(g, 800, () => void seen.push(lanes(g).join()));
    expect([seen.indexOf("3") + 1, seen.lastIndexOf("3") + 1]).toEqual([300 - AHEAD, 299]);
    expect([seen.indexOf("1") + 1, seen.lastIndexOf("1") + 1]).toEqual([700 - AHEAD, 699]);
  });

  it("is once for a lane, however many are coming down it", () => {
    const g = raided(...[2, 2, 0, 2, 0].map((row, i): Spawn => ({ at: 20 + i * 5, kind: "fox", row })), { at: 900, kind: "fox", row: 4 });
    expect(lanes(g)).toEqual([0, 2]);
  });

  it("comes before everybody in every raid that comes on the clock, and changes nothing", () => {
    const g = newGame(LEVELS[4], 11), h = newGame(LEVELS[4], 11);
    let met = 0;
    for (let i = 0; i < 70 * HZ && g.status === "playing"; i++) {
      const said = lanes(g);
      const had = new Set(g.raiders.map((r) => r.id));
      step(g);
      step(h);
      for (const r of g.raiders) if (!had.has(r.id)) {
        met++;
        expect(said).toContain(r.row);
      }
    }
    expect(met).toBeGreaterThan(2);
    expect(g).toEqual(h);
  });

  it("is not for Slink while he is still out there from the last time", () => {
    const g = raided({ at: 10, kind: "slink", row: 2 });
    expect(lanes(g)).toEqual([2]);
    raider(g, "slink", 0, 4);
    expect(lanes(g)).toEqual([]);
  });

  it("is not while a last stand is being set out, and is once it has begun", () => {
    const g = newGame(STAND_YARDS[0], 1);
    ticks(g, 120);
    expect(lanes(g)).toEqual([]);
    callEarly(g);
    step(g);
    expect(lanes(g).length).toBeGreaterThan(0);
  });

  it("is never where somebody is playing the raiders", () => {
    const den = newGame(DEN_YARDS[0], 1);
    den.queue = [{ at: 10, kind: "fox", row: 1 }];
    expect(lanes(den)).toEqual([]);
    const vs = newGame(versusLevel(0), 1);
    vs.tick = 60 * HZ;
    vs.corn = vs.mate!.corn = 999;
    expect(raid(vs, "fox", 1)).toBe(true);
    expect(lanes(vs)).toEqual([]);
  });

  it("is for a wave that is sent for in the sandbox, and not for one raider let in by hand", () => {
    const g = newGame(sandboxLevel(LEVELS[4]), 1);
    ticks(g, 200);
    expect(lanes(g)).toEqual([]);
    letIn(g, "fox", 2);
    expect(lanes(g)).toEqual([]);
    clearSand(g, false);
    callEarly(g);
    step(g);
    expect(g.queue.length).toBeGreaterThan(0);
    g.waveClock = g.queue[0].at - 1;
    expect(lanes(g)).toContain(g.queue[0].row);
  });
});
