import { describe, expect, it } from "vitest";
import {
  DEN_YARDS, EGG_YARDS, ENDLESS, HZ, LEVELS, act, botStep, hardLevel, laneName, lossAdvice, lossReport, makeRaider, newGame, pairLevel, place, step,
  type FlockId, type Game, type Level, type RaiderId,
} from "../index";
import { playOut, yard } from "../testkit";

const HAND: FlockId[] = ["goldie", "henrietta", "tom", "shelly"];

/** A yard lost down a lane, with whatever `set` does to it first. */
function lost(kind: RaiderId, row: number, set?: (g: Game) => void, level: Partial<Level> = {}): Game {
  const g = yard(level);
  set?.(g);
  g.corn = g.corn === 5000 ? 0 : g.corn;
  g.wave = Math.max(g.wave, 5);
  if (!g.bales[row].wave) g.bales[row] = { state: "gone", x: 9, wave: 3 };
  g.status = "lost";
  g.lostRow = row;
  g.lostTo = kind;
  return g;
}
const put = (g: Game, kind: FlockId, row: number, col: number) => {
  g.corn = 9999;
  g.recharge[kind] = 0;
  place(g, kind, row, col);
  g.corn = 0;
};
const goldies = (g: Game, n = 5) => { for (let i = 0; i < n; i++) put(g, "goldie", i, 0); };

describe("what is recorded", () => {
  it("who got through, and which wave the bale went on", () => {
    const g = playOut(newGame(LEVELS[0], 3));
    expect(g.lostTo).toBe("fox");
    expect(g.bales[g.lostRow].wave).toBeGreaterThan(0);
    expect(g.bales[g.lostRow].wave).toBeLessThanOrEqual(g.wave);
    const r = lossReport(g, HAND);
    expect(r.head).toBe(`A fox got through ${laneName(g.lostRow)}.`);
    expect(r.then).toMatch(/^The bale there had gone (on wave \d|earlier in the same wave)\.$/);
    expect(r.facts[0]).toEqual({ name: "Wave", value: `${g.wave} of 6` });
  });

  it("throwers eaten, by the lane they were in", () => {
    const g = yard();
    put(g, "henrietta", 1, 3);
    put(g, "goldie", 2, 3);
    g.raiders.push(makeRaider(g, "wolf", 1, 3.6), makeRaider(g, "wolf", 2, 3.6));
    for (let i = 0; i < 5 * HZ; i++) step(g);
    expect(g.tally.lost).toBe(2);
    expect(g.tally.eaten).toEqual([0, 1, 0, 0, 0]);
  });
});

describe("the advice", () => {
  it("nothing in the lane threw", () => {
    expect(lossAdvice(lost("fox", 2, goldies), HAND)).toMatch(/^Nothing in the middle lane could throw\./);
    expect(lossAdvice(lost("fox", 2, (g) => { goldies(g); g.corn = 325; }), HAND)).toBe("Nothing in the middle lane could throw, and there were 325 corn unspent.");
  });

  it("no Puddles on the water", () => {
    const wet = { terrain: { pond: [2] } };
    expect(lossAdvice(lost("fox", 2, undefined, wet), HAND)).toContain("Take her next time");
    expect(lossAdvice(lost("fox", 2, undefined, wet), [...HAND, "puddles"])).toContain("no Puddles in the flooded lane");
    // Where the cards are dealt there is no taking her.
    expect(lossAdvice(lost("fox", 2, undefined, { ...wet, given: HAND }), HAND)).not.toContain("next time");
    // Another lane on the same night is nothing to do with her.
    expect(lossAdvice(lost("fox", 1, undefined, wet), HAND)).not.toContain("Puddles");
  });

  it("corn that would have bought another bale", () => {
    const g = lost("fox", 0, (y) => { put(y, "henrietta", 0, 1); y.corn = 250; });
    expect(lossAdvice(g, HAND)).toContain("a new bale there was 200");
    // Not on a hard night, where none can be had.
    g.level = { ...g.level, hard: true };
    expect(lossAdvice(g, HAND)).not.toContain("bale");
  });

  it("few Goldies", () => {
    expect(lossAdvice(lost("fox", 0, (g) => { goldies(g, 2); put(g, "henrietta", 0, 1); }), HAND)).toMatch(/^Two Goldies all night/);
    expect(lossAdvice(lost("fox", 0, (g) => { goldies(g, 5); put(g, "henrietta", 0, 1); }), HAND)).toMatch(/^One thrower was not enough for a fox/);
  });

  it("throwers that were eaten", () => {
    const g = lost("badger", 3, (y) => { goldies(y); y.tally.eaten[3] = 2; });
    expect(lossAdvice(g, HAND)).toContain("Stand a Tom in front");
    expect(lossAdvice(g, ["goldie", "henrietta"])).toContain("further back");
  });

  it("moles and hawks go by who there was to deal with them", () => {
    const g = (k: RaiderId) => lost(k, 1, (y) => { goldies(y); put(y, "henrietta", 1, 2); });
    expect(lossAdvice(g("mole"), HAND)).toContain("Shelly");
    expect(lossAdvice(g("mole"), ["goldie", "rusty"])).toContain("Rusty");
    expect(lossAdvice(g("hawk"), HAND)).toContain("not over Tom");
    expect(lossAdvice(g("hawk"), ["goldie"])).not.toContain("Tom");
  });

  it("a golden cob nobody was given", () => {
    expect(lossAdvice(lost("fox", 0, (g) => { goldies(g); put(g, "henrietta", 0, 1); g.gold = 1; }), HAND)).toContain("golden cob");
  });
});

