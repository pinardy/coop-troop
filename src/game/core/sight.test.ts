import { describe, expect, it } from "vitest";
import {
  CLEAR_TICKS, COLS, FLOCK, FLOCK_ORDER, HZ, LEVELS, RAIDERS, ROWS, dealtLevel, fogAt, newGame, nextWave, settle, whoComes,
  type FlockId, type RaiderId, type Rank, type Terrain,
} from "../index";
import { gawpsAt } from "../birds/helpers";
import { raider, run, yard } from "../testkit";
import type { Layer } from "../../render/yard/field";
import { makeLayout } from "../../render/layout";
import { Mist } from "../../render/yard/mist";
import { gainOf, helpsOf, reachOf } from "../../render/yard/reach";

const FOG: Terrain = { fog: 6 };

/** Whether a bird harms a raider standing in the middle of a square, going by the engine. */
function harms(kind: FlockId, row: number, col: number, r: number, c: number, terrain?: Terrain, rank: Rank = 0): boolean {
  const g = yard({ terrain });
  settle(g, kind, row, col).rank = rank;
  const it = raider(g, "badger", r, c + 0.5);
  it.hp = it.maxHp = 1e6;
  // Held where it is, so that what is being asked about is that square and no other.
  run(g, kind === "shelly" ? 0.1 : 6, () => {
    it.x = c + 0.5;
    it.push = 0;
    for (const b of g.birds) b.hp = 1e6;
  });
  return it.hp < 1e6;
}

