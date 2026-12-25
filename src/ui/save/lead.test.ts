import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HZ, LEAD_YARDS, LEVELS, act, leadPack, newGame, playTick, whyNotLead, type Game } from "../../game";
import { outcomeOf } from "../battle/outcome";
import { forgetNight, keepNight, nightText, nightWords, readNight, waitingNight } from "./resume";
import { afterNight, bestAt, readSave, toSpend } from "./save";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level: _, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });
/** Sends whoever is next in the pack down the next lane, whenever there is the corn. */
function play(g: Game, seconds: number) {
  const pack = leadPack(g.level.lead!);
  for (let i = 0; i < seconds * HZ && g.status === "playing"; i++) {
    const kind = pack[g.lead!.sent % pack.length] === "slink" && g.rival !== "due" ? "fox" : pack[g.lead!.sent % pack.length];
    if (!whyNotLead(g, kind, g.lead!.sent % 5)) act(g, { k: "send", raider: kind, row: g.lead!.sent % 5, col: 0 });
    playTick(g);
  }
}
const keep = (g: Game) => keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: [], met: ["fox"] });

describe("a raid gone back to", () => {
  it("plays out as it would have, in every one of the yards", () => {
    for (const level of LEAD_YARDS) for (const at of [3, 100]) {
      const g = newGame(level, 77);
      play(g, at);
      keep(g);
      const back = readNight(nightText()!);
      expect(back, `${level.name} at ${at}s`).not.toBeNull();
      expect(whole(back!.g)).toBe(whole(g));
      play(g, 30);
      play(back!.g, 30);
      expect(whole(back!.g)).toBe(whole(g));
    }
  });

  it("says which it is and how long there is left", () => {
    const g = newGame(LEAD_YARDS[3], 1);
    play(g, 20);
    keep(g);
    expect(nightWords(waitingNight()!)).toBe("Slink's side of it, Cock of the walk: dawn in 3:00");
  });

  it("is dropped if the den is not as it should be, or is somewhere it has no business", () => {
    const g = newGame(LEAD_YARDS[3], 1);
    play(g, 40);
    keep(g);
    const text = nightText()!;
    const with_ = (change: (o: { yard: { level: number }; g: Record<string, unknown> }) => void) => {
      const o = JSON.parse(text);
      change(o);
      return readNight(JSON.stringify(o));
    };
    expect(with_(() => {})).not.toBeNull();
    for (const lead of [undefined, null, 5, [], {}, { corn: -5, clock: 3, sent: 0 }, { corn: "9", clock: 3, sent: 0 }, { corn: 1.5, clock: 3, sent: 0 }, { corn: 1e9, clock: 3, sent: 0 }]) {
      expect(with_((o) => void (o.g.lead = lead)), JSON.stringify(lead)).toBeNull();
    }
    expect(with_((o) => void (o.g.rival = undefined))).toBeNull();
    expect(with_((o) => void (o.yard.level = 3))).toBeNull();
    // And a night of the usual kind has no den.
    const plain = newGame(LEVELS[2], 1);
    keepNight({ level: 3, go: 1 }, { g: { ...plain, lead: { corn: 1, clock: 1, sent: 0 } }, hard: false, loadout: [], met: [] });
    expect(readNight(nightText()!)).toBeNull();
  });

  it("takes a Slink with the trick the yard gave him, and no other", () => {
    const g = newGame(LEAD_YARDS[3], 1);
    play(g, 16);
    g.lead!.corn = 900;
    act(g, { k: "send", raider: "slink", row: 0, col: 0 });
    keep(g);
    expect(readNight(nightText()!)).not.toBeNull();
    g.raiders.find((r) => r.kind === "slink")!.plan = "bucket";
    keep(g);
    expect(readNight(nightText()!)).toBeNull();
  });
});

describe("what a raid leaves behind", () => {
  const over = (status: "won" | "lost", seconds: number) => {
    const g = newGame(LEAD_YARDS[0], 1);
    Object.assign(g, { status, tick: seconds * HZ, lostTo: "fox" });
    return outcomeOf(g, { hard: false, loadout: [], met: ["fox", "badger"], fillsBarn: false });
  };

  it("is its stars, the most there have been, and who was in it, and nothing else", () => {
    const first = readSave({ stars: { 1: 3 }, met: ["fox"], loadout: ["goldie", "tom"] });
    const slow = afterNight(first, LEAD_YARDS[0], over("lost", 230), 0, 0);
    expect(slow).toEqual({ ...first, met: ["fox", "badger"], led: { 701: 1 } });
    const quick = afterNight(slow, LEAD_YARDS[0], over("lost", 90), 0, 0);
    expect(quick.led).toEqual({ 701: 3 });
    expect(afterNight(quick, LEAD_YARDS[0], over("lost", 230), 0, 0).led).toEqual({ 701: 3 });
    expect(bestAt(quick, LEAD_YARDS[0])).toBe(3);
    expect(bestAt(quick, LEAD_YARDS[1])).toBe(0);
    expect(toSpend(quick)).toBe(toSpend(first));
    expect(readSave(JSON.parse(JSON.stringify(quick))).led).toEqual({ 701: 3 });
  });

  it("is no star when the keeper held out", () => {
    const save = readSave({});
    const out = over("won", 260);
    expect([out.won, out.stars]).toEqual([false, 0]);
    expect(afterNight(save, LEAD_YARDS[0], out, 0, 0).led).toEqual({});
  });
});
