import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BASKET_ID, DAILY_ID, DEN_ID, DRAFT_ID, FLOCK_ORDER, HZ, LONG_ID, RUSH_ID, SHOWDOWN_ID, STAND_YARDS, WINDING_ID, atFlag, botStep, levelById, newGame,
  pickLoadout, step, tonight, type Game, type Level, type Tonight,
} from "../../game";
import { outcomeOf } from "../battle/outcome";
import { againLine, heldLine } from "../battle/words";
import { flagsFor, type Flags } from "./again";
import { forgetNight, keepNight, nightText, readNight, yardFor, type Going } from "./resume";
import { afterNight, inBarn, medalsOf, readSave, type Save } from "./save";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const cards = (g: Game) => pickLoadout(FLOCK_ORDER, g.level);
const goingOf = (g: Game): Going => ({ g, hard: !!g.level.hard, handicaps: g.level.handicaps, loadout: cards(g), met: ["fox"] });

/** One tick as the loop has it, with the stand-in player at the cards. */
function tick(g: Game, flags: Flags, hand: ReturnType<typeof cards>) {
  botStep(g, hand);
  step(g);
  flags.remember(g, () => goingOf(g));
}
function play(g: Game, flags: Flags, until: (g: Game) => boolean = () => false) {
  const hand = cards(g);
  for (let i = 0; i < 900 * HZ && g.status === "playing" && !until(g); i++) tick(g, flags, hand);
  return g;
}
/** The eggs are gone, whatever was in the way. */
function lose(g: Game) {
  g.status = "lost";
  g.lostRow = 2;
  g.lostTo = "fox";
  return g;
}
const yardOf = (id: number) => ({ level: id, go: 1 });
function begin(id: number, how: Partial<Tonight> = {}, seed = 4242) {
  const level = tonight(levelById(id), { diff: "normal", ...how });
  const flags = flagsFor(yardOf(id), level)!;
  flags.forget();
  return { level, flags, g: newGame(level, seed) };
}
/** Half a minute into wave `n`. */
const into = (n: number) => (g: Game) => g.wave === n && g.waveClock > 20 * HZ;

