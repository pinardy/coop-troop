import { describe, expect, it } from "vitest";
import {
  COLS, FLOCK_ORDER, LEVELS, SIEGE, SPECIALS, act, birdAt, botStep, densLeft, denAt, fingerprint, gild, handicapsFor, hasDifficulty, isBuilding, knackOf, levelById, lossReport, newGame,
  outAt, pairLevel, pickLoadout, piecesOf, place, shoo, stars, step, undo, versusLevel, vsMay, whyNotSally, type FlockId, type Game,
} from "../index";
import { playOut, put, raider, run, yard } from "../testkit";

const NIGHTS = [levelById(110), levelById(111)];
const RULE = { dens: [0, 2, 3], hp: 1000, from: 1, to: 4 };
const siege = (over = {}) => {
  const g = yard({ siege: { ...RULE, ...over }, lull: 99999 });
  g.corn = 5000;
  return g;
};
const flock = (after: number) => FLOCK_ORDER.slice(0, after + 2);
const send = (g: Game, row: number, col: number) => act(g, { k: "sally", id: birdAt(g, row, col)!.id });
const out = (g: Game) => g.siege!.out;

describe("the nights with dens", () => {
  it("are off the main road, one player's, on Easy, Normal and Hard, and take no handicaps", () => {
    expect(NIGHTS.map((l) => [l.special, l.after, hasDifficulty(l), handicapsFor(l).length, hasDifficulty(pairLevel(l))])).toEqual([[true, 14, true, 0, false], [true, 19, true, 0, false]]);
    expect(SPECIALS.filter((l) => l.siege).map((l) => l.id)).toEqual([110, 111]);
    for (const l of NIGHTS) expect(l.siege!.dens.length).toBe(3);
    expect(newGame(LEVELS[4], 1).siege).toBeUndefined();
  });

  it("send more down the lanes that have one, and are the same from the same seed", () => {
    for (const level of NIGHTS) {
      const count = [0, 0, 0, 0, 0];
      for (let n = 1; n <= 12; n++) for (const w of newGame(level, n * 7919).plan) for (const s of w.spawns) count[s.row]++;
      const [least, most] = [Math.min(...level.siege!.dens.map((r) => count[r])), Math.max(...count.filter((_, r) => !level.siege!.dens.includes(r)))];
      expect(least).toBeGreaterThan(most * 1.2);
      expect(newGame(level, 5).plan).toEqual(newGame(level, 5).plan);
    }
  });

  it("are lost by a player who sends nobody, however well they build", () => {
    for (const level of NIGHTS) for (const n of [1, 2]) {
      const g = playOut(newGame(level, n * 7919), (o) => botStep(o, pickLoadout(flock(level.after!), level), { promote: true, stay: true }));
      expect([g.status, g.siege!.trips]).toEqual(["lost", 0]);
      expect(g.wave).toBeLessThan(35);
    }
  });

  it("do not run out of waves, and go on getting worse", () => {
    const g = newGame(levelById(110), 3);
    while (g.wave < 20) {
      g.raiders.length = g.queue.length = 0;
      step(g);
      g.waveClock = 99999;
    }
    expect(g.status).toBe("playing");
    expect(g.plan.length).toBeGreaterThan(20);
    const size = (i: number) => g.plan[i].spawns.length;
    expect(size(19)).toBeGreaterThan(size(11));
  });
});

