import { describe, expect, it } from "vitest";
import { CALENDAR, CART_NIGHTS, FLOCK_ORDER, GANG_NIGHTS, HER_NIGHTS, LEAD_YARDS, OFFERS, RAIDER_ORDER, ROAD, SECOND_YEAR } from "../../game";
import { STARRED, readSave, type Save } from "./save";
import { codeOf, compare, readCode } from "./savecode";

const all = (v: number | boolean) => Object.fromEntries(STARRED.map((l) => [l.id, v]));
/** Three stars for each of them. */
const every = (nights: readonly { id: number }[]) => Object.fromEntries(nights.map((l) => [l.id, 3]));
/** Everything done, which makes the longest code there can be. */
const full = readSave({
  stars: all(3), feats: all(true), hard: all(true), together: all(3), endless: 41, daily: { key: "2026-12-23", best: 2480, won: true }, streak: 12, streakKey: "2026-12-23",
  upgrades: FLOCK_ORDER, loadout: ["goldie", "henrietta", "tom", "pip", "duke", "rusty"],
  puzzles: [201, 202, 203, 204, 205, 301, 302, 303, 304, 305, 306], basket: 9, den: 7, met: RAIDER_ORDER, name: "Somebody",
  memory: Object.fromEntries(FLOCK_ORDER.map((k, i) => [k, { nights: 31 + i * 7, did: 12300 + i * 4600, best: 1230 + i * 170, at: 1 + i, trait: OFFERS[k][i % OFFERS[k].length] }])),
  nest: {
    egg: { kind: "dolly", other: "tom", traits: ["pockets", "steady"], warm: 2 },
    chicks: FLOCK_ORDER.slice(9, 12).map((kind, i) => ({ kind, traits: [OFFERS[kind][0], OFFERS[kind][1]], name: 9 + i * 8, age: 1 + i, along: i > 0 })),
  },
  rival: { birds: { goldie: 61, henrietta: 47, tom: 33, ziggy: 21, rusty: 9 }, lanes: [31, 52, 63, 47, 28], beaten: 117, foiled: "spade", came: true },
  year2: every(ROAD), dates: every(CALENDAR), led: every(LEAD_YARDS),
  week: { nights: 7, bales: 33 },
  cart: every(CART_NIGHTS), gang: every(GANG_NIGHTS), hers: every(HER_NIGHTS), looks: FLOCK_ORDER,
  pairMore: every([...SECOND_YEAR, ...CALENDAR]), pairWeek: { nights: 7, bales: 35 },
});
const fresh = readSave({ sfx: false, music: false, auto: true, slow: false, fast: true, name: "Here" });

describe("a save as a code", () => {
  it("comes back the same, with the settings of the device it comes to", async () => {
    const code = await codeOf(full);
    console.log(`a full save is ${code.length} letters, and a new one ${(await codeOf(readSave({}))).length}`);
    expect(code.length).toBeLessThan(1300);
    expect(await readCode(code, fresh)).toEqual({ ...full, sfx: false, music: false, auto: true, slow: false, fast: true });
    // One with no name in it leaves the name here alone.
    expect(((await readCode(await codeOf({ ...full, name: "" }), fresh)) as Save).name).toBe("Here");
  });

  it("leaves the size of the words and the buzz to each device", async () => {
    const here = readSave({ buzz: false, large: true });
    const got = (await readCode(await codeOf(readSave({ stars: { 1: 3 }, buzz: true, large: false })), here)) as Save;
    expect(got).toMatchObject({ stars: { 1: 3 }, buzz: false, large: true });
  });

  it("keeps which nights the stars are for, where only some have any", async () => {
    const some = { year2: { 2: 1, 17: 3 }, dates: { 803: 2 }, led: { 707: 1 } };
    expect(await readCode(await codeOf(readSave(some)), fresh)).toMatchObject(some);
    // By number is how a device keeps them, and is read as well.
    expect(readSave({ year2: "0309x" }).year2).toEqual({ 2: 3 });
  });

  it("does not mind what a message does to it", async () => {
    const code = await codeOf(full);
    const wrapped = code.replace(/(.{60})/g, "$1\n> ");
    for (const text of [`  ${code}\n`, `Here it is: ${code} see you later`, wrapped, `"${code}"`]) expect(await readCode(text, full)).toEqual(full);
  });

  it("says what is wrong with one that is no good, and never makes a save of it", async () => {
    const code = await codeOf(full);
    expect(await readCode("", full)).toBe("none");
    expect(await readCode("hello", full)).toBe("none");
    expect(await readCode(code.slice(0, 90), full)).toBe("torn");
    expect(await readCode(code.slice(0, -3), full)).toBe("torn");
    expect(await readCode(code.slice(0, 40) + code.slice(41), full)).toBe("torn");
    expect(await readCode(code.slice(20), full)).toBe("none");
  });

  it("goes through the same checks as a stored save", async () => {
    const forged = { ...full, stars: { 1: 99, 2: 3, 77: 3 }, endless: -5, met: ["yeti", "fox"], name: "x".repeat(80) } as unknown as Save;
    const got = (await readCode(await codeOf(forged), fresh)) as Save;
    expect(got.stars).toEqual({ 2: 3 });
    expect(got.endless).toBe(0);
    expect(got.met).toEqual(["fox"]);
    expect(got.name.length).toBeLessThan(20);
    // Night 2 comes to five, which is enough for one.
    expect(got.upgrades).toEqual(["goldie"]);
  });

  it("is laid beside what is here", () => {
    const lines = compare(fresh, full);
    expect(lines[0]).toEqual({ what: "Nights held", here: 0, there: 30, of: 30 });
    expect(lines[1]).toEqual({ what: "Stars", here: 0, there: STARRED.length * 3, of: STARRED.length * 3 });
    expect(lines.length).toBe(14);
    // With nothing done on either side there is still something to look at.
    expect(compare(fresh, fresh).map((l) => l.what)).toEqual(["Nights held", "Stars"]);
  });
});
