import { describe, expect, it } from "vitest";
import {
  COW_WARNING, FLANK, HZ, LEVELS, ROAD, SPECIALS, VISITOR_ORDER, act, botStep, cowBetween, cowOn, dailyLevel, fingerprint, groundFor, hardLevel, isWater,
  bringFriend, shooer, levelById, lossAdvice, newGame,
  owlOf, owlRoom, pairLevel, peddled, pickLoadout, rivalled, sandboxLevel, sec, step, tonight, tooNear, versusLevel, visited, visitorFor, visitorKinds, weathered,
  whyNotDog, whyNotTool, type Cow, type Game, type Level, type Owl, type VisitorId,
} from "../index";
import { Two, botIdeas, put, raider, ticks, yard as quiet } from "../testkit";

/** A quiet yard with one of them about, standing in the middle lane, or with her post on its third square. */
function yard(id: VisitorId, over: Partial<Level> = {}, more: Partial<Omit<Cow, "id">> | Partial<Omit<Owl, "id">> = {}): Game {
  const g = quiet({ id: 5, visitor: id, waves: 10, ...over });
  g.wave = 3;
  Object.assign(g.visitor!, id === "cow" ? { at: "grazing", row: 2, from: 2, x: 5, stay: sec(20), fill: sec(25), calls: 1 } : { row: 2, col: 5 }, more);
  return g;
}
const cow = (g: Game) => g.visitor as Cow;
const says = (g: Game, type: "cow" | "owl", what: string) => g.events.some((e) => e.type === type && e.what === what);
const cob = (g: Game, x: number, y: number, more = {}) => {
  const d = { id: 9000 + g.drops.length, x, y, vx: 0, vy: 0, restY: y, landed: true, value: 25, life: sec(60), ...more } as Game["drops"][number];
  g.drops.push(d);
  return d;
};

describe("the nights somebody drops by", () => {
  it("are those that have been held, from the fourth on: the cow by day and at dusk, the owl at dusk and by night", () => {
    for (const l of [...ROAD, ...SPECIALS]) {
      const kinds = visitorKinds(l);
      if (l.time === "day") expect(kinds, l.name).not.toContain("owl");
      if (l.time === "night") expect(kinds, l.name).not.toContain("cow");
      if (l.id <= 3 || l.belt) expect(kinds, l.name).toEqual([]);
    }
    expect([4, 7, 8].map((id) => visitorKinds(levelById(id)))).toEqual([["cow"], ["cow", "owl"], ["owl"]]);
  });

  it("are none that are dealt, timed, the same for everyone or have rules of their own, nor any that Slink comes to", () => {
    for (const l of [dailyLevel("2027-01-05"), versusLevel(0), levelById(0), levelById(105), { ...LEVELS[6], own: true }, rivalled(LEVELS[6], { plan: "sack", row: 1 })])
      expect(visitorKinds(l), l.name).toEqual([]);
    expect(visited(levelById(8), "cow")).toBe(levelById(8));
    expect(newGame(levelById(7), 1)).not.toHaveProperty("visitor");
  });

  it("have two of the weather, the pedlar and a visitor at the most, and she is the one to stay away", () => {
    const windy = weathered(levelById(7), "wind"), both = peddled(windy, true);
    expect([visited(windy, "cow").visitor, visited(peddled(levelById(7), true), "cow").visitor]).toEqual(["cow", "cow"]);
    expect(both).toMatchObject({ weather: "wind", pedlar: true });
    expect(visited(both, "cow")).toBe(both);
    expect(tonight(levelById(7), { diff: "hard", visitor: "owl" }).visitor).toBe("owl");
  });

  it("are about one in four, with either of them where both could come", () => {
    const n = { cow: 0, owl: 0, none: 0 };
    for (let s = 0; s < 4000; s++) n[visitorFor(levelById(7), s * 977) ?? "none"]++;
    expect(n.none / 4000).toBeGreaterThan(0.7);
    expect(n.none / 4000).toBeLessThan(0.8);
    expect(Math.min(n.cow, n.owl)).toBeGreaterThan(350);
  });

  it("have the same raids and the same luck as without her", () => {
    for (const id of VISITOR_ORDER) {
      const [a, b] = [newGame(levelById(7), 41), newGame(visited(levelById(7), id), 41)];
      expect([b.seed, JSON.stringify(b.plan)]).toEqual([a.seed, JSON.stringify(a.plan)]);
    }
  });
});

