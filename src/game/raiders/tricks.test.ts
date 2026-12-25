import { describe, expect, it } from "vitest";
import {
  ENDLESS, ENTRY, FLOCK_ORDER, HEDGEHOG, HZ, LEVELS, NEWT, RAIDERS, RAIDER_ORDER, SPECIALS, botStep, dealtLevel, fingerprint, hurt, isMending, longNight, makePlan, makeWave, newGame,
  pickLoadout, step,
  type Game, type RaiderId,
} from "../index";
import { put, raider, run, ticks, yard } from "../testkit";

const kinds = (g: Game) => g.raiders.map((r) => r.kind);
/** Sees one off with exactly as much as it takes, or that and `over` more. */
const fell = (g: Game, i = 0, over = 0) => {
  hurt(g, g.raiders[i], g.raiders[i].hp + over, true);
  step(g);
};

describe("a coatful of rats", () => {
  it("comes apart twice, in the lane it fell in, and no further on", () => {
    const g = yard();
    raider(g, "coat", 3, 6);
    fell(g);
    expect(kinds(g)).toEqual(["rats", "rats"]);
    for (const r of g.raiders) {
      expect(r).toMatchObject({ row: 3, flying: false, under: false, hp: RAIDERS.rats.hp });
      expect(r.x).toBeGreaterThan(5.9);
      expect(r.x).toBeLessThan(6.7);
    }
    fell(g);
    expect(kinds(g)).toEqual(["rats", "rat", "rat"]);
    for (let i = 0; i < 4; i++) fell(g);
    fell(g);
    expect(g.raiders).toHaveLength(0);
    expect(g.tally.downed).toBe(7);
  });

  it("is let out neither past the henhouse end nor out in the hedge", () => {
    for (const x of [-0.25, ENTRY]) {
      const g = yard();
      raider(g, "coat", 0, x);
      hurt(g, g.raiders[0], RAIDERS.coat.hp, true);
      g.bales[0].state = "gone";
      step(g);
      expect(g.raiders).toHaveLength(2);
      for (const r of g.raiders) expect(r.x >= Math.min(0.1, x) && r.x <= ENTRY).toBe(true);
      expect(g.status).toBe("playing");
    }
  });

  it("takes what is left of a blow with it, so a Pepper, a Shelly or a bale gets the lot", () => {
    const g = yard();
    raider(g, "coat", 2, 5);
    fell(g, 0, 60);
    expect(g.raiders.map((r) => r.hp)).toEqual([RAIDERS.rats.hp - 60, RAIDERS.rats.hp - 60]);
    for (const set of [
      (h: Game) => put(h, "pepper", 2, 4),
      (h: Game) => { put(h, "shelly", 2, 3).armed = true; },
      (h: Game) => { h.raiders[0].x = 0; },
    ]) {
      const h = yard();
      raider(h, "coat", 2, 5);
      set(h);
      run(h, 30, () => !h.raiders.length);
      expect(h.raiders).toHaveLength(0);
      expect(h.tally.downed).toBe(7);
    }
  });

  it("is as tough all the way down, keeps its honey on, and drops a golden cob once", () => {
    const g = yard();
    raider(g, "coat", 1, 5, { hp: 520, maxHp: 520, slow: 200, thick: 200, gold: true });
    fell(g);
    expect(g.raiders.map((r) => [r.maxHp, r.thick > 150, r.gold])).toEqual([[200, true, false], [200, true, false]]);
    expect(g.raiders[0].slow).toBeGreaterThan(150);
    expect(g.drops.filter((d) => d.gold)).toHaveLength(1);
    fell(g);
    expect(g.raiders.slice(-2).map((r) => r.maxHp)).toEqual([80, 80]);
  });

  it("is not seen off, and neither is the night, until the last rat is", () => {
    const g = newGame({ ...LEVELS[0], waves: 1, sky: 0, lull: 0 }, 1);
    g.plan = [{ spawns: [], big: true }] as unknown as Game["plan"];
    g.wave = 1;
    raider(g, "coat", 2, 7);
    for (let n = 7; n > 0; n--) {
      expect(g.status).toBe("playing");
      fell(g);
    }
    expect(g.status).toBe("won");
  });
});

describe("a hedgehog", () => {
  it("sees to whoever is near it and hurt, and never to itself or another", () => {
    const g = yard();
    const h = raider(g, "hedgehog", 2, 6, { hp: 100 });
    const other = raider(g, "hedgehog", 2, 6.5, { hp: 100, shift: 9999 });
    const near = raider(g, "badger", 1, 5.2, { hp: 200 });
    const nearly = raider(g, "fox", 3, 6, { hp: RAIDERS.fox.hp - 5 });
    const far = raider(g, "badger", 2, 3, { hp: 200 });
    const wide = raider(g, "badger", 4, 6, { hp: 200 });
    step(g);
    expect(near.hp).toBe(200 + HEDGEHOG.leaf);
    expect(nearly.hp).toBe(nearly.maxHp);
    expect([h.hp, other.hp, far.hp, wide.hp]).toEqual([100, 100, 200, 200]);
    expect(g.events.filter((e) => e.type === "leaf")).toHaveLength(2);
    ticks(g, HEDGEHOG.every * HZ - 2);
    expect(near.hp).toBe(200 + HEDGEHOG.leaf);
    ticks(g, 4);
    expect(near.hp).toBe(200 + 2 * HEDGEHOG.leaf);
  });

  it("does nothing while it is dizzy, and brings nobody back", () => {
    const g = yard();
    raider(g, "hedgehog", 2, 6, { daze: 60 });
    const fox = raider(g, "fox", 2, 5.5, { hp: 50 });
    ticks(g, 30);
    expect(fox.hp).toBe(50);
    hurt(g, fox, 50, true);
    ticks(g, 60);
    expect(kinds(g)).toEqual(["hedgehog"]);
  });
});

