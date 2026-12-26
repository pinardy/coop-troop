import { describe, expect, it } from "vitest";
import {
  BOUGH, CART_NIGHTS, CLIMB, COLS, FORESEEN, HZ, ROWS, SPECIALS, ROAD, ahead, birdAt, comingDown, crowding, groundFor, fingerprint, hedgeFrom, irks, isAfloat, isBogged, isCaught,
  laneBy, lossAdvice, markAt, newGame,
  sec, seesTo, step, takesTools, undoLeft, wayThing, type Game, type Level,
} from "../index";
import { put, raider, run, ticks, yard } from "../testkit";

/** A road with the one stretch, five lanes of it, and the ground moving every so many seconds. The seed that `yard` has leaves it the right way up. */
const road = (way: string[], every = 6, over: Partial<Level> = {}) => {
  const g = yard({ cart: { every, way: [way] }, ...over });
  // Whichever way up it has come, the lanes the tests ask for are counted from the top of what was written.
  return { g, lane: (n: number) => (markAt(g.level.cart!, g.cart!.seed, 0, way[0].length - 1) === "bough" ? n : ROWS - 1 - n) };
};
/** The last square of the top lane has a bough on it, for `road` to know the way up by. */
const lanes = (top: string, second = "", third = "", fourth = "") => [top, second, third, fourth, ""].map((s, i) => s.padEnd(39, ".") + (i ? "." : "b"));
const moves = (g: Game, n = 1) => run(g, g.level.cart!.every * n);

describe("the road", () => {
  it("moves everything on the ground on by a square at a time, and nobody else", () => {
    const { g, lane } = road(lanes("....w.m", "...p...c"));
    const b = put(g, "henrietta", lane(3), 5);
    expect(wayThing(g, lane(0), 4)?.kind).toBe("wall");
    expect(g.mud).toContainEqual([lane(0), 6]);
    ticks(g, sec(6) - 1);
    expect(wayThing(g, lane(0), 4)?.kind).toBe("wall");
    ticks(g, 1);
    expect(wayThing(g, lane(0), 3)?.kind).toBe("wall");
    expect(wayThing(g, lane(1), 2)?.kind).toBe("pond");
    expect(g.mud).toContainEqual([lane(0), 5]);
    expect(g.harvest!.stalks).toContainEqual([lane(1), 6]);
    expect(b.col).toBe(5);
    moves(g, 6);
    expect(g.mud).toEqual([]);
    expect(g.cart!.at).toBe(7);
  });
  it("is told of a good way ahead, and comes as it was told", () => {
    for (const level of CART_NIGHTS) {
      const g = newGame({ ...level, lull: 99999 }, 5);
      for (let n = 0; n < 40; n++) {
        const said = Array.from({ length: ROWS }, (_, row) => ahead(g, row, 4, FORESEEN));
        const signs = Array.from({ length: ROWS }, (_, row) => comingDown(g, row));
        signs.forEach((s, row) => s && expect(ahead(g, row, COLS - 1, s.moves)).toBe(s.what));
        const at = g.cart!.at;
        moves(g, FORESEEN);
        expect(g.cart!.at).toBe(at + FORESEEN);
        said.forEach((what, row) => expect(ahead(g, row, 4, 0), `${level.id} at ${at}`).toBe(what));
      }
    }
  });
  it("is the same for the same seed, and is not all the same for others", () => {
    const [level] = CART_NIGHTS;
    const of = (seed: number) => JSON.stringify(newGame(level, seed).cart!.things);
    expect(of(4)).toBe(of(4));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(of)).size).toBeGreaterThan(1);
  });
  it("leaves the yard's own luck alone", () => {
    const [level] = CART_NIGHTS;
    const a = newGame({ ...level, lull: 99999, sky: 0 }, 3), b = newGame({ ...level, lull: 99999, sky: 0, cart: { every: 4, way: level.cart!.way } }, 3);
    run(a, 30);
    run(b, 30);
    expect(a.seed).toBe(b.seed);
  });
  it("is told of in time: nothing reaches a square less than two moves after it can be seen", () => {
    // Nobody stands on the last square but one of the grass without two moves' notice on the boards.
    const { g, lane } = road(lanes(".............b"));
    moves(g, 0.5);
    expect(comingDown(g, lane(0))).toEqual({ what: "bough", moves: 5 });
  });
});

