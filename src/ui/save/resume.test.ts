import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BASKET_ID, DAILY_ID, DEN_ID, FLOCK_ORDER, HZ, LEVELS, LONG_ID, SEND_PRICE, STAND_YARDS, act, botStep, callEarly, hardLevel, newGame, pickLoadout,
  place, send, step, todayKey, type Game,
} from "../../game";
import { adoptNight, forgetNight, keepBetween, keepNight, nightText, nightWords, readNight, waitingNight, yardFor, type Yard } from "./resume";

/** A browser's storage, which can be told to refuse. */
function storage() {
  const kept = new Map<string, string>();
  return {
    kept, full: false,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem(k: string, v: string) {
      if (this.full) throw new Error("full");
      kept.set(k, v);
    },
    removeItem: (k: string) => void kept.delete(k),
  };
}
let box: ReturnType<typeof storage>;
beforeEach(() => vi.stubGlobal("localStorage", (box = storage())));
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const cards = (yard: Yard) => pickLoadout(FLOCK_ORDER, yardFor(yard));
function start(yard: Yard, hard = false, seed = 4242): Game {
  const plain = yardFor(yard);
  return newGame(hard ? hardLevel(plain) : plain, seed, { upgrades: ["henrietta", "goldie"] });
}
/** One tick with the stand-in player at the cards, or, on the foxes' side, a raider sent now and then. */
function tick(g: Game, yard: Yard) {
  if (!g.nests) botStep(g, cards(yard), { promote: true });
  else if (g.tick % 240 === 0) {
    const kind = g.level.den!.pack[(g.tick / 240) % g.level.den!.pack.length];
    if (g.corn >= SEND_PRICE[kind]!) send(g, kind, (g.tick / 240) % 5, 7);
  }
  step(g);
}
const play = (g: Game, yard: Yard, ticks: number) => {
  for (let i = 0; i < ticks && g.status === "playing"; i++) tick(g, yard);
};
const keep = (yard: Yard, g: Game, hard = false) => keepNight(yard, { g, hard, loadout: cards(yard), met: ["fox"] });
/** All there is to a yard, as text. */
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);

const YARDS: [string, Yard, boolean][] = [
  ["a night with fog and moles", { level: 8, go: 1 }, false],
  ["the last night, with its boss", { level: 10, go: 1 }, false],
  ["a night on Hard", { level: 5, go: 1 }, true],
  ["Market day", { level: 101, go: 1 }, false],
  ["a cloudburst", { level: 102, go: 1 }, false],
  ["a night with a wheelbarrow", { level: 103, go: 1 }, false],
  ["the endless night", { level: 0, go: 1 }, false],
  ["the daily yard", { level: DAILY_ID, go: 1 }, false],
  ["a yard of eggs", { level: 204, go: 1 }, false],
  ["the foxes' turn", { level: 304, go: 1 }, false],
  ["a run of baskets", { level: BASKET_ID, go: 1, streak: 5 }, false],
  ["one long night", { level: LONG_ID, go: 5, streak: 4, bales: 17 }, false],
  ["a run as the foxes", { level: DEN_ID, go: 987654321012, streak: 4, corn: 410 }, false],
];

describe("a night gone back to", () => {
  for (const [name, yard, hard] of YARDS) {
    it(`plays out as it would have: ${name}`, () => {
      // Left off early, in the thick of it, and late, then played to the end or for six minutes more.
      for (const at of [3, 45, 200]) {
        const g = start(yard, hard);
        play(g, yard, at * HZ + 7);
        keep(yard, g, hard);
        const back = readNight(nightText()!)!;
        expect(back, `${name} at ${at}s`).not.toBeNull();
        expect(back.yard).toEqual(yard);
        expect(back.hard).toBe(hard);
        expect(whole(back.g)).toBe(whole(g));
        play(g, yard, 360 * HZ);
        play(back.g, yard, 360 * HZ);
        expect(back.g.tick).toBe(g.tick);
        expect(back.g.status).toBe(g.status);
        expect(whole(back.g)).toBe(whole(g));
      }
    });
  }

  it("still has its three boons to pick from", () => {
    const yard = { level: 0, go: 1 };
    const g = start(yard);
    while (!g.offer && g.status === "playing") tick(g, yard);
    keep(yard, g);
    expect(waitingNight()!.g.offer).toEqual(g.offer);
  });
});

