import { describe, expect, it } from "vitest";
import { BEND, HZ, ROWS, SPECIALS, act, bendAt, bendOf, callEarly, crossingIn, endsIn, lossAdvice, newGame, type Level, type Raider } from "../index";
import { put, raider, run, ticks, yard as quiet } from "../testkit";

const NIGHT = SPECIALS.find((l) => l.id === 104)!;
const cross: [number, number][] = [[0, 5], [3, 5]];
const yard = (over: Partial<Level> = {}) => quiet({ terrain: { cross }, ...over });
const lanes = (r: Raider, n: number, g: ReturnType<typeof yard>) => {
  const seen = [r.row];
  ticks(g, n, () => { if (r.row !== seen[seen.length - 1]) seen.push(r.row); });
  return seen;
};

describe("paths that cross", () => {
  it("takes whoever is on foot into the lane beside, once, and leaves the middle lane alone", () => {
    for (const [from, to] of [[0, 1], [1, 0], [2, 2], [3, 4], [4, 3]]) {
      const g = yard();
      const r = raider(g, "fox", from, 6);
      expect(endsIn(g.level.terrain, r)).toBe(to);
      ticks(g, 10 * HZ, () => {
        expect(r.row).toBe(r.x > 5 ? from : to);
        expect(endsIn(g.level.terrain, r)).toBe(to);
      });
      expect(r.x).toBeLessThan(4);
    }
  });

  it("is nothing to a raider in the air or under the ground", () => {
    for (const kind of ["hawk", "magpie", "mole"] as const) {
      const g = yard();
      const r = raider(g, kind, 0, 7);
      ticks(g, 15 * HZ, () => { if (r.flying || r.under) expect([r.row, bendOf(g.level.terrain, r), endsIn(g.level.terrain, r)]).toEqual([0, 0, 0]); });
    }
  });

  it("sends one that is crowed back over it home the way it came, and never into a third lane", () => {
    const g = yard();
    put(g, "rusty", 1, 3);
    const r = raider(g, "fox", 0, 5.1);
    const seen = lanes(r, 40 * HZ, g);
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.every((row, i) => row === (i % 2 ? 1 : 0))).toBe(true);
  });

  it("is walked in the lane it comes out in, so that is where it is hit, bitten and let in", () => {
    const g = yard();
    const hen = put(g, "henrietta", 1, 0);
    const r = raider(g, "badger", 0, 6);
    ticks(g, 60 * HZ, () => { if (r.x > 5.01) expect(r.hp).toBe(r.maxHp); return r.x < 4; });
    expect(r.hp).toBeLessThan(r.maxHp);
    hen.hp = 1;
    g.bales[1].state = "gone";
    g.birds = [];
    run(g, 60);
    expect([g.status, g.lostRow]).toEqual(["lost", 1]);
  });

  it("leaves a bale to go straight, over whoever is in its own lane at the time", () => {
    const g = yard();
    raider(g, "fox", 0, 0);
    const past = raider(g, "badger", 0, 7);
    const crossed = raider(g, "badger", 1, 3, { daze: 9999 });
    run(g, 4);
    expect(g.raiders).toEqual([crossed]);
    expect(past.hp).toBeLessThan(0);
  });

  it("keeps rats on the path their coat was on, when it falls just past the crossing", () => {
    const g = yard();
    raider(g, "coat", 3, 4.8, { hp: 1 });
    put(g, "henrietta", 3, 0);
    run(g, 20, () => g.raiders.length === 2);
    expect(g.raiders.map((r) => [r.x > 5, r.row])).toEqual([[false, 3], [true, 4]]);
    expect(g.raiders.map((r) => endsIn(g.level.terrain, r))).toEqual([3, 3]);
  });

  it("does not lose a boss, whatever lane they take it into their head to be in", () => {
    for (const kind of ["reynard", "bruin"] as const) {
      const g = yard();
      for (let row = 0; row < ROWS; row++) put(g, "tom", row, 1);
      const r = raider(g, kind, 0, 9);
      ticks(g, 90 * HZ, () => { expect(Number.isInteger(r.row) && r.row >= 0 && r.row < ROWS).toBe(true); });
      expect(r.x).toBeLessThan(8);
    }
  });

  it("is drawn in one piece: a path is in the same place on both sides of the crossing, and in its lane at the ends", () => {
    const t = { cross };
    for (const [row, to] of [[0, 1], [4, 3]]) {
      expect(crossingIn(t, row)).toEqual({ x: 5, to });
      let was = row;
      for (let x = 9; x > 0; x -= 0.01) {
        const lane = x > 5 ? row : to;
        const at = lane + bendAt(t, lane, x);
        expect(Math.abs(at - was)).toBeLessThan(0.02);
        was = at;
      }
      expect(was).toBe(to);
      expect(bendAt(t, row, 5 + BEND)).toBeCloseTo(0);
    }
    expect(bendAt(t, 2, 5)).toBe(0);
    expect(bendAt(undefined, 0, 5)).toBe(0);
  });
});

describe("Crossroads", () => {
  it("brings the raiders with tricks, and says so when a lane where a path comes out is empty", () => {
    const plan = newGame(NIGHT, 7919).plan.flatMap((w) => w.spawns.map((s) => s.kind));
    for (const k of ["coat", "hedgehog", "newt"] as const) expect(plan).toContain(k);
    const g = newGame({ ...NIGHT, startCorn: 500 }, 1);
    act(g, { k: "place", bird: "henrietta", row: 1, col: 0 }, 0);
    Object.assign(g, { status: "lost", lostRow: 0, lostTo: "fox" });
    expect(lossAdvice(g, ["henrietta"])).toContain("past the crossing");
    expect(callEarly(g)).toBe(-1);
  });
});
