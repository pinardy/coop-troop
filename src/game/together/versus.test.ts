import { describe, expect, it } from "vitest";
import {
  FLOCK_ORDER, HZ, Lockstep, ROWS, THROWS, TURN, VS_DEN, VS_ID, VS_LULL, VS_NIGHT, VS_PACK, VS_PRICE, act, as, botStep, dawnIn, denCorn, isDawn, keptBales, moveIn, newGame, pickLoadout,
  raiderOf, step, swapSides, versusById, versusLevel, vsWinner, wholeYard, whyNotRaid, type Cmd, type Game, type RaiderId, type Who,
} from "../index";
import { Two, botIdeas, raider, run } from "../testkit";

const HAND = pickLoadout(FLOCK_ORDER, versusLevel(0));
const yard = (keeper: Who = 0, seed = 1) => newGame(versusLevel(keeper), seed);
/** Each side's corn, the keeper's first. */
const corn = (g: Game) => [as(g, g.vs!.keeper, () => g.corn), denCorn(g)];
const send = (g: Game, kind: RaiderId, row: number, who: Who = raiderOf(g)) => act(g, { k: "send", raider: kind, row, col: 0 }, who);

describe("a versus yard", () => {
  it("gives each side corn of its own, whichever seat keeps the coop", () => {
    for (const keeper of [0, 1] as const) {
      const g = yard(keeper);
      expect(corn(g)).toEqual([150, VS_DEN.starts]);
      expect([g.vs!.keeper, raiderOf(g)]).toEqual([keeper, 1 - keeper]);
      expect(g.bales.every((b) => b.state === "ready")).toBe(true);
    }
  });

  it("is known by an id that says who keeps it, and swaps sides", () => {
    expect(versusById(VS_ID + 1)!.versus).toEqual({ keeper: 0 });
    expect(versusById(VS_ID + 2)!.versus).toEqual({ keeper: 1 });
    expect([versusById(VS_ID), versusById(6)]).toEqual([null, null]);
    expect([swapSides(VS_ID + 1), swapSides(VS_ID + 2)]).toEqual([VS_ID + 2, VS_ID + 1]);
  });

  it("lets the keeper do everything but send, and the den nothing but", () => {
    const g = yard(1);
    run(g, VS_LULL);
    const [kept, den] = corn(g);
    expect(act(g, { k: "place", bird: "goldie", row: 0, col: 0 }, 0)).toBe(false);
    expect(send(g, "fox", 2, 1)).toBe(false);
    expect([g.birds.length, g.raiders.length]).toEqual([0, 0]);
    expect(act(g, { k: "place", bird: "goldie", row: 0, col: 0 }, 1)).toBe(true);
    expect(send(g, "fox", 2, 0)).toBe(true);
    expect(corn(g)).toEqual([kept - 50, den - VS_PRICE.fox!]);
    expect(g.raiders[0]).toMatchObject({ kind: "fox", row: 2 });
    expect(g.raiders[0].x).toBeGreaterThan(9.5);
    expect(g.vs!.sent).toBe(1);
  });

  it("sends nobody in the lull, after dawn, without the corn, or who is not in the pack", () => {
    const g = yard();
    as(g, 1, () => (g.corn = 5000));
    expect(whyNotRaid(g, "fox", 0)).toBe("lull");
    run(g, VS_LULL);
    expect(VS_PACK.map((k) => whyNotRaid(g, k, 0))).toEqual(VS_PACK.map(() => ""));
    expect([whyNotRaid(g, "bruin", 0), whyNotRaid(g, "magpie", 0), whyNotRaid(g, "dodo" as RaiderId, 0)]).toEqual(["over", "over", "over"]);
    expect([whyNotRaid(g, "fox", -1), whyNotRaid(g, "fox", ROWS), whyNotRaid(g, "fox", 1.5)]).toEqual(["off", "off", "off"]);
    as(g, 1, () => (g.corn = 45));
    expect(whyNotRaid(g, "fox", 0)).toBe("corn");
    as(g, 1, () => (g.corn = 5000));
    g.tick = VS_NIGHT * HZ;
    expect([isDawn(g), dawnIn(g), whyNotRaid(g, "fox", 0), send(g, "fox", 0)]).toEqual([true, 0, "dawn", false]);
  });

  it("brings the den's corn in by itself, faster as the night goes on, and none of the keeper's", () => {
    const g = yard();
    const at: number[] = [];
    for (let i = 0; i < 4; i++) {
      run(g, VS_NIGHT / 4);
      at.push(denCorn(g) - VS_DEN.starts);
    }
    const [a, b, c, d] = at;
    expect(a).toBeGreaterThan(150);
    expect(b - a).toBeGreaterThan(a * 1.5);
    expect(d - c).toBeGreaterThan((c - b) * 1.3);
    expect(d).toBeGreaterThan(4200);
    expect(d).toBeLessThan(4800);
    // And what is picked up off the grass is the keeper's alone.
    const g2 = yard(1);
    g2.drops.push({ id: 999, x: 4, y: 2, vx: 0, vy: 0, restY: 2, landed: true, life: 100, value: 25 });
    expect(act(g2, { k: "corn", x: 4, y: 2, r: 0.5 }, 0)).toBe(false);
    expect(act(g2, { k: "corn", x: 4, y: 2, r: 0.5 }, 1)).toBe(true);
    expect(corn(g2)).toEqual([175, VS_DEN.starts]);
  });
});

