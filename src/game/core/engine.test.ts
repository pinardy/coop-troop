import { describe, expect, it } from "vitest";
import {
  DAILY_ID, FLOCK, FLOCK_ORDER, HZ, LEVELS, LOADOUT, MOLE_UP, PEPPER_FUSE, RAIDERS, birdAt, callEarly, challengeMet, collect, dailyLevel, earlyBonus, levelById, makePlan,
  newGame, pickLoadout, place, scoreOf, shoo, stars, todayKey, whyNot, type Game, type RaiderId,
} from "../index";
import { QUIET, put, raider, run, ticks, yard } from "../testkit";

describe("calling birds out", () => {
  it("costs corn, starts the recharge, and fills the square", () => {
    const g = yard();
    expect(place(g, "henrietta", 2, 3)).toBe(true);
    expect(g.corn).toBe(5000 - FLOCK.henrietta.cost);
    expect(whyNot(g, "henrietta", 2, 4)).toBe("recharge");
    expect(whyNot(g, "goldie", 2, 3)).toBe("taken");
    expect(whyNot(g, "goldie", 5, 0)).toBe("off");
    run(g, FLOCK.henrietta.recharge + 0.1);
    expect(whyNot(g, "henrietta", 2, 4)).toBe("");
  });

  it("refuses a bird there is not the corn for", () => {
    const g = newGame({ ...QUIET, startCorn: 40 }, 1);
    expect(whyNot(g, "goldie", 0, 0)).toBe("corn");
    expect(place(g, "goldie", 0, 0)).toBe(false);
    expect(g.birds).toHaveLength(0);
  });

  it("shoos a bird back, and half her corn with her", () => {
    const g = yard();
    place(g, "tom", 0, 0);
    const corn = g.corn;
    expect(shoo(g, 0, 0)).toBe(true);
    expect(birdAt(g, 0, 0)).toBeUndefined();
    expect(g.corn).toBe(corn + 25);
    expect(g.tally.refund).toBe(25);
  });
});

describe("corn", () => {
  it("is scratched up by Goldie and worth 25 a piece", () => {
    const g = yard();
    place(g, "goldie", 1, 0);
    expect(run(g, 10, () => g.drops.some((d) => d.landed))).toBe(true);
    const before = g.corn;
    expect(collect(g, g.drops[0].id)).toBe(true);
    expect(g.corn).toBe(before + 25);
  });

  it("is lost if left lying", () => {
    const g = yard();
    place(g, "goldie", 1, 0);
    run(g, 10, () => g.drops.some((d) => d.landed));
    const id = g.drops[0].id;
    run(g, 12);
    expect(g.drops.some((d) => d.id === id)).toBe(false);
  });

  it("picks itself up when asked to", () => {
    const g = newGame(QUIET, 1);
    g.autoCollect = true;
    place(g, "goldie", 1, 0);
    const before = g.corn;
    run(g, 12);
    expect(g.corn).toBeGreaterThan(before);
  });
});

describe("throwers", () => {
  it("Henrietta holds her eggs until something is in her lane", () => {
    const g = yard();
    place(g, "henrietta", 2, 1);
    run(g, 5);
    expect(g.shots).toHaveLength(0);
    raider(g, "fox", 3, 8);
    run(g, 3);
    expect(g.shots).toHaveLength(0);
    const fox = raider(g, "fox", 2, 8);
    run(g, 4);
    expect(fox.hp).toBeLessThan(RAIDERS.fox.hp);
  });

  it("one Henrietta sees off one fox before it reaches her", () => {
    const g = yard();
    place(g, "henrietta", 2, 1);
    raider(g, "fox", 2, 9);
    run(g, 40, () => g.raiders.length === 0);
    expect(g.raiders).toHaveLength(0);
    expect(birdAt(g, 2, 1)?.hp).toBe(FLOCK.henrietta.hp);
  });

  it("a bucket takes the eggs first, but not the quills", () => {
    const a = yard();
    place(a, "henrietta", 0, 0);
    const first = raider(a, "bucket", 0, 6);
    run(a, 6);
    expect(first.armor).toBeLessThan(RAIDERS.bucket.armor);
    expect(first.hp).toBe(RAIDERS.bucket.hp);

    const b = yard();
    place(b, "ziggy", 0, 0);
    const second = raider(b, "bucket", 0, 6);
    run(b, 6);
    expect(second.armor).toBe(RAIDERS.bucket.armor);
    expect(second.hp).toBeLessThan(RAIDERS.bucket.hp);
  });

  it("a quill goes through everything in the lane", () => {
    const g = yard();
    place(g, "ziggy", 0, 0);
    const near = raider(g, "badger", 0, 5);
    const far = raider(g, "badger", 0, 7);
    run(g, 4);
    expect(near.hp).toBeLessThan(RAIDERS.badger.hp);
    expect(far.hp).toBeLessThan(RAIDERS.badger.hp);
  });

  it("honey halves a fox's pace, and slows a badger less", () => {
    const paceOf = (kind: RaiderId, honey: boolean) => {
      const g = yard();
      if (honey) place(g, "clover", 0, 0);
      const r = raider(g, kind, 0, 8);
      r.hp = r.maxHp = 99999;
      run(g, 10);
      return 8 - r.x;
    };
    expect(paceOf("fox", true)).toBeLessThan(paceOf("fox", false) * 0.65);
    expect(paceOf("badger", true)).toBeGreaterThan(paceOf("badger", false) * 0.65);
    expect(paceOf("badger", true)).toBeLessThan(paceOf("badger", false) * 0.9);
  });

  it("Duke's boot jolts the lanes either side", () => {
    const g = yard();
    place(g, "duke", 2, 0);
    raider(g, "badger", 2, 5);
    const beside = raider(g, "badger", 1, 5);
    run(g, 5);
    expect(beside.hp).toBeLessThan(RAIDERS.badger.hp);
  });
});

