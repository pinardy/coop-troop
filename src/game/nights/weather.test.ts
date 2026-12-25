import { describe, expect, it } from "vitest";
import {
  CARRY, COLS, ENDLESS, FLOCK_ORDER, GALE, HARVEST, HZ, LEVELS, MOONLIT, NOWHERE, ROAD, ROLL, RUSH, SPECIALS, SPELL, WEATHER_ORDER, WEATHER_WARNING,
  WINTER, atDifficulty, basketYard, botStep, dailyLevel, denRun, draftYard, farmed, fogAt, fogFrom, handicapped, isHidden, isMoonlit, isSpell, isWarm,
  layOut, levelById, longNight, lostInCorn, newDraft, newGame, newWay, pairLevel, pickLoadout, quickness, readWeather, sandboxLevel, sec, seesTo,
  spellComing, spellLeft, step, takesWeather, versusLevel, wayYard, weatherFor, weatherKinds, weathered, windOf, act, type Game, type Level,
  type WeatherId,
} from "../index";
import { PUZZLE_YARDS } from "../../ui/save/save";
import { QUIET, Two, botIdeas, playOut, put, raider, run, ticks, yard } from "../testkit";

/** A quiet yard with a spell that has just come on, and nothing to follow it. */
function under(id: WeatherId, way: 1 | -1 = 1, over: Partial<Level> = {}): Game {
  const g = yard({ ...over, weather: id });
  Object.assign(g.weather!, { t: sec(WEATHER_WARNING) + 1, way, wave: 0, after: 0 });
  return g;
}
const drop = (g: Game, x: number, over = {}) => {
  g.drops.push({ id: g.nextId++, x, y: 2.5, vx: 0, vy: 0, restY: 2.5, landed: true, life: 999, value: 25, ...over } as Game["drops"][number]);
  return g.drops[g.drops.length - 1];
};
const [BELT, STORM] = [SPECIALS.find((l) => l.belt)!, SPECIALS.find((l) => l.storm)!];
const cards = (l: Level) => pickLoadout(FLOCK_ORDER, l);
const bare = ({ level, weather, ...g }: Game) => JSON.stringify({ ...g, events: g.events.filter((e) => e.type !== "weather") });

describe("which nights may have weather", () => {
  it("is some from the fourth on, each with what makes sense there", () => {
    const of = (id: number) => weatherKinds(levelById(id)).join("+");
    expect(ROAD.map((l) => `${l.id}:${of(l.id)}`)).toEqual([
      "1:", "2:", "3:", "4:wind", "5:wind", "6:wind", "7:wind", "8:moon", "9:moon", "10:moon", "11:wind", "12:wind", "13:wind", "14:moon", "15:moon",
      "16:", "17:wind+moon", "18:wind", "19:moon", "20:wind+moon",
      "21:wind", "22:wind", "23:wind", "24:moon", "25:wind",
      "26:wind", "27:wind", "28:wind", "29:moon", "30:wind",
    ]);
    expect(weatherKinds(ENDLESS)).toEqual(["wind"]);
  });

  it("is none that is dealt, timed, a puzzle, somebody's own or part of a run", () => {
    const not = [
      ...PUZZLE_YARDS, RUSH, BELT, dailyLevel("2026-05-04"), basketYard(2), denRun(1, 5, 200), longNight(4), draftYard(newDraft(5)),
      wayYard(newWay(5)), versusLevel(0), { ...LEVELS[5], own: true as const }, { ...LEVELS[5], given: ["goldie" as const] },
    ];
    for (const l of not) {
      expect(takesWeather(l), l.name).toBe(false);
      for (const id of WEATHER_ORDER) {
        expect(weathered(l, id)).toBe(l);
        expect(weatherFor(l, 1)).toBeUndefined();
      }
    }
  });

  it("drops one that a handicap has made no sense of", () => {
    const foggy = handicapped(levelById(6), ["soup" as never]);
    const fog = { ...levelById(6), terrain: { fog: 5 } };
    expect(fogFrom(fog)).toBeLessThan(NOWHERE);
    expect(weathered(fog, "wind").weather).toBeUndefined();
    expect(weatherKinds(foggy)).toEqual(fogFrom(foggy) < NOWHERE ? ["moon"] : ["wind"]);
  });

  it("goes with every difficulty, the farm, two players and the sandbox", () => {
    for (const d of ["easy", "normal", "hard"] as const) expect(weathered(farmed(atDifficulty(levelById(9), d), undefined), "moon").weather).toBe("moon");
    expect(weathered(pairLevel(levelById(12)), "wind").weather).toBe("wind");
    expect(weathered(sandboxLevel(levelById(20)), "moon").weather).toBe("moon");
    expect(weathered(sandboxLevel(STORM), "wind").weather).toBeUndefined();
  });

  it("is about one in three of those that have been held, and the same for the same seed", () => {
    for (const id of [5, 9, 17]) {
      const got = Array.from({ length: 900 }, (_, i) => weatherFor(levelById(id), 1_700_000_000 + i * 977));
      const n = got.filter(Boolean).length;
      expect(n).toBeGreaterThan(240);
      expect(n).toBeLessThan(360);
      expect(new Set(got.filter(Boolean))).toEqual(new Set(weatherKinds(levelById(id))));
    }
    expect(weatherFor(levelById(17), 5)).toBe(weatherFor(levelById(17), 5));
    expect([readWeather("wind"), readWeather("hail"), readWeather(4), readWeather(undefined)]).toEqual(["wind", undefined, undefined, undefined]);
  });
});

