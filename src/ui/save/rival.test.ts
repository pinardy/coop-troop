import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, botStep, levelById, newGame, pickLoadout, rivalNight, rivalled, step, type Game, type RivalPlan, type RivalRecord } from "../../game";
import { forgetNight, keepNight, nightText, readNight } from "./resume";
import { afterNight, readSave } from "./save";
import { codeOf, readCode } from "./savecode";

// Slink in what is kept: a night with him in it, and what he knows, in the save and in a code.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const RECORD: RivalRecord = { birds: { goldie: 30, henrietta: 22, tom: 9 }, lanes: [20, 30, 40, 30, 12], beaten: 4, foiled: "bucket", came: true };

function play(g: Game, ticks: number, until?: (g: Game) => boolean) {
  const hand = pickLoadout(FLOCK_ORDER, g.level);
  for (let i = 0; i < ticks && g.status === "playing" && !until?.(g); i++) {
    botStep(g, hand);
    step(g);
  }
}
function facing(plan: RivalPlan) {
  const g = newGame(rivalled(levelById(9), { plan, row: 1 }), 7919);
  play(g, 600 * HZ, (g) => g.rival === "out");
  play(g, 3 * HZ);
  expect(g.rival).toBe("out");
  return g;
}
const keep = (g: Game) => {
  keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: pickLoadout(FLOCK_ORDER, g.level), met: [] });
  return nightText()!;
};
const changed = (text: string, how: (o: { rival?: unknown; g: Record<string, unknown> }) => void) => {
  const o = JSON.parse(text);
  how(o);
  return readNight(JSON.stringify(o));
};

describe("a kept night with Slink in it", () => {
  it("goes on with him where he was, and comes out the same", () => {
    for (const plan of ["bucket", "spade", "sack"] as const) {
      const g = facing(plan);
      const back = readNight(keep(g))!;
      expect(back.g.level.rival).toEqual({ plan, row: 1 });
      expect(whole(back.g)).toBe(whole(g));
      play(g, 40 * HZ);
      play(back.g, 40 * HZ);
      expect(whole(back.g)).toBe(whole(g));
    }
  });

  it("says nothing of him if he was not to come, as with those from before there was a Slink", () => {
    const g = newGame(levelById(9), 7919);
    play(g, 60 * HZ);
    const text = keep(g);
    expect(text).not.toContain("rival");
    expect(whole(readNight(text)!.g)).toBe(whole(g));
  });

  it("is dropped if he is not as he should be", () => {
    const text = keep(facing("mask"));
    expect(changed(text, () => {})).not.toBeNull();
    for (const goes of ["gone", 3, null, undefined]) expect(changed(text, (o) => (o.g.rival = goes)), String(goes)).toBeNull();
    // In the yard with nothing said of him, or with a plan nobody has heard of.
    for (const rival of [undefined, { plan: "ladder", row: 1 }, { plan: "mask", row: 9 }]) expect(changed(text, (o) => (o.rival = rival)), JSON.stringify(rival)).toBeNull();
    expect(changed(text, (o) => {
      delete o.rival;
      delete o.g.rival;
    })).toBeNull();
  });
});

describe("what Slink knows", () => {
  it("is kept with the save and in a code, and is not there at all until there is something", async () => {
    expect(readSave({}).rival).toBeNull();
    const save = readSave({ stars: { 1: 3 }, rival: RECORD });
    expect(save.rival).toEqual(RECORD);
    const code = await codeOf(save), none = await codeOf({ ...save, rival: null });
    expect(await readCode(code, readSave({}))).toMatchObject({ rival: RECORD });
    expect(await readCode(none, save)).toMatchObject({ rival: null });
    expect(code.length - none.length).toBeLessThan(45);
  });

  it("grows with each night played alone", () => {
    const g = newGame(rivalled(levelById(9), { plan: "mask", row: 1 }), 7919);
    play(g, 900 * HZ, (g) => g.rival === "beaten");
    expect(g.rival).toBe("beaten");
    const o = { won: true, stars: 3, wave: 9, corn: 0, bales: 5, score: 0, met: ["fox"], loadout: [], rival: rivalNight(g) } as unknown as Parameters<typeof afterNight>[2];
    const save = afterNight(readSave({}), levelById(9), o, 0, 5);
    expect(save.rival).toMatchObject({ beaten: 1, foiled: "mask", came: true });
    expect(Object.keys(save.rival!.birds).length).toBeGreaterThan(1);
    expect(afterNight(save, levelById(9), { ...o, rival: undefined }, 0, 5).rival).toEqual(save.rival);
  });
});