describe("the rest of the flock", () => {
  it("Tom is eaten very slowly", () => {
    const g = yard();
    place(g, "tom", 0, 4);
    raider(g, "fox", 0, 5);
    run(g, 30);
    expect(birdAt(g, 0, 4)).toBeDefined();
    run(g, 60);
    expect(birdAt(g, 0, 4)).toBeUndefined();
  });

  it("Shelly needs time to dig in, then goes off underfoot", () => {
    const early = yard();
    place(early, "shelly", 0, 4);
    raider(early, "fox", 0, 4.9);
    run(early, 3);
    expect(early.raiders).toHaveLength(1);
    expect(birdAt(early, 0, 4)!.hp).toBeLessThan(FLOCK.shelly.hp);

    const ready = yard();
    place(ready, "shelly", 0, 4);
    run(ready, 7);
    expect(birdAt(ready, 0, 4)?.armed).toBe(true);
    raider(ready, "bucket", 0, 5.6);
    run(ready, 6);
    expect(ready.raiders).toHaveLength(0);
    expect(birdAt(ready, 0, 4)).toBeUndefined();
  });

  it("Pepper clears the squares round her, lanes either side included", () => {
    const g = yard();
    raider(g, "fox", 1, 4.2);
    raider(g, "fox", 2, 5);
    raider(g, "fox", 3, 3.6);
    const safe = raider(g, "fox", 4, 4.2);
    place(g, "pepper", 2, 4);
    run(g, 1.5);
    expect(g.raiders).toEqual([safe]);
    expect(birdAt(g, 2, 4)).toBeUndefined();
  });

  it("Rusty crows raiders back, leaves them blinking, and grounds hawks", () => {
    const g = yard();
    place(g, "rusty", 2, 2);
    const fox = raider(g, "fox", 1, 4);
    const hawk = raider(g, "hawk", 3, 5);
    run(g, 1.6);
    expect(fox.x).toBeGreaterThan(4.5);
    expect(hawk.flying).toBe(false);
    const where = fox.x;
    run(g, 1);
    expect(fox.x).toBeGreaterThanOrEqual(where);
  });

  it("Puddles' stone skips on to a second raider", () => {
    const g = yard();
    place(g, "puddles", 0, 0);
    const near = raider(g, "badger", 0, 5);
    const far = raider(g, "badger", 0, 6.5);
    const third = raider(g, "badger", 0, 8);
    run(g, 3);
    expect(near.hp).toBeLessThan(RAIDERS.badger.hp);
    expect(far.hp).toBeLessThan(RAIDERS.badger.hp);
    expect(far.hp).toBeGreaterThan(near.hp);
    expect(third.hp).toBe(RAIDERS.badger.hp);
  });
});

describe("hawks", () => {
  it("fly over the first chicken and come down behind her", () => {
    const g = yard();
    place(g, "henrietta", 0, 5);
    place(g, "goldie", 0, 0);
    const hawk = raider(g, "hawk", 0, 6.6);
    hawk.hp = 99999;
    run(g, 8, () => !hawk.flying);
    expect(hawk.flying).toBe(false);
    expect(hawk.x).toBeLessThan(5);
    expect(birdAt(g, 0, 5)?.hp).toBe(FLOCK.henrietta.hp);
  });

  it("cannot clear Tom", () => {
    const g = yard();
    place(g, "tom", 0, 5);
    const hawk = raider(g, "hawk", 0, 7.5);
    run(g, 8, () => !hawk.flying);
    expect(hawk.x).toBeGreaterThan(5.5);
    run(g, 3);
    expect(birdAt(g, 0, 5)!.hp).toBeLessThan(FLOCK.tom.hp);
  });
});