describe("when it comes", () => {
  /** Every spell of a night in which nobody gets through: its wave, and how long the sign and the spell were. */
  function spells(l: Level, seed: number, waves = l.waves) {
    const g = newGame(l, seed);
    const out: { wave: number; way: number; sign: number; on: number; last: boolean }[] = [];
    let sign = 0, on = 0, from = 0;
    while (g.wave <= waves && g.tick < 60 * 60 * HZ && !(g.wave === waves && !g.weather!.wave && !g.weather!.t)) {
      // Nobody gets anywhere, though the last wave is there until it is done with.
      for (const r of g.raiders) r.x = 9;
      if (g.wave < waves) g.raiders = [];
      if (g.status !== "playing") break;
      if (g.offer) act(g, { k: "boon", id: g.offer[0] });
      step(g);
      for (const e of g.events) if (e.type === "weather") {
        if (e.what === "coming") [sign, from] = [g.tick, g.wave];
        if (e.what === "on") on = g.tick;
        if (e.what === "over") out.push({ wave: from, way: e.way, sign: on - sign, on: g.tick - on, last: from === l.waves });
      }
    }
    return out;
  }

  it("is twice in a night, with a warning, once each way, and not in the first two waves or the last", () => {
    for (const id of [4, 12, 18]) for (let seed = 1; seed <= 6; seed++) {
      const got = spells(weathered(levelById(id), "wind"), seed * 7919);
      expect(got.length).toBe(2);
      expect(got[0].way).toBe(-got[1].way);
      for (const s of got) {
        expect(s.wave).toBeGreaterThan(2);
        expect(s.last).toBe(false);
        expect(Math.abs(s.sign - sec(WEATHER_WARNING))).toBeLessThan(3);
        expect(Math.abs(s.on - sec(SPELL))).toBeLessThan(3);
      }
      expect(got[1].wave).toBeGreaterThan(got[0].wave);
    }
  });

  it("goes on coming in the night with no end", () => {
    const got = spells(weathered(ENDLESS, "wind"), 7919, 34);
    expect(got.length).toBeGreaterThan(3);
    expect(got[0].wave).toBeGreaterThan(2);
    for (let i = 1; i < got.length; i++) {
      expect(got[i].wave - got[i - 1].wave).toBeGreaterThan(3);
      expect(got[i].way).toBe(-got[i - 1].way);
    }
  });

  it("is not the same for every seed", () => {
    const at = (seed: number) => { const { way, wave, after } = newGame(weathered(levelById(12), "wind"), seed).weather!; return `${way} ${wave} ${after}`; };
    expect(new Set(Array.from({ length: 12 }, (_, i) => at(i * 7919))).size).toBeGreaterThan(8);
    expect(at(5)).toBe(at(5));
  });

  it("comes with a wave that is sent in the sandbox", () => {
    const g = newGame(weathered(sandboxLevel(levelById(6)), "wind"), 1);
    layOut(g, []);
    run(g, 20);
    expect(g.weather!.t).toBe(0);
    act(g, { k: "early" });
    run(g, WEATHER_WARNING + 3);
    expect(isSpell(g)).toBe(true);
  });
});

