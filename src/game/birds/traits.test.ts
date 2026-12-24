import { describe, expect, it } from "vitest";
import {
  EGG_YARDS, DEN_YARDS, ENDLESS, FLOCK, FLOCK_ORDER, HZ, LEVELS, OFFERS, POWERS, ROAD, RUSH, SPECIALS, STAND_YARDS, TRAITS, atDifficulty, basketYard,
  botStep, dailyLevel, draftYard, doPower, handicapped, hpOf, longNight, newDraft, newGame, newWay, pairLevel, pickLoadout, place, promote,
  readTraits, rechargeOf, refundOf, sandboxLevel, shoo, takesTraits, undo, versusLevel, wayMove, wayYard, type Bird, type FlockId, type Game,
  type Traits, type TraitId,
} from "../index";
import { QUIET, playOut, put, raider, run, ticks } from "../testkit";
import { doesWhat } from "../../render/hud/detail";

const night = { ...QUIET, id: LEVELS[7].id };
/** A quiet yard where these chickens have this trait. */
const yard = (id: TraitId, grown = false, kinds: readonly FlockId[] = FLOCK_ORDER.filter((k) => OFFERS[k].includes(id))) =>
  newGame(night, 1, { traits: Object.fromEntries(kinds.map((k) => [k, { id, grown }])) });
const plain = () => newGame(night, 1);
const whole = (g: Game) => JSON.stringify({ ...g, level: null, events: [], traits: null });

describe("what is offered", () => {
  it("is two or three to each, all different, and every trait to somebody", () => {
    for (const k of FLOCK_ORDER) {
      expect([2, 3]).toContain(OFFERS[k].length);
      expect(new Set(OFFERS[k]).size).toBe(OFFERS[k].length);
    }
    expect(new Set(Object.values(OFFERS).flat())).toEqual(new Set(Object.keys(TRAITS)));
  });

  it("is something she could use", () => {
    for (const k of FLOCK_ORDER) {
      if (OFFERS[k].includes("keen")) expect(POWERS[k], k).toBeDefined();
      if (OFFERS[k].includes("early")) expect(FLOCK[k].recharge, k).toBeGreaterThanOrEqual(10);
      // Nothing that is said of her runs on, and a cock is not a hen.
      for (const id of OFFERS[k]) for (const grown of [false, true]) {
        const line = TRAITS[id].line(k, grown);
        expect(line.length).toBeLessThan(80);
        if (FLOCK[k].breed === "rooster") expect(line).not.toMatch(/\b(she|her)\b/i);
        expect(line).not.toBe(TRAITS[id].line(k, !grown));
      }
    }
  });
});

describe("each trait", () => {
  it("early riser: the first card is back in half the time, or the first two", () => {
    for (const grown of [false, true]) {
      const g = yard("early", grown);
      const waits = [1, 2, 3].map((col) => {
        g.recharge.tom = 0;
        place(g, "tom", 2, col);
        return g.recharge.tom / (rechargeOf(g, "tom") * HZ);
      });
      expect(waits).toEqual([0.5, grown ? 0.5 : 1, 1]);
      place(g, "goldie", 0, 0);
      expect(g.recharge.goldie).toBe(6 * HZ);
    }
  });

  it("early riser: one that is taken back was not the first", () => {
    const g = yard("early");
    place(g, "tom", 2, 1);
    expect(undo(g)).toBe(true);
    place(g, "tom", 2, 2);
    expect(g.recharge.tom).toBe(11 * HZ);
  });

  it("steady: more health, which the panel and a promotion know of", () => {
    expect([hpOf(plain(), "henrietta"), hpOf(yard("steady"), "henrietta"), hpOf(yard("steady", true), "henrietta")]).toEqual([100, 115, 125]);
    const g = yard("steady");
    const b = put(g, "henrietta", 2, 2);
    expect(b.maxHp).toBe(115);
    promote(g, 2, 2);
    expect(b.maxHp).toBe(Math.round(100 * 1.5 * 1.15));
  });

  it("good company: whoever touches her mends a little, and two of her are no more than one", () => {
    const after = (g: Game, more?: () => void) => {
      const hurt = ([[2, 3], [1, 2], [1, 3]] as const).map(([row, col]) => Object.assign(put(g, "ziggy", row, col), { hp: 20 }) as Bird);
      const her = put(g, "clover", 2, 2);
      her.hp = 20;
      more?.();
      run(g, 10);
      return [...hurt, her].map((b) => b.hp);
    };
    // In front of her and above her, but not on the corner, nor herself.
    expect(after(plain())).toEqual([20, 20, 20, 20]);
    expect(after(yard("company"))).toEqual([40, 40, 20, 20]);
    expect(after(yard("company", true))).toEqual([50, 50, 20, 20]);
    const g = yard("company");
    expect(after(g, () => put(g, "dot", 2, 4))[0]).toBe(40);
    // And never past what she had.
    run(g, 300);
    expect(g.birds.find((b) => b.kind === "ziggy" && b.row === 1 && b.col === 2)!.hp).toBe(100);
  });

  it("keen: her power is back sooner, and still does all it did", () => {
    const wait = (g: Game) => {
      const b = put(g, "henrietta", 2, 1);
      const foe = raider(g, "badger", 2, 8, { hp: 1e6, maxHp: 1e6 });
      promote(g, 2, 1);
      const first = b.power;
      b.power = 0;
      expect(doPower(g, 2, 1)).toBe(true);
      const from = g.tick;
      const thrown = new Set<number>();
      expect(ticks(g, 60 * HZ, () => {
        foe.x = 8;
        for (const s of g.shots) if (s.dmg === 35) thrown.add(s.id);
        return b.power === 0;
      })).toBe(true);
      return [first / HZ, (g.tick - from) / HZ, thrown.size];
    };
    expect(wait(plain())).toEqual([20, 40, 6]);
    expect(wait(yard("keen", true))).toEqual([15, 30, 6]);
    expect(wait(yard("keen"))[1]).toBeCloseTo(40 * 5 / 6, 1);
  });

  it("full pockets: a small cob where she was eaten, or went off, and none for being sent home", () => {
    const left = (g: Game, kind: FlockId, how: (b: Bird) => void) => {
      how(put(g, kind, 2, 4));
      run(g, 2);
      return g.drops.map((d) => d.value);
    };
    const eaten = (b: Bird) => void (b.hp = 0);
    expect(left(plain(), "tom", eaten)).toEqual([]);
    expect(left(yard("pockets"), "tom", eaten)).toEqual([10]);
    expect(left(yard("pockets", true), "dolly", eaten)).toEqual([15]);
    expect(left(yard("pockets"), "pepper", () => {})).toEqual([10]);
    const g = yard("pockets");
    expect(left(g, "tom", () => shoo(g, 2, 4))).toEqual([]);
  });

  it("good sport: more of her corn comes back with her", () => {
    const back = (g: Game) => refundOf(put(g, "duke", 2, 2), g);
    expect([back(plain()), back(yard("sport")), back(yard("sport", true))]).toEqual([150, 180, 210]);
  });
});

