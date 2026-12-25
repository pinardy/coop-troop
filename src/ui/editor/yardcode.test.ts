import { afterEach, describe, expect, it, vi } from "vitest";
import { DEALT, FLOCK_ORDER, HZ, RAIDER_ORDER, ROWS, botStep, makePlan, newGame, pickLoadout, step } from "../../game";
import { seal } from "../../codec";
import { next } from "../../game/core/rng";
import {
  BIRD_BITS, BOSSES, BUILDS, CORNS, CROWD, MOST, MUD_MOST, NAME_LONG, SKIES, WAVES, blank, codeOfYard, isPainted, levelOf, painted, readYard,
  readYards, tidy, tidyName, tryOut, verdictOf, writeYards, type Brush, type Sketch,
} from "./yardcode";

const full: Sketch = {
  name: "Größe 7, æ & <b>", time: "night", mud: [[0, 0], [0, 8], [3, 4], [4, 8]], pond: [1, 2], fog: 6, rail: null, corn: 1000, sky: 0, waves: 20, build: 4,
  raiders: { fox: 1, bucket: 2, weasel: 3, magpie: 1, hawk: 2, badger: 3, mole: 1, wolf: 3 }, boss: "bruin", deal: ["goldie", "henrietta", "puddles", "dot"], bales: false,
};

/** Any old value, of the kinds that turn up where they should not. */
function junk(box: { seed: number }, deep = 0): unknown {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next(box) * list.length)];
  const some = () => Array.from({ length: Math.floor(next(box) * 12) }, () => junk(box, deep + 1));
  return pick<() => unknown>([
    () => NaN, () => Infinity, () => -Infinity, () => -1, () => 1e300, () => 2.5, () => null, () => undefined, () => true, () => "", () => "bruin", () => "__proto__", () => ({ length: 1e9 }),
    () => Math.floor(next(box) * 12), () => Math.floor(next(box) * 12), () => [Math.floor(next(box) * 6), Math.floor(next(box) * 10)],
    () => (deep > 2 ? 0 : some()), () => (deep > 2 ? 0 : some()), () => (deep > 2 ? {} : { fox: junk(box, 3), wolf: junk(box, 3), mole: 9, constructor: 3 }),
  ])();
}
const KEYS = Object.keys(full) as (keyof Sketch)[];

/** What must be so of any yard there is. */
function sound(s: Sketch) {
  expect([...s.name].length).toBeGreaterThan(0);
  expect([...s.name].length).toBeLessThanOrEqual(NAME_LONG);
  expect(tidy(s)).toEqual(s);
  expect(tidy(JSON.parse(JSON.stringify(s)))).toEqual(s);
  expect(readYard(codeOfYard(s))).toEqual(s);
  const l = levelOf(s);
  for (const n of [l.startCorn, l.sky, l.lull, l.gap, l.waves, l.from, l.to]) expect(Number.isFinite(n) && n >= 0).toBe(true);
  expect(s.pond.length).toBeLessThan(ROWS);
  expect(s.mud.length).toBeLessThanOrEqual(MUD_MOST);
  const plan = makePlan(l, 5).flatMap((w) => w.spawns);
  expect(plan.length).toBeLessThan(700);
  expect(plan.every((w) => RAIDER_ORDER.includes(w.kind) && w.row >= 0 && w.row < ROWS && w.at < 30 * HZ)).toBe(true);
  // Everyone asked for comes, and nobody else.
  expect(new Set(plan.map((w) => w.kind))).toEqual(new Set([...CROWD.filter((k) => s.raiders[k]), ...(s.boss ? [s.boss] : [])]));
}