describe("a night without", () => {
  it("has nothing of it, and the same plan and luck as one with", () => {
    for (const id of [5, 9, 13, 17, 20]) {
      const plain = newGame(levelById(id), 7919);
      expect(plain.weather).toBeUndefined();
      expect("weather" in plain).toBe(false);
      const g = newGame(weathered(levelById(id), weatherKinds(levelById(id))[0]), 7919);
      expect(bare(g)).toBe(bare(plain));
      const hand = cards(plain.level);
      while (!g.weather!.t && g.status === "playing") for (const o of [g, plain]) {
        botStep(o, hand);
        step(o);
      }
      // One tick into the sign of it, which has done nothing yet.
      expect(spellComing(g)).toBe(true);
      expect(bare(g)).toBe(bare(plain));
    }
  });

  it("plays out the same every time with it", () => {
    const go = (id: number, w: WeatherId) => {
      const l = weathered(levelById(id), w);
      const g = playOut(newGame(l, 15838), (g) => botStep(g, cards(l)));
      return JSON.stringify({ ...g, level: null });
    };
    for (const [id, w] of [[18, "wind"], [14, "moon"]] as const) expect(go(id, w)).toBe(go(id, w));
  });
});

describe("wind", () => {
  /** How long a throw takes to a badger five squares off, and what it takes off it. */
  function shoot(g: Game) {
    const b = put(g, "henrietta", 2, 0);
    const r = raider(g, "badger", 2, 5, { slow: 99999 });
    b.cd = 0;
    const from = r.hp;
    expect(run(g, 8, () => g.shots.length > 0)).toBe(true);
    const at = g.tick;
    expect(run(g, 8, () => r.hp < from)).toBe(true);
    return { took: g.tick - at, hurt: from - r.hp };
  }

  it("at their backs makes throws quicker and harder, and in their faces slower and no lighter", () => {
    const [still, back, face] = [shoot(yard()), shoot(under("wind", 1)), shoot(under("wind", -1))];
    expect(back.took).toBeLessThan(still.took * 0.75);
    expect(back.hurt).toBeCloseTo(still.hurt * GALE.hard);
    expect(face.took).toBeGreaterThan(still.took * 1.25);
    expect(face.hurt).toBeCloseTo(still.hurt);
  });

  it("in their faces leaves those at the back throwing short", () => {
    const g = under("wind", -1);
    expect(seesTo(g, 0, 0)).toBeCloseTo(0.5 + CARRY);
    expect(seesTo(g, 0, 6)).toBeCloseTo(seesTo(yard(), 0, 6));
    expect(seesTo(under("wind", 1), 0, 0)).toBeCloseTo(seesTo(yard(), 0, 0));
    const b = put(g, "henrietta", 2, 0);
    const r = raider(g, "badger", 2, 8, { slow: 99999 });
    b.cd = 0;
    r.x = 8;
    ticks(g, 40);
    expect(g.shots.length).toBe(0);
    r.x = 4;
    expect(run(g, 4, () => g.shots.length > 0)).toBe(true);
  });

  it("rolls corn off into the hedge, or home into the henhouse", () => {
    const out = under("wind", 1);
    const a = drop(out, 4), late = drop(out, COLS - 0.6);
    const corn = out.corn;
    run(out, 2);
    expect(a.x).toBeCloseTo(4 + 2 * ROLL, 1);
    expect(out.drops).not.toContain(late);
    expect(out.corn).toBe(corn);

    const home = under("wind", -1);
    const near = drop(home, 1.2);
    const had = home.corn;
    run(home, 3);
    expect(home.drops).not.toContain(near);
    expect(home.corn).toBe(had + near.value);
  });

  it("does not move a golden cob, or popcorn off the grass", () => {
    const g = under("wind", 1);
    const gold = drop(g, 4, { gold: true });
    run(g, 2);
    expect(gold.x).toBe(4);
    const pop = drop(g, COLS - 0.5, { pop: true });
    step(g);
    expect(pop.x).toBeLessThan(COLS);
  });

  it("carries a fire down the lane, and never against itself", () => {
    const l = levelById(18);
    const [row, col] = l.terrain!.stalks!.find(([r, c]) => l.terrain!.stalks!.some(([y, x]) => y === r && x === c + 1))!;
    for (const [way, from, to] of [[1, col, col + 1], [-1, col + 1, col]] as const) for (let seed = 1; seed <= 8; seed++) {
      const g = newGame({ ...l, weather: "wind", lull: 99999, sky: 0 }, seed);
      Object.assign(g.weather!, { t: sec(WEATHER_WARNING) + 1, way, wave: 0 });
      g.harvest!.fires = [{ row, col: from, t: 0 }];
      run(g, 18);
      const lit = g.harvest!.fires.map((f) => f.row * COLS + f.col);
      const left = g.harvest!.stalks.map(([r, c]) => r * COLS + c);
      expect(lit.includes(row * COLS + to) || !left.includes(row * COLS + to), `${way} ${seed}`).toBe(true);
    }
  });

  it("drops again, and everything is as it was", () => {
    const g = under("wind", -1);
    expect(windOf(g)).toBe(-1);
    run(g, SPELL + 1);
    expect(windOf(g)).toBe(0);
    expect(g.weather!.n).toBe(1);
    expect(spellLeft(g)).toBe(0);
    expect(seesTo(g, 0, 0)).toBeCloseTo(seesTo(yard(), 0, 0));
  });
});

