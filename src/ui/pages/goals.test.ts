import { describe, expect, it } from "vitest";
import { BASKET_ID, DAILY_ID, DEN_YARDS, DUO_NIGHTS, EGG_YARDS, LEVELS, PAIR_SPECIALS, ROAD, ROUNDS, RUSH_ID, WEEK_ID, WINDING_ID, YEAR_TWO, wasNight, handicapMost } from "../../game";
import { allDone, goalRows, nextGoal, runs, withinReach } from "./goals";
import { STARRED, readSave, type Save } from "../save/save";

const TODAY = "2026-12-23";
const all = STARRED.map((l) => l.id);
const each = <T,>(ids: number[], v: T): Record<number, T> => Object.fromEntries(ids.map((id) => [id, v]));
const save = (s: Partial<Save> = {}): Save => ({ ...readSave({}), ...s });
const row = (s: Save, id: string) => goalRows(s).find((r) => r.id === id)!;
/** Every star, and nothing else. */
const starred = save({ stars: each(all, 3) });
/** Every star of the second year, which is kept by the numbers of the first. */
const again = { year2: each(ROAD.map((l) => l.id), 3) };
const puzzled = { ...starred, puzzles: [...EGG_YARDS, ...DEN_YARDS].map((l) => l.id) };

describe("goals", () => {
  it("counts what is done of each kind", () => {
    const s = save({ stars: { 1: 3, 2: 2, 3: 1 }, feats: { 1: true }, hard: { 1: true }, together: { 1: 2 }, puzzles: [201] });
    expect(goalRows(s).map((r) => [r.id, r.have, r.want])).toEqual([
      ["stars", 6, all.length * 3], ["feats", 1, all.length], ["hard", 1, all.length], ["together", 1, ROAD.length + PAIR_SPECIALS.length + DUO_NIGHTS.length],
      ["eggs", 1, 5], ["den", 0, 6], ["handicaps", 0, 368], ["year2", 0, 90],
    ]);
  });

  it("shuts nothing, Hard included, but the nights made for two", () => {
    const s = save({ stars: { 1: 3, 2: 2 } });
    const shut = (id: string) => row(s, id).goals.map((g) => g.shut);
    for (const id of ["stars", "feats", "hard", "eggs", "den"]) expect(shut(id).every((why) => why === "")).toBe(true);
    // Those made for two come after a few of the rest.
    expect(shut("together").filter(Boolean)).toHaveLength(DUO_NIGHTS.length);
    expect(runs(s, TODAY).every((r) => r.shut === "")).toBe(true);
  });

  it("starts Hard on Hard, stars and challenges on Normal, and a night for two from its own screen", () => {
    expect(row(starred, "hard").goals[4].start).toEqual({ level: 5, hard: true });
    for (const id of ["stars", "feats", "handicaps"]) expect(row(starred, id).goals[4].start).toEqual({ level: 5, hard: false });
    // One not held yet may be held at any of them.
    expect(row(save(), "stars").goals[4].start).toEqual({ level: 5 });
    expect(row(starred, "together").goals[0].start).toEqual({ level: null });
  });

  it("knows how the runs and the daily yard stand", () => {
    const s = { ...puzzled, endless: 12, basket: 1, streak: 4, streakKey: "2026-12-22" };
    expect(runs(s, TODAY).map((r) => r.line)).toEqual([
      "Not held today, 4 days running", "Best 12 waves", "Best 1 yard", "Not tried yet", "Not tried yet", "Not tried yet", "Not tried yet",
      "Not tried yet", "Not tried yet",
    ]);
    expect(runs(s, TODAY).map((r) => r.shut)).toEqual(["", "", "", "", "", "", "", "", ""]);
    expect(runs({ ...s, draft: { score: 9420, yards: 6 } }, TODAY)[5]).toMatchObject({ id: "draft", line: "Best 9,420", next: "Scratch flock: beat 9,420" });
    expect(runs({ ...s, rush: { time: 0, rounds: 2 } }, TODAY)[6]).toMatchObject({ id: "rush", line: `Best 2 of ${ROUNDS.length}`, next: "Win a boss rush", start: { level: RUSH_ID } });
    expect(runs({ ...s, rush: { time: 20094, rounds: 4 } }, TODAY)[6]).toMatchObject({ line: "Best 5:34.9", next: "Boss rush: beat 5:34.9" });
    expect(runs({ ...s, way: { steps: 5, score: 4100 } }, TODAY)[7]).toMatchObject({ id: "way", line: "Best 5 of 8", next: "Walk the winding road to its end", start: { level: WINDING_ID } });
    expect(runs({ ...s, way: { steps: 8, score: 9100 } }, TODAY)[7]).toMatchObject({ line: "Best 9,100", next: "The winding road: beat 9,100" });
    expect(runs({ ...s, week: { nights: 5, bales: 21 } }, TODAY)[8]).toMatchObject({ id: "week", line: "Best 5 nights", next: "Hold every night of the busy week", start: { level: WEEK_ID } });
    expect(runs({ ...s, week: { nights: 7, bales: 30 } }, TODAY)[8]).toMatchObject({ next: "The busy week: keep more than 30 bales" });
    // A day missed, and it starts again.
    expect(runs(s, "2026-12-25")[0].line).toBe("Not held today");
    expect(runs({ ...s, daily: { key: TODAY, best: 900, won: true }, streak: 5, streakKey: TODAY }, TODAY)[0].line).toBe("Held today, 5 days running");
    expect(runs(s, TODAY)[2].start.level).toBe(BASKET_ID);
  });
});