describe("a night kept from before there was popcorn or anyone counted who did what", () => {
  it("is gone back to, with the counting begun from there", () => {
    const yard = { level: 8, go: 1 };
    const g = start(yard);
    play(g, yard, 60 * HZ);
    keep(yard, g);
    const old = JSON.parse(nightText()!);
    delete old.g.pop;
    delete old.g.tally.did;
    for (const b of old.g.birds) delete b.did;
    for (const s of old.g.shots) delete s.thrower;
    const back = readNight(JSON.stringify(old))!;
    expect(back.g.birds.length).toBe(g.birds.length);
    expect(back.g.pop).not.toBeNull();
    expect(back.g.tally.did.henrietta).toEqual({ dealt: 0, earned: 0, helped: 0, n: g.tally.calls.henrietta, spent: 0 });
    play(back.g, yard, 60 * HZ);
    expect(back.g.tally.did.henrietta!.dealt).toBeGreaterThan(0);
  });

  it("is dropped if what is kept of either makes no sense", () => {
    const yard = { level: 8, go: 1 };
    const g = start(yard);
    play(g, yard, 60 * HZ);
    keep(yard, g);
    const spoilt = (how: (g: Game) => void) => {
      const o = JSON.parse(nightText()!);
      how(o.g);
      return readNight(JSON.stringify(o));
    };
    expect(spoilt(() => {})).not.toBeNull();
    expect(spoilt((o) => { o.pop = null; })).toBeNull();
    expect(spoilt((o) => { o.pop!.n = -4; })).toBeNull();
    expect(spoilt((o) => { (o.tally.did as Record<string, unknown>).nobody = o.tally.did.goldie; })).toBeNull();
    expect(spoilt((o) => { (o.birds[0].did as unknown) = {}; })).toBeNull();
  });
});

describe("keeping it", () => {
  const yard = { level: 8, go: 1 };
  const some = () => {
    const g = start(yard);
    play(g, yard, 60 * HZ);
    return g;
  };

  it("is there until it is forgotten", () => {
    expect(waitingNight()).toBeNull();
    keep(yard, some());
    expect(nightWords(waitingNight()!)).toMatch(/^Night 8, wave \d+$/);
    forgetNight();
    expect(waitingNight()).toBeNull();
    expect(box.kept.size).toBe(0);
  });

  it("lasts as long as the page where nothing can be stored, and leaves no older night behind", () => {
    keep({ level: 3, go: 1 }, start({ level: 3, go: 1 }));
    box.full = true;
    keep(yard, some());
    expect(box.kept.size).toBe(0);
    expect(waitingNight()!.yard.level).toBe(8);
    vi.stubGlobal("localStorage", undefined);
    keep({ level: 4, go: 1 }, start({ level: 4, go: 1 }));
    expect(waitingNight()!.yard.level).toBe(4);
    forgetNight();
    expect(waitingNight()).toBeNull();
  });

  it("can be handed over by the page's host, but not over one of the browser's own", () => {
    keep(yard, some());
    const text = nightText();
    forgetNight();
    adoptNight(text);
    expect(waitingNight()!.yard.level).toBe(8);
    keep({ level: 3, go: 1 }, start({ level: 3, go: 1 }));
    adoptNight(text);
    expect(waitingNight()!.yard.level).toBe(3);
  });

  it("goes back to a daily yard only on its own day", () => {
    const daily = { level: DAILY_ID, go: 1 };
    keep(daily, start(daily));
    expect(readNight(nightText()!)).not.toBeNull();
    expect(readNight(nightText()!, "1999-12-31")).toBeNull();
    const old = JSON.parse(nightText()!);
    box.kept.set([...box.kept.keys()][0], JSON.stringify({ ...old, day: "1999-12-31" }));
    expect(waitingNight()).toBeNull();
    // And it is not kept for another look.
    expect(box.kept.size).toBe(0);
    expect(old.day).toBe(todayKey());
  });
});

