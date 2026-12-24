import { describe, expect, it } from "vitest";
import {
  AIM_LOST, BASKETS_SPARE, CHICKS, CHICKS_NEEDED, CHICK_LASTS, CHICK_WAITS, EGGS_KEEP, FLOCK_ORDER, HZ, LAMP, LAMP_BRIGHT, LAMP_FULL, LAMP_LOW, LEVELS, OIL, ROWS, SPECIALS,
  act, aimGoal, aimHint, aimNext, aimRules, aimSoFar, aimWent, atDifficulty, botStep, fillLamp, fingerprint, fogAt, groundFor, hasDifficulty, lossReport, lyingBasket, newGame, oilPrice,
  pickLoadout, stars, step, whyNotFill, type Baskets, type ChickLine, type Game, type Lamp, type Level,
} from "../index";
import { playOut, put, raider, run, ticks } from "../testkit";

const night = (kind: string) => SPECIALS.find((l) => l.aim?.kind === kind)!;
const HOME = night("chicks"), LIGHT = night("lantern"), BASKET = night("basket");
const AIMS = [HOME, LIGHT, BASKET];
/** The same night with nobody coming and corn to spend. */
const quiet = (level: Level) => newGame({ ...level, lull: 9999, gap: 9999, sky: 0, startCorn: 5000 }, 5);
const chicks = (g: Game) => g.aim as ChickLine;
const lamp = (g: Game) => g.aim as Lamp;
const basket = (g: Game) => g.aim as Baskets;
/** One chick out in a lane. */
function out(g: Game, row: number, x: number) {
  const a = chicks(g);
  a.sent++;
  a.out.push({ id: a.sent, row, x, pluck: CHICK_LASTS, caught: 0 });
  return a.out[a.out.length - 1];
}

describe("the long way home", () => {
  it("sends a chick down the lane the signpost is in when she sets out, and she goes on in it", () => {
    const g = quiet(HOME);
    g.wave = 2;
    ticks(g, 2);
    expect(chicks(g).wait).toBeGreaterThan(0);
    expect(act(g, { k: "post", row: 4 })).toBe(true);
    ticks(g, CHICK_WAITS);
    expect(chicks(g).out.map((c) => c.row)).toEqual([4]);
    act(g, { k: "post", row: 0 });
    run(g, 30, () => chicks(g).home > 0);
    expect(chicks(g)).toMatchObject({ home: 1, lost: 0, out: [], post: 0 });
  });

  it("refuses a lane there is not, and the one it is in", () => {
    const g = quiet(HOME);
    for (const row of [-1, ROWS, 1.5, chicks(g).post]) expect(act(g, { k: "post", row })).toBe(false);
  });

  it("has a raider stop for a chick it can reach, and lets her go on if it is seen off in time", () => {
    const g = quiet(HOME);
    const c = out(g, 1, 4);
    const fox = raider(g, "fox", 1, 4.2);
    run(g, 2);
    expect(fox.eating).toBe(true);
    expect(c.x).toBeGreaterThan(3.8);
    expect(c.pluck).toBeLessThan(CHICK_LASTS);
    fox.hp = 0;
    run(g, 20, () => chicks(g).home > 0);
    expect(chicks(g).home).toBe(1);
  });

  it("loses her if nobody comes, and the night once too few are left", () => {
    const g = quiet(HOME);
    Object.assign(chicks(g), { sent: 3, lost: CHICKS - CHICKS_NEEDED });
    out(g, 3, 4);
    raider(g, "fox", 3, 4.1);
    run(g, 12);
    expect(g).toMatchObject({ status: "lost", lostRow: 3, lostTo: null });
    expect(g.aim!.failed).toBe(true);
  });

  it("leads raiders beside the signpost into its lane, and nobody further off", () => {
    const g = quiet(HOME);
    const near = raider(g, "fox", 3, 9.4), far = raider(g, "fox", 4, 9.4), high = raider(g, "hawk", 1, 9.4);
    run(g, 4);
    expect([near.row, far.row, high.row]).toEqual([2, 4, 1]);
  });

  it("is not over until the last chick is home", () => {
    const g = quiet(HOME);
    g.wave = g.plan.length;
    Object.assign(chicks(g), { sent: 5, home: 5 });
    out(g, 0, 3);
    ticks(g, 5);
    expect(g.status).toBe("playing");
    run(g, 20);
    expect(g.status).toBe("won");
    expect(stars(g)).toBe(3);
  });

  it("gives stars for chicks and not for bales", () => {
    const g = quiet(HOME);
    g.bales.forEach((b) => (b.state = "gone"));
    expect([6, 5, 4, 3].map((home) => (Object.assign(chicks(g), { home, lost: CHICKS - home }), stars(g)))).toEqual([3, 2, 2, 1]);
  });
});

