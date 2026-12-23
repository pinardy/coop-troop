import { describe, expect, it } from "vitest";
import {
  COLS, FLOCK, FLOCK_ORDER, HZ, LEVELS, RAIDERS, RANKS, ROWS, birdAt, botStep, challengeMet, cobValue, costOf, hpOf, keptBales, modsFor, newGame, pickLoadout,
  promote, promotePrice, rankMods, rebuild, rebuildPrice, scoreOf, stars, step, timeToPromote, whyNotPromote, whyNotRebuild,
  type FlockId, type Game, type Level,
} from "../index";
import { playOut, put, raider, run, yard } from "../testkit";
import { baleAt, bubbleAt, onButton, stillThere } from "../../render/hud/focus";
import { BAR_H, CELL, makeLayout } from "../../render/layout";

const PROMOTABLE = FLOCK_ORDER.filter((k) => k !== "pepper" && k !== "shelly");

describe("promoting a bird", () => {
  it("costs twice her card, once, and says so with an event", () => {
    const g = yard();
    const b = put(g, "henrietta", 2, 2);
    const corn = g.corn;
    expect(promotePrice(g, b)).toBe(costOf(g, "henrietta") * 2);
    g.events.length = 0;
    expect(promote(g, 2, 2)).toBe(true);
    expect(g.corn).toBe(corn - 200);
    expect(b.rank).toBe(1);
    expect(g.tally.promoted).toBe(1);
    expect(g.events).toEqual([{ type: "promote", row: 2, col: 2, kind: "henrietta" }]);
    expect(whyNotPromote(g, b)).toBe("done");
    expect(promote(g, 2, 2)).toBe(false);
    expect(g.corn).toBe(corn - 200);
    expect(g.tally.promoted).toBe(1);
  });

  it("heals her fully, to her new full", () => {
    for (const kind of PROMOTABLE) {
      const g = yard();
      const b = put(g, kind, 2, 2);
      b.hp = 7;
      expect(promote(g, 2, 2), kind).toBe(true);
      expect(b.maxHp, kind).toBe(Math.round(FLOCK[kind].hp * rankMods(kind).hp!));
      expect(b.maxHp, kind).toBeGreaterThan(hpOf(g, kind));
      expect(b.hp, kind).toBe(b.maxHp);
      // The new full is hers alone: another off the card is as she always was.
      expect(put(g, kind, 3, 2).maxHp, kind).toBe(hpOf(g, kind));
    }
  });

  it("is refused for want of corn, on an empty square, on a night with a belt, and once the night is over", () => {
    const g = yard();
    const b = put(g, "tom", 1, 1);
    expect(promote(g, 1, 2)).toBe(false);
    g.corn = promotePrice(g, b) - 1;
    expect(whyNotPromote(g, b)).toBe("corn");
    expect(promote(g, 1, 1)).toBe(false);
    expect(b.rank).toBe(0);
    g.corn = promotePrice(g, b);
    expect(whyNotPromote(g, b)).toBe("");
    g.belt = [];
    expect(whyNotPromote(g, b)).toBe("belt");
    expect(promote(g, 1, 1)).toBe(false);
    g.belt = null;
    g.status = "won";
    expect(promote(g, 1, 1)).toBe(false);
    g.status = "playing";
    expect(promote(g, 1, 1)).toBe(true);
    expect(g.corn).toBe(0);
  });

  it("is not for birds who are used up in one go", () => {
    for (const kind of ["pepper", "shelly"] as const) {
      const g = yard();
      const b = put(g, kind, 2, 2);
      expect(whyNotPromote(g, b)).toBe("once");
      expect(promote(g, 2, 2)).toBe(false);
      expect(rankMods(kind)).toEqual({});
    }
    for (const kind of PROMOTABLE) expect(RANKS[kind], kind).toHaveLength(2);
  });

  it("does not count as another chicken", () => {
    const g = yard({ challenge: { kind: "maxBirds", n: 1 } });
    put(g, "goldie", 0, 0);
    promote(g, 0, 0);
    expect(g.tally.placed).toBe(1);
    g.status = "won";
    expect(challengeMet(g)).toBe(true);
  });

  it("does nothing to a card's price, recharge or health", () => {
    const g = yard();
    for (const kind of PROMOTABLE) {
      const m = rankMods(kind);
      expect(m.cost, kind).toBeUndefined();
      expect(m.recharge, kind).toBeUndefined();
    }
    put(g, "pip", 0, 2);
    promote(g, 0, 2);
    expect(modsFor(g, "pip").dmg).toBe(1);
  });
});