describe("what to do next", () => {
  const next = (s: Save) => nextGoal(s, TODAY).line;

  it("is the first night, then the next one along", () => {
    expect(next(save())).toBe("Hold Night 1");
    expect(next(save({ stars: each([1, 2, 3, 4], 1) }))).toBe("Hold Night 5");
    // Winter comes straight after the ten, then the harvest, the spring and the summer, and the four off the main road after that.
    expect(next(save({ stars: each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3) }))).toBe("Hold Night 11");
    expect(next(save({ stars: each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], 1) }))).toBe("Hold Night 16");
    expect(next(save({ stars: each(Array.from({ length: 20 }, (_, i) => i + 1), 1) }))).toBe("Hold Night 21");
    expect(next(save({ stars: each(Array.from({ length: 25 }, (_, i) => i + 1), 1) }))).toBe("Hold Night 26");
    expect(next(save({ stars: each(Array.from({ length: 30 }, (_, i) => i + 1), 1) }))).toBe("Hold Market day");
  });

  it("is a night not held before one held badly", () => {
    expect(next(save({ stars: { ...each(all, 3), 3: 1, 101: 0 } }))).toBe("Hold Market day");
    expect(next(save({ stars: { ...each(all, 3), 3: 1, 9: 2 } }))).toBe("Hold Night 3 with every bale");
  });

  it("goes on to the puzzles, the challenges and Hard", () => {
    expect(next(starred)).toBe("Crack the eggs: A dozen or so");
    expect(next({ ...starred, puzzles: EGG_YARDS.map((l) => l.id) })).toBe("The foxes' turn: First night out");
    expect(next({ ...puzzled, feats: { 1: true } })).toBe("Night 2: hold it with 16 chickens or fewer");
    const met = { ...puzzled, feats: each(all, true), hard: { 1: true, 2: true } };
    expect(nextGoal(met, TODAY)).toMatchObject({ line: "Hold Night 3 on Hard", start: { level: 3, hard: true } });
  });

  it("never runs out: today's yard, and then the longest night", () => {
    const done = { ...puzzled, ...again, feats: each(all, true), hard: each(all, true), endless: 20 };
    expect(nextGoal(done, TODAY)).toEqual({ line: "Hold today's daily yard", start: { level: DAILY_ID } });
    expect(next({ ...done, daily: { key: TODAY, best: 1, won: false } })).toBe("Hold today's daily yard");
    expect(nextGoal({ ...done, daily: { key: TODAY, best: 1, won: true } }, TODAY)).toEqual({ line: "Until sunrise: beat 20 waves", start: { level: 0 } });
  });

  it("only ever offers what can be started, however far along the save is", () => {
    let s = save();
    for (let i = 0; i < 250; i++) {
      const { start } = nextGoal(s, TODAY);
      const id = start.level!;
      if (id === DAILY_ID) return expect(i).toBeGreaterThan(30);
      const rows = goalRows(s).flatMap((r) => r.goals).filter((g) => g.start.level === id && !!g.start.hard === !!start.hard);
      expect(rows.some((g) => !g.shut && !g.done)).toBe(true);
      // Done, as well as it can be.
      if (id > YEAR_TWO) s = { ...s, year2: { ...s.year2, [wasNight(id)]: 3 } };
      else if (id > 200) s = { ...s, puzzles: [...s.puzzles, id] };
      else if (start.hard) s = { ...s, hard: { ...s.hard, [id]: true } };
      else s = { ...s, stars: { ...s.stars, [id]: Math.min(3, (s.stars[id] ?? 0) + 2) }, feats: s.stars[id] === 3 ? { ...s.feats, [id]: true } : s.feats };
    }
    throw new Error("it went round in circles");
  });
});

