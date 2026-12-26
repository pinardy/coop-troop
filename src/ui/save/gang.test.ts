import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACT_ORDER, GANG_NIGHTS, HZ, LEVELS, newGame, partnerOf, playTick, spawn, type Game, type Raider } from "../../game";
import { put } from "../../game/testkit";
import { forgetNight, keepNight, nightText, readNight } from "./resume";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  forgetNight();
  vi.unstubAllGlobals();
});

const whole = ({ level: _, ...rest }: Game) => JSON.stringify({ ...rest, events: [] });
const keep = (g: Game) => (keepNight({ level: g.level.id, go: 1 }, { g, hard: false, loadout: [], met: ["fox"] }), nightText()!);
const play = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * HZ && g.status === "playing"; i++) playTick(g);
};
/** One of each of them at it, some way along. */
function busy(seconds: number): Game {
  const g = newGame(GANG_NIGHTS[4], 5);
  put(Object.assign(g, { corn: 5000 }), "tom", 1, 4);
  ACT_ORDER.forEach((act, row) => spawn(g, act === "rider" ? "badger" : act === "ladder" ? "bucket" : act === "howl" ? "wolf" : "mole", row, false, undefined, act));
  for (const r of g.raiders) if (r.with?.lead) r.x = r.with.act === "howl" ? 8.3 : r.with.act === "hole" ? 2 : 5.5;
  play(g, seconds);
  return g;
}

describe("a night with raiders in pairs, gone back to", () => {
  it("plays out as it would have, whatever they were in the middle of", () => {
    for (const at of [0.5, 2, 4, 6, 9]) {
      const g = busy(at);
      const back = readNight(keep(g));
      expect(back, String(at)).not.toBeNull();
      expect(whole(back!.g)).toBe(whole(g));
      play(g, 15);
      play(back!.g, 15);
      expect(whole(back!.g)).toBe(whole(g));
    }
  });

  it("is dropped if a pair is not as it should be", () => {
    const g = busy(1), text = keep(g);
    expect(g.raiders.filter((r) => r.with)).toHaveLength(7);
    const broken = (change: (rs: Raider[], g: Game) => void) => {
      const o = JSON.parse(text) as { g: Game };
      change(o.g.raiders, o.g);
      return readNight(JSON.stringify(o));
    };
    expect(broken(() => {})).not.toBeNull();
    for (const tie of [null, 5, [], {}, { act: "dance", id: 0, lead: true, t: 0 }, { act: "howl", id: 0, lead: true, t: "9" },
      { act: "rider", id: 0, lead: true, t: 1 }, { act: "howl", id: 0, lead: true, t: 1, at: -4 }]) {
      expect(broken((rs) => Object.assign(rs[0], { with: tie })), JSON.stringify(tie)).toBeNull();
    }
    // Tied to nobody, to somebody who has gone, or to somebody who knows nothing about it.
    expect(broken((rs) => void rs.splice(1, 1))).toBeNull();
    expect(broken((rs) => void (rs[0].with!.id = 999))).toBeNull();
    expect(broken((rs) => void delete partnerOf({ raiders: rs }, rs[0])!.with)).toBeNull();
    expect(broken((rs) => void (rs[0].kind = "fox"))).toBeNull();
    expect(broken((rs) => Object.assign(rs[0], { came: "dance" }))).toBeNull();
    expect(broken((_, o) => void (o.plan[3].spawns[0].act = "dance" as never))).toBeNull();
    expect(broken((_, o) => Object.assign(o.plan[3].spawns[0], { kind: "fox", act: "rider" }))).toBeNull();
  });

  it("has no pairs in it where there are none", () => {
    const g = newGame(LEVELS[7], 1);
    spawn(g, "wolf", 2, false, undefined, "howl");
    expect(readNight(keep(g))).toBeNull();
  });
});
