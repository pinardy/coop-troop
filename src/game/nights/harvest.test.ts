import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HARVEST, HZ, LEVELS, ROAD, SAFE_COLS, SAND_YARDS, SMOULDER, SPECIALS, SPRING, SUMMER, WINTER, atDifficulty, birdAt, botStep, canBurn, challengeMet,
  clearSand, feelsFire, groundFor, hasDifficulty, headsUp, inCorn, isBurning, isDamp, isHarvest, isHarvestYard, isSmouldering, isStalk, levelById,
  lossAdvice, lostInCorn, newGame, nightLabel, pairLevel, pickLoadout, place, placeTool, sandboxLevel, shoo, spawn, stars, step, takesHandicaps,
  takesTools, undo, wake, type BotOptions, type FlockId, type Game, type Level,
} from "../index";
import { botIdeas, playOut, put, raider, run, ticks, Two, yard } from "../testkit";

const CORN: Partial<Level> = { terrain: { stalks: [[2, 5], [2, 6], [1, 5], [3, 6]] } };
/** A dry yard where the next square to catch is a long way off, so that a test can light its own. */
const DRY: Partial<Level> = { fires: { every: 9999, lasts: 6 }, terrain: { stalks: [] } };
const light = (g: Game, row: number, col: number, t = 0) => void g.harvest!.fires.push({ row, col, t });
const fires = (g: Game) => g.harvest!.fires.map((f) => [f.row, f.col]);
/** Whether anything is thrown within so many seconds. */
const throws = (g: Game, seconds = 3) => run(g, seconds, () => g.events.some((e) => e.type === "throw"));

describe("tall corn", () => {
  it("hides a raider from the throwers until it comes out", () => {
    const g = yard(CORN);
    put(g, "henrietta", 2, 2);
    const fox = raider(g, "fox", 2, 6.2, { daze: 1e6 });
    expect([inCorn(g, fox), lostInCorn(g, fox)]).toEqual([true, true]);
    expect(throws(g)).toBe(false);
    fox.x = 7.2;
    expect(lostInCorn(g, fox)).toBe(false);
    expect(throws(g)).toBe(true);
  });

  it("does not hide one that is under a chicken's beak, by lantern light, or for a moment after a crow", () => {
    const g = yard(CORN);
    const fox = raider(g, "badger", 2, 6.2, { daze: 1e6 });
    put(g, "henrietta", 2, 4);
    expect(lostInCorn(g, fox)).toBe(true);
    fox.x = 5.6;
    expect(lostInCorn(g, fox)).toBe(false);
    fox.x = 6.2;
    put(g, "dot", 2, 0);
    expect(lostInCorn(g, fox)).toBe(false);
    shoo(g, 2, 0);
    expect(lostInCorn(g, fox)).toBe(true);
    headsUp(g, [1, 2, 3]);
    expect(lostInCorn(g, fox)).toBe(false);
    expect(throws(g, 2)).toBe(true);
    run(g, 5);
    expect(lostInCorn(g, fox)).toBe(true);
  });

  it("is over nobody's head who flies, tunnels or is a boss, and a boss treads it flat", () => {
    const g = yard(CORN);
    for (const kind of ["hawk", "magpie", "mole", "bruin"] as const) expect(inCorn(g, raider(g, kind, 2, 5.5)), kind).toBe(false);
    expect(inCorn(g, raider(g, "badger", 2, 5.5))).toBe(true);
    ticks(g, 2);
    expect(isStalk(g, 2, 5)).toBe(false);
    expect(isStalk(g, 1, 5)).toBe(true);
  });

  it("rustles as they go through", () => {
    const g = yard(CORN);
    raider(g, "fox", 2, 6.3);
    expect(run(g, 1, () => g.events.some((e) => e.type === "rustle" && e.row === 2))).toBe(true);
    const still = yard(CORN);
    raider(still, "fox", 0, 6.3);
    expect(run(still, 2, () => still.events.some((e) => e.type === "rustle"))).toBe(false);
  });

  it("is trodden flat by a chicken or a tool set down on it, and stands up again if she is taken back", () => {
    const g = yard({ ...CORN, id: 16 });
    put(g, "goldie", 2, 5);
    expect(isStalk(g, 2, 5)).toBe(false);
    expect(undo(g)).toBe(true);
    expect(isStalk(g, 2, 5)).toBe(true);
    expect(placeTool(g, "scarecrow", 1, 5)).toBe(true);
    expect(isStalk(g, 1, 5)).toBe(false);
    expect(undo(g)).toBe(true);
    expect(isStalk(g, 1, 5)).toBe(true);
    // Sent home is another matter: she was there.
    put(g, "goldie", 2, 5);
    expect(shoo(g, 2, 5)).toBe(true);
    expect([isStalk(g, 2, 5), isStalk(g, 2, 6)]).toEqual([false, true]);
  });

  it("goes down to a Pepper all round her, to a Shelly in her lane, and to a boot and a bale where they go", () => {
    const pepper = yard(CORN);
    put(pepper, "pepper", 2, 4);
    run(pepper, 1.5);
    // The square two along is out of her reach.
    expect(pepper.harvest!.stalks).toEqual([[2, 6], [3, 6]]);
    const shelly = yard(CORN);
    put(shelly, "shelly", 2, 5).armed = true;
    raider(shelly, "fox", 2, 5.4, { daze: 1e6 });
    run(shelly, 1);
    expect(shelly.harvest!.stalks).toEqual([[1, 5], [3, 6]]);
    const duke = yard(CORN);
    put(duke, "duke", 2, 1);
    raider(duke, "badger", 2, 7, { daze: 1e6 });
    expect(run(duke, 6, () => duke.harvest!.stalks.length < 4)).toBe(true);
    expect(isStalk(duke, 2, 6)).toBe(false);
    const bale = yard(CORN);
    bale.bales[2] = { ...bale.bales[2], state: "rolling" };
    run(bale, 2);
    expect(bale.harvest!.stalks).toEqual([[1, 5], [3, 6]]);
  });
});