describe("the end of a lane", () => {
  it("a bale rolls once, and clears the lane", () => {
    const g = yard();
    raider(g, "fox", 1, 0.2);
    raider(g, "wolf", 1, 6);
    run(g, 6);
    expect(g.bales[1].state).not.toBe("ready");
    expect(g.raiders).toHaveLength(0);
    expect(g.status).toBe("playing");
    expect(stars(g)).toBe(2);
  });

  it("with the bale gone, a raider at the henhouse ends the night", () => {
    const g = yard();
    g.bales[1].state = "gone";
    raider(g, "fox", 1, 0.2);
    run(g, 10);
    expect(g.status).toBe("lost");
    expect(g.lostRow).toBe(1);
  });

  it("a raider seen off in the same moment as it gets there has not got there", () => {
    // One about to step on the line that sets the bale rolling, and one about to step on the last line of all.
    for (const [x, bale] of [[-0.299, "ready"], [-1.049, "gone"]] as const) {
      const g = yard();
      g.bales[1].state = bale;
      put(g, "pepper", 1, 0);
      ticks(g, PEPPER_FUSE * HZ - 1);
      raider(g, "fox", 1, x);
      ticks(g, 1);
      expect([g.status, g.bales[1].state, g.tally.downed]).toEqual(["playing", bale, 1]);
    }
  });
});

describe("the ground", () => {
  it("mud takes no chicken and slows what wades through it", () => {
    const g = yard({ terrain: { mud: [[0, 4]] } });
    expect(whyNot(g, "henrietta", 0, 4)).toBe("mud");
    expect(place(g, "henrietta", 0, 4)).toBe(false);
    const wading = raider(g, "fox", 0, 4.9);
    const walking = raider(g, "fox", 1, 4.9);
    run(g, 3);
    expect(4.9 - wading.x).toBeLessThan((4.9 - walking.x) * 0.6);
  });

  it("only Puddles can be put on the pond", () => {
    const g = yard({ terrain: { pond: [2] } });
    expect(whyNot(g, "henrietta", 2, 3)).toBe("water");
    expect(whyNot(g, "tom", 2, 3)).toBe("water");
    expect(place(g, "puddles", 2, 3)).toBe(true);
    expect(place(g, "puddles", 1, 3)).toBe(false);
    g.recharge.puddles = 0;
    expect(place(g, "puddles", 1, 3)).toBe(true);
  });

  it("a thrower cannot see into the fog, except right in front of her", () => {
    const g = yard({ terrain: { fog: 6 } });
    place(g, "henrietta", 0, 1);
    g.recharge.henrietta = 0;
    place(g, "henrietta", 1, 6);
    const hidden = raider(g, "badger", 0, 8.4);
    const close = raider(g, "badger", 1, 7.4);
    run(g, 3);
    expect(hidden.hp).toBe(RAIDERS.badger.hp);
    expect(close.hp).toBeLessThan(RAIDERS.badger.hp);
    run(g, 20, () => hidden.x < 6);
    run(g, 3);
    expect(hidden.hp).toBeLessThan(RAIDERS.badger.hp);
  });
});

