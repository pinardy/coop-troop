import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HARD_PICKS, LOADOUT, PRICES, PURSE_MOST, PURSE_YARD, ROWS, WAY_STEPS, WINDING_ID,
  botStep, canTake, farmed, hasDifficulty, intoPurse, isFight, newGame, newWay, nightLabel, purseGets, readWay, scoreOf, spentBales, wayAhead, wayBoss, wayMap, wayMove, wayPlace, wayYard, waysOf,
  type Way, type WayDeal, type WayPlace,
} from "../index";
import { playOut } from "../testkit";

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 11);
const kinds = (w: readonly WayPlace[], ...of: WayPlace["kind"][]) => w.filter((p) => of.includes(p.kind)).length;

/** What a player with some sense wants most: chickens who throw, then boons, bales and upgrades. */
const WANTED = ["pip", "pepper", "tom", "puddles", "ziggy", "duke", "maggie", "rusty", "clover", "shelly", "dot", "dolly", "flo"];
const worth = (w: Way, d: WayDeal) =>
  d.bird ? 100 - WANTED.indexOf(d.bird) * 4 : d.boon ? 45 : (d.bales ?? 0) > 0 ? 30 + Math.min(w.gone.length, d.bales!) * 15 : d.up ? 40 : 10;
/** And where they would sooner go: the trader with corn to spend, a rest with bales to put back, and a hard yard with every bale standing. */
const like = (w: Way, p: WayPlace): number =>
  p.kind === "hard" ? (w.gone.length ? -10 : 5) : p.kind === "trader" ? (w.corn >= PRICES.bird ? 20 : -5) : p.kind === "rest" ? (w.gone.length > 1 ? 30 : 2) : p.kind === "meet" ? 3 : 0;

/** One move, with `hold` to say how a yard went. Null once the run is over. */
function go(w: Way, hold: (w: Way) => { gone: number[]; corn: number; score: number } | null, choose = like): Way | null {
  if (w.at === "road") return wayMove(w, { k: "go", to: [...wayAhead(w)].sort((a, b) => choose(w, b) - choose(w, a))[0].across });
  if (w.at === "stop") {
    const [best] = w.stock.map((d, n) => ({ d, n })).filter(({ d, n }) => !w.took.includes(n) && canTake(w, d)).sort((a, b) => worth(w, b.d) - worth(w, a.d));
    return wayMove(w, best ? { k: "take", n: best.n } : { k: "on" });
  }
  const held = w.at === "yard" ? hold(w) : null;
  return held && wayMove(w, { k: "held", ...held });
}
/** Every state a run passes through when each yard is held with one bale more spent and some corn over. */
function statesOf(seed: number, choose = like): Way[] {
  const out = [newWay(seed)];
  for (let w: Way | null = out[0]; w && w.at !== "end"; ) {
    const next = go(w, ({ gone }) => ({ gone: [...new Set([...gone, (seed + gone.length) & 3])], corn: 45, score: 900 }), choose);
    expect(next).not.toBe(w);
    if (next) out.push(next);
    w = next;
  }
  return out;
}
const HARD = (_: Way, p: WayPlace) => (p.kind === "hard" ? 1 : 0);

describe("the map of a winding road", () => {
  it("has every place come to from the start, and every way going on to the one end", () => {
    for (const seed of SEEDS) {
      const map = wayMap(seed);
      expect(map).toHaveLength(WAY_STEPS);
      expect([map[0].length, map[WAY_STEPS - 1].map((p) => p.kind)]).toEqual([2, ["boss"]]);
      map.forEach((places, step) => {
        expect(places.length).toBeLessThanOrEqual(3);
        if (step > 0 && step < WAY_STEPS - 1) expect(places.length).toBeGreaterThanOrEqual(2);
        places.forEach((p, across) => {
          expect([p.step, p.across]).toEqual([step, across]);
          if (step === WAY_STEPS - 1) return expect(p.to).toEqual([]);
          expect(p.to.length === 1 || (p.to.length === 2 && p.to[1] === p.to[0] + 1)).toBe(true);
          for (const n of p.to) expect(map[step + 1][n]).toBeDefined();
          // No two paths cross.
          if (across) expect(p.to[0]).toBeGreaterThanOrEqual(Math.max(...places[across - 1].to));
        });
        if (step) expect(new Set(map[step - 1].flatMap((p) => p.to)).size).toBe(places.length);
      });
    }
  });

  it("gives every way through a fair mix, with forks on it", () => {
    for (const seed of SEEDS) {
      const ways = waysOf(wayMap(seed)).map((w) => w.slice(0, -1));
      for (const w of ways) {
        expect(kinds(w, "yard", "hard")).toBeGreaterThanOrEqual(4);
        expect(kinds(w, "yard", "hard")).toBeLessThanOrEqual(5);
        expect(kinds(w, "hard")).toBeLessThanOrEqual(2);
        expect([1, 2]).toContain(kinds(w, "trader"));
        expect(kinds(w, "rest")).toBeLessThan(2);
        expect(kinds(w, "meet")).toBeLessThan(2);
        for (let i = 1; i < w.length; i++) expect(isFight(w[i].kind) || isFight(w[i - 1].kind)).toBe(true);
        expect(w.filter((p) => p.to.length > 1).length).toBeGreaterThanOrEqual(3);
      }
      const hard = ways.map((w) => kinds(w, "hard"));
      expect([Math.min(...hard), Math.max(...hard)]).toEqual([0, 2]);
    }
  });

  it("is the same map for the same seed, and not for another", () => {
    const again = JSON.stringify(wayMap(SEEDS[3]));
    expect(JSON.stringify(wayMap(SEEDS[4]))).not.toBe(again);
    expect(JSON.stringify(wayMap(SEEDS[3]))).toBe(again);
    expect(new Set(SEEDS.map(wayBoss))).toEqual(new Set(["reynard", "bruin"]));
  });

  it("has yards nobody needs one certain chicken for, each with a name of its own", () => {
    for (const seed of SEEDS) {
      const yards = wayMap(seed).flat().filter((p) => p.level);
      expect(new Set(yards.map((p) => p.name)).size).toBe(yards.length);
      for (const { level, kind, twist } of yards) {
        expect([level!.id, level!.pool.mole, level!.pool.wolf, level!.terrain?.pond, !!twist]).toEqual([WINDING_ID, undefined, undefined, undefined, kind === "hard"]);
        expect(level!.startCorn).toBeGreaterThanOrEqual(50);
      }
    }
  });
});