describe("what does not fit", () => {
  const yard = { level: 8, go: 1 };
  const g = start(yard);
  play(g, yard, 70 * HZ);
  const good = () => {
    keep(yard, g);
    return JSON.parse(nightText()!);
  };

  it("is there again from before Flo, Maggie and Dolly, with their cards ready", () => {
    const n = good();
    for (const k of ["flo", "maggie", "dolly"]) delete n.g.recharge[k];
    for (const b of n.g.birds) for (const f of ["balm", "pull", "tin"]) delete b[f];
    const back = readNight(JSON.stringify(n))!;
    expect(back.g.recharge).toEqual(g.recharge);
    expect(back.g.birds).toEqual(g.birds);
  });

  it("is dropped, whatever is wrong with it", () => {
    const wrong: Record<string, (n: any) => unknown> = {
      "another version": (n) => (n.v = 99),
      "no such night": (n) => (n.yard.level = 55),
      "no level": (n) => delete n.yard.level,
      "an ordinary night with a streak": (n) => (n.yard.streak = 3),
      "another night's plan": (n) => (n.yard.level = 1),
      "no yard": (n) => delete n.g,
      "a field gone": (n) => delete n.g.waveClock,
      "a plaster that never comes off": (n) => (n.g.birds[0].balm = 1e6),
      "a number that is not one": (n) => (n.g.corn = null),
      "a count gone": (n) => delete n.g.tally.lost,
      "a card gone": (n) => delete n.g.recharge.dot,
      "a bird nobody has heard of": (n) => (n.g.birds[0].kind = "emu"),
      "a bird off the grass": (n) => (n.g.birds[0].col = 40),
      "a bird short of something": (n) => delete n.g.birds[0].fury,
      "a raider nobody has heard of": (n) => n.g.raiders.push({ ...n.g.raiders[0], kind: "yeti" }),
      "a howl with no end to it": (n) => n.g.raiders.push({ ...n.g.raiders[0], keen: null }),
      "four bales": (n) => n.g.bales.pop(),
      "somebody else's cards": (n) => (n.loadout = ["emu"]),
      "a wave past the last": (n) => (n.g.wave = 500),
      "a second player": (n) => (n.g.mate = { corn: 1, recharge: {} }),
      "a spawn down no lane": (n) => (n.g.plan[3].spawns[0].row = 9),
    };
    expect(readNight(JSON.stringify(good()))).not.toBeNull();
    for (const [what, spoil] of Object.entries(wrong)) {
      const n = good();
      spoil(n);
      expect(readNight(JSON.stringify(n)), what).toBeNull();
    }
    for (const text of ["", "null", "[]", "7", "{", '{"v":1}', JSON.stringify(good()).slice(0, 900)]) expect(readNight(text), text.slice(0, 20)).toBeNull();
  });
});

it("a night from before Ember joined comes back with her card ready, and one with a slide that is no number does not come back", () => {
  const yard = { level: 4, go: 1 };
  const g = start(yard);
  play(g, yard, 60 * HZ);
  expect(g.raiders.length).toBeGreaterThan(0);
  keep(yard, g);
  const read = (change: (n: any) => void) => {
    const n = JSON.parse(nightText()!);
    change(n);
    return readNight(JSON.stringify(n));
  };
  expect(read((n) => delete n.g.recharge.ember)?.g.recharge).toEqual(g.recharge);
  expect(read((n) => (n.g.raiders[0].slip = 0.5))?.g.raiders[0].slip).toBe(0.5);
  expect(read((n) => (n.g.raiders[0].slip = "far"))).toBeNull();
  expect(read((n) => (n.g.birds[0].blaze = null))).toBeNull();
});

it("a night from before promoted chickens had powers comes back with them ready", () => {
  const yard = { level: 8, go: 1 };
  const g = start(yard);
  g.corn = 5000;
  place(g, "henrietta", 2, 2);
  act(g, { k: "promote", row: 2, col: 2, rank: 1 });
  play(g, yard, 5 * HZ);
  keep(yard, g);
  const old = JSON.parse(nightText()!);
  const wait = old.g.birds[0].power;
  expect(wait).toBeGreaterThan(0);
  expect(readNight(JSON.stringify(old))!.g.birds[0].power).toBe(wait);
  for (const b of old.g.birds) delete b.power;
  expect(readNight(JSON.stringify(old))!.g.birds.map((b) => b.power)).toEqual(g.birds.map(() => 0));
  old.g.birds[0].power = "soon";
  expect(readNight(JSON.stringify(old))).toBeNull();
});

