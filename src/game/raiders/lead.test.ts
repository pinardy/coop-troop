import { describe, expect, it } from "vitest";
import {
  HZ, LEAD_ID, LEAD_LULL, LEAD_YARDS, RAIDERS, ROAD, ROWS, SLINK_ASKS, SPECIALS, THROWS, act, gotIn, hasDifficulty, hasPopcorn, henLeft, leadPack, leadPrice, leadStars,
  levelById, lightWords, nightWork, newGame, playTick, takesFriend, takesHandicaps, takesMarks, takesPocket, takesRival, takesTools, takesTraits, whyNotLead,
  type Game, type Level, type RaiderId,
} from "../index";
import { raider } from "../testkit";

const at = (n: number) => LEAD_YARDS[n - 1];
const yard = (n = 1, seed = 1) => newGame(at(n), seed);
const send = (g: Game, kind: RaiderId, row: number) => act(g, { k: "send", raider: kind, row, col: 0 });
const go = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * HZ && g.status === "playing"; i++) playTick(g);
};
/** A yard where the keeper has nobody and will get nobody. */
const empty = (n = 1, more: Partial<Level> = {}) => {
  const g = newGame({ ...at(n), given: [], startCorn: 0, sky: 0, ...more }, 1);
  g.birds = [];
  return g;
};

describe("the seven yards to raid", () => {
  it("are found by number, and are none of the nights that give stars to spend", () => {
    expect(LEAD_YARDS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => LEAD_ID + n));
    for (const l of LEAD_YARDS) {
      expect(levelById(l.id)).toBe(l);
      expect([...ROAD, ...SPECIALS].some((o) => o.id === l.id)).toBe(false);
    }
  });

  it("have nothing in them that is not the keeper's or the den's", () => {
    for (const l of LEAD_YARDS) {
      const has = { hasDifficulty, hasPopcorn, takesHandicaps, takesMarks, takesFriend, takesTools, takesTraits, takesRival, takesPocket };
      expect(Object.entries(has).filter(([, of]) => of(l)).map(([name]) => name), l.name).toEqual([]);
      const g = newGame(l, 1, { upgrades: ["henrietta"], second: ["henrietta"], both: ["henrietta"] });
      expect([g.upgrades, g.second, g.both, g.plan]).toEqual([[], [], [], []]);
      expect(g.tally.placed).toBeLessThan(l.lead!.most);
      // Everybody who stands there to begin with is one the keeper could have called.
      expect(g.birds.every((b) => l.given!.includes(b.kind))).toBe(true);
      expect(leadPack(l.lead!).every((k) => RAIDERS[k])).toBe(true);
      expect(l.lead!.by[0]).toBeLessThan(l.lead!.by[1]);
    }
  });
});

describe("sending raiders", () => {
  it("is all the player may do, and is paid for out of the den's corn", () => {
    const g = yard();
    go(g, LEAD_LULL);
    const { corn } = g.lead!, kept = g.corn, flock = g.birds.length;
    expect(act(g, { k: "place", bird: "goldie", row: 4, col: 0 })).toBe(false);
    expect(act(g, { k: "shoo", row: 0, col: 0 })).toBe(false);
    expect(act(g, { k: "corn", x: 4, y: 2, r: 9 })).toBe(false);
    expect(send(g, "fox", 2)).toBe(true);
    expect([g.lead!.corn, g.corn, g.birds.length, g.lead!.sent]).toEqual([corn - 50, kept, flock, 1]);
  });

  it("waits for the keeper to be settled, stops at dawn, and wants the corn for it", () => {
    const g = yard(5);
    expect(whyNotLead(g, "fox", 1)).toBe("lull");
    go(g, LEAD_LULL);
    expect(whyNotLead(g, "fox", 1)).toBe("");
    expect(whyNotLead(g, "fox", ROWS)).toBe("off");
    expect(whyNotLead(g, "wolf", 1)).toBe("corn");
    expect(whyNotLead(g, "hawk", 1)).toBe("over");
    g.tick = at(5).lead!.dawn * HZ;
    expect(whyNotLead(g, "fox", 1)).toBe("dawn");
    expect(lightWords(g)).toBe("Dawn");
  });

  it("asks more for another of the same while the first is still out, and no more for anybody else", () => {
    const g = empty();
    go(g, LEAD_LULL);
    raider(g, "fox", 0, 8);
    raider(g, "fox", 1, 8);
    expect([leadPrice(g, "fox"), leadPrice(g, "weasel")]).toEqual([80, 60]);
    g.raiders = [];
    expect(leadPrice(g, "fox")).toBe(50);
  });

  it("lets Slink go once, with the trick the yard says", () => {
    const g = yard(4);
    go(g, LEAD_LULL);
    g.lead!.corn = 2000;
    expect(send(g, "slink", 1)).toBe(true);
    expect(g.raiders.at(-1)).toMatchObject({ kind: "slink", plan: at(4).lead!.slink });
    expect(g.lead!.corn).toBe(2000 - SLINK_ASKS);
    expect(whyNotLead(g, "slink", 1)).toBe("once");
  });

  it("brings what a magpie takes from the keeper home to the den", () => {
    const g = empty(6, { startCorn: 300 });
    go(g, LEAD_LULL);
    const bird = raider(g, "magpie", 2, 5, { loot: 25, fleeing: true });
    bird.fled = true;
    const { corn } = g.lead!;
    playTick(g);
    expect(g.lead!.corn - corn).toBeGreaterThanOrEqual(25);
  });
});

