import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HZ, act, charging, levelById, makeRaider, newGame, place, step, type Game, type RaiderId } from "../../game";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night kept with a raccoon half way off the grass, or with Tusker half way through a charge.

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
const keep = (g: Game) => keepNight({ level: 5, go: 1 }, { g, hard: false, loadout: ["goldie", "henrietta"], met: ["raccoon", "tusker"] });

/** A yard with one raccoon carrying a chicken, one a tool, and Tusker at a run. */
function busy() {
  const g = newGame(levelById(5), 3);
  g.corn = 2000;
  expect(place(g, "henrietta", 0, 4)).toBe(true);
  expect(act(g, { k: "tool", tool: "scarecrow", row: 4, col: 4 })).toBe(true);
  const [a, b, t] = [add(g, "raccoon", 0, 5), add(g, "raccoon", 4, 5), add(g, "tusker", 2, 8.4, { roar: 1 })];
  on(g, 10 * HZ, () => charging(t));
  expect([a.haul?.bird?.kind, b.haul?.tool?.kind, charging(t)]).toEqual(["henrietta", "scarecrow", true]);
  return g;
}

it("goes on just as it was, with everything still in their arms", () => {
  const g = busy();
  keep(g);
  const back = readNight(nightText()!)!;
  expect(whole(back.g)).toBe(whole(g));
  expect(back.met).toEqual(["raccoon", "tusker"]);
  for (const o of [g, back.g]) {
    on(o, 2 * HZ);
    for (const r of o.raiders) if (r.haul) r.hp = 0;
    on(o, 10 * HZ);
  }
  expect(whole(back.g)).toBe(whole(g));
  expect([g.birds.length, g.kit!.out.length]).toEqual([1, 1]);
});

it("does not come back with something in a raccoon's arms that could not be there", () => {
  keep(busy());
  const read = (change: (n: any) => void) => {
    const n = JSON.parse(nightText()!);
    change(n.g.raiders);
    return readNight(JSON.stringify(n));
  };
  expect(read(() => {})).not.toBeNull();
  const wrong: Record<string, (r: any) => unknown> = {
    nothing: (r) => (r[0].haul = {}),
    "not a thing": (r) => (r[0].haul = null),
    "a bird nobody has heard of": (r) => (r[0].haul.bird.kind = "emu"),
    "half a bird": (r) => delete r[0].haul.bird.maxHp,
    "a tool there is not": (r) => (r[1].haul.tool.kind = "ladder"),
    "a tool that points nowhere": (r) => (r[1].haul.tool.way = 3),
    both: (r) => (r[1].haul.bird = r[0].haul.bird),
    "in its arms on the way in": (r) => (r[0].fleeing = false),
  };
  for (const [what, spoil] of Object.entries(wrong)) expect(read(spoil), what).toBeNull();
});
