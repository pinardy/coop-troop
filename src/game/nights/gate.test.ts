import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, GATE_NIGHTS, HZ, LEVELS, PADDOCK, RATTLE, ROAD, ROWS, SPECIALS, act, barPrice, beside, botStep, callEarly, canCallEarly, challengeMet, fingerprint, gateIn,
  handicapsFor, hasDifficulty, levelById,
  lossAdvice, lossReport, makePlan, newGame, nextOpening, pickLoadout, rowsOf, stars, step, versusLevel, vsMay, whyNot, whyNotBar, type Game, type GameEvent, type Level,
} from "../index";
import { playOut, put, raider } from "../testkit";

const [LEFT, HINGES] = GATE_NIGHTS;
const byGate = (g: Game) => g.plan.map((w) => w.spawns.filter((s) => s.row === PADDOCK).length);
/** Steps until something is said of the gate, with nobody able to get through. Returns what, or "" if the time runs out. */
function next(g: Game, most = 200 * HZ): string {
  for (let i = 0; i < most && g.status === "playing"; i++) {
    for (const b of g.bales) b.state = "ready";
    step(g);
    const said = g.events.find((e): e is Extract<GameEvent, { type: "gate" }> => e.type === "gate");
    if (said) return said.what;
  }
  return "";
}
/** Sees off whoever is about. */
const clear = (g: Game) => void (g.raiders.length = 0);
const night = (level: Level, seed = 1) => Object.assign(newGame(level, seed), { corn: 5000 });

describe("the gate", () => {
  it("is on its own two nights and no others, with a sixth lane that has a bale", () => {
    expect(SPECIALS.filter((l) => l.gate)).toEqual([LEFT, HINGES]);
    expect([LEFT.id, HINGES.id]).toEqual([108, 109]);
    for (const l of ROAD) {
      expect(rowsOf(l)).toBe(ROWS);
      expect(newGame(l, 1).gate).toBeUndefined();
      expect(newGame(l, 1).bales).toHaveLength(ROWS);
    }
    for (const l of GATE_NIGHTS) {
      const g = newGame(l, 1);
      expect(g.bales).toHaveLength(ROWS + 1);
      expect(g.gate).toEqual({ open: false, n: 0, t: 0, barred: false, bars: 0 });
      expect(hasDifficulty(l)).toBe(true);
      expect(handicapsFor(l)).toEqual([]);
    }
  });

  it("sends nobody down the paddock but in the raids it is open for, and more each time", () => {
    for (const l of GATE_NIGHTS) for (const seed of [1, 2, 3]) {
      const each = byGate(newGame(l, seed));
      const open = l.gate!.opens;
      each.forEach((n, i) => expect(n > 0, `${l.name}, wave ${i + 1}`).toBe(open.some(([from, to]) => i + 1 >= from && i + 1 <= to)));
      expect(each[open[open.length - 1][1] - 1]).toBeGreaterThan(each[open[0][0] - 1]);
    }
  });

  it("leaves the raids down the other five lanes as they would be without it", () => {
    for (const l of GATE_NIGHTS) {
      const five = makePlan({ ...l, gate: undefined }, 77).map((w) => w.spawns);
      expect(makePlan(l, 77).map((w) => w.spawns.filter((s) => s.row !== PADDOCK))).toEqual(five);
    }
  });

  it("rattles for ten seconds, opens, shuts behind the last of them, and does it all again", () => {
    const g = night(LEFT);
    for (const [from] of LEFT.gate!.opens) {
      expect(next(g)).toBe("rattle");
      expect(g.wave).toBe(from);
      expect(gateIn(g)).toBe(RATTLE);
      const at = g.tick;
      expect(g.raiders.some((r) => r.row === PADDOCK)).toBe(false);
      expect(next(g)).toBe("open");
      expect(g.tick - at).toBe(RATTLE * HZ);
      expect(next(g)).toBe("shut");
      expect(g.gate!.open).toBe(false);
      // Nobody has it shut on them.
      for (const r of g.raiders) if (r.row === PADDOCK) expect(r.x).toBeLessThanOrEqual(8.2);
      clear(g);
    }
    expect(nextOpening(g)).toBe(null);
    expect(whyNotBar(g)).toBe("done");
  });

  it("lets nobody through while it is shut, however fast the raids are sent for", () => {
    for (const l of GATE_NIGHTS) for (const seed of [1, 2, 3, 4]) {
      const g = night(l, seed);
      const seen = new Set<number>();
      for (let i = 0; i < 400 * HZ && g.status === "playing"; i++) {
        for (const b of g.bales) b.state = "ready";
        if (canCallEarly(g)) callEarly(g);
        step(g);
        for (const r of g.raiders) {
          if (r.row === PADDOCK && !seen.has(r.id)) expect(g.gate!.open, `${l.name}, seed ${seed}, wave ${g.wave}`).toBe(true);
          seen.add(r.id);
          if (r.x < 6) r.hp = 0;
        }
      }
      expect(g.wave).toBe(l.waves);
    }
  });
});