describe("the other kinds of night", () => {
  it("has no bales to speak of on a hard one", () => {
    const g = playOut(newGame(hardLevel(LEVELS[0]), 3));
    expect(lossReport(g, HAND).then).toBe("With no bales, one is all it takes.");
  });

  it("says where a hard one turns, once there is nothing plainer to say", () => {
    const close = (over: Partial<Level>, wave: number) => lossAdvice(lost("fox", 0, (g) => {
      Object.assign(g.level, over);
      goldies(g);
      for (const col of [1, 2]) put(g, "henrietta", 0, col);
      Object.assign(g, { wave, corn: 0 });
      g.tally.promoted = 1;
    }), HAND);
    expect(close({ hard: true, swell: 1 }, 9)).toContain("from wave 7 on");
    expect(close({ hard: true, swell: 1 }, 4)).toMatch(/^It was close/);
    expect(close({}, 9)).toMatch(/^It was close/);
  });

  it("does not say how many waves the endless one has", () => {
    const g = playOut(newGame(ENDLESS, 3), (y) => { if (y.offer) act(y, { k: "boon", id: y.offer[0] }); });
    expect(lossReport(g, HAND).facts[0].value).toBe(String(g.wave));
  });

  it("counts eggs in a yard of them", () => {
    const g = newGame(EGG_YARDS[0], 3);
    for (const e of [...g.eggs!]) if (e.raider) act(g, { k: "crack", id: e.id });
    const left = g.eggs!.length;
    const r = lossReport(playOut(g), []);
    expect(r.facts.map((f) => f.name)).toEqual(["Eggs left", "Chickens lost", "Raiders seen off"]);
    expect(r.facts[0].value).toBe(String(left));
    expect(r.advice).toMatch(/^Nothing in the .* lane could throw/);
  });

  it("says what is left when the foxes go home", () => {
    const g = newGame(DEN_YARDS[0], 3);
    g.nests![0] = g.nests![2] = true;
    g.corn = 0;
    step(g);
    const r = lossReport(g, []);
    expect(g.status).toBe("lost");
    expect(r.then).toBe("Eggs still in the second, fourth and bottom lanes.");
    expect(r.facts[0]).toEqual({ name: "Nests robbed", value: "2 of 5" });
    expect(r.advice).toMatch(/Goldies? (was|were) never reached/);
  });

  it("knows what Flo and Dolly would have done about it", () => {
    const bare = lost("fox", 1, (g) => { put(g, "henrietta", 1, 2); g.birds.length = 0; g.tally.eaten[1] = 1; });
    expect(lossAdvice(bare, ["henrietta", "flo"])).toContain("Have Flo next to them");
    expect(lossAdvice(bare, ["henrietta", "tom", "flo"])).toContain("Tom");
    const beside = (g: Game) => {
      put(g, "henrietta", 0, 2);
      for (const col of [1, 2, 3]) put(g, "henrietta", 1, col);
    };
    expect(lossAdvice(lost("fox", 0, beside), ["henrietta", "dolly"])).toBe("There were more throwers in the second lane. Dolly in front there has raiders over from both sides.");
    expect(lossAdvice(lost("fox", 0, (g) => { beside(g); put(g, "dolly", 1, 5); }), ["henrietta", "dolly"])).not.toContain("Dolly");
    // No boss has ever looked at her twice.
    expect(lossAdvice(lost("boreas", 0, beside), ["henrietta", "dolly"])).not.toContain("Dolly");
  });

  it("always has something to say, and it fits on two lines", () => {
    const hand: FlockId[] = ["goldie", "henrietta", "tom", "puddles"];
    let seen = 0;
    for (const level of [...LEVELS, ENDLESS, pairLevel(LEVELS[4])]) for (const cards of [hand.slice(0, 2), hand]) {
      const g = playOut(newGame({ ...level, from: level.from * 2, to: level.to * 2 }, 11), (y) => { if (y.offer || y.tick % 60 === 0) botStep(y, cards); });
      if (g.status !== "lost") continue;
      seen++;
      const r = lossReport(g, cards);
      for (const line of [r.head, r.then, r.advice]) {
        expect(line).not.toMatch(/undefined|NaN|!|—/);
        expect(line.length).toBeLessThan(112);
      }
    }
    expect(seen).toBeGreaterThan(8);
  });
});
