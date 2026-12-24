import { describe, expect, it } from "vitest";
import { HZ, WEATHER_WARNING, act, birdAt, lossAdvice, promote, windOf, type Game } from "../index";
import { reachOf } from "../../render/yard/reach";
import { put, raider, run, yard } from "../testkit";

const foe = (g: Game, x: number, row = 2) => raider(g, "badger", row, x, { hp: 1e5, maxHp: 1e5, armor: 0 });
/** Keeps a raider where it is and says how much it lost in so many seconds. */
function lost(g: Game, x: number, seconds = 6, row = 2) {
  const r = foe(g, x, row);
  run(g, seconds, () => { r.x = x; });
  return 1e5 - r.hp;
}

describe("Olive", () => {
  it("throws at what is behind her in her lane and at nothing else", () => {
    const at = (x: number, row = 2) => {
      const g = yard();
      put(g, "olive", 2, 5);
      return lost(g, x, 6, row);
    };
    expect(at(2)).toBeGreaterThan(150);
    expect(at(7)).toBe(0);
    expect(at(2, 1)).toBe(0);
  });

  it("takes a raider on from just the place where the throwers beside her let it go", () => {
    const with1 = (kind: "olive" | "henrietta", x: number) => {
      const g = yard();
      put(g, kind, 2, 4);
      return lost(g, x) > 0;
    };
    for (let x = 3.5; x < 5; x += 0.05) expect(with1("olive", x), String(x)).toBe(!with1("henrietta", x));
  });

  it("sees off a mole that has come up behind her, and a hawk that has gone over", () => {
    for (const kind of ["mole", "hawk"] as const) {
      const g = yard();
      put(g, "tom", 2, 7).kind = "olive";
      const r = raider(g, kind, 2, 8.9);
      expect(run(g, 60, () => r.hp <= 0), kind).toBe(true);
      expect(g.bales[2].state, kind).toBe("ready");
    }
  });

  it("throws harder into the wind that is against the rest, and not so far into the one that is with them", () => {
    const blown = (way: 1 | -1, x: number) => {
      const g = yard({ weather: "wind" });
      put(g, "olive", 2, 8);
      const r = foe(g, x);
      const hold = () => {
        r.x = x;
        Object.assign(g.weather!, { way, t: WEATHER_WARNING * HZ + 9 });
      };
      hold();
      run(g, 6, hold);
      return windOf(g) === way ? 1e5 - r.hp : NaN;
    };
    expect(blown(-1, 1)).toBeGreaterThan(0);
    expect(blown(-1, 6)).toBeGreaterThan(blown(1, 6));
    expect(blown(1, 6)).toBeGreaterThan(0);
    expect(blown(1, 1)).toBe(0);
  });

  it("throws olives that go no further than the wall", () => {
    const g = yard();
    put(g, "olive", 2, 8);
    const r = foe(g, 4);
    run(g, 0.5, () => { r.x = 4; });
    r.hp = 0;
    expect(g.shots).toHaveLength(1);
    run(g, 3);
    expect(g.shots).toHaveLength(0);
  });

  it("is shown to reach the squares behind her, and they are where she hits", () => {
    const g = yard();
    const lit = reachOf(g, "olive", 2, 4);
    expect(lit.every((c) => c.row === 2 && c.col <= 4)).toBe(true);
    expect(lit.map((c) => c.col).sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it("is spoken of when hers was the only one in a lane that was lost", () => {
    const g = yard();
    put(g, "olive", 2, 4);
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0 });
    expect(lossAdvice(g, ["goldie", "olive"])).toMatch(/Olive throws behind her/);
  });

  it("makes them slip with the second promotion, and does not shove them on towards the bales", () => {
    const g = yard();
    put(g, "olive", 2, 6);
    promote(g, 2, 6, 2);
    const r = foe(g, 4);
    let [dazed, x] = [0, r.x];
    run(g, 5, () => {
      if (r.daze > 0) dazed++;
      // Its own pace and no more.
      expect(x - r.x).toBeLessThan(0.03);
      x = r.x;
    });
    expect(dazed).toBeGreaterThan(20);
  });

  it("keeps her power until somebody has got past", () => {
    const g = yard();
    const b = put(g, "olive", 2, 5);
    promote(g, 2, 5, 1);
    b.power = 0;
    const front = foe(g, 8);
    run(g, 0.1, () => { front.x = 8; });
    expect(act(g, { k: "power", row: 2, col: 5 })).toBe(false);
    const back = foe(g, 2, 1);
    expect(act(g, { k: "power", row: 2, col: 5 })).toBe(true);
    run(g, 2, () => { back.x = 2; front.x = 8; });
    expect(back.hp).toBeLessThan(1e5);
    expect(birdAt(g, 2, 5)).toBe(b);
  });
});