describe("what a bird would reach", () => {
  // Flo does nothing to raiders, Dolly only calls them over and Minty only stops them: theirs are below.
  const kinds = FLOCK_ORDER.filter((k) => !["goldie", "tom", "shelly", "flo", "dolly", "minty"].includes(k));
  for (const [name, terrain] of [["on a clear night", undefined], ["in fog", FOG]] as const) {
    for (const kind of kinds) {
      it(`${FLOCK[kind].name} ${name}: the squares lit are the squares she hits`, () => {
        for (const [row, col] of [[2, 1], [0, 4], [4, 6]]) {
          const g = yard({ terrain });
          const lit = reachOf(g, kind, row, col);
          for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
            const here = lit.find((o) => o.row === r && o.col === c);
            // Half-lit squares are only reached in part, so the middle of one proves nothing.
            if (here && here.strength < 1) continue;
            // On her own square she is stood on, and a boot can jolt what is only just behind the one who threw it.
            if (r === row && c === col) continue;
            if (kind === "duke" && c < col) continue;
            expect(harms(kind, row, col, r, c, terrain), `${kind} at ${row},${col} and a raider at ${r},${c}`).toBe(!!here);
          }
        }
      });
    }
  }

  it("Minty's are where a raider is handed a glass, and in the sun those she keeps cool as well", () => {
    for (const [row, col] of [[2, 1], [0, 4], [4, 6]]) {
      const lit = reachOf(yard(), "minty", row, col);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const here = lit.find((o) => o.row === r && o.col === c);
        if ((here && here.strength < 1) || (r === row && c === col)) continue;
        const g = yard();
        settle(g, "minty", row, col);
        const it = raider(g, "badger", r, c + 0.5);
        run(g, 1.5, () => void (it.x = c + 0.5));
        expect(it.sip !== undefined, `${row},${col} and a raider at ${r},${c}`).toBe(!!here);
      }
    }
    const hot = reachOf(yard({ heat: { from: 2, to: 2 } }), "minty", 2, 4);
    expect(hot.filter((o) => o.aid)).toHaveLength(7);
    expect(new Set(hot.map((o) => `${o.row} ${o.col}`)).size).toBe(hot.length);
  });

  it("a jolt is a hint, in the lanes either side of Duke's", () => {
    const lit = reachOf(yard(), "duke", 2, 3);
    expect(lit.filter((o) => o.row === 2 && o.col >= 3).every((o) => o.strength === 1)).toBe(true);
    for (const r of [1, 3]) expect(lit.filter((o) => o.row === r).map((o) => [o.col, o.strength])).toEqual([3, 4, 5, 6, 7, 8].map((c) => [c, 0.5]));
    expect(lit.some((o) => o.row === 0 || o.row === 4)).toBe(false);
  });

  // The five whose promotion changes who she reaches. Dot's changes who the rest can.
  for (const [name, terrain] of [["on a clear night", undefined], ["in fog", FOG]] as const) for (const [kind, rank] of [
    ["rusty", 1], ["rusty", 2], ["duke", 1], ["pip", 1], ["pip", 2], ["dot", 2], ["ember", 1], ["ember", 2],
  ] as const) {
    it(`${FLOCK[kind].name} promoted the ${rank === 1 ? "first" : "second"} way, ${name}: the same again`, () => {
      for (const [row, col] of [[2, 1], [0, 4], [4, 6]]) {
        const lit = reachOf(yard({ terrain }), kind, row, col, rank);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const here = lit.find((o) => o.row === r && o.col === c);
          if ((here && here.strength < 1) || (r === row && c === col) || (kind === "duke" && c < col)) continue;
          expect(harms(kind, row, col, r, c, terrain, rank), `${kind} at ${row},${col} and a raider at ${r},${c}`).toBe(!!here);
        }
      }
    });
  }

  it("a mother hen and a rallying cry do for just the squares lit for them", () => {
    for (const kind of ["goldie", "rusty"] as const) for (const [row, col] of [[2, 1], [0, 4], [4, 8]]) {
      const g = yard();
      const lit = helpsOf(g, kind, row, col, 2);
      settle(g, kind, row, col).rank = 2;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (r !== row || c !== col) settle(g, "henrietta", r, c).hp = 60;
      // For Rusty to crow at.
      if (kind === "rusty") raider(g, "badger", row, Math.min(9, col + 1.5));
      run(g, 1.1);
      const helped = g.birds.filter((b) => b.kind === "henrietta" && (kind === "goldie" ? b.hp > 60 : b.rally > 0)).map((b) => [b.row, b.col]);
      expect(helped, kind).toEqual(lit.filter((o) => o.row !== row || o.col !== col).map((o) => [o.row, o.col]));
    }
  });

  it("Flo mends in just the squares lit for her", () => {
    for (const [row, col] of [[2, 1], [0, 4], [4, 8]]) {
      const lit = reachOf(yard(), "flo", row, col);
      expect(lit.every((o) => o.aid)).toBe(true);
      const g = yard();
      settle(g, "flo", row, col).rank = 2;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (r !== row || c !== col) settle(g, "henrietta", r, c).hp = 60;
      run(g, 1.6);
      expect(g.birds.filter((b) => b.kind === "henrietta" && b.hp > 60).map((b) => [b.row, b.col])).toEqual(lit.filter((o) => o.row !== row || o.col !== col).map((o) => [o.row, o.col]));
    }
  });

  it("raiders come over to Dolly from the squares lit beside her lane, and a magnet reaches the ones half lit", () => {
    for (const [kind, rank] of [["dolly", 0], ["dolly", 2], ["maggie", 0], ["maggie", 2]] as const) for (const [row, col] of [[2, 1], [0, 4], [4, 5]]) {
      const lit = reachOf(yard(), kind, row, col, rank);
      for (const r of [row - 1, row + 1]) for (let c = 0; c < COLS; c++) {
        if (r < 0 || r >= ROWS) continue;
        const here = lit.find((o) => o.row === r && o.col === c);
        // Of one she only reaches a part of, the middle proves nothing for Dolly, and there may be next to nothing left of it for Maggie.
        if (here && here.strength < 1 && (kind === "dolly" || c > col + 3)) continue;
        const g = yard();
        settle(g, kind, row, col).rank = rank;
        const it = raider(g, "bucket", r, c + 0.5);
        run(g, 0.05);
        expect(kind === "dolly" ? it.row === row : it.armor === 0, `${kind} at ${row},${col} and a raider at ${r},${c}`).toBe(!!here);
      }
    }
  });

  it("raiders stare at Dolly from the squares half lit in front of her", () => {
    for (const [row, col, rank] of [[2, 1, 0], [0, 4, 0], [2, 1, 2]] as const) {
      const lit = reachOf(yard(), "dolly", row, col, rank).filter((o) => o.row === row && o.col > col);
      expect(lit.every((o) => o.strength === 0.5)).toBe(true);
      const g = yard();
      settle(g, "dolly", row, col).rank = rank;
      const from = Array.from({ length: COLS - col - 1 }, (_, i) => col + 1 + i);
      expect(from.filter((c) => gawpsAt(g, raider(g, "fox", row, c + 0.1)))).toEqual(lit.map((o) => o.col));
    }
  });

  it("a big lantern lights the dark squares either side, and nothing where it is light already", () => {
    const g = yard({ terrain: FOG });
    expect(helpsOf(yard(), "dot", 2, 1, 2)).toEqual([]);
    const lit = helpsOf(g, "dot", 2, 1, 2).map((o) => [o.row, o.col]);
    const dark = () => [0, 1, 2, 3, 4].flatMap((r) => Array.from({ length: COLS }, (_, c) => [r, c]).filter(([, c]) => c >= fogAt(g, r)));
    const before = dark();
    settle(g, "dot", 2, 1).rank = 2;
    const after = JSON.stringify(dark());
    expect(lit).toEqual(before.filter((o) => !after.includes(JSON.stringify(o))));
  });

  it("what a promotion adds is only what she has not got", () => {
    const at = (kind: FlockId, terrain?: Terrain) => {
      const g = yard({ terrain });
      const b = settle(g, kind, 2, 2);
      return ([1, 2] as const).map((rank) => gainOf(g, b, rank));
    };
    const [voice, rally] = at("rusty");
    expect(voice.filter((o) => o.strength === 1).map((o) => o.col)).toEqual([6, 6, 6]);
    expect(rally).toHaveLength(27);
    expect(at("pip").map((o) => [...new Set(o.map((c) => c.row))])).toEqual([[], [1, 3]]);
    expect(at("henrietta")).toEqual([[], []]);
    // A wider jolt only carries further where the fog stops him short.
    expect(at("duke")).toEqual([[], []]);
    expect(at("duke", FOG)[0].map((o) => o.col)).toEqual([7, 7, 7]);
    expect(at("goldie").map((o) => o.length)).toEqual([0, 9]);
  });

  it("Goldie, Tom and Shelly have only the square they stand on", () => {
    for (const kind of ["goldie", "tom", "shelly"] as const) expect(reachOf(yard(), kind, 1, 2).map((o) => [o.row, o.col])).toEqual([[1, 2]]);
  });

  it("knows when a lane has been lit, and marks what is in the fog", () => {
    const g = yard({ terrain: FOG });
    const cols = (kind: FlockId) => reachOf(g, kind, 1, 2).map((o) => o.col);
    expect(cols("henrietta")).toEqual([2, 3, 4, 5]);
    expect(cols("dot")).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(reachOf(g, "dot", 1, 2).filter((o) => o.fog).map((o) => o.col)).toEqual([6, 7, 8]);
    g.clear[1] = 60;
    expect(cols("henrietta")).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(reachOf(g, "henrietta", 1, 2).some((o) => o.fog)).toBe(false);
  });
});