describe("a run along it", () => {
  it("goes only where the road does, and nowhere while there is something to see to", () => {
    const w = newWay(SEEDS[0]);
    expect(wayMove(w, { k: "go", to: 2 })).toBe(w);
    const at = wayMove(w, { k: "go", to: 1 });
    expect([at.at, at.path, wayPlace(at)!.step, wayAhead(at)]).toEqual(["yard", [1], 0, []]);
    for (const m of [{ k: "go", to: 0 }, { k: "take", n: 0 }, { k: "on" }] as const) expect(wayMove(at, m)).toBe(at);
    const held = wayMove(at, { k: "held", gone: [2], corn: 40, score: 700 });
    expect([held.at, held.held, held.gone, held.corn, held.score, held.left]).toEqual(["stop", 1, [2], 40, 700, 1]);
    expect(wayMove(held, { k: "on" })).toBe(held);
    const on = wayMove(held, { k: "take", n: 0 });
    expect(wayAhead(on).map((p) => p.across)).toEqual(wayMap(w.seed)[0][1].to);
  });

  it("is never stuck, whichever way it goes, and never offers what cannot be had but for the price", () => {
    for (const seed of SEEDS) for (const choose of [like, HARD]) for (const w of statesOf(seed, choose)) {
      expect(w.birds.length).toBeLessThanOrEqual(LOADOUT);
      expect(w.corn).toBeGreaterThanOrEqual(0);
      expect(w.corn).toBeLessThanOrEqual(PURSE_MOST);
      expect(w.gone.every((r, i) => r >= 0 && r < ROWS && w.gone.indexOf(r) === i)).toBe(true);
      if (w.at !== "stop" || w.took.length) continue;
      const { kind } = wayPlace(w)!;
      expect(w.stock.length).toBe(kind === "hard" ? 4 : kind === "trader" ? Math.max(3, w.stock.length) : kind === "yard" ? 3 : 2);
      expect(new Set(w.stock.map((d) => JSON.stringify(d))).size).toBe(w.stock.length);
      for (const d of w.stock) expect(canTake(kind === "trader" ? { ...w, corn: PURSE_MOST } : w, d)).toBe(true);
    }
  });

  it("offers the same things to the same run, and the trader's shelf stays as it was while things are bought", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const states = statesOf(seed);
      expect(JSON.stringify(statesOf(seed))).toBe(JSON.stringify(states));
      const shop = states.find((w) => w.at === "stop" && wayPlace(w)!.kind === "trader")!;
      const rich = { ...shop, corn: PURSE_MOST };
      const one = wayMove(rich, { k: "take", n: 0 });
      expect([one.stock, one.took, one.corn]).toEqual([shop.stock, [0], PURSE_MOST + shop.stock[0].corn!]);
      expect(wayMove(one, { k: "take", n: 0 })).toBe(one);
      expect(wayMove({ ...rich, corn: 0 }, { k: "take", n: 0 }).took).toEqual([]);
      expect(wayMove(one, { k: "on" }).at).toBe("road");
    }
  });

  it("gives two picks and more corn for a hard yard", () => {
    const w = SEEDS.flatMap((s) => statesOf(s, HARD)).find((w) => w.at === "yard" && wayPlace(w)!.kind === "hard" && w.corn < 90 && w.birds.length < LOADOUT - 1)!;
    const held = wayMove(w, { k: "held", gone: [], corn: 30, score: 0 });
    expect([held.left, held.corn]).toEqual([HARD_PICKS, w.corn + 30 + PURSE_YARD.hard]);
    const two = wayMove(wayMove(held, { k: "take", n: 0 }), { k: "take", n: 1 });
    expect([two.at, two.birds.length]).toEqual(["road", w.birds.length + 2]);
    expect(purseGets({ ...w, corn: PURSE_MOST - 5 }, 60)).toBe(5);
  });

  it("puts bales back from the middle, and gives them up from the edge", () => {
    const at = (kind: WayPlace["kind"]) => SEEDS.flatMap((s) => statesOf(s)).find((w) => w.at === "stop" && !w.took.length && wayPlace(w)!.kind === kind)!;
    const take = (w: Way, d: WayDeal) => wayMove({ ...w, stock: [d] }, { k: "take", n: 0 }).gone;
    const w = at("meet");
    expect(take({ ...w, gone: [0, 2, 3] }, { bales: 2 })).toEqual([0]);
    expect(take({ ...w, gone: [0] }, { bales: -1, corn: 0 })).toEqual([0, 4]);
    expect(take({ ...at("rest"), gone: [0, 1, 4] }, { bales: ROWS })).toEqual([]);
  });

  it("starts a yard with the run's flock, boons, upgrades and spent bales, and the same raids whatever the clock says", () => {
    const w = { ...wayMove(newWay(77), { k: "go", to: 0 }), birds: FLOCK_ORDER.slice(0, 3), ups: ["tom" as const], second: ["tom" as const], boons: ["quick" as const], gone: [1, 4] };
    const level = wayYard(w);
    const g = newGame(level, 1, { upgrades: ["goldie"], both: ["goldie"] });
    expect([g.upgrades, g.second, g.both, g.boons, spentBales(g), level.given]).toEqual([["tom"], ["tom"], [], ["quick"], [1, 4], FLOCK_ORDER.slice(0, 3)]);
    expect(newGame(level, 2).plan).toEqual(g.plan);
    const other = wayMove(newWay(77), { k: "go", to: 1 });
    expect(newGame(wayYard(other), 1).plan).not.toEqual(g.plan);
    expect([nightLabel(level), hasDifficulty(level), farmed(level, { store: 3 })]).toEqual(["The winding road 1", false, level]);
  });

  it("fills the purse with some of what is left over, and nothing for chickens sold at sunrise", () => {
    const g = newGame(wayYard(wayMove(newWay(77), { k: "go", to: 0 })), 1);
    const purse = (corn: number, refund = 0) => intoPurse(Object.assign(g, { corn, tally: { ...g.tally, refund } }));
    expect([purse(0), purse(180), purse(5000), purse(5000, 5000)]).toEqual([PURSE_YARD.least, 45, PURSE_YARD.most, PURSE_YARD.least]);
  });
});