describe("fire", () => {
  it("smokes, then burns, then is out", () => {
    const g = yard(DRY);
    light(g, 2, 4);
    ticks(g, SMOULDER * HZ - 1);
    expect([isSmouldering(g, 2, 4), isBurning(g, 2, 4)]).toEqual([true, false]);
    ticks(g, 1);
    expect(isBurning(g, 2, 4)).toBe(true);
    ticks(g, 6 * HZ);
    expect(g.harvest!.fires).toEqual([]);
  });

  it("hurts whoever is on it and no one else, slowly, and not Ember", () => {
    const g = yard(DRY);
    const [hen, next, ember] = [put(g, "henrietta", 2, 4), put(g, "henrietta", 2, 5), put(g, "ember", 0, 4)];
    const fox = raider(g, "fox", 3, 5.2, { daze: 1e6 });
    const hawk = raider(g, "hawk", 4, 6.2, { daze: 1e6 });
    for (const [row, col] of [[2, 4], [0, 4], [3, 5], [4, 6]]) light(g, row, col);
    ticks(g, SMOULDER * HZ - 1);
    expect([hen.hp, fox.hp]).toEqual([hen.maxHp, fox.maxHp]);
    ticks(g, HZ);
    // A second of it is far from the end of her: there is time to do something.
    expect(hen.hp).toBeLessThan(hen.maxHp);
    expect(hen.hp).toBeGreaterThan(hen.maxHp * 0.8);
    expect(fox.hp).toBeLessThan(fox.maxHp);
    run(g, 7);
    expect(hen.hp).toBeGreaterThan(0);
    expect([next.hp, ember.hp, hawk.hp]).toEqual([next.maxHp, ember.maxHp, hawk.maxHp]);
    expect([feelsFire(ember), feelsFire(hen)]).toEqual([false, true]);
    // And a second fire is the end of her.
    light(g, 2, 4, SMOULDER * HZ - 1);
    run(g, 7);
    expect([birdAt(g, 2, 4), g.harvest!.burnt, g.tally.lost]).toEqual([undefined, 1, 1]);
  });

  it("is no place to put anyone down but Ember", () => {
    const g = yard(DRY);
    light(g, 2, 4);
    expect(groundFor(g, "henrietta", 2, 4)).toBe("");
    ticks(g, SMOULDER * HZ);
    expect([groundFor(g, "henrietta", 2, 4), groundFor(g, "ember", 2, 4)]).toEqual(["fire", ""]);
    g.recharge.goldie = 0;
    expect(place(g, "goldie", 2, 4)).toBe(false);
  });

  it("is put out by Puddles next to it, by a sprinkler and by mud, and does not catch near them", () => {
    const g = yard({ ...DRY, id: 18 });
    light(g, 2, 4, SMOULDER * HZ + 5);
    light(g, 4, 6);
    light(g, 0, 7);
    put(g, "puddles", 1, 3);
    ticks(g, 1);
    expect(fires(g)).toEqual([[4, 6], [0, 7]]);
    expect(placeTool(g, "sprinkler", 4, 3)).toBe(true);
    ticks(g, 1);
    expect(fires(g)).toEqual([[0, 7]]);
    g.mud.push([0, 7]);
    ticks(g, 1);
    expect(fires(g)).toEqual([]);
    expect([isDamp(g, 0, 2), isDamp(g, 0, 5), canBurn(g, 0, 7), canBurn(g, 3, 7), canBurn(g, 3, 1)]).toEqual([true, false, false, true, false]);
  });

  it("burns down tall corn, and may light the corn beside it but never bare stubble", () => {
    let spread = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame({ ...LEVELS[0], id: 99, sky: 0, lull: 99999, fires: { every: 9999, lasts: 6 }, terrain: { stalks: [[2, 5], [2, 6]] } }, seed);
      light(g, 2, 5);
      ticks(g, SMOULDER * HZ);
      expect(g.harvest!.stalks).toEqual([[2, 6]]);
      ticks(g, 4 * HZ);
      if (g.harvest!.fires.length > 1) {
        spread++;
        expect(fires(g)[1]).toEqual([2, 6]);
      }
    }
    expect(spread).toBeGreaterThan(5);
    expect(spread).toBeLessThan(19);
  });

  it("catches on time, off the squares by the henhouse, and with no luck of the yard's own spent on it", () => {
    const level: Level = { ...levelById(18), waves: 3 };
    const catches: number[] = [];
    const [g, plain] = [level, { ...level, fires: undefined }].map((l) => newGame(l, 5));
    ticks(g, 28 * HZ - 10);
    expect(g.harvest!.fires).toEqual([]);
    ticks(plain, 28 * HZ - 10);
    for (let i = 0; i < 60 * HZ; i++) {
      step(g);
      step(plain);
      for (const e of g.events) if (e.type === "smoulder") {
        catches.push(g.tick);
        expect(e.col).toBeGreaterThanOrEqual(SAFE_COLS);
      }
    }
    expect(catches.length).toBeGreaterThanOrEqual(5);
    expect(g.seed).toBe(plain.seed);
  });

  it("is what the advice is about when it has had half the flock", () => {
    const g = yard({ ...DRY, id: 18 });
    put(g, "henrietta", 2, 3);
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0 });
    g.harvest!.burnt = 5;
    expect(lossAdvice(g, ["henrietta", "puddles"])).toContain("lost to fires");
    const tall = yard(CORN);
    put(tall, "henrietta", 2, 3);
    Object.assign(tall, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0 });
    expect(lossAdvice(tall, ["henrietta"])).toContain("tall corn");
  });
});