describe("answers to fog", () => {
  it("a crow clears three lanes for four seconds, and then it drifts back", () => {
    const g = yard({ terrain: FOG });
    settle(g, "rusty", 1, 3);
    raider(g, "badger", 1, 6.9);
    let told: number[] = [];
    run(g, 1.2, () => g.events.forEach((e) => { if (e.type === "clear") told = e.rows; }));
    expect(told).toEqual([0, 1, 2]);
    expect([0, 1, 2, 3, 4].map((r) => fogAt(g, r) > COLS)).toEqual([true, true, true, false, false]);
    g.raiders = [];
    const left = g.clear[1];
    expect(left).toBeGreaterThan(CLEAR_TICKS - HZ);
    run(g, 1);
    expect(g.clear[1]).toBe(left - HZ);
    run(g, 3.1);
    expect(g.clear).toEqual([0, 0, 0, 0, 0]);
    expect(fogAt(g, 1)).toBe(6);
  });

  it("while it is clear the hens can see in", () => {
    const g = yard({ terrain: FOG });
    settle(g, "henrietta", 1, 1);
    const fox = raider(g, "badger", 1, 8.5);
    run(g, 2);
    expect(fox.hp).toBe(RAIDERS.badger.hp);
    g.clear[1] = 3 * HZ;
    run(g, 3);
    expect(fox.hp).toBeLessThan(RAIDERS.badger.hp);
  });

  it("from the back, Rusty crows at a raider just inside the fog that his crow will not reach", () => {
    const hears = (col: number, x: number, terrain?: Terrain, kind: RaiderId = "fox") => {
      const g = yard({ terrain });
      settle(g, "rusty", 1, col);
      const fox = raider(g, kind, 0, x);
      let crowed = false;
      run(g, 1.1, () => { fox.x = x; crowed ||= g.events.some((e) => e.type === "crow"); });
      expect(fox.push).toBe(0);
      return crowed;
    };
    expect(hears(1, 7.3, FOG)).toBe(true);
    expect(hears(1, 8, FOG)).toBe(false);
    expect(hears(1, 7.3)).toBe(false);
    expect(hears(1, 7.3, FOG, "mole")).toBe(false);
    // Further out his crow carries into the fog, and he keeps it for shoving.
    expect(hears(3, 7.4, FOG)).toBe(false);
  });

  it("nothing is cleared, or said to be, on a night without fog", () => {
    const g = yard();
    settle(g, "rusty", 1, 3);
    raider(g, "fox", 1, 5);
    let told = false;
    run(g, 2, () => { told ||= g.events.some((e) => e.type === "clear"); });
    expect(told).toBe(false);
    expect(g.clear).toEqual([0, 0, 0, 0, 0]);
  });

  it("Dot's lantern lights her lane for as long as she stands in it", () => {
    const g = yard({ terrain: FOG });
    settle(g, "dot", 2, 3);
    settle(g, "henrietta", 2, 1);
    settle(g, "henrietta", 3, 1);
    expect([1, 2, 3].map((r) => fogAt(g, r) > COLS)).toEqual([false, true, false]);
    const lit = raider(g, "badger", 2, 8.6);
    const dark = raider(g, "badger", 3, 8.6);
    run(g, 4);
    expect(lit.hp).toBeLessThan(RAIDERS.badger.hp - 30);
    expect(dark.hp).toBe(RAIDERS.badger.hp);
    g.birds = g.birds.filter((b) => b.kind !== "dot");
    expect(fogAt(g, 2)).toBe(6);
  });

  it("one clod brings a hawk down and turns a magpie for home", () => {
    const g = yard();
    settle(g, "dot", 0, 1);
    settle(g, "dot", 1, 1);
    const hawk = raider(g, "hawk", 0, 7);
    const magpie = raider(g, "magpie", 1, 7);
    run(g, 2.5);
    expect(hawk.flying).toBe(false);
    expect(hawk.x).toBeGreaterThan(4);
    expect(magpie.fleeing).toBe(true);
    expect(magpie.loot).toBe(0);
  });
});