/** What a bird does to one raider that never gets anywhere, over a while. */
function dealt(kind: FlockId, ranked: boolean, seconds = 60) {
  const g = yard();
  put(g, kind, 2, 1);
  if (ranked) promote(g, 2, 1);
  const r = raider(g, "badger", 2, 6);
  r.hp = r.maxHp = 1e6;
  run(g, seconds, () => { r.x = 6; });
  return 1e6 - r.hp;
}

describe("what a promotion is worth", () => {
  it("throwers deal about 1.7 times as much, and never as much as two of them", () => {
    for (const kind of ["henrietta", "pip", "puddles", "ziggy", "clover", "duke"] as const) {
      const ratio = dealt(kind, true) / dealt(kind, false);
      expect(ratio, kind).toBeGreaterThan(1.6);
      expect(ratio, kind).toBeLessThan(1.8);
    }
  });

  it("Goldie scratches up nearly twice the corn, and starts at once", () => {
    const corn = (ranked: boolean) => {
      const g = yard();
      put(g, "goldie", 2, 0);
      run(g, 7);
      if (ranked) promote(g, 2, 0);
      let n = 0;
      run(g, 240, () => { n += g.events.filter((e) => e.type === "lay").length; });
      return n * cobValue(g);
    };
    const ratio = corn(true) / corn(false);
    expect(ratio).toBeGreaterThan(1.6);
    expect(ratio).toBeLessThan(2);

    const g = yard();
    const b = put(g, "goldie", 2, 0);
    run(g, 7);
    const wait = b.cd;
    promote(g, 2, 0);
    expect(b.cd).toBeLessThan(wait * 0.6);
  });

  it("Tom lasts more than twice as long", () => {
    const lasts = (ranked: boolean) => {
      const g = yard();
      put(g, "tom", 2, 4);
      if (ranked) promote(g, 2, 4);
      raider(g, "wolf", 2, 4.8).hp = 1e6;
      let ticks = 0;
      run(g, 200, () => { if (birdAt(g, 2, 4)) ticks++; });
      return ticks;
    };
    expect(lasts(true) / lasts(false)).toBeGreaterThan(2.2);
  });

  it("Rusty crows sooner and reaches further", () => {
    const crows = (ranked: boolean, x: number) => {
      const g = yard();
      put(g, "rusty", 2, 2);
      if (ranked) promote(g, 2, 2);
      const r = raider(g, "badger", 1, x);
      r.hp = 1e6;
      let n = 0;
      run(g, 30, () => { r.x = x; r.push = 0; n += g.events.filter((e) => e.type === "crow").length; });
      return n;
    };
    expect(crows(true, 5)).toBeGreaterThan(crows(false, 5));
    expect(crows(false, 6.8)).toBe(0);
    expect(crows(true, 6.8)).toBeGreaterThan(0);
  });

  it("Duke's jolt is wider", () => {
    const jolted = (ranked: boolean) => {
      const g = yard();
      put(g, "duke", 2, 1);
      if (ranked) promote(g, 2, 1);
      const aim = raider(g, "badger", 2, 5);
      const by = raider(g, "badger", 3, 6.35);
      aim.hp = by.hp = 1e6;
      run(g, 8, () => { aim.x = 5; aim.eating = true; by.x = 6.35; });
      return 1e6 - by.hp;
    };
    expect(jolted(false)).toBe(0);
    expect(jolted(true)).toBeGreaterThan(0);
  });
});