describe("the new raiders", () => {
  it("a mole cannot be touched underground and comes up near the henhouse", () => {
    const g = yard();
    place(g, "pip", 0, 3);
    const mole = raider(g, "mole", 0, 8);
    run(g, 30, () => !mole.under);
    expect(mole.hp).toBe(RAIDERS.mole.hp);
    expect(mole.x).toBeLessThanOrEqual(MOLE_UP);
    expect(mole.x).toBeGreaterThan(MOLE_UP - 0.1);
  });

  it("Rusty brings a mole up where the throwers can reach it", () => {
    const g = yard();
    place(g, "rusty", 0, 3);
    place(g, "pip", 0, 2);
    const mole = raider(g, "mole", 0, 6);
    run(g, 3, () => !mole.under);
    expect(mole.under).toBe(false);
    expect(mole.x).toBeGreaterThan(4);
    run(g, 12);
    expect(g.raiders).toHaveLength(0);
  });

  it("a dug-in Shelly at the back is what a mole comes up on", () => {
    const g = yard();
    place(g, "shelly", 0, 1);
    run(g, 7);
    raider(g, "mole", 0, 3);
    run(g, 8);
    expect(g.raiders).toHaveLength(0);
    expect(g.bales[0].state).toBe("ready");
  });

  it("a magpie takes corn off the grass and makes off with it", () => {
    const g = yard();
    place(g, "goldie", 2, 0);
    run(g, 10, () => g.drops.some((d) => d.landed));
    raider(g, "magpie", 2, 3);
    const corn = g.corn;
    run(g, 20);
    expect(g.drops).toHaveLength(0);
    expect(g.raiders).toHaveLength(0);
    expect(g.corn).toBe(corn);
    expect(g.tally.downed).toBe(0);
  });

  it("with nothing on the grass it takes from the store, and drops it if knocked down", () => {
    const robbed = yard();
    raider(robbed, "magpie", 1, 2);
    run(robbed, 12);
    expect(robbed.corn).toBe(5000 - 25);
    expect(robbed.bales[1].state).toBe("ready");
    expect(robbed.status).toBe("playing");

    const saved = yard();
    place(saved, "pip", 1, 5);
    raider(saved, "magpie", 1, 2);
    run(saved, 4, () => saved.corn < 5000 - FLOCK.pip.cost);
    run(saved, 12, () => saved.raiders.length === 0);
    expect(saved.tally.downed).toBe(1);
    expect(saved.drops).toHaveLength(1);
  });

  it("Bruin swats a chicken flat rather than biting her", () => {
    const g = yard();
    place(g, "tom", 2, 4);
    const bear = raider(g, "bruin", 2, 4.9);
    bear.shift = 99999;
    run(g, 0.9);
    expect(birdAt(g, 2, 4)?.hp).toBe(FLOCK.tom.hp);
    run(g, 0.3);
    expect(birdAt(g, 2, 4)).toBeUndefined();
    expect(g.tally.lost).toBe(1);
  });

  it("a bale only knocks Bruin back", () => {
    const g = yard();
    const bear = raider(g, "bruin", 2, -0.25);
    bear.shift = bear.roar = 99999;
    run(g, 2);
    expect(g.bales[2].state).toBe("gone");
    expect(bear.hp).toBeLessThan(RAIDERS.bruin.hp);
    expect(bear.hp).toBeGreaterThan(0);
    expect(bear.x).toBeGreaterThan(1.5);
    expect(g.status).toBe("playing");
  });

  it("Bruin roars for company and changes lane", () => {
    const g = yard();
    const bear = raider(g, "bruin", 2, 8);
    expect(run(g, 40, () => bear.row !== 2)).toBe(true);
    expect(g.raiders.length).toBeGreaterThan(1);
  });
});

describe("sending for the next wave", () => {
  it("pays two corn a second saved, and brings the wave now", () => {
    const g = newGame({ ...LEVELS[0], lull: 20, gap: 20, sky: 0 }, 3);
    expect(earlyBonus(g)).toBe(40);
    run(g, 5);
    expect(earlyBonus(g)).toBe(30);
    const corn = g.corn;
    expect(callEarly(g)).toBe(30);
    expect(g.corn).toBe(corn + 30);
    expect(callEarly(g)).toBe(-1);
    run(g, 0.1);
    expect(g.wave).toBe(1);
    expect(g.tally.early).toBe(1);
  });

  it("cannot be done again until the wave just sent has had a third of its time", () => {
    const g = newGame({ ...LEVELS[0], lull: 20, gap: 18, sky: 0 }, 3);
    callEarly(g);
    run(g, 5.9);
    expect(g.queue).toHaveLength(0);
    expect(callEarly(g)).toBe(-1);
    run(g, 0.2);
    // Twenty for the time, and the second in a row is worth ten more.
    expect(callEarly(g)).toBe(30);
  });

  it("left alone, waves come on the clock", () => {
    const g = newGame({ ...LEVELS[0], lull: 5, gap: 8, sky: 0 }, 3);
    run(g, 4.9);
    expect(g.wave).toBe(0);
    run(g, 0.2);
    expect(g.wave).toBe(1);
    run(g, 8);
    expect(g.wave).toBe(2);
  });
});