describe("a wheelbarrow that does not fit", () => {
  const yard = { level: 103, go: 1 };
  const g = start(yard);
  play(g, yard, 40 * HZ);
  it("is dropped with the rest of the night", () => {
    const wrong: Record<string, (n: any) => unknown> = {
      "none at all": (n) => (n.g.barrow = null),
      "off the grass": (n) => (n.g.barrow.to = 7),
      "in another column": (n) => (n.g.barrow.col = 4),
      "nowhere in particular": (n) => (n.g.barrow.at = null),
      "resting for good": (n) => (n.g.barrow.rest = 1e9),
      "somebody standing on the rail": (n) => (n.g.birds[0] = { ...n.g.birds[0], col: 2, row: (n.g.barrow.row + 1) % 5 }),
    };
    const good = () => {
      keep(yard, g);
      return JSON.parse(nightText()!);
    };
    expect(readNight(JSON.stringify(good()))).not.toBeNull();
    for (const [what, spoil] of Object.entries(wrong)) {
      const n = good();
      spoil(n);
      expect(readNight(JSON.stringify(n)), what).toBeNull();
    }
    // A night from before there were any has none to miss.
    const old = { level: 3, go: 1 };
    keep(old, start(old));
    const n = JSON.parse(nightText()!);
    delete n.g.barrow;
    expect(readNight(JSON.stringify(n))).not.toBeNull();
  });
});

describe("one long night, left and gone back to", () => {
  const yard: Yard = { level: LONG_ID, go: 5, streak: 4, bales: 17 };

  it("waits between two nights, knowing how far it had got and nothing more", () => {
    keepBetween({ ...yard, corn: 99 });
    const back = waitingNight()!;
    expect(back.between).toBe(true);
    expect(back.yard).toEqual(yard);
    expect(back.g.level.leg).toBe(5);
    expect([back.g.tick, back.g.birds.length]).toEqual([0, 0]);
    expect(nightWords(back)).toBe("One long night, night 5, not begun");
  });

  it("comes back lost if it was lost, and takes no other answer", () => {
    const g = newGame(yardFor(yard), 3);
    while (g.status === "playing") step(g);
    keep(yard, g);
    expect(waitingNight()!.g.status).toBe("lost");
  });

  it("drops a run that could not have been", () => {
    keepBetween(yard);
    const o = JSON.parse(nightText()!);
    const bent = (more: object) => readNight(JSON.stringify({ ...o, yard: { ...o.yard, ...more } }));
    expect(bent({})).not.toBeNull();
    for (const more of [
      { streak: 0 }, { streak: LEVELS.length }, { streak: 1.5 }, { streak: undefined }, { bales: 21 }, { bales: -1 }, { bales: undefined },
      { level: 0 }, { level: 3, streak: undefined, bales: undefined },
    ]) expect(bent(more), JSON.stringify(more)).toBeNull();
    // Only the long night has a between, and only it counts bales.
    expect(readNight(JSON.stringify({ ...o, between: false }))).toBeNull();
  });
});

describe("a last stand, left and gone back to", () => {
  it("is still where it was, set out or under way", () => {
    for (const level of STAND_YARDS) {
      const yard: Yard = { level: level.id, go: 1 };
      const g = newGame(level, 1);
      for (const row of [0, 2, 4]) place(g, level.given![0], row, 1);
      for (let i = 0; i < 40; i++) step(g);
      const keep = () => { keepNight(yard, { g, hard: false, loadout: [...level.given!], met: [] }); return waitingNight()!; };
      const set = keep();
      expect(whole(set.g)).toBe(whole(g));
      expect(nightWords(set)).toBe(`${level.name}, still being set out`);
      // The first of them that the ground had room for.
      const [{ row, col }] = set.g.birds;
      expect(act(set.g, { k: "shoo", row, col })).toBe(true);
      callEarly(g);
      for (let i = 0; i < 25 * HZ; i++) step(g);
      const back = keep();
      for (const y of [g, back.g]) while (y.status === "playing") step(y);
      expect(whole(back.g)).toBe(whole(g));
    }
  });
});

