import { describe, expect, it } from "vitest";
import {
  AIRS, AIR_ORDER, COLS, FOG_AT, HZ, NOWHERE, POCKETS, SODDEN_GROUND, act, airLeft, airOf, botStep, fillPocket, fingerprint, fogAt, isHot, isLost, isMoonlit, isSnap, levelById, lossAdvice,
  makeRaider, meets, newGame, pickLoadout, pocketLeft, readAir, settle, step, tonight, usePocket, whyNotPocket, windOf, FLOCK_ORDER, FLOOD_WARNING,
  type AirId, type Game, type Level, type RaiderId,
} from "../index";

/** A night with a vane in the pocket, in its first raid, with nobody else to come for a long while. */
function yard(night = 5, more: Partial<Level> = {}, seed = 7) {
  const g = newGame({ ...tonight(levelById(night), { diff: "normal" }), sky: 0, gap: 900, ...more }, seed);
  fillPocket(g, "vane");
  Object.assign(g, { wave: 1, corn: 5000 });
  return g;
}
const come = (g: Game, kind: RaiderId, row: number, x: number) => {
  const r = makeRaider(g, kind, row, x);
  g.raiders.push(r);
  return r;
};
const run = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * HZ; i++) step(g);
};
const turned = (to: AirId, night?: number, more?: Partial<Level>) => {
  const g = yard(night, more);
  come(g, "badger", 4, 9);
  expect(usePocket(g, undefined, to), to).toBe(true);
  return g;
};

