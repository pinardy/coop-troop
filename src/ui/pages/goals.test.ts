import { describe, expect, it } from "vitest";
import { BASKET_ID, DAILY_ID, DEN_YARDS, EGG_YARDS, ROUNDS, RUSH_ID, WINDING_ID } from "../../game";
import { goalRows, nextGoal, runs } from "./goals";
import { STARRED, readSave, type Save } from "../save/save";

const TODAY = "2026-12-23";
const all = STARRED.map((l) => l.id);
const each = <T,>(ids: number[], v: T): Record<number, T> => Object.fromEntries(ids.map((id) => [id, v]));
const save = (s: Partial<Save> = {}): Save => ({ ...readSave({}), ...s });
const row = (s: Save, id: string) => goalRows(s).find((r) => r.id === id)!;
/** Every star, and nothing else. */
const starred = save({ stars: each(all, 3) });
const puzzled = { ...starred, puzzles: [...EGG_YARDS, ...DEN_YARDS].map((l) => l.id) };

describe("goals", () => {
  it("counts what is done of each kind", () => {
    const s = save({ stars: { 1: 3, 2: 2, 3: 1 }, feats: { 1: true }, hard: { 1: true }, together: { 1: 2 }, puzzles: [201] });
    expect(goalRows(s).map((r) => [r.id, r.have, r.want])).toEqual([
      ["stars", 6, 72], ["feats", 1, 24], ["hard", 1, 24], ["together", 1, 20], ["eggs", 1, 5], ["den", 0, 6], ["handicaps", 0, 258],
    ]);
  });

  it("shuts nothing, Hard included", () => {
    const s = save({ stars: { 1: 3, 2: 2 } });
    const shut = (id: string) => row(s, id).goals.map((g) => g.shut);
    for (const id of ["stars", "feats", "hard", "together", "eggs", "den"]) expect(shut(id).every((why) => why === "")).toBe(true);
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
      "Not tried yet",
    ]);
    expect(runs(s, TODAY).map((r) => r.shut)).toEqual(["", "", "", "", "", "", "", ""]);
    expect(runs({ ...s, draft: { score: 9420, yards: 6 } }, TODAY)[5]).toMatchObject({ id: "draft", line: "Best 9,420", next: "Scratch flock: beat 9,420" });
    expect(runs({ ...s, rush: { time: 0, rounds: 2 } }, TODAY)[6]).toMatchObject({ id: "rush", line: `Best 2 of ${ROUNDS.length}`, next: "Win a boss rush", start: { level: RUSH_ID } });
    expect(runs({ ...s, rush: { time: 20094, rounds: 4 } }, TODAY)[6]).toMatchObject({ line: "Best 5:34.9", next: "Boss rush: beat 5:34.9" });
    expect(runs({ ...s, way: { steps: 5, score: 4100 } }, TODAY)[7]).toMatchObject({ id: "way", line: "Best 5 of 8", next: "Walk the winding road to its end", start: { level: WINDING_ID } });
    expect(runs({ ...s, way: { steps: 8, score: 9100 } }, TODAY)[7]).toMatchObject({ line: "Best 9,100", next: "The winding road: beat 9,100" });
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
    // Winter comes straight after the ten, then the harvest, and the four off the main road after that.
    expect(next(save({ stars: each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3) }))).toBe("Hold Night 11");
    expect(next(save({ stars: each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], 1) }))).toBe("Hold Night 16");
    expect(next(save({ stars: each(Array.from({ length: 20 }, (_, i) => i + 1), 1) }))).toBe("Hold Market day");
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
    const done = { ...puzzled, feats: each(all, true), hard: each(all, true), endless: 20 };
    expect(nextGoal(done, TODAY)).toEqual({ line: "Hold today's daily yard", start: { level: DAILY_ID } });
    expect(next({ ...done, daily: { key: TODAY, best: 1, won: false } })).toBe("Hold today's daily yard");
    expect(nextGoal({ ...done, daily: { key: TODAY, best: 1, won: true } }, TODAY)).toEqual({ line: "Until sunrise: beat 20 waves", start: { level: 0 } });
  });

  it("only ever offers what can be started, however far along the save is", () => {
    let s = save();
    for (let i = 0; i < 120; i++) {
      const { start } = nextGoal(s, TODAY);
      const id = start.level!;
      if (id === DAILY_ID) return expect(i).toBeGreaterThan(30);
      const rows = goalRows(s).flatMap((r) => r.goals).filter((g) => g.start.level === id && !!g.start.hard === !!start.hard);
      expect(rows.some((g) => !g.shut && !g.done)).toBe(true);
      // Done, as well as it can be.
      if (id > 200) s = { ...s, puzzles: [...s.puzzles, id] };
      else if (start.hard) s = { ...s, hard: { ...s.hard, [id]: true } };
      else s = { ...s, stars: { ...s.stars, [id]: Math.min(3, (s.stars[id] ?? 0) + 2) }, feats: s.stars[id] === 3 ? { ...s.feats, [id]: true } : s.feats };
    }
    throw new Error("it went round in circles");
  });
});