describe("a last stand with a hedge at either end, left and gone back to", () => {
  it("has everybody at the end they were at: half a badger, a Fidget on her way, and nobody yet", () => {
    for (const id of [410, 411, 412]) {
      const level = STAND_YARDS.find((l) => l.id === id)!;
      const g = newGame(level, 1);
      const lay: [Parameters<typeof place>[1], number, number][] = id === 410 ? [["olive", 1, 0], ["olive", 11, 0], ["tom", 2, 3]]
        : [["henrietta", 0, 0], ["henrietta", 10, 0], ["henrietta", 1, 0], ["henrietta", 2, 0], ["henrietta", 3, 0], ["henrietta", 4, 0], id === 411 ? ["tom", 11, 3] : ["fidget", 11, 3]];
      for (const [k, row, col] of lay) expect(place(g, k, row, col), `${k} at ${row}, ${col}`).toBe(true);
      const same = () => {
        keepNight({ level: id, go: 1 }, { g, hard: false, loadout: [...level.given!], met: [] });
        const back = waitingNight();
        expect(back, `${id} at ${g.tick}`).not.toBeNull();
        expect(whole(back!.g)).toBe(whole(g));
        return back!.g;
      };
      expect(nightWords({ yard: { level: id, go: 1 }, hard: false, g: same(), loadout: [], met: [] })).toBe(`${level.name}, still being set out`);
      callEarly(g);
      let round = false, trots = false;
      for (let i = 0; g.status === "playing"; i++) {
        if (id === 412 && i === 5 * HZ) expect(act(g, { k: "trot", row: 11, col: 3, toRow: 13, toCol: 0 }) || act(g, { k: "trot", row: 11, col: 3, toRow: 1, toCol: 2 })).toBe(true);
        step(g);
        const news = (!round && g.raiders.some((r) => r.round)) || (!trots && !!g.trots?.length);
        round ||= g.raiders.some((r) => r.round);
        trots ||= !!g.trots?.length;
        if (g.status === "playing" && (news || i % (6 * HZ) === 0)) same();
      }
      if (id === 411) expect(round).toBe(true);
      if (id === 412) expect(trots).toBe(true);
    }
  });
});

describe("what it is called", () => {
  it("says which, and how far", () => {
    const say = (yard: Yard, hard = false) => nightWords({ yard, hard, g: start(yard, hard), loadout: [], met: [] });
    expect(say({ level: 8, go: 1 })).toBe("Night 8, before the first wave");
    expect(say({ level: 8, go: 1 }, true)).toBe("Night 8, on Hard, before the first wave");
    expect(say({ level: 202, go: 1 })).toBe("Mixed grill");
    expect(say({ level: DEN_ID, go: 1, streak: 2 })).toBe("All night long, yard 3");
    expect(say({ level: LONG_ID, go: 1, streak: 4 })).toBe("One long night, night 5, before the first wave");
  });
});

describe("a night with tools in it", () => {
  const yard: Yard = { level: 6, go: 1 };
  const kept = () => {
    const g = start(yard);
    g.corn = 500;
    act(g, { k: "tool", tool: "sprinkler", row: 1, col: 4 });
    act(g, { k: "tool", tool: "fence", row: 3, col: 6 });
    play(g, yard, 20 * HZ);
    expect(g.kit!.wet.length).toBeGreaterThan(0);
    keepNight(yard, { g, hard: false, loadout: cards(yard), met: [], tools: ["fence", "sprinkler"] });
    return g;
  };

  it("has them standing where they stood, and those that were taken along", () => {
    const g = kept();
    const back = readNight(nightText()!)!;
    expect(back.tools).toEqual(["fence", "sprinkler"]);
    expect(whole(back.g)).toBe(whole(g));
    for (const y of [g, back.g]) play(y, yard, 120 * HZ);
    expect(whole(back.g)).toBe(whole(g));
  });

  it("goes on without any if it was kept from before there were tools", () => {
    kept();
    const n = JSON.parse(nightText()!);
    delete n.g.kit;
    delete n.tools;
    const back = readNight(JSON.stringify(n))!;
    expect(back.tools).toEqual([]);
    expect(back.g.kit).toEqual({ out: [], used: { fence: 0, sprinkler: 0, scarecrow: 0 }, wet: [], dried: 0 });
  });

  it("is dropped if they are not as they should be", () => {
    kept();
    const wrong: Record<string, (kit: { out: Record<string, unknown>[]; used: unknown; wet: unknown }) => void> = {
      "of no known kind": (k) => (k.out[0].kind = "gnome"),
      "off the grass": (k) => (k.out[0].col = 12),
      "two on a square": (k) => k.out.push({ ...k.out[0] }),
      "pointing nowhere": (k) => (k.out[1].way = 0),
      "a count that is not one": (k) => (k.used = { fence: "two", sprinkler: 0, scarecrow: 0 }),
      "mud that is nowhere": (k) => (k.wet = [[9, 9]]),
    };
    for (const [what, spoil] of Object.entries(wrong)) {
      const n = JSON.parse(nightText()!);
      spoil(n.g.kit);
      expect(readNight(JSON.stringify(n)), what).toBeNull();
    }
  });
});