describe("who has a harvest", () => {
  it("is the five nights and nobody else: no puzzle, versus, belt, or yard of somebody's own", () => {
    for (const l of [...LEVELS, ...WINTER, ...SPECIALS]) expect(newGame(l, 1).harvest, l.name).toBeUndefined();
    for (const l of HARVEST) expect([isHarvestYard(l), isHarvestYard(pairLevel(l)), isHarvestYard({ ...l, own: true })]).toEqual([true, true, false]);
  });

  it("is put back as it was by clearing the sandbox, where nothing catches until a raid is on", () => {
    const g = newGame(sandboxLevel(levelById(18)), 3);
    run(g, 60);
    expect(g.harvest!.fires).toEqual([]);
    put(g, "goldie", 1, 6);
    light(g, 3, 3);
    expect(clearSand(g, true)).toBe(true);
    expect([g.harvest!.fires, g.harvest!.stalks]).toEqual([[], levelById(18).terrain!.stalks]);
  });

  it("comes to the same on two devices", () => {
    const night = pairLevel({ ...levelById(18), startCorn: 1200, lull: 5, fires: { every: 6, lasts: 7 } });
    const t = new Two(9, [newGame(night, 7), newGame(night, 7)], botIdeas([["goldie", "henrietta", "pip", "puddles"], ["tom", "dot", "pepper", "duke"]]));
    let burnt = 0;
    t.run(120, (a) => void (burnt += a.g.harvest!.fires.length));
    expect(burnt).toBeGreaterThan(0);
    expect(t.seats[0].g.harvest).toEqual(t.seats[1].g.harvest);
    t.expectSame();
  });

  it("holds together with every raider in it at once", () => {
    const g = newGame({ ...levelById(20), startCorn: 6000, lull: 9999, fires: { every: 2, lasts: 8 } }, 3);
    g.wave = 1;
    const hand = pickLoadout(FLOCK_ORDER, g.level);
    const kinds = ["fox", "bucket", "weasel", "magpie", "hawk", "badger", "mole", "wolf", "coat", "hedgehog", "newt", "bruin", "reynard"] as const;
    for (let i = 0; i < 90 * HZ && g.status === "playing"; i++) {
      if (i % 90 === 0) spawn(g, kinds[(i / 90) % kinds.length], (i / 90) % 5);
      if (i % 700 === 0) for (const r of g.raiders) wake(g, r, 1, 0.5);
      g.bales.forEach((b) => (b.state = "ready"));
      g.corn = 6000;
      botStep(g, hand);
      step(g);
      for (const r of g.raiders) expect(Number.isFinite(r.hp) && Number.isFinite(r.x)).toBe(true);
      const at = fires(g).map(String);
      expect(new Set(at).size).toBe(at.length);
    }
    expect(g.tick).toBeGreaterThan(60 * HZ);
  });
});