describe("a yard somebody made", () => {
  it("knows every bird that yards are dealt and every raider there is", () => {
    expect([...BIRD_BITS].sort()).toEqual([...DEALT].sort());
    // The raiders of the winter, harvest and spring nights are not for the editor, and nor are their bosses.
    expect([...CROWD, ...BOSSES].sort()).toEqual(RAIDER_ORDER.filter((k) =>
      !["stoat", "sledge", "boreas", "raccoon", "tusker", "otter", "toad", "stilts", "lizard", "goat", "percival"].includes(k)).sort());
    expect(BOSSES).toEqual(["reynard", "bruin"]);
  });

  it("comes back from its code just as it was", () => {
    sound(full);
    sound(blank("Yard 1"));
    expect(codeOfYard(blank("Yard 1")).length).toBeLessThan(50);
    expect(codeOfYard({ ...full, name: "W".repeat(NAME_LONG) }).length).toBeLessThan(75);
    for (const corn of CORNS) for (const waves of WAVES) expect(readYard(codeOfYard({ ...full, corn, waves }))).toEqual({ ...full, corn, waves });
  });

  it("keeps reading the codes that are already out there", () => {
    // If this breaks, so has every yard anyone has shared. Give a new layout a new mark instead.
    expect(codeOfYard(full)).toBe("CY1.kGSkcGNtvhDAQAAAgARHcsO2w59lIDcsIMOmICYgPGI-.gsgu");
  });

  it("has a mark of its own for a yard with the newer raiders in it, and for no other", () => {
    // Made before there were any.
    const old = "CY1.Kg9BcEIBxBQIAACAAABPbGQgeWFyZA.9vd4";
    const was = readYard(old) as Sketch;
    expect(was).toMatchObject({ name: "Old yard", pond: [1], mud: [[0, 3], [2, 5]], fog: 6, boss: "reynard" });
    expect([was.raiders.fox, was.raiders.badger, was.raiders.mole]).toEqual([1, 3, 2]);
    expect(codeOfYard(was)).toBe(old);
    for (const k of ["coat", "hedgehog", "newt"] as const) {
      const s = tidy({ ...was, raiders: { ...was.raiders, [k]: 2 } });
      const code = codeOfYard(s);
      expect(code).toMatch(/^CY2\./);
      sound(s);
      expect(readYard(`Try this: ${code} good luck`)).toEqual(s);
      expect(readYard(code.slice(0, -2))).toBe("torn");
    }
    sound({ ...full, raiders: { ...full.raiders, coat: 3, hedgehog: 1, newt: 2 } });
  });

  it("does not mind what a message does to its code, and knows a torn one", () => {
    const code = codeOfYard(full);
    for (const text of [` ${code}\n`, `Try this: ${code} good luck`, code.replace(/(.{20})/g, "$1\n> "), `https://example.com/#yard=${code}`]) expect(readYard(text)).toEqual(full);
    expect(readYard(code.slice(0, -6))).toBe("torn");
    expect(readYard(code.replace(/\..{3}/, ".AAA"))).toBe("torn");
    for (const text of ["", "hello", "CT1.zabc.0000", "x".repeat(1e6)]) expect(readYard(text)).toBe("none");
  });

  it("is sound whatever it is made from", () => {
    const box = { seed: 11 };
    for (const x of [null, undefined, 7, "yard", [], () => 1]) sound(tidy(x));
    for (let i = 0; i < 1500; i++) sound(tidy(Object.fromEntries(KEYS.map((k) => [k, next(box) < 0.25 ? full[k] : junk(box)]))));
  });

  it("is sound whatever its code says, so long as the sum at the end is right", () => {
    const box = { seed: 12 };
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let read = 0;
    for (let i = 0; i < 1500; i++) {
      const body = Array.from({ length: 1 + Math.floor(next(box) * 60) }, () => letters[Math.floor(next(box) * 64)]).join("");
      const s = readYard(seal("CY1", body));
      if (typeof s === "string") continue;
      read++;
      sound(s);
    }
    expect(read).toBeGreaterThan(500);
  });

  it("can be played from end to end, whoever made it", () => {
    const box = { seed: 13 };
    let over = 0;
    const wild = [full, { ...full, pond: [0, 1, 2, 3, 4], raiders: { mole: 3 } }, ...Array.from({ length: 28 }, () => Object.fromEntries(KEYS.map((k) => [k, next(box) < 0.6 ? full[k] : junk(box)])))];
    for (const [i, x] of wild.entries()) {
      const l = levelOf(x);
      const g = newGame(l, i);
      const cards = pickLoadout(FLOCK_ORDER, l);
      const most = (l.lull + l.waves * l.gap + 180) * HZ;
      while (g.status === "playing" && g.tick < most) {
        botStep(g, cards, { promote: true });
        step(g);
      }
      if (g.status !== "playing") over++;
      expect(g.raiders.every((r) => Number.isFinite(r.x) && Number.isFinite(r.hp))).toBe(true);
    }
    expect(over).toBe(wild.length);
  });

  it("has a name fit to be seen", () => {
    expect(tidyName("  Two\n lines\u202e and\u0000 more  ")).toBe("Two lines and more".slice(0, NAME_LONG));
    expect(tidyName(`Z${"\u0301".repeat(80)}`).length).toBeLessThan(4);
    expect(tidyName("\ud800")).toBe("");
    expect([...tidyName("🐔".repeat(40))].length).toBe(NAME_LONG);
    expect(tidy({ name: "\u200b \u200e" }).name).toBe("A yard");
  });

  it("has no rail until there is a barrow to run on it, and never one through a pond or mud", () => {
    const s = tidy({ ...full, pond: [], rail: 4, mud: [[3, 4], [2, 2]] });
    expect(s.rail).toBe(4);
    expect(s.mud).toEqual([[2, 2]]);
    expect(tidy({ ...full, rail: 4 }).rail).toBeNull();
  });
});

