import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HZ, isDucked, isHopping, levelById, makeRaider, newGame, place, step, type Game, type RaiderId } from "../../game";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night kept with a toad in the air, an otter under water, and Stilts with her neck drawn back.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const add = (g: Game, kind: RaiderId, row: number, x: number, over = {}) => g.raiders[g.raiders.push(Object.assign(makeRaider(g, kind, row, x), over)) - 1];
const on = (g: Game, ticks: number, until: () => boolean = () => false) => {
  for (let i = 0; i < ticks && !until(); i++) step(g);
};
const keep = (g: Game) => keepNight({ level: 6, go: 1 }, { g, hard: false, loadout: ["goldie", "henrietta"], met: ["otter", "toad", "stilts"] });

/** A yard with a pond in it, and all three in the middle of what they do. */
function busy() {
  const level = levelById(6);
  const g = newGame({ ...level, terrain: { ...level.terrain, pond: [4] } }, 3);
  g.corn = 2000;
  expect(place(g, "henrietta", 0, 4)).toBe(true);
  expect(place(g, "goldie", 2, 5)).toBe(true);
  const [t, s, o] = [add(g, "toad", 2, 6.2, { shift: 0 }), add(g, "stilts", 0, 7, { roar: 5 }), add(g, "otter", 4, 8)];
  on(g, 5 * HZ, () => isHopping(t));
  expect([isHopping(t), t.leapt, s.windup > 0, isDucked(o)]).toEqual([true, true, true, true]);
  return g;
}

it("goes on just as it was, in the air, under water and about to stab", () => {
  const g = busy();
  keep(g);
  const back = readNight(nightText()!)!;
  expect(back.met).toEqual(["otter", "toad", "stilts"]);
  // The level is looked up again, so the pond is put back by hand.
  back.g.level = g.level;
  expect(whole(back.g)).toBe(whole(g));
  for (const o of [g, back.g]) on(o, 12 * HZ);
  expect(whole(back.g)).toBe(whole(g));
});

it("does not come back with Stilts up to something she could not be", () => {
  keep(busy());
  const read = (change: (r: any) => void) => {
    const n = JSON.parse(nightText()!);
    change(n.g.raiders);
    return readNight(JSON.stringify(n));
  };
  expect(read(() => {})).not.toBeNull();
  const wrong: Record<string, (r: any) => unknown> = {
    "nothing on her mind": (r) => delete r[1].wade,
    "a dance": (r) => (r[1].wade.does = "dance"),
    "a square off the yard": (r) => (r[1].wade.col = 12),
    "a lane there is not": (r) => (r[1].wade.row = 9),
    "wings that never come": (r) => (r[1].wade.wings = -4),
    "a crowd between her legs": (r) => (r[1].wade.over = [1, 2, 3]),
    "a list that is not one": (r) => (r[1].wade.over = "ab"),
    "a toad with a plan": (r) => (r[0].wade = r[1].wade),
    "a toad that half leapt": (r) => (r[0].leapt = 1),
    "an otter that leapt": (r) => (r[2].leapt = true),
  };
  for (const [what, spoil] of Object.entries(wrong)) expect(read(spoil), what).toBeNull();
});