// ---- The five nights ----

/** Plays a night with the stand-in player and the whole flock to pick from. */
function play(level: Level, seed: number, o: { idle?: boolean; ban?: FlockId[]; bot?: BotOptions } = {}) {
  const loadout = pickLoadout(FLOCK_ORDER, level, o.ban);
  return playOut(newGame(level, seed), (g) => { if (!o.idle) botStep(g, loadout, o.bot); });
}

describe("harvest", () => {
  it("goes on from the winter, with everything a night has", () => {
    expect(HARVEST.map((l) => l.id)).toEqual([16, 17, 18, 19, 20]);
    expect(ROAD).toEqual([...LEVELS, ...WINTER, ...HARVEST, ...SPRING, ...SUMMER]);
    for (const l of HARVEST) {
      expect(levelById(l.id)).toBe(l);
      expect(nightLabel(l)).toBe(`Night ${l.id}`);
      expect([isHarvest(l.id), hasDifficulty(l), takesHandicaps(l), takesTools(l), hasDifficulty(pairLevel(l)), !!l.challenge, l.unlock]).toEqual([true, true, true, true, false, true, undefined]);
      expect(SAND_YARDS).toContain(l);
      // It is the tall corn that makes a yard a harvest one, and it stands out of the way of the mud and of the henhouse.
      expect(l.terrain!.stalks!.length, l.name).toBeGreaterThan(0);
      for (const [row, col] of l.terrain!.stalks!) expect(row >= 0 && row < 5 && col >= 3 && col < 9 && !l.terrain!.mud?.some(([r, c]) => r === row && c === col), l.name).toBe(true);
    }
  });

  for (const level of HARVEST) {
    it(`night ${level.id} can be held, and is lost by doing nothing`, () => {
      const out = [1, 2, 3, 4, 5, 6].map((seed) => play(level, seed * 7919));
      const won = out.filter((g) => g.status === "won").length;
      console.log([
        `night ${level.id}: won ${won}/6`, `stars ${out.map((g) => (g.status === "won" ? stars(g) : "x")).join("")}`,
        `secs ${out.map((g) => Math.round(g.tick / 60)).join(" ")}`, `lost birds ${out.map((g) => g.tally.lost).join(" ")}`,
        `burnt ${out.map((g) => g.harvest!.burnt).join(" ")}`, `placed ${out.map((g) => g.tally.placed).join(" ")}`,
      ].join(", "));
      expect(won).toBeGreaterThanOrEqual(3);
      expect(play(level, 99, { idle: true }).status).toBe("lost");
      expect(play(atDifficulty(level, "easy"), 7919).status).toBe("won");
      // Hard is for a flock with its upgrades, promoted as it goes, and can be held at least now and then.
      const cards = pickLoadout(FLOCK_ORDER, level), tough = atDifficulty(level, "hard");
      const hard = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => playOut(newGame(tough, seed * 7919, { upgrades: FLOCK_ORDER }), (g) => botStep(g, cards, { promote: true })).status);
      console.log(`night ${level.id} on Hard: won ${hard.filter((s) => s === "won").length}/8`);
      expect(hard).toContain("won");
    });
    it(`night ${level.id}'s challenge can be met`, () => {
      const c = level.challenge!;
      const o = { ban: c.kind === "without" ? c.birds : [], bot: { cap: c.kind === "maxBirds" ? c.n - 2 : undefined, eager: c.kind === "early" ? 3 : 0 } };
      const out = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(level, seed * 104729, o));
      const met = out.filter((g) => challengeMet(g)).length;
      console.log([
        `night ${level.id} challenge (${c.kind}): met ${met}/8`, `won ${out.filter((g) => g.status === "won").length}/8`,
        `placed ${out.map((g) => g.tally.placed).join(" ")}`, `lost ${out.map((g) => g.tally.lost).join(" ")}`,
      ].join(", "));
      expect(met).toBeGreaterThanOrEqual(1);
    });
  }
});