describe("a chicken who is sent out", () => {
  it("runs up her lane, knocks the den about, and comes home to her own square to get her breath", () => {
    const g = siege();
    const b = put(g, "henrietta", 2, 3);
    expect(send(g, 2, 3)).toBe(true);
    expect([g.birds.length, birdAt(g, 2, 3), out(g).length]).toEqual([0, undefined, 1]);
    expect(run(g, 20, () => out(g)[0]?.doing === "home")).toBe(true);
    expect(denAt(g, 2)!.hp).toBeLessThan(RULE.hp);
    expect(run(g, 20, () => !out(g).length)).toBe(true);
    expect(birdAt(g, 2, 3)).toBe(b);
    const spent = b.hp;
    expect(spent).toBeLessThan(b.maxHp * SIEGE.fit);
    expect([whyNotSally(g, b), send(g, 2, 3)]).toEqual(["tired", false]);
    run(g, SIEGE.rest);
    expect([b.hp, g.siege!.tired]).toEqual([b.maxHp, []]);
    expect([whyNotSally(g, b), b.did.dealt > 0]).toEqual(["", true]);
  });

  it("only goes up a lane with a den, once she is ready, and no more than three at a time", () => {
    const g = siege();
    expect(whyNotSally(g, put(g, "henrietta", 1, 3))).toBe("lane");
    expect(whyNotSally(g, put(g, "shelly", 2, 6))).toBe("digging");
    expect(whyNotSally(g, put(g, "pepper", 2, 5))).toBe("pepper");
    for (const c of [1, 2, 3]) put(g, "tom", 0, c);
    const fourth = put(g, "tom", 3, 3);
    for (const c of [1, 2, 3]) expect(send(g, 0, c)).toBe(true);
    expect([whyNotSally(g, fourth), send(g, 3, 3)]).toEqual(["full", false]);
    expect(whyNotSally(yard(), fourth)).toBe("over");
    expect(act(g, { k: "sally", id: 9999 })).toBe(false);
  });

  it("stops for whoever she meets, and can be eaten out there", () => {
    const g = siege();
    put(g, "henrietta", 2, 3);
    const fox = raider(g, "fox", 2, 7);
    send(g, 2, 3);
    run(g, 2);
    expect(fox.hp).toBeLessThan(180);
    expect(run(g, 8, () => fox.hp <= 0)).toBe(true);
    const wolf = raider(g, "wolf", 2, 8);
    out(g)[0].bird.hp = 40;
    out(g)[0].bird.maxHp = 41;
    run(g, 5);
    expect([out(g).length, g.tally.lost, wolf.hp > 0]).toEqual([0, 1, true]);
  });

  it("can be called home, and then nobody bothers her", () => {
    const g = siege();
    const b = put(g, "tom", 2, 3);
    send(g, 2, 3);
    run(g, 4);
    expect(outAt(g, 2, 3)!.bird).toBe(b);
    expect(act(g, { k: "sally", id: b.id })).toBe(true);
    expect([act(g, { k: "sally", id: b.id }), outAt(g, 2, 3)]).toEqual([false, undefined]);
    const { hp } = b;
    raider(g, "fox", 2, b.col + 0.4);
    expect(run(g, 10, () => !out(g).length)).toBe(true);
    expect([b.hp, b.col]).toEqual([hp, 3]);
  });

  it("takes the nearest square if hers has gone, and goes in with her corn if there is none", () => {
    const g = siege();
    const b = put(g, "henrietta", 2, 3);
    send(g, 2, 3);
    run(g, 0.5);
    put(g, "tom", 2, 3);
    act(g, { k: "sally", id: b.id });
    expect(run(g, 10, () => !out(g).length)).toBe(true);
    expect([b.col, birdAt(g, 2, 2)]).toEqual([2, b]);
    act(g, { k: "sally", id: b.id });
    run(g, 0.5);
    for (let c = 0; c < COLS; c++) if (!birdAt(g, 2, c)) put(g, "goldie", 2, c);
    const { corn } = g;
    act(g, { k: "sally", id: b.id });
    expect(run(g, 10, () => !out(g).length)).toBe(true);
    expect([g.birds.includes(b), g.corn > corn, g.tally.lost]).toEqual([false, true, 0]);
  });

  it("cannot be shooed, undone, promoted, or given a golden cob while she is away", () => {
    const g = siege();
    put(g, "henrietta", 2, 3);
    g.gold = 1;
    send(g, 2, 3);
    run(g, 0.2);
    const { corn } = g;
    expect([shoo(g, 2, 3), undo(g), gild(g, 2, 3), act(g, { k: "promote", row: 2, col: 3, rank: 1 })]).toEqual([false, false, false, false]);
    expect([g.corn, g.gold, out(g).length]).toEqual([corn, 1, 1]);
  });

  it("goes about it in a way of her own", () => {
    const after = (kind: FlockId, seconds: number) => {
      const g = siege();
      put(g, kind, 2, 5);
      send(g, 2, 5);
      run(g, seconds);
      return RULE.hp - denAt(g, 2)!.hp;
    };
    // Whole trips: Tom's is the longest, Duke kicks the hardest, and Goldie need not have bothered.
    expect(after("goldie", 60)).toBeLessThan(after("henrietta", 60) / 2);
    expect(after("duke", 14)).toBeGreaterThan(after("tom", 14));
    expect(after("tom", 60)).toBeGreaterThan(after("henrietta", 60) * 3);
    for (const k of FLOCK_ORDER) expect(knackOf(k).line.length).toBeLessThan(24);
    // Rusty sends them back where they came from.
    const g = siege();
    put(g, "rusty", 2, 5);
    const fox = raider(g, "fox", 2, 8);
    send(g, 2, 5);
    expect(run(g, 3, () => fox.daze > 0)).toBe(true);
    // Ember leaves it burning after she has gone.
    const h = siege();
    const e = put(h, "ember", 2, 6);
    send(h, 2, 6);
    run(h, 5, () => denAt(h, 2)!.burn > 0);
    act(h, { k: "sally", id: e.id });
    const { hp } = denAt(h, 2)!;
    run(h, 3);
    expect(denAt(h, 2)!.hp).toBeLessThan(hp);
  });

  it("goes off out there, if she is a Shelly, and takes a piece out of the den", () => {
    const g = siege();
    const b = put(g, "shelly", 2, 5);
    run(g, 7);
    expect(b.armed).toBe(true);
    send(g, 2, 5);
    expect(run(g, 10, () => !out(g).length)).toBe(true);
    expect(denAt(g, 2)!.hp).toBe(RULE.hp - SIEGE.shelly);
    expect(g.tally.lost).toBe(0);
  });
});