describe("leave the light on", () => {
  it("burns down once they start coming, and goes out", () => {
    const g = quiet(LIGHT);
    run(g, 5);
    expect(lamp(g).oil).toBe(LAMP_FULL);
    g.wave = 1;
    run(g, 60);
    expect(lamp(g).oil).toBeLessThan(80);
    run(g, 400);
    expect(g).toMatchObject({ status: "lost", lostRow: LAMP.row });
  });

  it("takes oil for corn, dearer each time, and none it has no room for", () => {
    const g = quiet(LIGHT);
    expect(whyNotFill(g)).toBe("full");
    lamp(g).oil = 20;
    const first = oilPrice(lamp(g));
    expect(act(g, { k: "oil" })).toBe(true);
    expect(g.corn).toBe(5000 - first);
    expect(lamp(g).oil).toBe(20 + OIL);
    expect(oilPrice(lamp(g))).toBeGreaterThan(first);
    g.corn = 0;
    expect(whyNotFill(g)).toBe("corn");
    expect(fillLamp(g)).toBe(false);
  });

  it("clears the fog round it, further the brighter it is and least in the lanes furthest off", () => {
    const g = quiet(LIGHT);
    const from = LIGHT.terrain!.fog!;
    const seen = (oil: number) => ((lamp(g).oil = oil), Array.from({ length: ROWS }, (_, row) => fogAt(g, row)));
    const [full, half, low] = [seen(LAMP_FULL), seen(50), seen(5)];
    expect(half[2]).toBeGreaterThan(low[2]);
    expect(full[0]).toBeGreaterThan(half[0]);
    expect(half[2]).toBeGreaterThan(half[0]);
    for (const at of low) expect(at).toBeGreaterThanOrEqual(from);
  });

  it("draws raiders in from the lanes beside it, who stop and knock the oil out", () => {
    const g = quiet(LIGHT);
    const beside = raider(g, "fox", 1, 5.6), edge = raider(g, "fox", 0, 5.6);
    run(g, 6);
    expect(beside).toMatchObject({ row: LAMP.row, eating: true });
    expect(edge.x).toBeLessThan(4.6);
    const before = lamp(g).oil;
    run(g, 2);
    expect(lamp(g).oil).toBeLessThan(before - 5);
  });

  it("keeps its square to itself", () => {
    const g = quiet(LIGHT);
    expect(groundFor(g, "tom", LAMP.row, LAMP.col)).toBe("taken");
    expect(groundFor(newGame(LEVELS[7], 1), "tom", LAMP.row, LAMP.col)).toBe("");
  });

  it("gives stars for the lowest it has been", () => {
    const g = quiet(LIGHT);
    expect([LAMP_BRIGHT, LAMP_BRIGHT - 1, LAMP_LOW, LAMP_LOW - 1].map((low) => ((lamp(g).low = low), stars(g)))).toEqual([3, 2, 2, 1]);
  });
});

describe("somebody has the basket", () => {
  /** As far as the first thief. */
  function robbed() {
    const g = quiet(BASKET);
    g.wave = 2;
    run(g, 20, () => !!basket(g).at);
    return { g, thief: g.raiders[0] };
  }

  it("has a thief go the other way with it, and gone is gone", () => {
    const { g, thief } = robbed();
    expect(basket(g).at!.held).toBe(true);
    const from = thief.x;
    run(g, 5);
    expect(thief.x).toBeGreaterThan(from + 0.8);
    run(g, 60, () => !basket(g).at);
    expect(basket(g)).toMatchObject({ lost: 1, home: 0 });
    ticks(g, 1);
    expect(g.raiders).toEqual([]);
    expect(g.tally.downed).toBe(0);
  });

  it("drops it when it is seen off, to be tapped home", () => {
    const { g, thief } = robbed();
    run(g, 5);
    expect(act(g, { k: "basket" })).toBe(false);
    thief.hp = 0;
    ticks(g, 2);
    expect(lyingBasket(g)).not.toBeNull();
    expect(act(g, { k: "basket" })).toBe(true);
    expect(basket(g)).toMatchObject({ at: null, home: 1, lost: 0 });
  });

  it("drops it when it is crowed at, and is an ordinary raider again", () => {
    const { g, thief } = robbed();
    run(g, 5);
    thief.push = 1;
    ticks(g, 1);
    expect(lyingBasket(g)).not.toBeNull();
    act(g, { k: "basket" });
    const from = thief.x;
    run(g, 8);
    expect(thief.x).toBeLessThan(from + 1);
    expect(thief.fleeing).toBe(false);
  });

  it("is picked up by the next raider along, and goes cold if nobody has it", () => {
    const { g, thief } = robbed();
    run(g, 10);
    thief.hp = 0;
    ticks(g, 1);
    const { row, x } = basket(g).at!;
    const next = raider(g, "weasel", row, x + 0.6);
    run(g, 3, () => basket(g).at!.held);
    expect(basket(g).thief).toBe(next.id);
    next.hp = 0;
    ticks(g, 2);
    ticks(g, EGGS_KEEP + 2);
    expect(basket(g)).toMatchObject({ at: null, lost: 1 });
  });

  it("is lost at the last basket that could be spared, and stars go by how many went", () => {
    const { g } = robbed();
    expect([0, 1, 2].map((lost) => ((basket(g).lost = lost), stars(g)))).toEqual([3, 2, 1]);
    basket(g).lost = BASKETS_SPARE - 1;
    run(g, 80);
    expect(g.status).toBe("lost");
    expect(g.aim!.failed).toBe(true);
  });
});

