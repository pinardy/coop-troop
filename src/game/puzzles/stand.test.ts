import { describe, expect, it } from "vitest";
import {
  FLOCK, HZ, RAIDERS, STAND_YARDS, THROWS, UNDO_TICKS, act, boardOf, callEarly, colsOf, groundFor, hasDifficulty, isFar, isStill, laneAhead, lanesOf, levelById, lossReport, newGame,
  nextWave, pickLoadout, place, refundOf, shadeIn, shoo, step, undoLeft, whyNot, whyNotStop,
  type FlockId, type Game, type Level,
} from "../index";
import { playOut } from "../testkit";

type Lay = [FlockId, row: number, col: number][];

const cost = (lay: Lay) => lay.reduce((n, [k]) => n + FLOCK[k].cost, 0);
const yard = (id: number) => STAND_YARDS.find((l) => l.id === id)!;
/** Sets a yard out, says go, and sees it through. With `pepper`, the corn kept back goes on a Pepper in front of the boss whenever she is ready. */
function play(level: Level, lay: Lay, seed?: number, pepper = false, run = true): Game {
  const g = newGame(level, 1);
  if (seed) g.seed = seed;
  for (const [kind, row, col] of lay) expect(place(g, kind, row, col), `${level.name}: ${kind} at ${row}, ${col}`).toBe(true);
  callEarly(g);
  return playOut(g, () => {
    if (run && level.given!.includes("fidget")) sendRound(g);
    const boss = pepper && g.recharge.pepper <= 0 && g.raiders.find((r) => r.kind === "reynard" && r.x < 7);
    if (boss) for (const col of [Math.floor(boss.x), Math.floor(boss.x) - 1]) if (act(g, { k: "place", bird: "pepper", row: boss.row, col })) break;
  });
}

/** Sends a Fidget wherever there is most to do and fewest to do it, one at a time and in no hurry: a move every two and a half seconds. */
function sendRound(g: Game) {
  if (g.tick % (2.5 * HZ)) return;
  const load = (row: number) => g.raiders.filter((r) => r.row === row && r.hp > 0).reduce((n, r) => n + (r.hp + r.armor) * (r.x < 6 ? 1 : 0.6), 0)
    + g.queue.filter((s) => s.row === row && s.at - g.waveClock < 4 * HZ).reduce((n, s) => n + RAIDERS[s.kind].hp / 2, 0);
  const there = (row: number) => g.birds.filter((b) => b.row === row && THROWS[b.kind]).length + (g.trots ?? []).filter((t) => t.bird.row === row).length;
  for (const { row, col } of g.birds.filter((b) => b.kind === "fidget" && !b.legs)) {
    const [to] = lanesOf(g.level).filter((r) => r !== row).map((r) => ({ r, much: load(r) / (there(r) + 1) })).sort((a, b) => b.much - a.much);
    const at = to.much > load(row) / Math.max(1, there(row)) + 60 ? [0, 1, 2, 3].find((c) => !whyNotStop(g, to.r, c)) : undefined;
    if (at !== undefined && act(g, { k: "trot", row, col, toRow: to.r, toCol: at })) return;
  }
}