describe("the yard at a flag", () => {
  const kinds: [number, Partial<Tonight>][] = [
    [10, {}], [14, { diff: "hard" }], [8, { diff: "easy" }], [9, { rival: { plan: "sack", row: 1 } }], [12, { weather: "wind" }], [101, {}], [105, {}], [106, {}], [108, {}], [110, {}], [113, {}],
  ];
  for (const [id, how] of kinds) it(`is just as it was, and goes on just as it did: ${levelById(id).name}`, () => {
    const { g, flags, level } = begin(id, how);
    const at: Record<number, string> = {};
    // To a little way past the first flag there is anything to go back to at.
    play(g, flags, (g) => {
      const wave = atFlag(g);
      if (wave) at[wave] ??= whole(g);
      return !!at[g.wave] && g.waveClock > 20 * HZ;
    });
    const now = whole(g);
    const ticks = g.tick;
    const [back] = flags.offers(lose(g));
    const wave = back.g.again!;
    expect(whole({ ...back.g, again: undefined })).toBe(at[wave]);
    expect(back.hard).toBe(!!level.hard);
    const hand = cards(back.g);
    while (back.g.tick < ticks) tick(back.g, flags, hand);
    expect(whole({ ...back.g, again: undefined })).toBe(now);
    expect(back.g.again).toBe(wave);
  });

  it("is the last there was, or the one before if the night was as good as lost by then", () => {
    const { g, flags } = begin(10);
    play(g, flags, (g) => atFlag(g) === 4);
    for (let i = 0; i < 5 * HZ; i++) step(g);
    // Only just got to the first, and there is nothing before that but the start.
    expect(flags.offers(lose({ ...g }))).toEqual([]);
    play(g, flags, into(4));
    expect(flags.offers(lose({ ...g })).map((n) => n.g.again)).toEqual([4]);
    play(g, flags, (g) => atFlag(g) === 8);
    expect(flags.offers(lose({ ...g })).map((n) => n.g.again)).toEqual([4]);
    play(g, flags, into(8));
    expect(flags.offers(lose({ ...g })).map((n) => n.g.again)).toEqual([8]);
  });

  it("can be gone back to again, and the second time the one before it as well", () => {
    const { g, flags } = begin(10);
    play(g, flags, into(8));
    let [back] = flags.offers(lose(g));
    play(back.g, flags, into(8));
    const both = flags.offers(lose(back.g));
    expect(both.map((n) => n.g.again)).toEqual([8, 4]);
    expect(both.map((n) => n.g.wave)).toEqual([7, 3]);
    // From further back, the later flag is as it is this time and not as it was.
    [, back] = both;
    back.g.corn += 333;
    play(back.g, flags, into(8));
    const [later] = flags.offers(lose(back.g));
    expect(later.g.again).toBe(8);
    expect(whole(later.g)).not.toBe(whole(both[0].g));
  });

  it("is gone once the night is begun again, and is never another night's", () => {
    const { g, flags, level } = begin(10);
    play(g, flags, into(4));
    lose(g);
    expect(flagsFor({ level: 10, go: 2 }, level)!.offers(g)).toEqual([]);
    expect(flags.offers(g)).toHaveLength(1);
    // Leaving the yard and coming back to it makes another of these for the same night.
    expect(flagsFor(yardOf(10), level)!.offers(g)).toHaveLength(1);
    flags.forget();
    expect(flags.offers(g)).toEqual([]);
  });

  it("is not remembered where there is anything to compare, or more than the one night to lose", () => {
    const stands = STAND_YARDS.map((l) => l.id);
    for (const level of [0, DAILY_ID, DRAFT_ID, WINDING_ID, RUSH_ID, SHOWDOWN_ID, LONG_ID, BASKET_ID, DEN_ID, 204, 304, ...stands]) {
      const yard = { level, go: 1 };
      expect(flagsFor(yard, yardFor(yard)), String(level)).toBeUndefined();
    }
  });
});

describe("a night that has been gone back to, left part way", () => {
  it("is kept as that, and plays on to the end", () => {
    const { g, flags } = begin(10);
    play(g, flags, into(4));
    const [back] = flags.offers(lose(g));
    play(back.g, flags, into(5));
    keepNight(yardOf(10), goingOf(back.g));
    const kept = readNight(nightText()!)!;
    expect(kept.g.again).toBe(4);
    expect(whole(kept.g)).toBe(whole(back.g));
    play(kept.g, flags);
    expect(kept.g.status).not.toBe("playing");
    expect(kept.g.again).toBe(4);
  });

  it("is dropped if that makes no sense, and is as it was without it", () => {
    const { g, flags } = begin(10);
    play(g, flags, into(4));
    keepNight(yardOf(10), goingOf(g));
    const spoilt = (again: unknown, id = 10) => {
      const o = JSON.parse(nightText()!);
      o.yard.level = id;
      o.g.again = again;
      return readNight(JSON.stringify(o));
    };
    expect(spoilt(undefined)!.g.again).toBeUndefined();
    expect(spoilt(4)!.g.again).toBe(4);
    for (const bad of [null, "4", 0, 1, 2.5, -4, 99, true, {}]) expect(spoilt(bad), String(bad)).toBeNull();
  });
});

// ---- What it is worth ----

const none = (): Save => readSave({ barn: { corn: 0, gift: 0, farm: {} } });
const result = (g: Game) => outcomeOf(g, { hard: !!g.level.hard, loadout: cards(g), met: ["fox"], fillsBarn: true });
/** What another visit makes of it. */
const reread = (save: Save) => readSave(JSON.parse(JSON.stringify(save)));
/** What the save is after a night that ended as each of `how` in turn, every one but the first of them after going back. */
function after(level: Level, how: ("lost" | "won")[], save = none(), more: Partial<Game> = {}): Save {
  how.forEach((status, i) => {
    const g = newGame(level, 9);
    Object.assign(g, more, { status, wave: g.plan.length, corn: 300, lostRow: 2, lostTo: "fox" }, i && { again: 4 });
    g.tally.calls = { goldie: 3, henrietta: 4 };
    save = afterNight(save, level, result(g), 0, 5);
  });
  return save;
}