describe("the cow", () => {
  it("says which lane first, comes in once or twice, never with the last wave, and goes home", () => {
    for (let seed = 1; seed < 40; seed++) {
      const g = newGame(visited(levelById(18), "cow"), seed);
      expect([1, 2]).toContain(cow(g).calls);
      expect(cow(g).wave).toBeGreaterThan(1);
      const { calls } = cow(g);
      let came = 0, said = 0;
      const hand = pickLoadout(["goldie", "henrietta", "tom", "pip", "clover", "duke"], g.level);
      for (let i = 0; i < 700 * HZ && g.status === "playing"; i++) {
        if (i % 6 === 0) botStep(g, hand);
        step(g);
        if (says(g, "cow", "coming")) said = g.tick;
        if (says(g, "cow", "in")) {
          came++;
          expect(g.tick - said).toBe(sec(COW_WARNING));
          expect(g.wave).toBeLessThan(g.level.waves);
        }
        // She never treads on a chicken, wherever she goes.
        for (const b of g.birds) expect(cowOn(g, b.row, b.col), `seed ${seed}, tick ${g.tick}`).toBe(false);
        if (seed > 2 && i > 5 * HZ) break;
      }
      if (seed <= 2 && g.status === "won") expect(came).toBe(calls);
    }
  }, 60_000);

  it("stops what is thrown, and nobody throws at a raider behind her", () => {
    const g = yard("cow");
    put(g, "henrietta", 2, 1);
    const r = raider(g, "bucket", 2, 8);
    ticks(g, 4 * HZ);
    expect([g.shots.length, r.hp, r.armor]).toEqual([0, r.maxHp, 300]);
    // One already in the air.
    g.shots.push({ ...shotFor(g), x: 3 });
    expect(ticks(g, HZ, () => says(g, "cow", "pat"))).toBe(true);
    expect(g.shots).toHaveLength(0);
    // In front of her there is nothing in the way.
    const near = raider(g, "fox", 2, 3.4);
    ticks(g, 4 * HZ);
    expect(near.hp).toBeLessThan(near.maxHp);
  });

  it("lets a boot over, and lets hawks and moles by", () => {
    const g = yard("cow", {}, { stay: sec(26) });
    put(g, "duke", 2, 0);
    const fox = raider(g, "fox", 2, 6);
    ticks(g, 6 * HZ);
    expect(fox.hp).toBeLessThan(fox.maxHp);
    const hawk = raider(g, "hawk", 2, 7), mole = raider(g, "mole", 2, 6.5);
    expect([hawk.flying, mole.under]).toEqual([true, true]);
    ticks(g, 9 * HZ);
    expect(Math.max(hawk.x, mole.x)).toBeLessThan(cow(g).x);
  });

  it("holds up whoever is on foot in a line behind her, whatever hurry they are in, and lets them go when she does", () => {
    for (const kind of ["fox", "weasel", "wolf", "bucket", "tusker", "toad", "otter", "reynard", "bruin"] as const) {
      const g = yard("cow", {}, { stay: sec(12) });
      const all = [raider(g, kind, 2, 6.2), raider(g, "fox", 2, 7), raider(g, "fox", 2, 7.4)];
      for (let i = 0; i < 9 * HZ; i++) {
        step(g);
        const c = cow(g);
        if (c.at === "grazing" && c.row === 2) for (const r of all) if (r.row === 2) expect(r.x, `${kind} at ${g.tick}`).toBeGreaterThanOrEqual(c.x + FLANK - 1e-6);
      }
      if (kind !== "fox") continue;
      expect(all[1].x).toBeGreaterThan(all[0].x);
      ticks(g, 40 * HZ, () => all[0].x < 3);
      expect(all[0].x).toBeLessThan(3);
    }
  });

  it("sends a charging Tusker reeling, to nobody's credit, and has had enough of it herself", () => {
    const g = yard("cow", {}, { x: 4 });
    const t = raider(g, "tusker", 2, 7.5);
    t.landAt = 0;
    expect(ticks(g, 5 * HZ, () => g.events.some((e) => e.type === "crash" && e.into === "cow"))).toBe(true);
    expect([t.shift > 0, t.landAt, t.hp]).toEqual([true, null, t.maxHp]);
    expect(cow(g).stay).toBeLessThan(3 * HZ);
    expect(g.tally.did).toEqual({});
  });

  it("stops short of a chicken, and nobody can be put down where she is", () => {
    const g = yard("cow", {}, { at: "in", x: 9, to: 3, stay: sec(9) });
    put(g, "tom", 2, 4);
    ticks(g, 12 * HZ, () => cow(g).at === "grazing");
    expect(cow(g).x).toBeCloseTo(5 + FLANK + 0.05, 1);
    expect([groundFor(g, "pip", 2, 5), whyNotTool(g, "fence", 2, 5), groundFor(g, "pip", 2, 7)]).toEqual(["cow", "cow", ""]);
    expect(groundFor(g, "pip", 1, 5)).toBe("");
  });

  it("goes over to corn that is left lying and eats it, and stays the longer for it", () => {
    const g = yard("cow");
    const d = cob(g, 3, 2.7);
    const { stay } = cow(g);
    expect(ticks(g, 8 * HZ, () => says(g, "cow", "munch"))).toBe(true);
    expect(g.drops).not.toContain(d);
    expect(cow(g).x).toBeLessThan(4.5);
    expect(cow(g).stay).toBeGreaterThan(stay);
    // Into the next lane for one, if there is room for her there.
    cob(g, 4, 1.7);
    expect(ticks(g, 12 * HZ, () => says(g, "cow", "munch"))).toBe(true);
    expect(cow(g).row).toBe(1);
    // She has no use for a golden one, and there is an end to how long she can be kept.
    g.drops.length = 0;
    cob(g, 4, 1.7, { gold: true });
    cow(g).fill = 0;
    cob(g, 5, 1.7);
    ticks(g, 5 * HZ);
    expect(g.drops).toHaveLength(2);
  });

  it("goes home for a goose who is sent to see to it, though she was in that lane already, and never for a cat", () => {
    for (const [id, home] of [["goose", true], ["cat", false]] as const) {
      const g = yard("cow");
      bringFriend(g, id);
      expect(act(g, { k: "dog", row: 2 })).toBe(home);
      expect(cow(g).at === "home").toBe(home);
      expect(shooer(g)).toBe(home ? "Mildred" : "");
    }
  });

  it("goes home for Fern, who has her rest to take after it, and not past a raider who is nearer", () => {
    const g = yard("cow");
    expect(g.dog).toBeDefined();
    const far = raider(g, "bucket", 2, 8);
    expect(whyNotDog(g, 2)).toBe("");
    expect(whyNotDog(g, 1)).toBe("nobody");
    expect(act(g, { k: "dog", row: 2 })).toBe(true);
    expect(ticks(g, 3 * HZ, () => says(g, "cow", "shooed"))).toBe(true);
    expect(cow(g)).toMatchObject({ at: "home", quick: true });
    expect(far.push).toBe(0);
    expect(ticks(g, 6 * HZ, () => says(g, "cow", "gone"))).toBe(true);
    ticks(g, 5 * HZ);
    expect(g.dog!.rest).toBeGreaterThan(20 * HZ);

    const h = yard("cow");
    const near = raider(h, "fox", 2, 2.5);
    act(h, { k: "dog", row: 2 });
    ticks(h, 3 * HZ, () => h.events.some((e) => e.type === "bark"));
    expect([near.push > 0, cow(h).at]).toEqual([true, "grazing"]);
  });

  it("keeps off ponds, and out of the lanes' way altogether where they cross", () => {
    const wet = LEVELS.filter((l) => l.terrain?.pond?.length && visitorKinds(l).includes("cow"));
    expect(wet.length).toBeGreaterThan(0);
    for (const l of wet) for (let seed = 1; seed < 30; seed++) {
      const g = newGame(visited(l, "cow"), seed);
      Object.assign(g, { wave: cow(g).wave, waveClock: sec(20) });
      step(g);
      expect([cow(g).at, isWater(l, cow(g).row)]).toEqual(["coming", false]);
    }
    for (const l of [...ROAD, ...SPECIALS]) if (l.terrain?.cross) expect(visitorKinds(l)).not.toContain("cow");
  });

  it("treads tall corn down as she comes to it", () => {
    const g = newGame(visited(levelById(18), "cow"), 3);
    g.harvest!.stalks = [[2, 5], [2, 1], [1, 5]];
    Object.assign(g.visitor!, { at: "grazing", row: 2, from: 2, x: 5.6, stay: sec(20) });
    step(g);
    expect(g.harvest!.stalks).toEqual([[2, 1], [1, 5]]);
  });

  it("is named when a lane is lost with her standing in it", () => {
    const g = yard("cow");
    for (const col of [0, 1]) put(g, "henrietta", 2, col);
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0, bales: g.bales.map((b) => ({ ...b, state: "gone" })) });
    expect(lossAdvice(g, ["henrietta"])).toContain("Gladys");
    expect(lossAdvice({ ...g, lostRow: 1 } as Game, ["henrietta"])).not.toContain("Gladys");
  });

  it("is no part of winning: the night is held with her still in it", () => {
    const g = yard("cow", {}, { stay: sec(30) });
    g.wave = g.plan.length;
    g.queue = [];
    ticks(g, 2 * HZ);
    expect([g.status, cow(g).at]).toEqual(["won", "grazing"]);
  });
});