describe("building a bale back up", () => {
  const spent = (g: Game, row: number) => {
    raider(g, "fox", row, -0.2);
    run(g, 4);
    expect(g.bales[row].state).toBe("gone");
  };

  it("costs more each time in a night, in whichever lane", () => {
    const g = yard();
    expect(whyNotRebuild(g, 1)).toBe("standing");
    expect(rebuild(g, 1)).toBe(false);
    spent(g, 1);
    const paid: number[] = [];
    for (const row of [1, 3, 1]) {
      if (g.bales[row].state !== "gone") spent(g, row);
      const before = g.corn;
      g.events.length = 0;
      expect(rebuild(g, row)).toBe(true);
      expect(g.events).toEqual([{ type: "rebuild", row }]);
      paid.push(before - g.corn);
    }
    expect(paid).toEqual([200, 300, 400]);
    expect(rebuildPrice(g)).toBe(500);
  });

  it("guards the lane again", () => {
    const g = yard();
    spent(g, 1);
    rebuild(g, 1);
    raider(g, "badger", 1, -0.2);
    run(g, 6);
    expect(g.raiders).toHaveLength(0);
    expect(g.status).toBe("playing");
    expect(g.bales[1].state).toBe("gone");
    // And with that one spent too, the lane is open.
    raider(g, "fox", 1, -0.2);
    run(g, 8);
    expect(g.status).toBe("lost");
  });

  it("can knock the bear back a second time", () => {
    const g = yard();
    const r = raider(g, "bruin", 2, -0.25);
    r.shift = r.roar = 1e6;
    run(g, 3);
    const after = r.hp;
    expect(after).toBeLessThan(RAIDERS.bruin.hp);
    expect(whyNotRebuild(g, 2)).toBe("");
    rebuild(g, 2);
    r.x = -0.25;
    r.push = 0;
    run(g, 3);
    expect(r.hp).toBeLessThan(after - 1000);
  });

  it("earns no star and no score", () => {
    const g = yard();
    expect(stars(g)).toBe(3);
    spent(g, 0);
    const score = scoreOf(g);
    expect(stars(g)).toBe(2);
    rebuild(g, 0);
    expect(g.bales.every((b) => b.state === "ready")).toBe(true);
    expect(keptBales(g)).toBe(4);
    expect(stars(g)).toBe(2);
    expect(scoreOf(g)).toBe(score);
    // Three of the first five are needed for two stars, however many stand.
    for (const row of [1, 2]) { spent(g, row); rebuild(g, row); }
    expect(stars(g)).toBe(1);
  });

  it("waits until there is nobody standing where it goes", () => {
    const g = yard();
    spent(g, 1);
    const r = raider(g, "fox", 1, -0.4);
    expect(whyNotRebuild(g, 1)).toBe("raider");
    expect(rebuild(g, 1)).toBe(false);
    r.row = 2;
    expect(whyNotRebuild(g, 1)).toBe("");
    r.row = 1;
    r.x = 0.2;
    expect(whyNotRebuild(g, 1)).toBe("");
  });

  it("is refused while the old one is rolling, for want of corn, and on a night with a belt", () => {
    const g = yard();
    raider(g, "fox", 1, -0.2);
    run(g, 1);
    expect(g.bales[1].state).toBe("rolling");
    expect(whyNotRebuild(g, 1)).toBe("standing");
    run(g, 3);
    g.corn = 199;
    expect(whyNotRebuild(g, 1)).toBe("corn");
    expect(rebuild(g, 1)).toBe(false);
    g.corn = 200;
    g.belt = [];
    expect(whyNotRebuild(g, 1)).toBe("belt");
    expect(rebuild(g, 1)).toBe(false);
    g.belt = null;
    expect(rebuild(g, 1)).toBe(true);
  });
});