describe("a night held from a flag", () => {
  const level = levelById(12);

  it("is held, for one star and no challenge", () => {
    const save = after(level, ["lost", "won"]);
    expect(save).toMatchObject({ stars: { 12: 1 }, feats: {}, hard: {}, easy: {}, handicaps: {} });
    expect(medalsOf(save, 12)).toEqual({ easy: false, normal: true, hard: false });
    // The rest are still there to be had from the start, and are not taken away again by another like it.
    const whole = after(level, ["won"], save);
    expect(whole.stars[12]).toBe(3);
    expect(after(level, ["lost", "won"], whole).stars[12]).toBe(3);
    expect(reread(save)).toMatchObject({ stars: { 12: 1 }, owed: {}, feats: {} });
  });

  it("wins no gold on Hard, and no points for handicaps", () => {
    const hard = after(tonight(level, { diff: "hard" }), ["lost", "won"]);
    expect(hard).toMatchObject({ stars: { 12: 1 }, hard: {}, owed: {} });
    expect(medalsOf(reread(hard), 12)).toEqual({ easy: false, normal: true, hard: false });
    expect(after(tonight(level, { diff: "hard" }), ["won"]).hard).toEqual({ 12: true });
    const handicapped = tonight(level, { diff: "normal", handicaps: ["lean", "swift"] });
    expect(after(handicapped, ["won"]).handicaps[12]).toBeGreaterThan(0);
    expect(after(handicapped, ["lost", "won"]).handicaps).toEqual({});
  });

  it("is the same on Easy as it would have been", () => {
    const easy = tonight(level, { diff: "easy" });
    expect({ ...after(easy, ["lost", "won"]), rival: null }).toEqual({ ...after(easy, ["won"]), rival: null });
  });

  it("puts corn in the barn, and a night in what the flock remembers, once and only for being held", () => {
    const lost = after(level, ["lost", "lost", "lost", "lost"]);
    expect(inBarn(lost)).toBe(0);
    expect(lost.memory).toEqual({});
    expect(lost.stars).toEqual({});
    const held = after(level, ["lost", "lost", "lost", "won"]);
    const once = after(level, ["won"]);
    expect(inBarn(held)).toBe(inBarn(once));
    expect(held.memory).toEqual(once.memory);
    expect(held.memory.goldie!.nights).toBe(1);
    expect(held.nest).toEqual(once.nest);
  });

  it("counts Slink as beaten no more than once, however often he is", () => {
    const visited = tonight(levelById(9), { diff: "normal", rival: { plan: "bucket", row: 1 } });
    const beaten = { rival: "beaten" as const };
    const once = after(visited, ["lost"], none(), beaten).rival!;
    expect(once.beaten).toBe(1);
    expect(after(visited, ["lost", "lost", "lost", "won"], none(), beaten).rival).toEqual(once);
  });

  it("says so", () => {
    const g = Object.assign(newGame(tonight(level, { diff: "hard" }), 1), { again: 12, wave: 11, waveClock: 16 * HZ, status: "won" as const });
    const told = { level: g.level, hard: true, kept: 0 };
    expect(heldLine(told, result(g), { best: 0 }, true)).toBe("Held from wave 12, so it counts as Normal and is worth one star at most. Hold it from the start for the gold medal.");
    expect(heldLine({ ...told, level, hard: false }, result(g), { best: 0 }, true)).toBe("Held from wave 12, so it is worth one star at most. Hold it from the start for the rest.");
    expect(againLine(g, false, true)).toBe("The yard is as it was, with 10 seconds in hand. A win from here is worth one star at most.");
    expect(againLine(g, true, false)).toBe("Gone back to wave 12. A win is worth one star at most, and no gold medal.");
  });
});