describe("the second year among them", () => {
  it("has a line of its own, with each night shut until its own of the first year has been held", () => {
    const s = save({ stars: { 1: 1, 4: 2 }, easy: { 1: true }, year2: { 1: 2 } });
    expect([row(s, "year2").have, row(s, "year2").want]).toEqual([2, 90]);
    expect(row(s, "year2").goals.slice(0, 4).map((g) => [g.id, g.shut])).toEqual([[601, ""], [602, "Hold Night 2 first"], [603, "Hold Night 3 first"], [604, ""]]);
    // None of its stars are counted with the first year's.
    expect(row(s, "stars").have).toBe(3);
  });

  it("is offered once the first is all held, and is the next thing after everything else in that", () => {
    const road = save({ stars: each(ROAD.map((l) => l.id), 1) });
    expect(nextGoal(road, TODAY).line).toBe("Hold Market day");
    expect(withinReach(road, TODAY)[1]).toMatchObject({ kind: "year2", line: "Hold night 1 of the second year", start: { level: 601 } });
    const left = { ...puzzled, feats: each(all, true), hard: each(all, true) };
    expect(nextGoal({ ...left, year2: { 1: 1 } }, TODAY)).toEqual({ line: "Hold night 1 of the second year with every bale", start: { level: 601, hard: false } });
    expect(allDone(left)).toBe("");
  });
});