describe("challenges and the daily yard", () => {
  const wonWith = (change: (g: Game) => void) => {
    const g = yard();
    change(g);
    g.status = "won";
    return g;
  };

  it("are only met on a night that was held", () => {
    const g = yard();
    expect(challengeMet(g, { kind: "noLoss" })).toBe(false);
    expect(challengeMet(wonWith(() => {}), { kind: "noLoss" })).toBe(true);
    expect(challengeMet(wonWith((w) => (w.tally.lost = 1)), { kind: "noLoss" })).toBe(false);
  });

  it("count chickens, cards used and waves sent early", () => {
    const placed = wonWith((g) => {
      place(g, "tom", 0, 0);
      place(g, "goldie", 1, 0);
    });
    expect(challengeMet(placed, { kind: "maxBirds", n: 2 })).toBe(true);
    expect(challengeMet(placed, { kind: "maxBirds", n: 1 })).toBe(false);
    expect(challengeMet(placed, { kind: "without", birds: ["tom"] })).toBe(false);
    expect(challengeMet(placed, { kind: "without", birds: ["pepper", "shelly"] })).toBe(true);
    expect(challengeMet(wonWith((g) => (g.tally.early = 3)), { kind: "early", n: 3 })).toBe(true);
    expect(challengeMet(wonWith((g) => (g.tally.early = 2)), { kind: "early", n: 3 })).toBe(false);
  });

  it("the daily yard is the same all day and different the next", () => {
    const a = dailyLevel("2026-12-23");
    expect(dailyLevel("2026-12-23")).toEqual(a);
    expect(makePlan(a, 1)).toEqual(makePlan(a, 999));
    expect(makePlan(dailyLevel("2026-12-24"), 1)).not.toEqual(makePlan(a, 1));
    expect(levelById(DAILY_ID).daily).toBe(todayKey());
  });

  it("deals six birds, with Puddles for a pond and an answer to moles", () => {
    for (let day = 1; day <= 28; day++) {
      const level = dailyLevel(`2027-02-${String(day).padStart(2, "0")}`);
      expect(level.given).toHaveLength(LOADOUT);
      expect(new Set(level.given).size).toBe(LOADOUT);
      expect(level.given).toContain("goldie");
      if (level.terrain?.pond?.length) expect(level.given).toContain("puddles");
      if (level.pool.mole) expect(level.given!.some((k) => k === "rusty" || k === "shelly")).toBe(true);
      for (const [row] of level.terrain?.mud ?? []) expect(level.terrain?.pond ?? []).not.toContain(row);
    }
  });

  it("scores more for a yard that was held", () => {
    const g = yard();
    const lost = scoreOf(g);
    g.status = "won";
    expect(scoreOf(g)).toBeGreaterThan(lost + 499);
  });

  it("the stand-in player never takes more than six cards", () => {
    for (const level of LEVELS) {
      const loadout = pickLoadout(FLOCK_ORDER, level);
      expect(loadout.length).toBeLessThanOrEqual(LOADOUT);
      expect(new Set(loadout).size).toBe(loadout.length);
      if (level.terrain?.pond?.length) expect(loadout).toContain("puddles");
    }
  });
});

describe("a night", () => {
  it("is planned the same way from the same seed", () => {
    expect(makePlan(LEVELS[4], 42)).toEqual(makePlan(LEVELS[4], 42));
    expect(makePlan(LEVELS[4], 42)).not.toEqual(makePlan(LEVELS[4], 43));
  });

  it("brings each new raider alone the first time", () => {
    for (const level of LEVELS) {
      if (!level.meet || level.meet === "fox") continue;
      const plan = makePlan(level, 7);
      const first = plan.findIndex((w) => w.spawns.some((s) => s.kind === level.meet));
      expect(first).toBeGreaterThanOrEqual(0);
      expect(plan[first].spawns.filter((s) => s.kind === level.meet).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("no mole is sent up a flooded lane", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const wave of makePlan(LEVELS[8], seed)) for (const s of wave.spawns) if (s.kind === "mole") expect(s.row).not.toBe(1);
    }
  });

  it("the last night ends with Bruin", () => {
    const plan = makePlan(LEVELS[9], 3);
    expect(plan[plan.length - 1].spawns.filter((s) => s.kind === "bruin")).toHaveLength(1);
    expect(plan.slice(0, -1).some((w) => w.spawns.some((s) => s.kind === "bruin"))).toBe(false);
  });

  it("is won when the last wave has been seen off", () => {
    const g = newGame({ ...LEVELS[0], lull: 1, gap: 2, waves: 2, from: 1, to: 1 }, 5);
    g.corn = 9999;
    for (let row = 0; row < 5; row++) {
      for (const col of [0, 1, 2]) {
        g.recharge.pip = 0;
        place(g, "pip", row, col);
      }
    }
    run(g, 120);
    expect(g.status).toBe("won");
    expect(stars(g)).toBe(3);
  });
});