describe("how a versus night ends", () => {
  it("is the keeper's at dawn, with nobody left on the grass", () => {
    const g = yard(1);
    run(g, VS_NIGHT - 1);
    expect([g.status, vsWinner(g)]).toEqual(["playing", null]);
    run(g, 2);
    expect([g.status, vsWinner(g)]).toEqual(["won", 1]);
  });

  it("waits for whoever is still on the grass at dawn", () => {
    const g = yard();
    g.tick = (VS_NIGHT - 1) * HZ;
    const fox = raider(g, "fox", 2, 6);
    run(g, 3);
    expect(g.status).toBe("playing");
    fox.hp = 0;
    run(g, 1);
    expect([g.status, vsWinner(g)]).toEqual(["won", 0]);
  });

  it("is the den's when a raider gets into the henhouse, which takes a lane whose bale has gone", () => {
    const g = yard();
    run(g, VS_LULL);
    as(g, 1, () => (g.corn = 500));
    send(g, "weasel", 3);
    run(g, 30);
    // The first one down a lane only sets the bale rolling.
    expect([g.status, g.bales[3].state, keptBales(g)]).toEqual(["playing", "gone", 4]);
    send(g, "weasel", 3);
    run(g, 30);
    expect([g.status, g.lostRow, vsWinner(g)]).toEqual(["lost", 3, 1]);
  });
});

// ---- Stand-ins for whoever has the den ----

type Sends = { raider: RaiderId; row: number }[];
type Style = "steady" | "focus" | "packs" | "hoard";

/** How well a lane is held: what is thrown down it, what stands in it, and its bale. */
const held = (g: Game, row: number) =>
  g.birds.reduce((n, b) => (b.row !== row ? n : n + (THROWS[b.kind] ? THROWS[b.kind]!.dmg / THROWS[b.kind]!.every : 0) + b.maxHp / 100), 0) + (g.bales[row].state === "ready" ? 12 : 0);
const weakest = (g: Game) => Array.from({ length: ROWS }, (_, row) => row).sort((a, b) => held(g, a) - held(g, b));