describe("nights with something else to do", () => {
  it("are lost by whoever holds the lanes and leaves the rest alone", () => {
    for (const level of AIMS) {
      const cards = pickLoadout(FLOCK_ORDER.slice(0, level.after! + 2), level);
      const lost = [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => playOut(newGame(level, i * 7919), (g) => botStep(g, cards, { aimless: true })).status === "lost");
      expect(lost.length, level.name).toBeGreaterThanOrEqual(5);
    }
  });

  it("have Easy and Hard, and one star is still the most on Easy", () => {
    for (const level of AIMS) {
      expect(hasDifficulty(level)).toBe(true);
      expect(stars(newGame(atDifficulty(level, "easy"), 1))).toBe(1);
      expect(newGame(atDifficulty(level, "hard"), 1).bales.every((b) => b.state === "gone")).toBe(true);
    }
    expect(hasDifficulty({ ...HOME, pair: true })).toBe(false);
  });

  it("answer only to what is theirs", () => {
    const acts = [{ k: "post", row: 0 }, { k: "oil" }, { k: "basket" }] as const;
    const plain = newGame(LEVELS[4], 1);
    for (const a of acts) expect(act(plain, a)).toBe(false);
    expect(act(quiet(LIGHT), acts[0])).toBe(false);
    expect(act(quiet(HOME), acts[1])).toBe(false);
  });

  it("are told apart by their fingerprints", () => {
    const g = quiet(HOME);
    const before = fingerprint(g);
    act(g, { k: "post", row: 0 });
    expect(fingerprint(g)).not.toBe(before);
  });

  it("play out the same from the same seed", () => {
    for (const level of AIMS) {
      const cards = pickLoadout(FLOCK_ORDER.slice(0, level.after! + 2), level);
      const go = () => { const g = newGame(level, 77); ticks(g, 90 * HZ, () => botStep(g, cards)); return fingerprint(g); };
      expect(go()).toBe(go());
    }
  });

  it("have something to say before, during and after, whatever came of them", () => {
    for (const level of AIMS) {
      const g = quiet(level);
      const { kind } = g.aim!;
      expect(aimRules(kind).length).toBeGreaterThan(40);
      expect(aimGoal(kind)).toBeTruthy();
      expect(AIM_LOST[kind]).toBeTruthy();
      expect(aimSoFar(g)).toMatch(/\.$/);
      expect(aimWent(g)).toMatch(/\.$/);
      put(g, "henrietta", 0, 0);
      step(g);
      expect(typeof aimHint(g, true)).toBe("string");
      if (stars(g) < 3) expect(aimNext(g)).toMatch(/three stars/);
    }
  });

  it("say what lost them, and it is never a raider that got in when none did", () => {
    for (const level of AIMS) {
      const g = quiet(level);
      Object.assign(g, { status: "lost", lostRow: 2 });
      g.aim!.failed = true;
      const said = lossReport(g, ["goldie"]);
      expect(said.head).not.toMatch(/got through/);
      expect(said.facts.length).toBeGreaterThan(2);
      // Got into by the ordinary way, it is said the ordinary way.
      delete g.aim!.failed;
      g.lostTo = "fox";
      expect(lossReport(g, ["goldie"]).head).toBe("A fox got through the middle lane.");
    }
  });
});