describe("how a raid ends", () => {
  it("is won by getting in where the bale has gone, with stars for being quick about it", () => {
    const [three, two] = at(1).lead!.by;
    for (const [tick, stars] of [[three, 3], [two, 2], [two + 20, 1]]) {
      const g = empty();
      g.tick = tick * HZ - 60;
      raider(g, "fox", 0, -1.04);
      go(g, 1);
      expect([gotIn(g), leadStars(g), g.lostTo]).toEqual([true, stars, "fox"]);
      expect(nightWork(g)).toBeUndefined();
    }
  });

  it("only sets a bale rolling where there is one", () => {
    const g = empty();
    raider(g, "fox", 2, 0.05);
    go(g, 5);
    expect([g.status, g.bales[2].state === "ready"]).toEqual(["playing", false]);
  });

  it("is lost once it is light and nobody is left on the grass, and not before", () => {
    const g = empty();
    g.tick = at(1).lead!.dawn * HZ;
    const fox = raider(g, "fox", 2, 8);
    go(g, 2);
    expect(g.status).toBe("playing");
    fox.hp = 0;
    go(g, 1);
    expect([g.status, gotIn(g), leadStars(g)]).toEqual(["won", false, 0]);
  });
});

// ---- Whether it is a contest ----

type Den = (g: Game) => void;
const LANES = Array.from({ length: ROWS }, (_, row) => row);
const force = (g: Game, row: number) => g.birds.reduce((n, b) => n + (b.row === row && THROWS[b.kind] ? THROWS[b.kind]!.dmg / THROWS[b.kind]!.every : 0), 0);
/** Whoever is cheapest just now, always down the one lane (one with no bale, if there is one), as soon as there is the corn. */
const spam: Den = (g) => {
  const rule = g.level.lead!;
  const kind = leadPack(rule).filter((k) => k !== "magpie").reduce((a, b) => (leadPrice(g, b)! < leadPrice(g, a)! ? b : a));
  send(g, kind, rule.gone?.[0] ?? 2);
};
/** Reckons what the thinnest lane would take, and once there is about that much to send, sends the best value first. */
const thinks: Den = (g) => {
  if (g.tick % HZ || whyNotLead(g, "fox", 0) === "lull") return;
  const cost = (row: number) => force(g, row) * 34 * (g.bales[row].state === "ready" ? 1.6 : 1) + 120;
  const row = LANES.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const worth = (k: RaiderId) => ((RAIDERS[k].hp + RAIDERS[k].armor * 0.8) * (0.6 + RAIDERS[k].speed)) / leadPrice(g, k)!;
  const late = g.level.lead!.dawn - g.tick / HZ < 8;
  if (g.lead!.corn * 3.4 < cost(row) && !late) return;
  for (let i = 0; i < 12; i++) {
    const [best] = leadPack(g.level.lead!).filter((k) => !whyNotLead(g, k, row) && k !== "magpie").sort((a, b) => worth(b) - worth(a));
    if (!best || !send(g, best, row)) return;
  }
};
const won = (n: number, den: Den, goes: number) => LANES.concat(5, 6, 7, 8, 9).slice(0, goes).filter((seed) => {
  const g = yard(n, seed * 7919 + 1);
  while (g.status === "playing" && g.tick < 900 * HZ) {
    den(g);
    playTick(g);
  }
  expect(g.status).not.toBe("playing");
  return gotIn(g);
}).length;

describe("the keeper", () => {
  it("goes by the yard and nothing else, so the same raid ends the same way", () => {
    const play = () => {
      const g = yard(7, 42);
      for (let i = 0; i < 100 * HZ; i++) {
        thinks(g);
        playTick(g);
      }
      return JSON.stringify({ ...g, level: null });
    };
    expect(play()).toBe(play());
  });

  it("puts out no more chickens than the yard says, but for a Pepper", () => {
    for (const n of [1, 3, 6]) {
      const g = yard(n);
      go(g, 190);
      expect(g.tally.placed - (g.tally.calls.pepper ?? 0)).toBeLessThanOrEqual(at(n).lead!.most);
      expect(henLeft(g)).toBeGreaterThanOrEqual(0);
    }
  });

  it("is not beaten by the cheapest one after another down one lane, in any of the yards", () => {
    for (let n = 1; n <= LEAD_YARDS.length; n++) expect(won(n, spam, 3), at(n).name).toBeLessThanOrEqual(1);
  }, 60_000);

  it("can be beaten in the first yard by somebody who looks where the lane is thin", () => {
    expect(won(1, thinks, 6)).toBeGreaterThanOrEqual(4);
  }, 60_000);
});