describe("a brush", () => {
  const dip = (s: Sketch, brush: Brush, row: number, col: number) => painted(s, brush, row, col, !isPainted(s, brush, row, col));

  it("paints a square, a lane or a column, and takes it up again", () => {
    for (const brush of ["mud", "pond", "fog", "rail"] as const) {
      const bare = blank("a");
      const on = { ...bare, ...(dip(bare, brush, 2, 4) as Partial<Sketch>) };
      expect(tidy(on)).toEqual(on);
      expect(isPainted(on, brush, 2, 4)).toBe(true);
      expect({ ...on, ...(dip(on, brush, 2, 4) as Partial<Sketch>) }).toEqual(bare);
    }
  });

  it("says why it cannot", () => {
    const wet = { ...blank("a"), pond: [1] };
    const railed = { ...blank("a"), rail: 4, mud: Array.from({ length: MUD_MOST }, (_, i): [number, number] => [i % 5, 5 + (i % 3)]) };
    for (const no of [
      dip(wet, "mud", 1, 3), dip(wet, "rail", 0, 3), dip({ ...wet, pond: [0, 1, 2, 3] }, "pond", 4, 0), dip(wet, "fog", 0, 1),
      dip(railed, "rail", 0, 8), dip(railed, "mud", 0, 4), dip(railed, "mud", 0, 1),
    ]) expect(typeof no).toBe("string");
    // Water takes the rail up, and the rail the mud in its way.
    expect(dip(railed, "pond", 0, 0)).toEqual({ pond: [0], rail: null });
    expect(dip({ ...blank("a"), mud: [[0, 3], [0, 4]] }, "rail", 2, 3)).toEqual({ rail: 3, mud: [[0, 4]] });
  });
});

describe("yards kept on the device", () => {
  afterEach(() => vi.unstubAllGlobals());
  const no = () => { throw new Error("no storage"); };
  const store = (more: object = {}) => {
    const kept: Record<string, string> = {};
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), ...more });
  };

  it("are there the next time, ten at most", () => {
    store();
    writeYards(Array.from({ length: 14 }, (_, i) => ({ sketch: { ...full, name: `Yard ${i}` }, held: i === 1, sent: i === 2 })));
    const back = readYards();
    expect(back.length).toBe(MOST);
    expect(back[1]).toEqual({ sketch: { ...full, name: "Yard 1" }, held: true, sent: false });
    expect(back[2].sent).toBe(true);
  });

  it("last as long as the page where nothing can be stored", () => {
    const yards = [{ sketch: full, held: false, sent: false }];
    store({ getItem: no, setItem: no });
    writeYards(yards);
    expect(readYards()).toEqual(yards);
    // Full, with older ones in it that must not be taken for these.
    store({ getItem: () => JSON.stringify([{ code: codeOfYard(blank("Old")) }]), setItem: no });
    writeYards(yards);
    expect(readYards()).toEqual(yards);
  });

  it("are left out one by one if they have gone bad", () => {
    const good = { code: codeOfYard(full) };
    expect(readYards("nonsense")).toEqual([]);
    expect(readYards("{}")).toEqual([]);
    expect(readYards(JSON.stringify([null, 4, { code: 7 }, { code: "CY1.x" }, good])).length).toBe(1);
  });
});

describe("how hard a yard is", () => {
  const ask = (s: Sketch, flock = FLOCK_ORDER) => {
    const go = tryOut(levelOf(s), flock);
    let calls = 0;
    for (;;) {
      const v = go(5);
      calls++;
      if (v) return { v, calls };
    }
  };

  it("goes up with what is in it, and is worked out a little at a time", () => {
    const easy = ask(blank("a"));
    expect(easy.v).toBe("easy");
    expect(easy.calls).toBeGreaterThan(3);
    expect(ask({ ...blank("a"), build: BUILDS.length - 1, waves: 12, raiders: { wolf: 3, bucket: 3 } }).v).toBe("nobody");
    // Nothing to throw and nothing to dig in.
    expect(ask({ ...blank("a"), deal: ["goldie", "tom"] }).v).toBe("nobody");
  });

  it("is not put off by being dealt odd cards", () => {
    expect(ask({ ...blank("a"), deal: ["goldie", "ziggy", "tom"], sky: SKIES.length - 1, corn: 500 }).v).not.toBe("nobody");
  });

  it("is put into words by how many tries were held", () => {
    expect([0, 1, 2, 3, 6].map((won) => verdictOf(won, won * 2))).toEqual(["nobody", "hard", "hard", "fair", "fair"]);
    expect(verdictOf(6, 18)).toBe("easy");
  });
});