describe("the bubble", () => {
  const spots = [
    ...Array.from({ length: ROWS * COLS }, (_, i) => ({ kind: "bird" as const, row: Math.floor(i / COLS), col: i % COLS })),
    ...Array.from({ length: ROWS }, (_, row) => ({ kind: "bale" as const, row })),
  ];

  it("stays on the stage, clear of the tray and off the square that was tapped, with a button big enough for a thumb", () => {
    for (const [w, h] of [[844, 390], [760, 390], [667, 375], [1280, 800], [1000, 769]]) {
      const l = makeLayout(w, h, 6);
      for (const f of spots) {
        const { box, buttons, tip } = bubbleAt(l, f);
        const where = `${w}x${h} ${JSON.stringify(f)}`;
        expect(box.x, where).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w, where).toBeLessThanOrEqual(l.sw);
        expect(box.y, where).toBeGreaterThanOrEqual(BAR_H);
        expect(box.y + box.h, where).toBeLessThanOrEqual(l.sh);
        expect(tip, where).toBeGreaterThan(box.x);
        expect(tip, where).toBeLessThan(box.x + box.w);
        for (let dy = 1; dy < CELL; dy += 14) for (let dx = -48; dx <= 48; dx += 16) expect(onButton(l, f, tip + dx, l.fy + f.row * CELL + dy), where).toBe(0);
        expect(buttons, where).toHaveLength(f.kind === "bird" ? 2 : 1);
        if (h >= 375) for (const b of buttons) expect(b.h * l.u, where).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("closes when she is eaten or promoted, and stays while the corn comes in", () => {
    const g = yard();
    const b = put(g, "henrietta", 2, 2);
    const f = { kind: "bird" as const, row: 2, col: 2 };
    g.corn = 0;
    expect(stillThere(g, f)).toBe(true);
    g.corn = 500;
    expect(stillThere(g, f)).toBe(true);
    b.hp = 0;
    step(g);
    expect(stillThere(g, f)).toBe(false);
    put(g, "henrietta", 2, 2);
    promote(g, 2, 2);
    expect(stillThere(g, f)).toBe(false);
  });

  it("finds a spent bale, and nothing where one still stands", () => {
    const g = yard();
    const l = makeLayout(844, 390, 6);
    const at = [l.fx - 62, l.fy + 3 * CELL + 50] as const;
    expect(baleAt(g, l, ...at)).toBe(-1);
    g.bales[3].state = "gone";
    expect(baleAt(g, l, ...at)).toBe(3);
    expect(baleAt(g, l, l.fx + 20, at[1])).toBe(-1);
    expect(stillThere(g, { kind: "bale", row: 3 })).toBe(true);
    raider(g, "fox", 3, -0.5);
    expect(stillThere(g, { kind: "bale", row: 3 })).toBe(true);
    g.raiders.length = 0;
    rebuild(g, 3);
    expect(stillThere(g, { kind: "bale", row: 3 })).toBe(false);
  });
});

describe("the stand-in player", () => {
  const nightAt = (id: number) => LEVELS.find((l) => l.id === id)!;
  const cardsFor = (level: Level) => pickLoadout(FLOCK_ORDER.slice(0, level.id + 1), level);

  it("promotes only when it is told to", () => {
    // One night may leave no corn over, so it is given a few.
    const night = nightAt(9);
    const play = (seed: number, promote: boolean) => playOut(newGame(night, seed), (g) => botStep(g, cardsFor(night), { promote }));
    const promoted = (on: boolean) => [7919, 15838, 23757, 31676].reduce((n, seed) => n + play(seed, on).tally.promoted, 0);
    expect(promoted(false)).toBe(0);
    expect(promoted(true)).toBeGreaterThan(0);
  });

  it("the line about promoting has cause to come up on nights 2 and 3", () => {
    // Played by someone after night 2's challenge, who stops at fourteen birds.
    for (const level of [nightAt(2), nightAt(3)]) {
      const g = newGame(level, 7919);
      const flock = cardsFor(level);
      expect(timeToPromote(g)).toBe(false);
      let at = -1;
      while (g.status === "playing" && at < 0) {
        botStep(g, flock, { cap: 14 });
        step(g);
        if (timeToPromote(g)) at = g.tick / HZ;
      }
      console.log(`night ${level.id}: worth promoting from ${Math.round(at)} s, wave ${g.wave} of ${level.waves}`);
      expect(at).toBeGreaterThan(0);
    }
  });
});