/** An egg on its way down the middle lane. */
const shotFor = (g: Game): Game["shots"][number] => ({ id: 8000 + g.tick, kind: "egg", row: 2, x: 0, dmg: 20, hit: [] }) as unknown as Game["shots"][number];

describe("the owl", () => {
  it("has a post on dry grass with nothing on it that is there for something else", () => {
    for (const l of [...ROAD, ...SPECIALS]) if (visitorKinds(l).includes("owl")) for (let seed = 1; seed < 30; seed++) {
      const { row, col } = owlOf(newGame(visited(l, "owl"), seed))!;
      expect(isWater(l, row), l.name).toBe(false);
      expect(l.terrain?.mud?.some(([r, c]) => r === row && c === col) ?? false, l.name).toBe(false);
      expect(owlRoom({ row, col })).toHaveLength(5);
    }
  });

  it("settles once there is room, and carries off one raider at a time, to nobody's credit", () => {
    const g = yard("owl");
    expect(ticks(g, 6 * HZ, () => owlOf(g)!.at === "up")).toBe(true);
    const all = [raider(g, "fox", 0, 7), raider(g, "fox", 1, 6)];
    let took = 0;
    ticks(g, 9 * HZ, () => { took += +says(g, "owl", "take"); return false; });
    expect(took).toBe(1);
    // The one that was furthest along.
    expect(g.raiders).toEqual([all[0]]);
    expect([g.tally.downed, g.tally.did, g.drops.length]).toEqual([0, {}, 0]);
    expect(owlOf(g)!.had).toBe(1);
  });

  it("will not come while a chicken is on her square or beside it, and goes off if one is put there", () => {
    const g = yard("owl");
    const b = put(g, "pip", 1, 5);
    expect(tooNear(g, owlOf(g)!)).toEqual([b]);
    ticks(g, 20 * HZ);
    expect(owlOf(g)!.at).toBe("away");
    g.birds.length = 0;
    // One at a corner is no trouble.
    put(g, "pip", 1, 4);
    expect(ticks(g, 8 * HZ, () => owlOf(g)!.at === "up")).toBe(true);
    put(g, "tom", 2, 6);
    step(g);
    expect(says(g, "owl", "near")).toBe(true);
    g.birds.length = 1;
    ticks(g, 8 * HZ);
    expect(owlOf(g)!.at).toBe("away");
    expect(ticks(g, 12 * HZ, () => owlOf(g)!.at === "up")).toBe(true);
  });

  it("leaves alone what is too big, on the wing, under the ground, in a bucket or has something on it, and is gone while a boss is about", () => {
    const g = yard("owl", {}, { at: "up", cd: 0 });
    raider(g, "badger", 0, 7);
    raider(g, "bucket", 0, 7);
    raider(g, "hawk", 1, 8);
    raider(g, "mole", 3, 8);
    raider(g, "fox", 4, 7).gold = true;
    ticks(g, 3 * HZ);
    expect(owlOf(g)!.at).toBe("up");
    const boss = raider(g, "bruin", 4, 8.5);
    step(g);
    expect([says(g, "owl", "big"), owlOf(g)!.at]).toEqual([true, "away"]);
    ticks(g, 16 * HZ);
    expect(owlOf(g)!.at).toBe("away");
    g.raiders = g.raiders.filter((r) => r !== boss);
    expect(ticks(g, 17 * HZ, () => owlOf(g)!.at === "up")).toBe(true);
  });
});

