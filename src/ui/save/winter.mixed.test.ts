import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  FLOCK_ORDER, HZ, ROAD, ROWS, RUSH, TOOL_ORDER, WHOLE_FARM, WINTER, act, atDifficulty, botStep, farmed, isIce, levelById, newGame, pairLevel, place, spawn, step, takesFarm, takesTools,
  type FlockId, type Game, type Level, type RaiderId,
} from "../../game";
import { readSave, flockOf } from "./save";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// The snow, those who come in it, the four who joined for it, the tools and the farm, all in one yard together.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const CARDS: FlockId[] = ["goldie", "rusty", "pip", "ember", "flo", "maggie", "dolly"];
const HELPERS: FlockId[] = ["ember", "flo", "maggie", "dolly"];
const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);

/** The stand-in player, with the four and two kinds of tool put in wherever they will go. */
function play(g: Game, ticks: number) {
  for (let i = 0; i < ticks && g.status === "playing"; i++) {
    botStep(g, CARDS, { promote: true, powers: true, popcorn: true });
    if (g.tick % 240 === 0) {
      const n = g.tick / 240;
      const row = (n * 2) % ROWS;
      if (n % 3 === 0) act(g, { k: "tool", tool: n % 2 ? "fence" : "sprinkler", row, col: 4 + (n % 2) }, 0);
      else place(g, HELPERS[n % 4], row, 2 + (n % 3));
      for (const b of g.birds) if (HELPERS.includes(b.kind)) act(g, { k: "power", row: b.row, col: b.col }, 0);
    }
    step(g);
  }
}

/** Nobody shares a square, nobody is off the grass, and every number is a number. */
function sound(g: Game) {
  const at = [...g.birds, ...(g.kit?.out ?? [])].map((o) => `${o.row}/${o.col}`);
  expect(new Set(at).size).toBe(at.length);
  for (const b of g.birds) expect([b.hp, b.cd, b.power, b.balm, b.pull, b.tin].every(Number.isFinite)).toBe(true);
  for (const r of g.raiders) expect([r.hp, r.x].every(Number.isFinite) && r.row >= 0 && r.row < ROWS && Number.isInteger(r.row), r.kind).toBe(true);
  for (const [row, col] of g.mud) expect(isIce(g, row, col)).toBe(false);
}

for (const { id } of WINTER) it(`night ${id} goes on as it was after the page is closed, with the farm, tools and everybody in it`, () => {
  const level = farmed(levelById(id), WHOLE_FARM);
  expect([level.farm, takesTools(level)]).toEqual([WHOLE_FARM, true]);
  const g = newGame(level, 5 * 7919, { upgrades: FLOCK_ORDER, both: FLOCK_ORDER });
  g.corn += 3000;
  // All four from the start, whatever the stand-in goes on to do.
  HELPERS.forEach((k, row) => expect(place(g, k, row, 2), k).toBe(true));
  play(g, 170 * HZ);
  expect(g.status).toBe("playing");
  expect(g.tally.used).toEqual(expect.arrayContaining(HELPERS));
  expect(g.kit!.used.fence + g.kit!.used.sprinkler).toBeGreaterThan(1);
  sound(g);
  keepNight({ level: id, go: 1 }, { g, hard: false, loadout: CARDS, tools: ["fence", "sprinkler"], met: [] });
  const back = readNight(nightText()!)!;
  expect(whole(back.g)).toBe(whole(g));
  expect([back.loadout, back.tools]).toEqual([CARDS, ["fence", "sprinkler"]]);
  play(g, 60 * HZ);
  play(back.g, 60 * HZ);
  expect(whole(back.g)).toBe(whole(g));
  sound(g);
});

it("holds together with every raider there is coming at once over ice, into fences and to Dolly", () => {
  const level: Level = { ...levelById(14), startCorn: 6000, lull: 9999 };
  const g = newGame(level, 3, { upgrades: FLOCK_ORDER });
  const kinds: RaiderId[] = [
    "fox", "bucket", "weasel", "magpie", "hawk", "badger", "mole", "wolf", "coat", "hedgehog", "newt", "stoat", "sledge", "reynard", "bruin", "boreas",
    "raccoon", "tusker", "otter", "toad", "stilts", "lizard", "goat", "percival",
  ];
  for (let i = 0; i < 150 * HZ && g.status === "playing"; i++) {
    if (i % 90 === 0) spawn(g, kinds[(i / 90) % kinds.length], (i / 90) % ROWS);
    g.bales.forEach((b) => (b.state = "ready"));
    g.corn = 6000;
    play(g, 1);
    if (i % 30 === 0) sound(g);
  }
  expect(g.tick).toBeGreaterThan(60 * HZ);
  expect(g.tally.downed).toBeGreaterThan(20);
});

it("keeps the farm and the tools to the nights they are for", () => {
  const no = [levelById(-1), RUSH, pairLevel(RUSH)];
  expect(no.map((l) => [takesFarm(l), takesTools(l)])).toEqual(no.map(() => [false, false]));
  // Tools can be had on Hard, where a medal says how it was held. What has been built cannot.
  expect(ROAD.map((l) => [takesFarm(atDifficulty(l, "hard")), takesTools(atDifficulty(l, "hard"))])).toEqual(ROAD.map(() => [false, true]));
  // Two share tools, and leave what either has built at home.
  expect(ROAD.map(pairLevel).map((l) => [takesFarm(l), takesTools(l)])).toEqual(ROAD.map(() => [false, true]));
  const g = newGame(pairLevel(RUSH), 1);
  expect(TOOL_ORDER.map((tool) => act(g, { k: "tool", tool, row: 0, col: 3 }, 0))).toEqual([false, false, false]);
});

it("brings the four in turn, the first at once for whoever has held the ten", () => {
  const upTo = (n: number) => flockOf(readSave({ stars: Object.fromEntries(ROAD.filter((l) => l.id <= n).map((l) => [l.id, 1])) })).filter((k) => HELPERS.includes(k));
  expect([9, 10, 11, 12, 13].map(upTo)).toEqual([[], ["ember"], ["ember", "flo"], ["ember", "flo", "maggie"], HELPERS]);
});