/** What a den would send just now. None of them is clever, and each goes about it another way. */
function denWants(g: Game, style: Style): Sends {
  if (g.tick % 30 || g.tick < VS_LULL * HZ || isDawn(g)) return [];
  let left = denCorn(g);
  const out: Sends = [];
  const buy = (k: RaiderId, row: number) => {
    if (left < VS_PRICE[k]!) return;
    left -= VS_PRICE[k]!;
    out.push({ raider: k, row });
  };
  const lanes = weakest(g);
  const dice = (n: number) => (g.tick * 7 + g.seed) % n;
  if (style === "steady") {
    // Whatever it can afford, as soon as it can, down any lane.
    buy(VS_PACK[dice(left >= 225 ? 6 : 2)], dice(ROWS));
  } else if (style === "focus") {
    // Everything down the lane that is held worst.
    buy(left >= 225 && dice(2) ? "badger" : left >= 125 && dice(3) ? "bucket" : "weasel", lanes[0]);
  } else if (style === "packs") {
    // Saves for a badger with a bucket and two weasels behind it, and for a wolf late on.
    const late = g.tick > VS_NIGHT * HZ * 0.6;
    if (late && left >= 900) for (const k of ["wolf", "bucket", "weasel", "weasel", "hawk"] as const) buy(k, lanes[0]);
    else if (!late && left >= 450) for (const k of ["badger", "bucket", "weasel", "weasel"] as const) buy(k, lanes[0]);
  } else if (g.tick >= (VS_NIGHT - 2) * HZ) {
    // Sends nobody all night, and then everybody at once down two lanes: a weasel for the bale, and the rest behind it.
    for (const row of lanes.slice(0, 2)) buy("weasel", row);
    for (let i = 0; i < 40; i++) buy(left >= 650 && i % 3 === 0 ? "wolf" : i % 2 ? "badger" : "bucket", lanes[i % 2]);
  }
  return out;
}

/** A whole night with stand-ins on both sides. */
function play(style: Style, seed: number, keeper: Who = 0): Game {
  const g = yard(keeper, seed);
  while (g.status === "playing" && g.tick < 20 * 60 * HZ) {
    as(g, keeper, () => botStep(g, HAND, { promote: true }));
    for (const s of denWants(g, style)) send(g, s.raider, s.row);
    step(g);
  }
  return g;
}

describe("versus between stand-ins", () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => (i + 1) * 7919);
  const tell = (style: Style, out: Game[]) => {
    const kept = out.filter((g) => g.status === "won").length;
    console.log([
      `versus, ${style}: keeper won ${kept}/${out.length}`, `secs ${out.map((g) => Math.round(g.tick / HZ)).join(" ")}`,
      `bales ${out.map(keptBales).join("")}`, `sent ${out.map((g) => g.vs!.sent).join(" ")}`, `birds ${out.map((g) => g.birds.length).join(" ")}`,
    ].join(", "));
    return kept;
  };

  it("goes either way, and neither side has it all its own", () => {
    const kept = (["steady", "focus", "packs"] as const).map((style) => tell(style, SEEDS.map((seed) => play(style, seed))));
    const all = kept.reduce((a, b) => a + b, 0);
    // The stand-in keeper is the better of the two, as a night's stand-in has to be. What matters is that a den with a plan gets in some of the time.
    expect(all).toBeGreaterThanOrEqual(SEEDS.length * 3 * 0.4);
    expect(all).toBeLessThanOrEqual(SEEDS.length * 3 * 0.92);
    expect(Math.min(...kept)).toBeLessThan(SEEDS.length);
  });

  it("is not won by sitting on the corn all night and sending it at once", () => {
    expect(tell("hoard", SEEDS.slice(0, 6).map((seed) => play("hoard", seed)))).toBeGreaterThanOrEqual(5);
  });

  it("is lost by a keeper who does nothing", () => {
    const g = yard();
    while (g.status === "playing" && g.tick < 20 * 60 * HZ) {
      for (const s of denWants(g, "steady")) send(g, s.raider, s.row);
      step(g);
    }
    expect([g.status, vsWinner(g)]).toEqual(["lost", 1]);
    expect(g.tick).toBeLessThan(VS_NIGHT * HZ);
  });

  it("plays the same whichever seat keeps the coop", () => {
    const [a, b] = [play("packs", 4242, 0), play("packs", 4242, 1)];
    expect([a.status, a.tick, a.birds.length, a.vs!.sent]).toEqual([b.status, b.tick, b.birds.length, b.vs!.sent]);
  });
});