describe("mud, ponds and corn", () => {
  it("has a chicken throw at half pace in mud, until it has gone by", () => {
    const { g, lane } = road(lanes("....m"), 10);
    const b = put(g, "henrietta", lane(0), 3), dry = put(g, "henrietta", lane(3), 3);
    moves(g);
    expect(isBogged(g, b)).toBe(true);
    b.cd = dry.cd = 60;
    ticks(g, 40);
    expect(dry.cd).toBe(20);
    expect(b.cd).toBe(40);
    moves(g);
    expect(isBogged(g, b)).toBe(false);
  });
  it("floats her in a pond, but Puddles throws faster there", () => {
    const { g, lane } = road(lanes("....p", "....p"), 10);
    const b = put(g, "henrietta", lane(0), 3), duck = put(g, "puddles", lane(1), 3);
    moves(g);
    expect(isAfloat(g, b)).toBe(true);
    expect(isAfloat(g, duck)).toBe(false);
    b.cd = duck.cd = 60;
    ticks(g, 40);
    expect(b.cd).toBe(60);
    expect(duck.cd).toBe(0);
  });
  it("has nobody but Puddles set down in a pond", () => {
    const { g, lane } = road(lanes("....p"));
    expect(groundFor(g, "henrietta", lane(0), 4)).toBe("water");
    expect(groundFor(g, "puddles", lane(0), 4)).toBe("");
  });
  it("has tall corn trodden down by whoever it comes to", () => {
    const { g, lane } = road(lanes("....c"));
    put(g, "henrietta", lane(0), 3);
    moves(g);
    expect(g.harvest!.stalks).toEqual([]);
  });
});

describe("walls", () => {
  it("hold up a raider on foot for as long as they say, and only the once", () => {
    const { g, lane } = road(lanes("....w"), 60);
    const fox = raider(g, "fox", lane(0), 5.2);
    run(g, 20, () => !!fox.climb);
    const at = g.tick;
    run(g, 20, () => !fox.climb);
    expect((g.tick - at) / HZ).toBeCloseTo(CLIMB, 0);
    const x = fox.x;
    run(g, 2);
    expect(fox.x).toBeLessThan(x - 0.3);
  });
  it("do nothing to a raider they come up behind", () => {
    const { g, lane } = road(lanes("......w"), 3);
    const fox = raider(g, "fox", lane(0), 6.1);
    fox.slow = 0;
    fox.push = 0;
    moves(g, 2);
    expect(fox.climb).toBeUndefined();
    expect(fox.stile).toBeDefined();
  });
  it("put a chicken out of reach until they have been climbed", () => {
    const { g, lane } = road(lanes("....w"), 4);
    const b = put(g, "henrietta", lane(0), 3);
    moves(g);
    expect(birdAt(g, lane(0), 3)).toBe(b);
    const fox = raider(g, "badger", lane(0), 3.9, { hp: 9999 });
    g.cart!.clock = sec(60);
    run(g, CLIMB - 0.5);
    expect(b.hp).toBe(b.maxHp);
    run(g, 4);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(fox.hp).toBeGreaterThan(0);
  });
  it("go down in front of a boss, and stop Tusker's charge", () => {
    const { g, lane } = road(lanes("....w"), 60);
    raider(g, "bruin", lane(0), 5.2, { hp: 1e6 });
    run(g, 20, () => !wayThing(g, lane(0), 4));
    expect(wayThing(g, lane(0), 4)).toBeUndefined();
    const other = road(lanes("....w"), 60);
    const boar = raider(other.g, "tusker", other.lane(0), 8.6, { hp: 1e6 });
    expect(run(other.g, 40, () => boar.daze > 0 || !wayThing(other.g, other.lane(0), 4))).toBe(true);
    expect(wayThing(other.g, other.lane(0), 4)).toBeUndefined();
    expect(boar.x).toBeGreaterThan(4);
  });
});