/** A layout for each that holds. Each is only what somebody who had looked at the boards might do. */
const ANSWERS: Record<number, Lay> = {
  401: [["henrietta", 0, 0], ["henrietta", 0, 1], ["henrietta", 2, 0], ["henrietta", 2, 1], ["henrietta", 2, 2], ["henrietta", 3, 0], ["henrietta", 4, 0]],
  402: [["henrietta", 0, 1], ["puddles", 1, 1], ["puddles", 1, 2], ["puddles", 2, 3], ["puddles", 3, 0], ["puddles", 3, 3], ["henrietta", 4, 3]],
  403: [["ziggy", 0, 0], ["henrietta", 1, 1], ["tom", 1, 2], ["henrietta", 2, 1], ["ziggy", 3, 2], ["pip", 4, 2]],
  404: [["rusty", 1, 4], ["rusty", 3, 4], ["henrietta", 0, 0], ["henrietta", 1, 0], ["henrietta", 2, 0], ["henrietta", 2, 1], ["henrietta", 3, 0], ["henrietta", 4, 0]],
  405: [
    ["dot", 0, 3], ["dot", 1, 3], ["dot", 2, 3], ["dot", 3, 3], ["dot", 4, 3], ["henrietta", 0, 0], ["henrietta", 0, 1], ["henrietta", 1, 0],
    ["henrietta", 2, 0], ["henrietta", 2, 1], ["henrietta", 2, 2], ["henrietta", 3, 0], ["henrietta", 4, 0],
  ],
  406: [["tom", 0, 5], ["tom", 1, 5], ["tom", 2, 5], ["tom", 3, 5], ["tom", 4, 5], ["pip", 0, 0], ["pip", 1, 0], ["pip", 2, 0], ["pip", 3, 0], ["pip", 4, 0], ["henrietta", 2, 1], ["henrietta", 0, 1]],
  407: [["henrietta", 0, 0], ["henrietta", 1, 0], ["henrietta", 2, 0], ["minty", 3, 0], ["pip", 3, 1], ["henrietta", 4, 0]],
  408: [["henrietta", 0, 0], ["henrietta", 1, 4], ["minty", 2, 4], ["pip", 2, 5], ["henrietta", 3, 4], ["henrietta", 4, 0]],
  409: [["pip", 0, 2], ["henrietta", 1, 0], ["minty", 1, 1], ["pip", 2, 0], ["pip", 3, 2], ["henrietta", 4, 0], ["minty", 4, 1]],
  410: [
    ["olive", 1, 0], ["olive", 1, 1], ["olive", 10, 1], ["olive", 2, 2], ["tom", 2, 4], ["olive", 12, 2], ["olive", 3, 0], ["olive", 4, 0], ["olive", 14, 0], ["tom", 14, 4],
  ],
  411: [
    ["henrietta", 0, 0], ["henrietta", 10, 0], ["henrietta", 1, 0], ["henrietta", 11, 0], ["henrietta", 2, 0], ["henrietta", 3, 0], ["henrietta", 13, 0], ["henrietta", 4, 0],
    ["tom", 2, 1], ["tom", 4, 1],
  ],
  412: [["henrietta", 0, 0], ["fidget", 0, 4], ["fidget", 2, 1], ["fidget", 2, 3], ["fidget", 10, 0], ["henrietta", 12, 0], ["fidget", 12, 4], ["fidget", 10, 2]],
};

/** Those who are no use at all by themselves. */
const IDLE: readonly FlockId[] = ["tom", "pepper", "rusty", "minty"];

/** The same corn, or as near as it goes, with no thought for who is coming: the one bird everywhere, lane by lane, until it is gone. */
function thoughtless(level: Level, kind: FlockId): Lay {
  const g = newGame(level, 1);
  const lay: Lay = [];
  let left = level.startCorn;
  const near = [2, 1, 3, 0, 4];
  for (let col = 0; col < Math.min(7, colsOf(level)); col++) for (const row of level.ends ? near.flatMap((n) => [n, n + 10]) : near) {
    const k = level.terrain?.pond?.includes(row) ? "puddles" : kind;
    if (groundFor(g, k, row, col) || FLOCK[k].cost > left) continue;
    lay.push([k, row, col]);
    left -= FLOCK[k].cost;
  }
  return lay;
}