describe("who is coming next", () => {
  it("counts each kind, with a boss first", () => {
    const g = newGame(LEVELS[9], 3);
    g.wave = g.plan.length - 1;
    const who = whoComes(nextWave(g)!);
    expect(who[0]).toEqual({ kind: "bruin", n: 1 });
    expect(who.reduce((n, w) => n + w.n, 0)).toBe(g.plan[g.plan.length - 1].spawns.length);
    g.wave++;
    expect(nextWave(g)).toBeNull();
  });
});

describe("the fog on the screen", () => {
  /** The slices a frame draws: from, to and how thick. */
  const slices = (m: Mist) => {
    const out: { from: number; to: number; alpha: number }[] = [];
    const ctx = { globalAlpha: 1, drawImage: (_i: unknown, _sx: number, sy: number, _w: number, h: number) => out.push({ from: sy, to: sy + h, alpha: ctx.globalAlpha }) };
    const l = makeLayout(844, 390, 6);
    m.draw(ctx as unknown as CanvasRenderingContext2D, l, l.u * 2, { canvas: { width: 900, height: 700 }, x: 700, y: 60 } as unknown as Layer, 700);
    expect(ctx.globalAlpha).toBe(1);
    return out;
  };

  it("is one piece while every lane is as foggy as the next, and none once all are clear", () => {
    const g = yard({ terrain: FOG });
    const m = new Mist();
    m.step(g);
    expect(slices(m)).toEqual([{ from: 0, to: 700, alpha: 1 }]);
    g.clear.fill(999);
    for (let i = 0; i < HZ / 2; i++) m.step(g);
    expect(slices(m)).toEqual([]);
  });

  it("clears one lane over half a second, in whole slices that meet", () => {
    const g = yard({ terrain: FOG });
    const m = new Mist();
    g.clear[2] = 999;
    for (let i = 0; i < HZ / 4; i++) m.step(g);
    const half = slices(m);
    expect(Math.min(...half.map((s) => s.alpha))).toBeCloseTo(0.5, 1);
    expect(half[0].from).toBe(0);
    expect(half[half.length - 1].to).toBe(700);
    half.forEach((s, i) => { expect(Number.isInteger(s.from) && Number.isInteger(s.to)).toBe(true); if (i) expect(s.from).toBe(half[i - 1].to); });
    for (let i = 0; i < HZ / 4; i++) m.step(g);
    // The middle of the lane is bare.
    const l = makeLayout(844, 390, 6);
    const mid = (l.fy + 250) * l.u * 2 - 60;
    expect(slices(m).some((s) => s.from <= mid && s.to >= mid)).toBe(false);
  });
});

