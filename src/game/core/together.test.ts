import { describe, expect, it } from "vitest";
import { ENDLESS, FLOCK_ORDER, HZ, botStep, makeWave, newGame, pickLoadout, place, step, toughness } from "../index";
import { playOut, raider, yard } from "../testkit";

// What only shows when everything is in play at once.

describe("Rusty's crow", () => {
  it("moves a raider less each time it hears one", () => {
    const g = yard();
    place(g, "rusty", 2, 2);
    const r = raider(g, "badger", 2, 5.5, { hp: 99999 });
    const shoves: number[] = [];
    for (let i = 0; i < 40 * HZ && shoves.length < 4; i++) {
      step(g);
      if (g.events.some((e) => e.type === "crow")) shoves.push(r.push);
    }
    expect(shoves).toHaveLength(4);
    for (let i = 1; i < 4; i++) expect(shoves[i]).toBeLessThan(shoves[i - 1] * 0.85);
  });
});

describe("the endless night", () => {
  it("stops growing its raids and toughens them instead", () => {
    const box = { seed: 5 };
    // Every fifth wave is a big one, so the two compared are both ordinary.
    const count = (wave: number) => makeWave(ENDLESS, wave, box).spawns.length;
    expect(count(60)).toBeLessThan(80);
    expect(toughness(10)).toBe(1);
    expect(toughness(30)).toBeGreaterThan(2);
    expect(toughness(60)).toBeGreaterThan(toughness(30) * 2);
  });

  it("ends even for a flock with every upgrade that promotes all it can, and never buries the yard", () => {
    const cards = pickLoadout(FLOCK_ORDER, ENDLESS);
    let most = 0;
    const g = playOut(newGame(ENDLESS, 7919, { upgrades: FLOCK_ORDER }), (y) => {
      most = Math.max(most, y.raiders.length);
      botStep(y, cards, { promote: true });
    });
    console.log(`endless, everything on: wave ${g.wave}, ${Math.round(g.tick / 3600)} minutes, at most ${most} raiders at once`);
    expect(g.status).toBe("lost");
    expect(most).toBeLessThan(160);
  });
});