describe("low boughs", () => {
  it("sweep a chicken off, and her corn with her", () => {
    const { g, lane } = road(lanes("....b"));
    const b = put(g, "henrietta", lane(0), 3), { corn } = g;
    expect(irks(g, b, 1)).toBe("bough");
    moves(g);
    expect(birdAt(g, lane(0), 3)).toBeUndefined();
    expect(g.corn).toBe(corn);
    expect(g.cart!.swept).toBe(1);
  });
  it("are broken by Tom, who feels it and does not say so", () => {
    const { g, lane } = road(lanes("....b"));
    const tom = put(g, "tom", lane(0), 3);
    expect(irks(g, tom, 1)).toBe("");
    moves(g);
    expect(tom.hp).toBe(tom.maxHp - BOUGH.tom);
    expect(wayThing(g, lane(0), 3)).toBeUndefined();
    expect(g.cart!.snapped).toBe(1);
  });
  it("never finish him off", () => {
    const { g, lane } = road(lanes("....b"));
    const tom = put(g, "tom", lane(0), 3);
    tom.hp = 40;
    moves(g);
    expect(tom.hp).toBe(1);
  });
  it("go over the little ones", () => {
    const { g, lane } = road(lanes("....b"));
    put(g, "pip", lane(0), 3);
    moves(g, 2);
    expect(birdAt(g, lane(0), 3)?.kind).toBe("pip");
    expect(wayThing(g, lane(0), 2)?.kind).toBe("bough");
  });
  it("have nobody set down under them who would be swept off, and Tom breaks one he is set down under", () => {
    const { g, lane } = road(lanes("....b"));
    expect(groundFor(g, "henrietta", lane(0), 4)).toBe("bough");
    expect(groundFor(g, "pip", lane(0), 4)).toBe("");
    put(g, "tom", lane(0), 4);
    expect(wayThing(g, lane(0), 4)).toBeUndefined();
  });
  it("cannot be broken for nothing, by a Tom who is taken back again", () => {
    const { g, lane } = road(lanes("....b"));
    put(g, "tom", lane(1), 4);
    expect(undoLeft(g)).toBeGreaterThan(0);
    put(g, "tom", lane(0), 4);
    expect(undoLeft(g)).toBe(0);
  });
  it("bring down a hawk", () => {
    const { g, lane } = road(lanes("....b"), 60);
    const hawk = raider(g, "hawk", lane(0), 7);
    expect(hawk.flying).toBe(true);
    run(g, 20, () => !hawk.flying);
    expect(hawk.flying).toBe(false);
    expect(hawk.x).toBeGreaterThan(3.5);
  });
});

describe("hedges", () => {
  const hedge = () => road(lanes("....h", "....=", "....h", "....h"), 60);
  it("send everybody on foot round by the gap", () => {
    const { g, lane } = hedge();
    const near = raider(g, "fox", lane(0), 6), far = raider(g, "fox", lane(3), 6), bird = raider(g, "hawk", lane(0), 6);
    expect(laneBy(g, near)).toBe(lane(1));
    run(g, 12, () => near.x < 4 && far.x < 4);
    expect([near.row, far.row]).toEqual([lane(1), lane(1)]);
    expect(bird.row).toBe(lane(0));
  });
  it("stop what is thrown, but not in the gap", () => {
    const { g, lane } = hedge();
    const b = put(g, "henrietta", lane(0), 2);
    put(g, "henrietta", lane(1), 2);
    expect(hedgeFrom(g, lane(0), 2)).toBe(4);
    expect(seesTo(g, lane(0), 2)).toBeLessThan(5);
    expect(seesTo(g, lane(0), 2, false, true)).toBeGreaterThan(9);
    expect(seesTo(g, lane(1), 2)).toBeGreaterThan(9);
    const [a, c] = [raider(g, "badger", lane(0), 7), raider(g, "badger", lane(1), 7)];
    // One already in the air goes no further than the leaves.
    g.shots.push({ id: 900, kind: "egg", row: lane(0), x: 3, dmg: 20, hit: [], lob: null });
    run(g, 4);
    expect(b.act).toBeGreaterThan(200);
    expect(a.hp).toBe(a.maxHp);
    expect(c.hp).toBeLessThan(c.maxHp);
  });
  it("keep whoever they come to from throwing until they are by", () => {
    const { g, lane } = road(lanes("....h", "....="), 5);
    const b = put(g, "henrietta", lane(0), 3);
    moves(g);
    expect(isCaught(g, b)).toBe(true);
    moves(g);
    expect(isCaught(g, b)).toBe(false);
  });
  it("leave alone a raider they come up behind", () => {
    const { g, lane } = road(lanes("....h", "....="), 4);
    const fox = raider(g, "fox", lane(0), 3.95, { slow: 1e6 });
    moves(g, 1);
    expect(fox.row).toBe(lane(0));
  });
  it("have a hole made in them by a boss", () => {
    const { g, lane } = hedge();
    const bear = raider(g, "bruin", lane(0), 5.5, { hp: 1e6 });
    run(g, 20, () => bear.x < 4);
    expect(wayThing(g, lane(0), 4)?.kind).toBe("gap");
  });
  it("say which lanes will be busy", () => {
    const { g, lane } = road(lanes("......h", "......=", "......h", "......h").map((s, i) => (i === 4 ? s.replace(".......", "......h") : s)), 12);
    const share = crowding(g);
    expect(share[lane(1)]).toBeCloseTo(1);
    expect(share.reduce((a, b) => a + b)).toBeCloseTo(1);
  });
});

