import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, ROAD, SUMMER, SUN_MOST, botStep, isHot, levelById, newGame, pickLoadout, step, type Game, type Level } from "../../game";
import { forgetNight, keepNight, nightText, nightWords, readNight } from "./resume";
import { flockOf, reach, readSave, springWaits, summerWaits } from "./save";

// A summer night kept with somebody wilting on it, and what the title goes by when the spring is over.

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
const changed = (text: string, how: (g: Record<string, unknown>) => void) => {
  const o = JSON.parse(text);
  how(o.g);
  return readNight(JSON.stringify(o));
};
/** A night with somebody wilting, and a raider with a glass. */
function hot() {
  const g = newGame(levelById(28), 7919);
  play(g, 400 * HZ, (y) => y.birds.some((b) => isHot(y, b)) && y.raiders.some((r) => r.sip));
  expect([g.birds.some((b) => isHot(g, b)), g.raiders.some((r) => r.sip)]).toEqual([true, true]);
  return g;
}

describe("a summer night that has been kept", () => {
  it("goes on with the shade where it was, and as much sun in everybody", () => {
    const g = hot();
    const back = readNight(keep(g))!;
    expect(whole(back.g)).toBe(whole(g));
    expect(nightWords(back)).toContain("Night 28");
    play(g, 60 * HZ);
    play(back.g, 60 * HZ);
    expect(whole(back.g)).toBe(whole(g));
  });

  it("is dropped if any of it is not as it should be", () => {
    const text = keep(hot());
    expect(changed(text, () => {})).not.toBeNull();
    type Part = Record<string, unknown>;
    const wrong: ((g: Part) => void)[] = [
      (g) => (g.heat = { shade: "all of it" }), (g) => (g.heat = { shade: -1 }), (g) => (g.heat = { shade: 40 }), (g) => (g.heat = 3), (g) => ((g.birds as Part[])[0].sun = SUN_MOST + 1),
      (g) => ((g.birds as Part[])[0].sun = 0.5), (g) => ((g.birds as Part[])[0].sun = "hot"), (g) => ((g.raiders as Part[])[0].sip = -2),
    ];
    for (const spoil of wrong) expect(changed(text, spoil), String(spoil)).toBeNull();
    // Nor has any other night a sun.
    expect(changed(keep(newGame(levelById(8), 3)), (g) => (g.heat = { shade: 3 }))).toBeNull();
  });

  it("is given the shade it starts with if it was kept without any, and any other night is left as it was", () => {
    const g = newGame(levelById(26), 5);
    expect(changed(keep(g), (o) => delete o.heat)!.g.heat).toEqual(g.heat);
    for (const id of [3, 12, 18, 22, 29]) {
      const old = newGame(levelById(id), 5);
      play(old, 40 * HZ);
      const back = readNight(keep(old))!;
      expect([back.g.heat, whole(back.g)], String(id)).toEqual([undefined, whole(old)]);
    }
  });
});

describe("after the spring", () => {
  const upTo = (n: number) => readSave({ stars: Object.fromEntries(ROAD.filter((l) => l.id <= n).map((l) => [l.id, 2])), met: ["fox"] });
  it("tells whoever has held all twenty-five that summer is here, until a night of it is held", () => {
    expect([20, 24, 25, 26, 30].map((n) => summerWaits(upTo(n)))).toEqual([false, false, true, false, false]);
    expect([springWaits(upTo(25)), reach(upTo(25)), reach(upTo(30))]).toEqual([false, 26, 30]);
    // Whoever skipped a night is still to go back for it.
    const { 4: _, ...rest } = upTo(25).stars;
    expect(summerWaits(readSave({ stars: rest }))).toBe(false);
  });

  it("brings Minty with the first night of it, and takes nobody away", () => {
    expect(flockOf(upTo(25))).not.toContain("minty");
    expect(flockOf(upTo(26))).toEqual([...flockOf(upTo(25)), "minty"]);
    expect(SUMMER.filter((l) => l.unlock).map((l) => l.id)).toEqual([26]);
  });
});