describe("a clear moon", () => {
  it("shows whoever is in the fog, the snow or tall corn, and nobody once it has gone in", () => {
    const g = under("moon", 1, { terrain: { fog: 4 } });
    expect(fogAt(g, 1)).toBeGreaterThan(COLS);
    const corn = { ...HARVEST[1] };
    const [row, col] = corn.terrain!.stalks![0];
    const h = newGame({ ...corn, weather: "moon", lull: 99999 }, 1);
    const fox = raider(h, "fox", row, col + 0.5);
    const s = newGame({ ...WINTER[3], weather: "moon", lull: 99999 }, 1);
    const stoat = raider(s, "stoat", 2, 6);
    expect(lostInCorn(h, fox)).toBe(true);
    expect(isHidden(s, stoat)).toBe(true);
    for (const o of [h, s]) Object.assign(o.weather!, { t: sec(WEATHER_WARNING) + 1, wave: 0 });
    expect(lostInCorn(h, fox)).toBe(false);
    expect(isHidden(s, stoat)).toBe(false);
    g.weather!.t = 0;
    expect(fogAt(g, 1)).toBeLessThan(COLS);
  });

  it("hurries every raider, and only while it is out", () => {
    const g = under("moon", 1, { terrain: { fog: 4 } });
    const still = yard({ terrain: { fog: 4 } });
    for (const kind of ["fox", "hawk", "mole"] as const) {
      expect(quickness(g, raider(g, kind, 2, 8))).toBeCloseTo(quickness(still, raider(still, kind, 2, 8)) * MOONLIT);
    }
    g.weather!.t = sec(WEATHER_WARNING) - 2;
    expect(isMoonlit(g)).toBe(false);
    expect(quickness(g, g.raiders[0])).toBeCloseTo(quickness(still, still.raiders[0]));
    expect(isWarm(g, 0, 0)).toBe(isWarm(still, 0, 0));
    expect(QUIET.weather).toBeUndefined();
  });
});

describe("weather with two", () => {
  it("is the same on both devices all the way through a spell", () => {
    for (const [id, w] of [[12, "wind"], [14, "moon"]] as const) {
      const l = weathered(pairLevel(levelById(id)), w);
      const hand = cards(l).slice(0, 4);
      const games = [0, 1].map(() => {
        const g = newGame(l, 7919);
        Object.assign(g.weather!, { wave: 1, after: 0 });
        return g;
      }) as [Game, Game];
      const two = new Two(4, games, botIdeas([hand, hand]));
      let seen = 0;
      two.run(90, (a) => (seen += isSpell(a.g) ? 1 : 0));
      expect(seen).toBeGreaterThan(sec(SPELL) - 5);
      two.expectSame();
    }
  });
});