describe("a den", () => {
  it("feels a Pepper put by its door, and not one any further off, nor anything thrown", () => {
    const g = siege();
    put(g, "pepper", 2, 8);
    run(g, 2);
    // It reaches the lane next to it too.
    expect(g.siege!.dens.map((d) => d.hp)).toEqual([RULE.hp, RULE.hp - SIEGE.pepper, RULE.hp - SIEGE.pepper]);
    put(g, "pepper", 0, 6);
    put(g, "henrietta", 0, 2);
    raider(g, "fox", 0, 9.6);
    run(g, 20);
    expect(denAt(g, 0)!.hp).toBe(RULE.hp);
  });

  it("comes apart in four, and when it is down nobody else comes by that lane", () => {
    const g = siege();
    const d = denAt(g, 2)!;
    expect([1000, 751, 750, 500, 1, 0].map((hp) => piecesOf(g.level, { ...d, hp }))).toEqual([4, 4, 3, 2, 1, 0]);
    g.queue = [{ at: 1e9, kind: "fox", row: 2 }, { at: 1e9, kind: "fox", row: 1 }];
    d.hp = 5;
    put(g, "henrietta", 2, 7);
    send(g, 2, 7);
    expect(run(g, 10, () => d.hp <= 0)).toBe(true);
    expect([densLeft(g), g.status, g.queue.map((s) => s.row)]).toEqual([2, "playing", [1]]);
    expect(g.plan.every((w) => w.spawns.every((s) => s.row !== 2))).toBe(true);
    expect(g.drops.length).toBe(SIEGE.hoard);
    // She has nothing left to do there.
    expect(run(g, 10, () => !!birdAt(g, 2, 7))).toBe(true);
    expect(whyNotSally(g, birdAt(g, 2, 7)!)).toBe("lane");
  });

  it("wins the night when it is the last, whoever is still about", () => {
    const g = siege();
    raider(g, "fox", 1, 6);
    for (const d of g.siege!.dens) d.hp = 0;
    step(g);
    expect([g.status, stars(g)]).toEqual(["won", 3]);
  });

  it("is built back up if it is let alone, as far as the last piece that came off it, and only where there are builders", () => {
    const [with_, without] = [siege({ mends: true }), siege()];
    for (const g of [with_, without]) denAt(g, 2)!.hp = 610;
    run(with_, SIEGE.calm - 1);
    expect([denAt(with_, 2)!.hp, isBuilding(with_, denAt(with_, 2)!)]).toEqual([610, false]);
    run(with_, 2);
    expect(isBuilding(with_, denAt(with_, 2)!)).toBe(true);
    run(with_, 60);
    run(without, 60);
    expect([denAt(with_, 2)!.hp, denAt(without, 2)!.hp]).toEqual([750, 610]);
  });
});

describe("the rest of the game", () => {
  it("does not let anybody be sent on a versus night, and has the two devices agree about who is out", () => {
    const v = newGame(versusLevel(0), 1);
    expect(([0, 1] as const).map((who) => vsMay(v, { k: "sally", id: 1 }, who))).toEqual([false, false]);
    const g = siege();
    const b = put(g, "tom", 2, 3);
    const was = fingerprint(g);
    send(g, 2, 3);
    expect(fingerprint(g)).not.toBe(was);
    b.col += 0.1;
    denAt(g, 0)!.hp--;
    expect(fingerprint(g)).not.toBe(was);
  });

  it("has something to say about how it was lost", () => {
    const g = newGame(levelById(111), 1);
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", wave: 6 });
    settleIn(g);
    expect(lossReport(g, ["goldie"]).facts.map((f) => `${f.name}: ${f.value}`)).toEqual(["Dens down: 0 of 3", "Chickens lost: 0", "Raiders seen off: 0", "Wave: 6"]);
    expect(lossReport(g, ["goldie"]).advice).toMatch(/Nobody was sent out/);
    g.siege!.trips = 12;
    expect(lossReport(g, ["goldie"]).advice).toMatch(/built back up/);
    g.siege!.dens[0].hp = g.siege!.dens[1].hp = 900;
    expect(lossReport(g, ["goldie"]).advice).toMatch(/Two dens were damaged/);
  });
});

/** Somebody in the lane that was lost, so that the advice is not about there having been nobody. */
function settleIn(g: Game) {
  g.status = "playing";
  g.corn = 500;
  place(g, "henrietta", 2, 2);
  g.corn = 0;
  g.status = "lost";
}