describe("the daily yard", () => {
  const year = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));

  it("is what it always was on a day without fog, before its twist", () => {
    const was: Record<string, [FlockId[], number, Terrain, RaiderId[]]> = {
      "2026-12-27": [["goldie", "shelly", "pepper", "puddles", "pip", "duke"], 13, { pond: [2], mud: [[0, 4], [4, 6], [0, 6], [3, 6]] }, ["fox", "mole", "hawk", "weasel", "badger"]],
      "2026-12-28": [["goldie", "henrietta", "tom", "puddles", "rusty", "duke"], 13, { pond: [2], mud: [[3, 5], [3, 6], [4, 5], [3, 3]] }, ["fox", "weasel", "bucket", "hawk", "wolf"]],
      "2026-12-31": [["goldie", "henrietta", "shelly", "clover", "puddles", "duke"], 11, { pond: [1], mud: [[4, 4], [3, 3]] }, ["fox", "weasel", "badger", "bucket"]],
      "2027-01-02": [["goldie", "henrietta", "clover", "puddles", "rusty", "duke"], 11, { mud: [[4, 6], [1, 4], [0, 4], [2, 3]] }, ["fox", "mole", "weasel", "bucket", "badger"]],
      "2027-01-03": [["goldie", "tom", "shelly", "puddles", "pip", "ziggy"], 12, { pond: [2], mud: [[3, 5], [3, 3], [0, 5], [4, 6], [3, 4]] }, ["fox", "weasel", "hawk", "magpie", "wolf"]],
    };
    for (const [key, [given, to, terrain, pool]] of Object.entries(was)) {
      const l = dealtLevel(key);
      // From the first of these on there can also be one of the raiders with tricks, which come out of a box of their own.
      const known = Object.keys(l.pool).filter((k) => !["coat", "hedgehog", "newt"].includes(k));
      expect([l.given, l.to, l.terrain, known]).toEqual([given, to, terrain, pool]);
    }
  });

  it("deals Dot on some foggy days, and never on others", () => {
    const foggy = year.map(dealtLevel).filter((l) => l.terrain?.fog !== undefined);
    const clear = year.map(dealtLevel).filter((l) => l.terrain?.fog === undefined);
    const dealt = foggy.filter((l) => l.given!.includes("dot")).length;
    expect(dealt / foggy.length).toBeGreaterThan(0.3);
    expect(dealt / foggy.length).toBeLessThan(0.7);
    expect(clear.some((l) => l.given!.includes("dot"))).toBe(false);
    for (const l of foggy) {
      expect(new Set(l.given).size).toBe(6);
      expect(l.given!.includes("goldie") && (l.given!.includes("henrietta") || l.given!.includes("pip"))).toBe(true);
      if (l.terrain?.pond) expect(l.given).toContain("puddles");
      if (l.pool.mole) expect(l.given!.includes("rusty") || l.given!.includes("shelly")).toBe(true);
    }
  });
});