describe("a kept run", () => {
  it("is read back just as it was, wherever it had got to", () => {
    for (const seed of SEEDS.slice(0, 40)) for (const w of statesOf(seed)) expect(readWay(JSON.parse(JSON.stringify({ seed: w.seed, log: w.log })))).toEqual(w);
  });

  it("is dropped if it could not have been played", () => {
    const { seed, log } = statesOf(SEEDS[5]).find((w) => w.held === 3 && w.at === "road")!;
    expect(readWay({ seed, log })).not.toBeNull();
    const last = log.length - 1;
    const bent: unknown[] = [
      null, 7, [], {}, { seed }, { log }, { seed: 1.5, log }, { seed: "1", log }, { seed, log: "go" }, { seed, log: log.slice(1) },
      { seed, log: [...log, null] }, { seed, log: [...log, { k: "fly" }] },
      { seed, log: [...log, { k: "go", to: 9 }] }, { seed, log: [...log, { k: "go" }] }, { seed, log: [...log, log[last]] }, { seed, log: Array(101).fill(log[0]) },
      ...[
        { gone: [5] }, { gone: [1, 1] }, { gone: null }, { corn: PURSE_YARD.most + 1 }, { corn: -1 }, { corn: "9" }, { score: NaN }, { score: 1e9 },
      ].map((x) => ({ seed, log: log.map((m) => (m.k === "held" ? { ...m, ...x } : m)) })),
      { seed, log: log.map((m) => (m.k === "take" ? { k: "take", n: 7 } : m)) },
    ];
    for (const x of bent) expect(readWay(x), JSON.stringify(x)).toBeNull();
  });
});

describe("the winding road, played", () => {
  it("can be walked to its end by a player with some sense, and is no stroll", () => {
    const out = Array.from({ length: 12 }, (_, i) => {
      let w = newWay(i * 7919 + 3);
      for (;;) {
        const next = go(w, (w) => {
          const level = wayYard(w);
          const g = playOut(newGame(level, 1), (g) => botStep(g, level.given!, { promote: true }));
          return g.status === "won" ? { gone: spentBales(g), corn: intoPurse(g), score: scoreOf(g) } : null;
        });
        if (!next) return w;
        w = next;
      }
    });
    const whole = out.filter((w) => w.at === "end").length;
    expect(whole).toBeGreaterThanOrEqual(3);
    expect(whole).toBeLessThanOrEqual(9);
    // Nobody is out at the first gate.
    for (const w of out) expect(w.held).toBeGreaterThanOrEqual(1);
  }, 120000);
});