describe("a great newt", () => {
  it("mends once it has been let alone, and stops when it is hit", () => {
    const g = yard();
    const n = raider(g, "newt", 2, 8);
    hurt(g, n, 200, false);
    const left = n.hp;
    ticks(g, NEWT.rest * HZ - 2);
    expect(n.hp).toBe(left);
    ticks(g, HZ + 2);
    expect(isMending(n)).toBe(true);
    expect(n.hp).toBeGreaterThan(left + NEWT.mend * 0.9);
    expect(n.hp).toBeLessThan(left + NEWT.mend * 1.1);
    hurt(g, n, 1, false);
    expect(isMending(n)).toBe(false);
    run(g, 20);
    expect(n.hp).toBe(n.maxHp);
  });

  it("gets most of the way past one Henrietta, and nowhere past two", () => {
    const got = (n: number) => {
      const g = yard();
      for (let i = 0; i < n; i++) put(g, "henrietta", 2, i);
      raider(g, "newt", 2, 9);
      let min = 9;
      run(g, 90, () => { min = Math.min(min, ...g.raiders.map((r) => r.x)); return !g.raiders.length; });
      return min;
    };
    expect(got(1)).toBeLessThan(3.5);
    expect(got(2)).toBeGreaterThan(5);
  });
});

/** Shortens anything to a few letters, to see that it is what it was. */
const sum = (o: unknown) => {
  let x = 5381;
  for (const c of JSON.stringify(o)) x = (Math.imul(x, 33) ^ c.charCodeAt(0)) >>> 0;
  return x.toString(36);
};
const NEW: RaiderId[] = ["coat", "hedgehog", "newt"];
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10));

describe("where they come", () => {
  it("leaves every yard before them as it was", () => {
    // Taken down before there were any. If these change, so has a yard somebody has a score on.
    const old = days("2026-09-01", 117).map((k) => dealtLevel(k));
    expect(sum(old.map((l) => [l.pool, l.terrain, l.given, l.to, l.time, makePlan(l, 1)]))).toBe("531e2a");
    // Some of the ten have been made harder since, but not as they are in the one long night.
    expect(sum([...LEVELS.map((_, n) => longNight(n)), ...SPECIALS.slice(0, 3)].map((l) => makePlan(l, 7919)))).toBe("1ut97lo");
    const box = { seed: 77 };
    expect(sum(Array.from({ length: 12 }, (_, i) => makeWave(ENDLESS, i, box)))).toBe("rihse5");
  });

  it("puts one of them in some daily yards from the 27th, and changes nothing else about any", () => {
    const later = days("2026-12-27", 200).map((k) => dealtLevel(k));
    const some = later.filter((l) => NEW.some((k) => l.pool[k]));
    expect(some.length).toBeGreaterThan(60);
    expect(some.length).toBeLessThan(120);
    for (const k of NEW) expect(some.some((l) => l.pool[k])).toBe(true);
    expect(some.every((l) => NEW.filter((k) => l.pool[k]).length === 1)).toBe(true);
    // Without them they are the yards those days always had.
    const bare = later.map((l) => [Object.fromEntries(Object.entries(l.pool).filter(([k]) => !NEW.includes(k as RaiderId))), l.terrain, l.given, l.to, l.time]);
    expect(sum(bare)).toBe("1rxxf8t");
  });

  it("has them all in the endless night in time, and never a rat without its coat", () => {
    const box = { seed: 5 };
    const waves = Array.from({ length: 40 }, (_, i) => makeWave(ENDLESS, i, box).spawns.map((s) => s.kind));
    for (const k of NEW) expect(waves.findIndex((w) => w.includes(k))).toBeGreaterThan(11);
    expect(waves.flat().some((k) => k === "rat" || k === "rats")).toBe(false);
    expect(RAIDER_ORDER).not.toContain("rat");
  });

  it("plays the same twice over, tricks and all", () => {
    const level = { ...SPECIALS.find((l) => l.id === 104)! };
    const cards = pickLoadout(FLOCK_ORDER, level);
    const play = () => {
      const g = newGame(level, 11);
      ticks(g, 240 * HZ, () => void botStep(g, cards));
      return fingerprint(g);
    };
    expect(play()).toBe(play());
  });
});
