import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENDLESS, FLOCK_ORDER, HZ, WEATHER, botStep, isSpell, levelById, newGame, pickLoadout, sandboxLevel, step, weathered, type Game, type Level, type WeatherId } from "../../game";
import { groundNotes } from "../battle/words";
import { readSetup } from "../sandbox/setup";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

// A night with weather, kept in the middle of a spell, and those kept from before there was any.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
const cards = (l: Level) => pickLoadout(FLOCK_ORDER, l);

function play(g: Game, ticks: number, until?: (g: Game) => boolean) {
  for (let i = 0; i < ticks && g.status === "playing" && !until?.(g); i++) {
    botStep(g, cards(g.level));
    step(g);
  }
}
const keep = (g: Game) => {
  keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: cards(g.level), met: [] });
  return nightText()!;
};
const changed = (text: string, how: (o: { weather?: unknown; g: Record<string, unknown> }) => void) => {
  const o = JSON.parse(text);
  how(o);
  return readNight(JSON.stringify(o));
};
function blowing(id: number, w: WeatherId) {
  const g = newGame(weathered(levelById(id), w), 7919);
  play(g, 600 * HZ, (g) => isSpell(g) && g.weather!.t > 9 * HZ);
  expect(isSpell(g)).toBe(true);
  return g;
}

describe("a night with weather that has been kept", () => {
  it("goes on in the middle of the spell, and comes out the same", () => {
    for (const [id, w] of [[12, "wind"], [9, "moon"], [20, "moon"], [ENDLESS.id, "wind"]] as const) {
      const g = blowing(id, w);
      const back = readNight(keep(g))!;
      expect(back.g.level.weather).toBe(w);
      expect(whole(back.g)).toBe(whole(g));
      play(g, 60 * HZ);
      play(back.g, 60 * HZ);
      expect(whole(back.g)).toBe(whole(g));
    }
  });

  it("has none if it was kept without, as all of them were before there was any", () => {
    const g = newGame(levelById(12), 7919);
    play(g, 90 * HZ);
    const text = keep(g);
    expect(text).not.toContain("weather");
    const back = readNight(text)!;
    expect(back.g.level.weather).toBeUndefined();
    expect(whole(back.g)).toBe(whole(g));
  });

  it("is dropped if its weather is not as it should be", () => {
    const text = keep(blowing(12, "wind"));
    expect(changed(text, () => {})).not.toBeNull();
    for (const [k, v] of [["seed", 0.5], ["t", -1], ["t", 99999], ["way", 0], ["way", 3], ["wave", 99], ["wave", null], ["after", "soon"], ["n", -1]] as const) {
      expect(changed(text, ({ g }) => ((g.weather as Record<string, unknown>)[k] = v)), `${k} ${v}`).toBeNull();
    }
    expect(changed(text, ({ g }) => delete g.weather)).toBeNull();
    // One without the other, and a kind the night does not take.
    for (const w of ["moon", "hail", 4, undefined]) expect(changed(text, (o) => (o.weather = w)), String(w)).toBeNull();
  });
});

describe("what is said of the weather", () => {
  it("is on the sheet when there is some, and only then", () => {
    expect(groundNotes(weathered(levelById(12), "wind"))).toContain(WEATHER.wind.line);
    expect(groundNotes(weathered(levelById(9), "moon"))).toContain(WEATHER.moon.line);
    for (const id of [9, 12]) for (const { line } of Object.values(WEATHER)) expect(groundNotes(levelById(id))).not.toContain(line);
  });

  it("is kept with the sandbox, if it was picked there", () => {
    expect(readSetup(JSON.stringify({ from: 12, weather: "wind" })).weather).toBe("wind");
    expect(readSetup(JSON.stringify({ from: 12, weather: "hail" })).weather).toBeUndefined();
    expect(readSetup("{}").weather).toBeUndefined();
    expect(newGame(sandboxLevel(levelById(12)), 1).weather).toBeUndefined();
  });
});