describe("three within reach", () => {
  const three = (s: Save) => withinReach(s, TODAY).map((r) => r.line);
  const today = { key: TODAY, best: 900, won: true };
  /** Every run has been had a go at, and today's yard held. */
  const ran = { endless: 20, basket: 2, den: 2, long: { nights: 4, bales: 9 }, draft: { score: 900, yards: 3 }, rush: { time: 0, rounds: 2 }, way: { steps: 3, score: 700 },
    week: { nights: 3, bales: 9 }, daily: today };
  const alone = { ...puzzled, ...again, feats: each(all, true), hard: each(all, true), handicaps: Object.fromEntries(STARRED.map((l) => [l.id, handicapMost(l)])) };
  /** From the first night to the last of everything, one night at a time and more behind it. */
  const saves = [save(), ...all.map((_, i) => save({
    stars: Object.fromEntries(all.slice(0, i + 1).map((id, k) => [id, k % 4 ? 3 : 1 + (k % 3)])), feats: each(all.slice(0, i >> 1), true), hard: each(all.slice(0, i >> 2), true),
    ...(i % 3 ? {} : ran),
  })), starred, puzzled, { ...puzzled, ...ran }, alone, { ...alone, ...ran }];

  it("are easy ones for somebody new, who has nothing in hand yet", () => {
    expect(three(save())).toEqual(["Hold Night 1", "Hold today's daily yard", "Crack the eggs: A dozen or so"]);
  });

  it("are the next night, one that is a star short and a challenge, half way along", () => {
    const s = save({ stars: { 1: 3, 2: 2, 3: 1, 4: 2, 5: 3 } });
    expect(withinReach(s, TODAY)).toMatchObject([
      { kind: "night", line: "Hold Night 6", stands: "Down by the pond, not held yet", start: { level: 6 } },
      { kind: "stars", line: "Hold Night 2 with every bale", stands: "2 of 3 stars", stars: 2, start: { level: 2, hard: false } },
      { kind: "feats", line: "Night 1: lose no chickens", stands: "Challenge not met yet", start: { level: 1, hard: false } },
    ]);
  });

  it("have something not tried yet where there is no star to be had, and nothing too hard for it", () => {
    const s = save({ stars: each([1, 2, 3], 3), daily: today });
    expect(three(s)).toEqual(["Hold Night 4", "Night 1: lose no chickens", "Try The bottomless basket"]);
    expect(three({ ...s, basket: 1 })[2]).toBe("Hold Night 2 on Hard");
  });

  it("go on to Hard, handicaps and the runs when all but done", () => {
    const s = { ...puzzled, ...again, ...ran, feats: each(all, true), hard: { ...each(all, true), 7: false }, handicaps: { 3: 1, 4: 9 } };
    expect(withinReach(s, TODAY)).toMatchObject([
      { kind: "hard", line: "Hold Night 7 on Hard", stands: "No gold medal yet", start: { level: 7, hard: true } },
      { kind: "handicaps", line: "Hold Night 4 with handicaps on", start: { level: 4 } },
      { kind: "run", line: "Beat today's score in the daily yard" },
    ]);
  });

  it("are runs to do better at once everything is done, and that is said", () => {
    const s = { ...alone, ...ran };
    expect(withinReach(s, TODAY).map((r) => r.run)).toEqual(["endless", "daily", "draft"]);
    expect([save(), starred, s, { ...s, together: each([...ROAD, ...PAIR_SPECIALS, ...DUO_NIGHTS].map((l) => l.id), 1) }].map(allDone)).toEqual(["", "", "alone", "all"]);
    // Ten nights is as long as the long night gets.
    expect(withinReach({ ...s, long: { nights: LEVELS.length, bales: 40 } }, TODAY).some((r) => r.run === "long")).toBe(false);
  });

  it("are always three, unlike each other, and none of them shut or done", () => {
    for (const s of saves) {
      const picks = withinReach(s, TODAY);
      expect(picks).toHaveLength(3);
      expect(new Set(picks.map((r) => r.start.level)).size).toBe(3);
      const sorts = picks.filter((r) => r.kind !== "run").map((r) => r.kind);
      expect(new Set(sorts).size).toBe(sorts.length);
      for (const r of picks) {
        expect(r.start.level).not.toBe(null);
        expect(r.stands).not.toMatch(/undefined|NaN/);
        const goal = goalRows(s).flatMap((x) => x.goals).find((g) => g.line === r.line);
        const run = runs(s, TODAY).find((x) => x.next === r.line);
        if (goal) expect([goal.done, goal.shut]).toEqual([false, ""]);
        else if (run) expect(run.shut).toBe("");
        else expect(r.kind).toBe("showdown");
      }
    }
  });

  it("begin with what the title offers", () => {
    for (const s of saves) {
      const [{ line, start }] = withinReach(s, TODAY);
      expect({ line, start }).toEqual(nextGoal(s, TODAY));
    }
  });
});
