import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER, HZ, POCKETS, POCKET_MOST, WHOLE_FARM, act, atFlag, botStep, fillPocket, levelById, makeRaider, newGame, pickLoadout, step, tonight, usePocket, type Game } from "../../game";
import { flagsFor } from "./again";
import { forgetNight, keepNight, nightText, readNight } from "./resume";
import { canStock, inBarn, onShelf, readSave, stock, unstock, useUp, type Save } from "./save";
import { codeOf, readCode } from "./savecode";

// The shelf in the barn, and a night kept with something in the pocket.

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const rich = (more = {}) => readSave({ barn: { corn: 1000, gift: 0, farm: {}, ...more } });

describe("the shelf", () => {
  it("is not there in a save from before it, and takes nothing off one", () => {
    const old = readSave({ barn: { corn: 300, gift: 0, farm: { store: 2 } } });
    expect(old.barn).toEqual({ corn: 300, gift: 0, farm: { store: 2 } });
    expect(old.pocket).toBeNull();
  });

  it("is bought for, gives it all back, and is out of pocket only for what is used", () => {
    const start = rich();
    const one = stock(start, "bell");
    expect([onShelf(one, "bell"), inBarn(one)]).toEqual([1, 1000 - POCKETS.bell.cost]);
    expect(unstock(one, "bell")).toEqual(start);
    const used = useUp(one, "bell");
    expect([onShelf(used, "bell"), inBarn(used)]).toEqual([0, 1000 - POCKETS.bell.cost]);
    expect([useUp(used, "bell"), unstock(used, "bell")]).toEqual([used, used]);
    expect(readSave(JSON.parse(JSON.stringify(used))).barn).toEqual(used.barn);
  });

  it("has room for so many of each, and wants the corn", () => {
    let s: Save = rich();
    for (let i = 0; i < POCKET_MOST + 2; i++) s = stock(s, "flour");
    expect(onShelf(s, "flour")).toBe(POCKET_MOST);
    expect(inBarn(s)).toBe(1000 - POCKET_MOST * POCKETS.flour.cost);
    expect(canStock(readSave({ barn: { corn: 10, gift: 0, farm: {} } }), "flour")).toBe(false);
  });

  it("makes nothing out of what has been spoiled, and never takes from what is built", () => {
    for (const shelf of [null, 4, "bell", [], { bell: "x", whistle: 2, lolly: -1 }]) expect(rich({ shelf }).barn).toEqual({ corn: 1000, gift: 0, farm: {} });
    expect(rich({ shelf: { bell: 99.5 } }).barn.shelf).toEqual({ bell: POCKET_MOST });
    const s = readSave({ pocket: "whistle", barn: { corn: 1500, gift: 0, farm: WHOLE_FARM, spent: 1e9 } });
    expect(s.barn.farm).toEqual(WHOLE_FARM);
    expect(inBarn(s)).toBe(0);
    expect(s.pocket).toBeNull();
  });

  it("goes along in a code, and what was picked stays", async () => {
    const s = { ...useUp(stock(stock(rich(), "bell"), "bell"), "bell"), pocket: "bell" as const };
    const read = (await readCode(await codeOf(s), rich())) as Save;
    expect(read.barn).toEqual(s.barn);
    expect(read.pocket).toBeNull();
  });
});