describe("the five nights", () => {
  it("are no part of the road, nor of the special nights", () => {
    expect(CART_NIGHTS.map((l) => l.id)).toEqual([901, 902, 903, 904, 905]);
    for (const l of CART_NIGHTS) {
      expect([...ROAD, ...SPECIALS].some((o) => o.id === l.id)).toBe(false);
      expect(takesTools(l)).toBe(false);
      expect(l.set).toBe("cart");
    }
  });
  it("are written out five lanes to a stretch, every lane as long as the next, in letters that are known", () => {
    for (const l of CART_NIGHTS) for (const s of l.cart!.way) {
      expect(s).toHaveLength(ROWS);
      for (const row of s) {
        expect(row).toHaveLength(s[0].length);
        expect(row).toMatch(/^[.mcpwbh=]+$/);
      }
    }
  });
  it("have a way through wherever there is a hedge, and never a bough or a hedge near anybody to begin with", () => {
    for (const l of CART_NIGHTS) {
      for (const s of l.cart!.way) for (let i = 0; i < s[0].length; i++) {
        const col = s.map((row) => row[i]).join("");
        if (/[h=]/.test(col)) expect(col).toMatch(/^[h=]*=[h=]*$/);
      }
      for (const row of l.cart!.way[0]) expect(row.slice(0, 5)).toBe(".....");
    }
  });
  it("bring in one new thing each, but for the last, which has them all", () => {
    const letters = CART_NIGHTS.map((l) => new Set(l.cart!.way.flat().join("").replace(/\./g, "")));
    expect([...letters[4]].sort().join("")).toBe("=bchmpw");
    expect([letters[0].has("w"), letters[1].has("p"), letters[2].has("b"), letters[3].has("h")]).toEqual([true, true, true, true]);
  });
  it("are summed up road and all, so that two yards that had gone different ways would be told apart", () => {
    const [a, b] = [3, 3].map((seed) => newGame(CART_NIGHTS[2], seed));
    for (let i = 0; i < sec(20); i++) [a, b].forEach((g) => step(g));
    expect(fingerprint(a)).toBe(fingerprint(b));
    b.cart!.things[0].col ^= 1;
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });
  it("say what went wrong, when it was the road", () => {
    const told = (over: (g: Game) => void) => {
      const g = newGame({ ...CART_NIGHTS[2], startCorn: 0, sky: 0 }, 3);
      for (let row = 0; row < ROWS; row++) g.birds.push({ ...put(Object.assign(yard(), {}), "henrietta", row, 0), id: 700 + row });
      over(g);
      Object.assign(g, { status: "lost", lostTo: "fox", lostRow: 1, wave: 5, corn: 0 });
      return lossAdvice(g, ["goldie", "henrietta", "tom"]);
    };
    expect(told((g) => { g.cart!.swept = 4; })).toContain("swept off 4 chickens");
    expect(told((g) => { g.cart!.things = [{ kind: "gap", row: 1, col: 4 }]; })).toContain("through the gap");
    expect(told((g) => { g.cart!.things = []; })).not.toMatch(/swept|gap/);
  });
});