describe("a bar across the gate", () => {
  it("holds once, and sends home everybody who was coming by it that time", () => {
    const g = night(LEFT);
    const was = byGate(g), price = barPrice(g);
    expect(price).toBe(LEFT.gate!.bar);
    expect(act(g, { k: "bar" })).toBe(true);
    expect(g.corn).toBe(5000 - price);
    expect(byGate(g)).toEqual(was.map((n, i) => (i + 1 === LEFT.gate!.opens[0][0] ? 0 : n)));
    expect(whyNotBar(g)).toBe("barred");
    expect(act(g, { k: "bar" })).toBe(false);
    expect(next(g)).toBe("rattle");
    expect(next(g)).toBe("held");
    expect(g.gate).toMatchObject({ open: false, n: 1, barred: false, bars: 1 });
    clear(g);
    expect(next(g)).toBe("rattle");
    expect(next(g)).toBe("open");
    expect(whyNotBar(g)).toBe("open");
  });

  it("can be put up while it rattles, and not a moment after", () => {
    const g = night(HINGES);
    expect(next(g)).toBe("rattle");
    while (g.gate!.t > 1) step(g);
    expect(act(g, { k: "bar" })).toBe(true);
    expect(next(g)).toBe("held");
    for (let i = 0; i < 12 * HZ; i++) step(g);
    expect(g.raiders.some((r) => r.row === PADDOCK)).toBe(false);
  });

  it("costs more each time, and is not to be had without the corn", () => {
    const g = night(LEFT);
    const paid: number[] = [];
    while (nextOpening(g)) {
      paid.push(barPrice(g));
      g.corn = barPrice(g) - 1;
      expect(whyNotBar(g)).toBe("corn");
      expect(act(g, { k: "bar" })).toBe(false);
      g.corn++;
      expect(act(g, { k: "bar" })).toBe(true);
      expect(g.corn).toBe(0);
      while (next(g) !== "held") clear(g);
      clear(g);
    }
    expect(paid).toEqual([90, 180, 270, 360]);
  });

  it("is what one of the challenges is to do without", () => {
    const g = night(LEFT);
    expect(LEFT.challenge).toEqual({ kind: "unbarred" });
    g.status = "won";
    expect(challengeMet(g)).toBe(true);
    g.gate!.bars = 1;
    expect(challengeMet(g)).toBe(false);
  });

  it("is an act like any other, that two devices agree on and a den may not do", () => {
    const g = night(LEFT), other = night(LEFT);
    expect(fingerprint(g)).toBe(fingerprint(other));
    act(g, { k: "bar" });
    other.corn = g.corn;
    expect(fingerprint(g)).not.toBe(fingerprint(other));
    expect(act(newGame(LEVELS[0], 1), { k: "bar" })).toBe(false);
    const versus = newGame(versusLevel(0), 1);
    for (const who of [0, 1] as const) expect(vsMay(versus, { k: "bar" }, who)).toBe(false);
  });
});

describe("the paddock", () => {
  it("can have chickens put in it from the start", () => {
    const g = night(LEFT);
    expect(whyNot(g, "henrietta", PADDOCK, 2)).toBe("");
    expect(act(g, { k: "place", bird: "henrietta", row: PADDOCK, col: 2 })).toBe(true);
    expect(whyNot(newGame(LEVELS[3], 1), "henrietta", PADDOCK, 2)).not.toBe("");
  });

  it("is over a fence, which nobody crosses of their own accord", () => {
    expect(beside(PADDOCK)).toEqual([]);
    expect(beside(PADDOCK - 1)).toEqual([PADDOCK - 2]);
    expect(beside(2)).toEqual([1, 3]);
  });

  it("has a bale that counts for the stars", () => {
    const g = night(LEFT);
    const lose = (n: number) => {
      g.bales.forEach((b, i) => (b.state = i < g.bales.length - n ? "ready" : "gone"));
      return stars(g);
    };
    expect([0, 1, 2, 3, 6].map(lose)).toEqual([3, 2, 2, 1, 1]);
  });

  it("loses the night like any lane, and the advice is to have somebody there", () => {
    const g = night(LEFT);
    put(g, "henrietta", 1, 1);
    g.bales[PADDOCK].state = "gone";
    raider(g, "fox", PADDOCK, 0.1);
    for (let i = 0; i < 20 * HZ && g.status === "playing"; i++) step(g);
    expect(g).toMatchObject({ status: "lost", lostRow: PADDOCK });
    expect(JSON.stringify(lossReport(g, ["henrietta"]))).toMatch(/paddock/);
    expect(lossAdvice(g, ["henrietta"])).toMatch(/^Nobody in the paddock could throw/);
  });
});

const SEEDS = Array.from({ length: 12 }, (_, i) => (i + 1) * 7919);
const flockAt = (l: Level) => FLOCK_ORDER.slice(0, l.after! + 2);
const held = (l: Level, gate: "hold" | "bar" | "leave") => {
  const cards = pickLoadout(flockAt(l), l);
  return SEEDS.filter((seed) => playOut(newGame(l, seed), (g) => botStep(g, cards, { gate })).status === "won").length;
};

describe("the stand-in player", () => {
  for (const { id, name } of GATE_NIGHTS) it(`holds ${name} by filling the paddock or barring the gate, and not by leaving it alone`, () => {
    const l = levelById(id);
    expect(held(l, "hold")).toBeGreaterThanOrEqual(7);
    expect(held(l, "bar")).toBeGreaterThanOrEqual(7);
    expect(held(l, "leave")).toBe(0);
  }, 240000);
});