describe("a night kept with something in the pocket", () => {
  const cards = (g: Game) => pickLoadout(FLOCK_ORDER, g.level);
  const play = (g: Game, ticks: number) => {
    const hand = cards(g);
    for (let i = 0; i < ticks && g.status === "playing"; i++) {
      botStep(g, hand);
      step(g);
    }
  };
  const keep = (g: Game) => {
    keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: cards(g), met: [] });
    return nightText()!;
  };
  const whole = ({ level, ...rest }: Game) => JSON.stringify([level, { ...rest, events: [] }]);
  const changed = (text: string, how: (g: Record<string, unknown>) => void) => {
    const o = JSON.parse(text);
    how(o.g);
    return readNight(JSON.stringify(o));
  };
  function begun() {
    const g = newGame(tonight(levelById(6), { diff: "normal" }), 21);
    fillPocket(g, "firework");
    play(g, 70 * HZ);
    return g;
  }

  it("comes back the same, with a firework half way down its lane", () => {
    const g = begun();
    expect(whole(readNight(keep(g))!.g)).toBe(whole(g));
    g.raiders.push(makeRaider(g, "fox", 1, 8));
    usePocket(g, 1);
    play(g, 10);
    expect(g.pocket!.fly).toBeDefined();
    const back = readNight(keep(g))!;
    for (const x of [g, back.g]) play(x, 20 * HZ);
    expect(whole(back.g)).toBe(whole(g));
  });

  it("comes back the same with somebody who has been won over, and is refused if that could not be", () => {
    const g = begun();
    fillPocket(g, "treats");
    g.raiders.push(makeRaider(g, "badger", 1, 6), makeRaider(g, "hawk", 3, 7));
    act(g, { k: "pocket", row: 1 });
    act(g, { k: "pocket", row: 3, id: g.raiders.at(-1)!.id });
    expect(g.won).toHaveLength(2);
    for (const more of [5, 200, 400]) {
      play(g, more);
      const back = readNight(keep(g))!;
      expect(whole(back.g)).toBe(whole(g));
    }
    const text = keep(g);
    const back = readNight(text)!;
    for (const x of [g, back.g]) play(x, 30 * HZ);
    expect(whole(back.g)).toBe(whole(g));
    const kept = JSON.parse(text).g;
    expect(kept.won.length).toBeGreaterThan(0);
    const one = kept.won[0];
    const bad = [
      null, 3, {}, [null], [{}], [one, one, one], [{ ...one, kind: "bruin" }], [{ ...one, kind: "slink" }], [{ ...one, kind: "cow" }], [{ ...one, row: 9 }], [{ ...one, x: null }], [{ ...one, x: 99 }],
      [{ ...one, hp: 1e9 }], [{ ...one, hp: -1 }], [{ ...one, doing: "sulks" }], [{ ...one, left: 999 }], [{ ...one, t: "a" }], [{ ...one, wait: -4 }], [{ ...one, prey: 1.5 }],
    ];
    for (const won of bad) expect(changed(text, (o) => void (o.won = won)), JSON.stringify(won)).toBeNull();
    expect(changed(text, (o) => void (o.pocket = { id: "bell", used: 1 }))).toBeNull();
    expect(changed(text, (o) => void ((o.pocket as { had: number }).had = kept.won.length - 1))).toBeNull();
    const without = changed(text, (o) => delete o.won)!;
    play(without.g, 900 * HZ);
    expect(without.g.status).not.toBe("playing");
  });

  it("comes back from before there were pockets, and is played to its end", () => {
    const text = keep(begun());
    const back = changed(text, (g) => delete g.pocket)!;
    play(back.g, 900 * HZ);
    expect(back.g.status).not.toBe("playing");
  });

  it("is taken up from a flag with what was used after it back in the pocket, and paid for", () => {
    const g = begun();
    const flags = flagsFor({ level: 6, go: 1 }, g.level)!;
    flags.forget();
    const now = () => ({ g, hard: false, loadout: cards(g), met: [] });
    while (!atFlag(g)) step(g);
    flags.remember(g, now);
    for (let i = 0; i < 40 * HZ; i++) step(g);
    g.raiders.push(makeRaider(g, "fox", 1, 8));
    usePocket(g, 1);
    Object.assign(g, { status: "lost", lostRow: 1, lostTo: "fox" });
    const [back] = flags.offers(g);
    expect(back.g.pocket).toEqual({ id: "firework", used: 0, paid: true });
    keepNight({ level: 6, go: 1 }, { ...now(), g: back.g });
    expect(readNight(nightText()!)!.g.pocket).toEqual(back.g.pocket);
  });

  it("comes back with a weathervane still turned, and one go left in it", () => {
    const g = newGame(tonight(levelById(7), { diff: "normal" }), 4);
    fillPocket(g, "vane");
    play(g, 70 * HZ);
    g.raiders.push(makeRaider(g, "fox", 1, 8));
    usePocket(g, undefined, "rain");
    play(g, 5 * HZ);
    const text = keep(g);
    const back = readNight(text)!;
    expect(back.g.pocket).toMatchObject({ id: "vane", had: 1, turned: { to: "rain", left: g.pocket!.turned!.left } });
    for (const x of [g, back.g]) play(x, 30 * HZ);
    expect(whole(back.g)).toBe(whole(g));
    const { used } = JSON.parse(text).g.pocket;
    const bad = [null, 3, {}, { to: "snow", left: 9 }, { to: "rain" }, { to: "rain", left: 0 }, { to: "rain", left: 9e6 }, { to: "rain", left: 1.5 }, { left: 9 }];
    for (const turned of bad) expect(changed(text, (o) => void (o.pocket = { id: "vane", used, had: 1, turned })), JSON.stringify(turned)).toBeNull();
    const fine = { to: "fog", left: 9 };
    expect(changed(text, (o) => void (o.pocket = { id: "vane", used, had: 1, turned: fine }))).not.toBeNull();
    expect(changed(text, (o) => void (o.pocket = { id: "vane", used: 0, turned: fine }))).toBeNull();
    expect(changed(text, (o) => void (o.pocket = { id: "bell", used, turned: fine }))).toBeNull();
  });

  it("is refused with anything else in it, or on a night without", () => {
    const text = keep(begun());
    const bad = [
      null, 3, {}, { id: "whistle", used: 0 }, { id: "bell" }, { id: "bell", used: 99 }, { id: "bell", used: -1 }, { id: "bell", used: 0, paid: 1 }, { id: "firework", used: 1, fly: 3 },
      { id: "firework", used: 1, fly: { row: 7, at: 1, past: [] } }, { id: "firework", used: 1, fly: { row: 1, at: 99, past: [] } }, { id: "bell", used: 1, fly: { row: 1, at: 1, past: [] } },
    ];
    for (const pocket of bad) expect(changed(text, (g) => void (g.pocket = pocket)), JSON.stringify(pocket)).toBeNull();
    const hard = newGame(tonight(levelById(6), { diff: "hard" }), 21);
    keepNight({ level: 6, go: 1 }, { g: hard, hard: true, loadout: cards(hard), met: [] });
    expect(changed(nightText()!, () => {})).not.toBeNull();
    expect(changed(nightText()!, (g) => void (g.pocket = { id: "bell", used: 0 }))).toBeNull();
  });
});