describe("with two playing, and in the sandbox", () => {
  it("is in the fingerprint", () => {
    for (const id of VISITOR_ORDER) {
      const [a, b] = [yard(id), yard(id)];
      expect(fingerprint(a)).toBe(fingerprint(b));
      if (id === "cow") cow(b).x += 0.1;
      else owlOf(b)!.cd++;
      expect(fingerprint(a)).not.toBe(fingerprint(b));
    }
  });

  it("does the same on both devices, whoever sends Fern", () => {
    const made = () => {
      const g = newGame(visited(pairLevel(levelById(7)), "cow"), 11);
      Object.assign(g.visitor!, { wave: 1, after: 0 });
      return g;
    };
    const hand = pickLoadout(["goldie", "henrietta", "tom", "pip"], made().level);
    const bots = botIdeas([hand, hand]);
    const two = new Two(5, [made(), made()], (g, who, now) => [...bots(g, who, now), ...(who === 1 && now % 60 === 0 && whyNotDog(g, 2) === "" ? [{ k: "dog" as const, row: 2 }] : [])]);
    let came = false;
    two.run(75, (a) => { came ||= !["away", "coming"].includes(cow(a.g).at); });
    expect(came).toBe(true);
    two.expectSame();
  });

  it("comes to a night for two, and on Hard", () => {
    expect(visited(pairLevel(levelById(7)), "cow").visitor).toBe("cow");
    expect(visited(hardLevel(levelById(7)), "owl").visitor).toBe("owl");
  });

  it("comes to the sandbox with a wave that is sent", () => {
    const g = newGame(visited(sandboxLevel(levelById(7)), "cow"), 3);
    ticks(g, 20 * HZ);
    expect(cow(g).at).toBe("away");
    act(g, { k: "early" });
    expect(ticks(g, 10 * HZ, () => says(g, "cow", "in"))).toBe(true);
    const o = newGame(visited(sandboxLevel(levelById(7)), "owl"), 3);
    expect(ticks(o, 8 * HZ, () => owlOf(o)!.at === "up")).toBe(true);
  });
});

it("a raider she is not between is no business of hers", () => {
  const g = yard("cow");
  expect([cowBetween(g, 2, 1.5, 8), cowBetween(g, 2, 1.5, 4), cowBetween(g, 1, 1.5, 8)]).toEqual([true, false, false]);
});