describe("a last stand", () => {
  for (const level of STAND_YARDS) {
    it(`${level.name}: can be held with the corn there is, and not by spending it without looking`, () => {
      const lay = ANSWERS[level.id];
      const boss = level.id === 406;
      expect(cost(lay)).toBeLessThanOrEqual(level.startCorn);
      const g = play(level, lay, undefined, boss);
      expect(g.status, `${level.name}, wave ${g.wave}, lane ${g.lostRow}`).toBe("won");
      // It is not a matter of a pixel here or there: it holds with other small luck too.
      const others = [11, 22, 33, 44, 55].filter((seed) => play(level, lay, seed, boss).status === "won").length;
      expect(others, level.name).toBeGreaterThanOrEqual(4);
      for (const kind of level.given!) {
        if (IDLE.includes(kind)) continue;
        const bad = thoughtless(level, kind);
        expect(cost(bad)).toBeGreaterThan(level.startCorn - 260);
        expect(play(level, bad).status, `${level.name}, ${kind} everywhere`).toBe("lost");
      }
    });
  }

  it("leaves at least a twentieth of the corn over in the new ones, for somebody who has seen how it goes", () => {
    for (const level of STAND_YARDS.filter((l) => l.stand!.timed)) expect(cost(ANSWERS[level.id]), level.name).toBeLessThanOrEqual(level.startCorn * 0.95);
  });

  it("takes a jug of lemonade in the sun, however else the corn is spent", () => {
    for (const id of [407, 408, 409]) {
      const without = ANSWERS[id].map(([k, row, col]): Lay[number] => [k === "minty" ? "henrietta" : k, row, col]);
      expect(play(yard(id), ANSWERS[id].filter(([k]) => k !== "minty")).status, yard(id).name).toBe("lost");
      expect(cost(without)).toBeLessThanOrEqual(yard(id).startCorn);
      expect(play(yard(id), without).status, yard(id).name).toBe("lost");
    }
  });

  it("is no good with everybody at the end the boards are full at, or sitting where they were put", () => {
    // The two lanes that Nobody comes by, and that half a badger does.
    const right = ANSWERS[411].filter(([, row]) => row !== 11 && row !== 13);
    for (const lay of [right, [...right, ["henrietta", 1, 1], ["henrietta", 3, 1], ["henrietta", 2, 2], ["henrietta", 4, 2]] as Lay]) {
      const g = play(yard(411), lay);
      expect(g.status).toBe("lost");
      expect(isFar(g.lostRow)).toBe(true);
      expect(lossReport(g, yard(411).given!).advice).toMatch(/A badger goes round/);
    }
    expect(play(yard(412), ANSWERS[412], undefined, false, false).status).toBe("lost");
    const olives: Lay = [...ANSWERS[410].filter(([, row]) => !isFar(row)), ["olive", 2, 1], ["olive", 4, 1], ["olive", 4, 2]];
    expect(play(yard(410), olives).status).toBe("lost");
  });

  it("says on the boards which raid each lot is in, where that matters, and only there", () => {
    for (const level of STAND_YARDS) {
      expect(!!level.stand!.timed).toBe(!!level.heat || !!level.ends);
      expect(hasDifficulty(level)).toBe(false);
      for (const lanes of level.stand!.raids) {
        expect(lanes).toHaveLength(lanesOf(level).length);
        if (level.stand!.timed) for (const who of lanes) expect(new Set(who).size, "one kind at a time").toBeLessThanOrEqual(1);
      }
      const plan = newGame(level, 1).plan;
      for (const row of lanesOf(level)) {
        if (!level.stand!.timed) expect(boardOf(level, row)).toEqual(laneAhead(level, row));
        else for (const { kind, n, raid } of boardOf(level, row)) expect(plan[raid! - 1].spawns.filter((s) => s.row === row).map((s) => s.kind)).toEqual(Array(n).fill(kind));
      }
    }
    expect(boardOf(yard(411), 11)).toEqual([]);
    expect(yard(407).stand!.raids.map((_, i) => shadeIn(yard(407), i + 1))).toEqual([3, 2, 1, 0, 0]);
  });

  it("the old fox gets through when everything is spent before he comes", () => {
    const all: Lay = [...ANSWERS[406], ["henrietta", 1, 1], ["henrietta", 3, 1], ["henrietta", 4, 1], ["henrietta", 2, 2]];
    expect(cost(all)).toBeLessThanOrEqual(yard(406).startCorn);
    expect(play(yard(406), all).status).toBe("lost");
  });

  it("does nothing at all until it is told to go, however long that is", () => {
    const g = newGame(yard(401), 1);
    place(g, "henrietta", 0, 0);
    for (let i = 0; i < 300 * HZ; i++) step(g);
    expect(isStill(g)).toBe(true);
    expect([g.wave, g.raiders.length, g.drops.length, g.corn]).toEqual([0, 0, 0, yard(401).startCorn - 100]);
    expect(act(g, { k: "early" })).toBe(true);
    expect(isStill(g)).toBe(false);
    step(g);
    expect(g.wave).toBe(1);
    expect(g.corn).toBe(yard(401).startCorn - 100);
    expect(g.tally.early).toBe(0);
  });

  it("asks for no rest between chickens and gives all their corn back, until then and no longer", () => {
    const g = newGame(yard(401), 1);
    const all = g.corn;
    expect(place(g, "henrietta", 0, 0) && place(g, "henrietta", 0, 1) && place(g, "tom", 0, 5)).toBe(true);
    expect(act(g, { k: "promote", row: 0, col: 1, rank: 1 })).toBe(true);
    // Undo runs out as it does anywhere, so that there is a Shoo button to press.
    place(g, "henrietta", 1, 0);
    expect(undoLeft(g)).toBeGreaterThan(0);
    for (let i = 0; i <= UNDO_TICKS; i++) step(g);
    expect(undoLeft(g)).toBe(0);
    for (const b of [...g.birds]) shoo(g, b.row, b.col);
    expect(g.corn).toBe(all);
    place(g, "henrietta", 0, 0);
    callEarly(g);
    step(g);
    expect(refundOf(g.birds[0], g)).toBe(50);
    expect(place(g, "henrietta", 0, 1)).toBe(true);
    expect(whyNot(g, "henrietta", 0, 2)).toBe("recharge");
  });

  it("keeps Pepper back until there is someone to go off at", () => {
    const g = newGame(yard(406), 1);
    expect(whyNot(g, "pepper", 2, 4)).toBe("still");
    expect(place(g, "pepper", 2, 4)).toBe(false);
    callEarly(g);
    expect(place(g, "pepper", 2, 4)).toBe(true);
  });

  it("brings just who is on the boards, down those lanes, with no corn or cobs on them, whatever the seed", () => {
    for (const level of STAND_YARDS) {
      expect(levelById(level.id)).toBe(level);
      const g = newGame(level, 77);
      expect(g.plan).toEqual(newGame(level, 5).plan);
      expect(g.seed).toBe(newGame(level, 5).seed);
      expect(nextWave(g)).toBe(g.plan[0]);
      const spawns = g.plan.flatMap((w) => w.spawns);
      for (const row of lanesOf(level)) for (const { kind, n } of laneAhead(level, row)) expect(spawns.filter((s) => s.row === row && s.kind === kind)).toHaveLength(n);
      expect(spawns).toHaveLength(lanesOf(level).flatMap((row) => laneAhead(level, row)).reduce((n, o) => n + o.n, 0));
      expect(level.given!.length).toBeLessThanOrEqual(6);
      expect(pickLoadout([], level)).toEqual(level.given);
      // Nothing down a flooded lane that could not swim it.
      for (const row of level.terrain?.pond ?? []) expect(laneAhead(level, row).some((o) => o.kind === "mole")).toBe(false);
    }
    const g = play(yard(404), ANSWERS[404]);
    expect([g.gold, g.tally.corn, g.drops.length]).toEqual([0, 0, 0]);
  });

  it("says something useful when it is lost", () => {
    const lost = (id: number, lay: Lay) => { const g = play(yard(id), lay); expect(g.status).toBe("lost"); return lossReport(g, yard(id).given!); };
    const bare = lost(401, [["henrietta", 0, 0]]);
    expect(bare.advice).toContain("corn unspent");
    expect(bare.facts.map((f) => f.name)).toContain("Corn left");
    const idle = lost(401, [["henrietta", 0, 0], ["henrietta", 2, 0], ["henrietta", 3, 0], ["henrietta", 4, 0]]);
    expect(idle.advice).toContain("no tomorrow");
    for (const level of STAND_YARDS) for (const kind of level.given!.filter((k) => !IDLE.includes(k))) {
      const { advice } = lost(level.id, thoughtless(level, kind));
      expect(advice).not.toMatch(/Goldie|bale|promoted/);
    }
    expect(lost(407, ANSWERS[407].filter(([k]) => k !== "minty")).advice).toMatch(/By raid \d there was .*shade.*Minty/);
    expect(lost(410, ANSWERS[410].filter(([, row]) => row !== 14)).advice).toMatch(/Olive covers both ends/);
    expect(lost(412, thoughtless(yard(412), "henrietta")).advice).toMatch(/Fidget can run/);
  });
});