describe("versus on two devices", () => {
  /** The keeper's stand-in on one device and the den's on the other, each asked only at its own. */
  const pair = (keeper: Who, late: number, style: Style = "steady") => {
    const hands = botIdeas([HAND, HAND]);
    return new Two(late, [yard(keeper, 77), yard(keeper, 77)], (g, who, now): Cmd[] =>
      who === keeper ? hands(g, who, now) : denWants(g, style).map((s) => ({ k: "send" as const, ...s, col: 0 })));
  };

  for (const keeper of [0, 1] as const) {
    it(`stay identical with the ${keeper ? "guest" : "host"} keeping the coop`, () => {
      const t = pair(keeper, 9);
      t.run(120);
      const [a, b] = t.seats;
      expect(a.g.tick).toBeGreaterThan(110 * HZ);
      expect(a.g.vs!.sent).toBeGreaterThan(5);
      expect(a.g.birds.length).toBeGreaterThan(4);
      // Every bird is the keeper's doing.
      expect(a.g.birds.every((x) => x.by === keeper)).toBe(true);
      t.expectSame();
      // The same yard, each with their own corn uppermost.
      expect([a.g.who, b.g.who]).toEqual([0, 1]);
      expect(denCorn(a.g)).toBe(denCorn(b.g));
    });
  }

  it("wait for each other when the line is too slow, and still agree", () => {
    const t = pair(1, 40, "focus");
    t.run(80);
    expect(t.waited).toBeGreaterThan(100);
    expect(t.seats[0].g.vs!.sent).toBeGreaterThan(0);
    t.expectSame();
  });

  it("stay identical to the end of the night, and agree who won", () => {
    const t = pair(1, 9, "packs");
    t.run(420);
    const [a, b] = t.seats;
    expect(a.g.status).not.toBe("playing");
    t.expectSame();
    expect(vsWinner(b.g)).toBe(vsWinner(a.g));
  });

  it("come back together if they ever differ", () => {
    const t = pair(0, 9);
    const [a, b] = t.seats;
    t.run(40);
    // The den's device thinks it has more than it has.
    as(b.g, 1, () => (b.g.corn += 1000));
    t.run(30);
    expect(b.mended).toBeGreaterThan(0);
    expect(Math.abs(denCorn(a.g) - denCorn(b.g))).toBeLessThan(400);
    expect(b.g.vs).toEqual(a.g.vs);
  });

  it("carry a night on from where a lost link left it", () => {
    const a = play("steady", 31, 1);
    const kept = JSON.parse(JSON.stringify(wholeYard(a)));
    for (const who of [0, 1] as const) {
      const b = yard(1, 31);
      expect(moveIn(b, kept, who)).toBe(true);
      expect([b.who, b.vs, b.tick, denCorn(b), b.birds.length]).toEqual([who, a.vs, a.tick, denCorn(a), a.birds.length]);
    }
  });

  it("take no harm from a den that sends what it may not", () => {
    const g = yard(1, 77);
    const s = new Lockstep(g, 1, 5, () => {});
    as(g, 0, () => (g.corn = 5000));
    g.tick = VS_LULL * HZ;
    const junk = [
      { k: "send" }, { k: "send", raider: "bruin", row: 1, col: 0 }, { k: "send", raider: "fox", row: 9, col: 0 }, { k: "send", raider: "fox", row: "2", col: 0 },
      { k: "place", bird: "pip", row: 1, col: 1 }, { k: "shoo", row: 1, col: 1 }, { k: "corn", x: 1, y: 1, r: 99 }, { k: "rebuild", row: 0 }, { k: "undo" },
    ];
    for (let n = 0; n < 4; n++) s.receive({ k: "t", s: 5, n, a: junk as Cmd[] });
    for (let i = 0; i < 3 * TURN; i++) expect(s.tick(() => as(g, 0, () => step(g)))).toBe("ran");
    expect([g.birds, g.raiders, s.mended, denCorn(g)]).toEqual([[], [], 0, 5000]);
  });
});