describe("a weathervane", () => {
  it("is turned twice, each for a while, and then it clears up", () => {
    const g = yard();
    expect(whyNotPocket(g)).toBe("nobody");
    come(g, "wolf", 0, 9);
    expect([usePocket(g), usePocket(g, 1), pocketLeft(g.pocket)]).toEqual([false, false, 2]);
    expect(usePocket(g, undefined, "rain")).toBe(true);
    expect([airOf(g), pocketLeft(g.pocket), g.pocket!.used, g.pocket!.had]).toEqual(["rain", 1, 1, 1]);
    expect(whyNotPocket(g, undefined, "rain")).toBe("same");
    expect(usePocket(g, undefined, "rain")).toBe(false);
    run(g, AIRS.rain.lasts - 1);
    expect(airOf(g)).toBe("rain");
    run(g, 1);
    expect(airOf(g)).toBe("");
    expect(g.events.some((e) => e.type === "vane" && e.what === "over")).toBe(true);
    // And one may be turned to another before it is over.
    usePocket(g, undefined, "fog");
    expect([airOf(g), pocketLeft(g.pocket), whyNotPocket(g, undefined, "wind")]).toEqual(["fog", 0, "used"]);
  });

  it("lasts between twenty seconds and thirty, whichever it is, and says what is good about it and what is bad", () => {
    for (const id of AIR_ORDER) {
      expect(AIRS[id].lasts).toBeGreaterThanOrEqual(16);
      expect(AIRS[id].lasts).toBeLessThanOrEqual(30);
      expect(AIRS[id].good && AIRS[id].bad).toBeTruthy();
    }
    for (const x of ["snow", 3, null, undefined, {}]) expect(readAir(x)).toBeUndefined();
    expect(POCKETS.vane.goes).toBe(2);
  });

  it("goes over the line and counts, and changes nothing while it is in the pocket", () => {
    const g = yard();
    come(g, "fox", 1, 8);
    const was = fingerprint(g);
    expect(act(g, { k: "pocket", to: "wind" })).toBe(true);
    const wind = fingerprint(g);
    g.pocket!.turned!.to = "fog";
    expect(new Set([was, wind, fingerprint(g)]).size).toBe(3);
    const [a, b] = [yard(9, { gap: 24 }), yard(9, { gap: 24 })];
    delete b.pocket;
    const hand = pickLoadout(FLOCK_ORDER, a.level);
    for (let i = 0; i < 90 * HZ; i++) for (const o of [a, b]) {
      botStep(o, hand);
      step(o);
    }
    delete a.pocket;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("is mentioned when there is a turn left at the end", () => {
    const g = turned("rain");
    settle(g, "henrietta", 2, 2);
    g.birds[0].hp = 0;
    Object.assign(g, { status: "lost", lostRow: 2, lostTo: "fox", corn: 0, birds: [settle(g, "henrietta", 2, 3)] });
    expect(lossAdvice(g, ["henrietta"])).toContain("weathervane");
  });
});

describe("wind", () => {
  it("is at the flock's back, blows hawks into the hedge and corn after them", () => {
    const g = turned("wind");
    expect(windOf(g)).toBe(1);
    const hawk = come(g, "hawk", 1, 5), fox = come(g, "fox", 2, 5);
    settle(g, "pip", 0, 0);
    g.drops.push({ id: 900, x: 1, y: 3.5, vx: 0, vy: 0, restY: 3.5, landed: true, life: 60 * HZ, value: 25 } as Game["drops"][0]);
    run(g, 6);
    expect(hawk.x).toBeGreaterThan(6.5);
    expect(hawk.flying).toBe(true);
    expect(fox.x).toBeLessThan(5);
    expect(g.drops[0].x).toBeGreaterThan(5);
    run(g, 8);
    expect(hawk.x).toBeLessThan(COLS + 1);
    expect(g.drops).toHaveLength(0);
  });

  it("has Duke's boots come down long", () => {
    const hurt = (blowing: boolean) => {
      const g = yard();
      const r = come(g, "badger", 2, 7);
      r.daze = 30 * HZ;
      if (blowing) usePocket(g, undefined, "wind");
      settle(g, "duke", 2, 1);
      run(g, 2.5);
      return r.maxHp - r.hp;
    };
    expect(hurt(true)).toBeGreaterThan(0);
    expect(hurt(true)).toBeLessThan(hurt(false));
  });
});

describe("rain", () => {
  it("slows whoever is on foot, but not an otter, nor what flies", () => {
    const went = (kind: RaiderId, to?: AirId) => {
      const g = yard();
      const r = come(g, kind, 1, 8);
      if (to) usePocket(g, undefined, to);
      run(g, 4);
      return 8 - r.x;
    };
    expect(went("fox", "rain") / went("fox")).toBeCloseTo(SODDEN_GROUND, 1);
    for (const kind of ["otter", "hawk"] as const) expect(went(kind, "rain"), kind).toBeCloseTo(went(kind), 5);
  });

  it("slows a Goldie, unless there is a Brolly over her", () => {
    const waits = (to?: AirId, brolly = false) => {
      const g = yard();
      come(g, "badger", 4, 9);
      const b = settle(g, "goldie", 1, 1);
      if (brolly) settle(g, "brolly", 1, 2);
      b.cd = 20 * HZ;
      if (to) usePocket(g, undefined, to);
      run(g, 9);
      return b.cd / HZ;
    };
    expect(waits()).toBeCloseTo(11, 1);
    expect(waits("rain")).toBeCloseTo(14, 1);
    expect(waits("rain", true)).toBeCloseTo(11, 1);
  });

  it("puts fires out, takes the sun off everybody, thaws a snap and has the river up sooner", () => {
    const dry = yard(18);
    dry.harvest!.fires.push({ row: 1, col: 5, t: 400 });
    come(dry, "badger", 4, 9);
    expect(meets(dry, "rain")).toContain("fires");
    usePocket(dry, undefined, "rain");
    run(dry, 12);
    expect(dry.harvest!.fires).toHaveLength(0);

    const hot = yard(26);
    const b = settle(hot, "henrietta", 1, 8);
    b.sun = 22 * HZ;
    come(hot, "badger", 4, 9);
    expect(isHot(hot, b)).toBe(true);
    usePocket(hot, undefined, "rain");
    run(hot, 5);
    expect(isHot(hot, b)).toBe(false);

    const cold = yard(11);
    while (!isSnap(cold)) step(cold);
    come(cold, "badger", 4, 9);
    expect(meets(cold, "rain")).toContain("thaw");
    usePocket(cold, undefined, "rain");
    expect(isSnap(cold)).toBe(false);
    run(cold, 1);
    expect(isSnap(cold)).toBe(false);

    const up = (to?: AirId) => {
      const g = yard(21);
      g.flood!.clock = 16 * HZ;
      come(g, "badger", 0, 9);
      if (to) usePocket(g, undefined, to);
      let n = 0;
      while (!g.flood!.under.length && ++n < 60 * HZ) step(g);
      return n / HZ;
    };
    expect(up()).toBeCloseTo(16 + FLOOD_WARNING, 0);
    expect(up("rain")).toBeCloseTo(8 + FLOOD_WARNING, 0);
  });
});

describe("fog", () => {
  it("stops whoever is lost in it, and hides them, but not from a chicken who is right there", () => {
    const g = yard();
    const [far, near, close] = [come(g, "fox", 1, 8), come(g, "fox", 2, 4), come(g, "fox", 3, 7)];
    settle(g, "henrietta", 1, 1);
    settle(g, "tom", 3, 6);
    usePocket(g, undefined, "fog");
    expect([far, near, close].map((r) => isLost(g, r))).toEqual([true, false, false]);
    expect(fogAt(g, 1)).toBe(FOG_AT);
    run(g, 5);
    expect([far.x, far.hp]).toEqual([8, far.maxHp]);
    expect(near.x).toBeLessThan(3.5);
    expect(close.eating).toBe(true);
  });

  it("has nobody else set out until it lifts", () => {
    const g = turned("fog", 5, { gap: 24 });
    const was = g.waveClock;
    run(g, 5);
    expect(g.waveClock).toBe(was);
    run(g, AIRS.fog.lasts);
    expect(g.waveClock).toBeGreaterThan(was);
  });

  it("is lifted for both sides by a crow and by a lantern, and is not to be had with one in every lane", () => {
    const g = yard();
    const r = come(g, "fox", 1, 8);
    settle(g, "dot", 1, 1);
    usePocket(g, undefined, "fog");
    expect([isLost(g, r), fogAt(g, 1), fogAt(g, 3)]).toEqual([false, NOWHERE, FOG_AT]);
    const lit = yard();
    come(lit, "fox", 1, 8);
    for (let row = 0; row < 5; row++) settle(lit, "dot", row, 1);
    expect([whyNotPocket(lit, undefined, "fog"), whyNotPocket(lit, undefined, "wind")]).toEqual(["lit", ""]);
  });
});

describe("a night with weather of its own", () => {
  it("has the wind take its fog with it, and wants no more fog", () => {
    const g = yard(14);
    come(g, "fox", 1, 8);
    expect(whyNotPocket(g, undefined, "fog")).toBe("there");
    expect(fogAt(g, 0)).toBe(6);
    expect(meets(g, "wind")).toContain("fog");
    usePocket(g, undefined, "wind");
    expect(fogAt(g, 0)).toBe(NOWHERE);
  });

  it("wants no more rain, and wind holds off what there is", () => {
    const g = yard(102);
    come(g, "badger", 1, 9);
    expect(whyNotPocket(g, undefined, "rain")).toBe("there");
    usePocket(g, undefined, "wind");
    const was = [g.mud.length, g.stormClock];
    run(g, AIRS.wind.lasts - 1);
    expect([g.mud.length, g.stormClock]).toEqual(was);
    run(g, 14);
    expect(g.mud.length).toBeGreaterThan(was[0]);
  });

  it("has its own wind and moon wait their turn, and says nothing of them until then", () => {
    const g = yard(5, { weather: "wind" });
    Object.assign(g.weather!, { t: 20 * HZ, way: -1 });
    come(g, "wolf", 1, 9);
    expect(windOf(g)).toBe(-1);
    usePocket(g, undefined, "wind");
    expect(windOf(g)).toBe(1);
    const said: string[] = [];
    for (let i = 0; i < 8 * HZ; i++) {
      step(g);
      said.push(...g.events.filter((e) => e.type === "weather").map((e) => e.type));
    }
    expect(said).toEqual([]);
    // One that is behind them already is not to be had twice.
    const back = yard(5, { weather: "wind" });
    Object.assign(back.weather!, { t: 6 * HZ, way: 1 });
    come(back, "wolf", 1, 9);
    expect(whyNotPocket(back, undefined, "wind")).toBe("there");
    usePocket(back, undefined, "fog");
    expect(windOf(back)).toBe(0);
    const moon = yard(8, { weather: "moon" });
    moon.weather!.t = 6 * HZ;
    come(moon, "wolf", 1, 9);
    expect(isMoonlit(moon)).toBe(true);
    usePocket(moon, undefined, "rain");
    expect(isMoonlit(moon)).toBe(false);
  });

  it("is told of in a line that fits, whichever two they are", () => {
    for (const id of [5, 11, 14, 18, 19, 21, 24, 26, 30, 102]) for (const to of AIR_ORDER) expect(meets(yard(id), to).length, `${id} ${to}`).toBeLessThanOrEqual(48);
    expect(airLeft(yard())).toBe(0);
  });
});