describe("where traits count", () => {
  const way = wayMove(newWay(4), { k: "go", to: 0 });
  it("is where the player brings a flock of their own, and is measured against nobody", () => {
    const yes = [
      ...ROAD, ...SPECIALS, ...ROAD.flatMap((l) => [atDifficulty(l, "easy"), atDifficulty(l, "hard")]), handicapped(LEVELS[7], ["lean"]),
      longNight(0), longNight(9), ENDLESS, sandboxLevel(LEVELS[3]), sandboxLevel(ENDLESS),
    ];
    for (const l of yes) expect(takesTraits(l), l.name).toBe(true);
    const no = [
      RUSH, dailyLevel("2027-01-05"), ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS, basketYard(3), draftYard(newDraft(5)),
      ...(way.at === "yard" ? [wayYard(way)] : []), versusLevel(0), pairLevel(LEVELS[4]), pairLevel(RUSH), pairLevel(ENDLESS),
      { ...LEVELS[4], own: true }, { ...ENDLESS, own: true },
    ];
    for (const l of no) expect(takesTraits(l), l.name).toBe(false);
  });

  it("leaves a night where they do not just as it was", () => {
    const traits: Traits = Object.fromEntries(FLOCK_ORDER.map((k) => [k, { id: OFFERS[k][0], grown: true }]));
    for (const l of [RUSH, dailyLevel("2027-01-05"), pairLevel(LEVELS[4])]) {
      const played = [{}, traits].map((traits) => {
        const g = newGame(l, 5, { traits });
        const cards = pickLoadout(FLOCK_ORDER, l);
        for (let i = 0; i < 60; i++) ticks(g, HZ, () => void botStep(g, cards));
        return whole(g);
      });
      expect(played[0]).toBe(played[1]);
    }
  });

  it("is nowhere for a flock with none, and the same raiders come for one with some", () => {
    expect(newGame(LEVELS[7], 5).traits).toEqual({});
    expect(newGame(LEVELS[7], 5, { traits: { tom: { id: "early", grown: true } } }).plan).toEqual(newGame(LEVELS[7], 5).plan);
  });

  it("does not hold a night by itself", () => {
    const traits: Traits = Object.fromEntries(FLOCK_ORDER.map((k) => [k, { id: OFFERS[k][0], grown: true }]));
    expect(playOut(newGame(LEVELS[7], 3, { traits })).status).toBe("lost");
  });
});

describe("traits that were kept", () => {
  it("are dropped where they are not hers to have", () => {
    expect(readTraits({
      goldie: { id: "early", grown: true }, tom: { id: "early" }, dot: { id: "brave" }, yeti: { id: "steady" }, pip: 4, duke: null,
    })).toEqual({ tom: { id: "early", grown: false } });
    for (const no of [null, 7, "steady", undefined, []]) expect(readTraits(no)).toEqual({});
  });
  it("say what they come to in the numbers of the panel, and nothing else changes there", () => {
    for (const k of FLOCK_ORDER) expect(doesWhat(yard("steady"), k)).toBe(doesWhat(plain(), k));
  });
});
