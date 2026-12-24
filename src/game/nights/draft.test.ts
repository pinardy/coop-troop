import { describe, expect, it } from "vitest";
import {
  DRAFT_ID, DRAFT_START, DRAFT_THROWERS, DRAFT_YARDS, FLOCK_ORDER, LOADOUT, RAIDERS, ROWS,
  botStep, draftAfter, draftBoonUseful, draftOffer, draftPicking, draftYard, keptBales, makePlan, modsFor, newDraft, newGame, nightLabel, readDraft, scoreOf, spentBales, takeDraft,
  type BoonId, type Draft, type DraftPick, type FlockId,
} from "../index";
import { playOut } from "../testkit";

/** A run that has held `held` yards and picked after each but the last of them. */
function runTo(seed: number, held: number, pick: (o: DraftPick[], d: Draft) => DraftPick = (o) => o[0]): Draft {
  let d = newDraft(seed);
  for (let n = 0; n < held; n++) {
    if (n) d = takeDraft(d, pick(draftOffer(d), d));
    d = draftAfter(d, { spent: d.gone, score: 1000 });
  }
  return d;
}

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 11);
const birdsIn = (o: DraftPick[]) => o.flatMap((p) => (p.bird ? [p.bird] : []));
const boonsIn = (o: DraftPick[]) => o.flatMap((p) => (p.boon ? [p.boon] : []));
/** What a player with some sense takes: a chicken while there is room, the ones that do most first, and then a boon, a bale back before anything. */
const WANTED: (FlockId | BoonId)[] = ["pip", "pepper", "tom", "puddles", "ziggy", "duke", "rusty", "clover", "shelly", "dot", "bale", "quick", "cobs", "feathers", "yolks"];
const want = (p: DraftPick) => (WANTED.indexOf(p.bird ?? p.boon) + 99) % 99;
const sensible = (o: DraftPick[]) => [...o].sort((a, b) => want(a) - want(b))[0];
/** Boons whenever there is one, to see what becomes of a flock that never grows. */
const boonsOnly = (o: DraftPick[]) => o.find((p) => p.boon) ?? o[0];

describe("a scratch flock's offers", () => {
  it("are three, all different, a chicken and a boon among them while there is room for a chicken", () => {
    for (const seed of SEEDS) for (let held = 1; held < DRAFT_YARDS; held++) {
      for (const pick of [sensible, boonsOnly, (o: DraftPick[]) => o[o.length - 1]]) {
        const d = runTo(seed, held, pick);
        const offer = draftOffer(d);
        expect(offer).toHaveLength(3);
        expect(new Set(offer.map((p) => p.bird ?? p.boon)).size).toBe(3);
        expect(boonsIn(offer).length).toBeGreaterThanOrEqual(1);
        expect(birdsIn(offer).length).toBeGreaterThanOrEqual(d.birds.length < LOADOUT ? 1 : 0);
      }
    }
  });

  it("never have a chicken who has joined already, and none once there are six", () => {
    for (const seed of SEEDS) {
      let d = newDraft(seed);
      for (let n = 1; n < DRAFT_YARDS; n++) {
        d = draftAfter(d, { spent: [], score: 0 });
        const offer = draftOffer(d);
        for (const k of birdsIn(offer)) expect(d.birds).not.toContain(k);
        if (d.birds.length >= LOADOUT) expect(offer.map((p) => !!p.boon)).toEqual([true, true, true]);
        d = takeDraft(d, sensible(offer));
        expect(d.birds).toHaveLength(Math.min(LOADOUT, DRAFT_START.length + n));
      }
    }
  });

  it("always have someone who throws harder than Henrietta until one has joined", () => {
    for (const seed of SEEDS) for (let held = 1; held < DRAFT_YARDS; held++) {
      // Every boon and every bird that is not one of them, for as long as that can be kept up.
      const d = runTo(seed, held, (o) => o.find((p) => !p.bird || !DRAFT_THROWERS.includes(p.bird))!);
      expect(DRAFT_THROWERS.some((k) => d.birds.includes(k))).toBe(false);
      // Six who throw nothing much can be had, by turning her down every time. Then there is no room, and that was the player's doing.
      expect(birdsIn(draftOffer(d)).some((k) => DRAFT_THROWERS.includes(k))).toBe(d.birds.length < LOADOUT);
    }
  });

  it("have only boons that would do something", () => {
    const seen = new Set<BoonId>();
    for (const seed of SEEDS) for (let held = 1; held < DRAFT_YARDS; held++) {
      const d = { ...runTo(seed, held, seed % 2 ? sensible : boonsOnly), gone: seed % 3 ? [] : [1, 4] };
      for (const id of boonsIn(draftOffer(d))) {
        seen.add(id);
        expect(draftBoonUseful(d, id)).toBe(true);
        if (id === "bale") expect(d.gone.length).toBeGreaterThan(0);
        if (id === "chilli") expect(d.birds).toContain("pepper");
        if (id === "brambles") expect(d.birds).toContain("tom");
      }
    }
    // Corn or peace that is over at once has no yard to be had in.
    expect(seen.has("sack") || seen.has("lull")).toBe(false);
    expect([...seen].sort()).toEqual(["bale", "brambles", "chilli", "cobs", "feathers", "honey", "laces", "quick", "ribbons", "spade", "wings", "yolks"]);
    const full = { ...newDraft(1), held: 5, picked: 4, boons: ["quick", "feathers", "feathers", "cobs", "cobs"] as BoonId[] };
    expect(["quick", "feathers", "cobs"].some((id) => draftBoonUseful(full, id as BoonId))).toBe(false);
  });

  it("are the same for the same run, and not for another", () => {
    const d = runTo(424242, 3);
    expect(draftOffer(d)).toEqual(draftOffer(JSON.parse(JSON.stringify(d))));
    const others = SEEDS.slice(0, 20).map((seed) => JSON.stringify(draftOffer({ ...d, seed })));
    expect(new Set(others).size).toBeGreaterThan(10);
    // The yards held before change what there is to offer after the next.
    expect(JSON.stringify(draftOffer(runTo(424242, 2)))).not.toBe(JSON.stringify(draftOffer({ ...runTo(424242, 2), held: 3, picked: 2 })));
  });

  it("can be taken once, and only what was offered", () => {
    const d = runTo(5, 2);
    const offer = draftOffer(d);
    const out = offer.find((p) => p.bird)!;
    const next = takeDraft(d, out);
    expect(next.birds).toEqual(FLOCK_ORDER.filter((k) => d.birds.includes(k) || k === out.bird));
    expect([next.picked, draftPicking(d), draftPicking(next)]).toEqual([d.picked + 1, true, false]);
    expect(takeDraft(next, offer[2])).toBe(next);
    const stranger = FLOCK_ORDER.find((k) => !d.birds.includes(k) && !birdsIn(offer).includes(k))!;
    expect(takeDraft(d, { bird: stranger })).toBe(d);
    expect(takeDraft(d, { boon: "sack" })).toBe(d);
    const boon = offer.find((p) => p.boon)!;
    expect(takeDraft(d, boon).boons).toEqual([...d.boons, boon.boon]);
  });

  it("put a bale back in the lane nearest the middle", () => {
    const seed = SEEDS.find((s) => boonsIn(draftOffer({ ...runTo(s, 2), gone: [0, 3, 4] })).includes("bale"))!;
    const d = { ...runTo(seed, 2), gone: [0, 3, 4] };
    const next = takeDraft(d, { boon: "bale" });
    expect([next.gone, next.boons, next.picked]).toEqual([[0, 4], d.boons, d.picked + 1]);
  });
});

describe("a scratch flock's yards", () => {
  it("start with two hens, get worse, and end with Reynard", () => {
    const yards = Array.from({ length: DRAFT_YARDS }, (_, n) => draftYard(n ? takeDraft(runTo(99, n, sensible), sensible(draftOffer(runTo(99, n, sensible)))) : newDraft(99)));
    expect(yards[0].given).toEqual(DRAFT_START);
    expect(Object.keys(yards[0].pool)).toEqual(["fox"]);
    const weight = yards.map((l) => makePlan(l, 1).flat().flatMap((w) => w.spawns).reduce((n, s) => n + RAIDERS[s.kind].weight, 0));
    for (let n = 1; n < DRAFT_YARDS - 1; n++) expect(weight[n]).toBeGreaterThan(weight[n - 1]);
    expect(yards.map((l) => l.boss)).toEqual([undefined, undefined, undefined, undefined, undefined, "reynard"]);
    yards.forEach((l, n) => {
      expect([l.id, nightLabel(l), l.given!.length, l.challenge, l.unlock]).toEqual([DRAFT_ID, `Scratch flock ${n + 1}`, Math.min(LOADOUT, 2 + n), undefined, undefined]);
      // Nothing that wants one chicken in particular to answer it.
      expect([l.pool.mole, l.pool.wolf, l.terrain?.pond]).toEqual([undefined, undefined, undefined]);
    });
  });

  it("are the same yard and the same raids for the same run, whatever seed the yard is opened with", () => {
    const d = runTo(31337, 3, sensible);
    expect(draftYard(d)).toEqual(draftYard(JSON.parse(JSON.stringify(d))));
    expect(newGame(draftYard(d), 1).plan).toEqual(newGame(draftYard(d), 2).plan);
    expect(newGame(draftYard(d), 1).plan).not.toEqual(newGame(draftYard({ ...d, seed: 31338 }), 1).plan);
  });

  it("begin as the run left things: its boons, its spent bales, and nobody's upgrades", () => {
    const d: Draft = { ...runTo(7, 2), boons: ["quick", "cobs"], gone: [1, 3] };
    const g = newGame(draftYard(d), 1, { upgrades: ["goldie", "henrietta"] });
    expect(g.upgrades).toEqual([]);
    expect(g.boons).toEqual(["quick", "cobs"]);
    expect(spentBales(g)).toEqual([1, 3]);
    expect(keptBales(g)).toBe(ROWS - 2);
    expect(modsFor(g, "henrietta").recharge).toBeCloseTo(2 / 3);
    expect(g.corn).toBe(draftYard(d).startCorn);
    const after = draftAfter(d, { spent: spentBales(g), score: 700 });
    expect([after.held, after.gone, after.score, draftPicking(after)]).toEqual([3, [1, 3], d.score + 700, true]);
    // All five are put back for the last yard.
    expect(draftAfter({ ...d, held: DRAFT_YARDS - 2, picked: DRAFT_YARDS - 2 }, { spent: [0, 1, 3], score: 0 }).gone).toEqual([]);
  });
});

/** Plays a whole run with the stand-in player, who builds bales back up when it can. */
function play(seed: number, pick: (o: DraftPick[]) => DraftPick) {
  let d = newDraft(seed);
  for (;;) {
    const level = draftYard(d);
    const g = playOut(newGame(level, 1), (g) => botStep(g, level.given!, { promote: true }));
    if (g.status !== "won") return { held: d.held, score: d.score + scoreOf(g), d };
    d = draftAfter(d, { spent: spentBales(g), score: scoreOf(g) });
    if (d.held === DRAFT_YARDS) return { held: d.held, score: d.score, d };
    d = takeDraft(d, pick(draftOffer(d)));
  }
}

describe("a run with a scratch flock", () => {
  it("can be held from end to end with sensible picks, and is not a walkover", () => {
    const out = Array.from({ length: 12 }, (_, i) => play(i * 7919 + 3, sensible));
    const whole = out.filter((r) => r.held === DRAFT_YARDS);
    console.log(`scratch flock: held ${out.map((r) => r.held).join(" ")}, score ${out.map((r) => r.score).join(" ")}, bales left ${out.map((r) => ROWS - r.d.gone.length).join(" ")}`);
    expect(whole.length).toBeGreaterThanOrEqual(5);
    expect(whole.length).toBeLessThan(out.length);
    // Nobody is out before the flock has had a chance to grow.
    for (const r of out) expect(r.held).toBeGreaterThanOrEqual(3);
    for (const r of whole) expect(r.d.birds.length).toBeGreaterThan(DRAFT_START.length + 2);
  }, 120000);

  it("is lost in the first yard by doing nothing", () => {
    const g = playOut(newGame(draftYard(newDraft(5)), 1));
    expect(g.status).toBe("lost");
  });
});

describe("a kept scratch flock", () => {
  const good = runTo(77, 3, sensible);
  it("is read back as it was", () => {
    expect(readDraft(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(readDraft(JSON.parse(JSON.stringify(takeDraft(good, draftOffer(good)[2]))))).toEqual(takeDraft(good, draftOffer(good)[2]));
    expect(readDraft(newDraft(-5))).toEqual(newDraft(-5));
  });

  it("is dropped if any of it is not as it should be", () => {
    const bad: unknown[] = [
      null, 7, [], {}, { ...good, seed: 1.5 }, { ...good, seed: "1" }, { ...good, held: DRAFT_YARDS }, { ...good, held: -1 }, { ...good, picked: good.held + 1 }, { ...good, picked: good.held - 2 },
      { ...good, birds: ["goldie"] }, { ...good, birds: ["goldie", "henrietta", "fox"] }, { ...good, birds: ["goldie", "henrietta", "tom", "tom"] }, { ...good, birds: [...FLOCK_ORDER] },
      { ...good, birds: ["goldie", "henrietta", "tom", "pip", "duke", "ziggy"] }, { ...good, boons: ["quick", "cobs", "cobs", "feathers"] },
      { ...good, boons: ["sack"] }, { ...good, boons: ["nonsense"] }, { ...good, boons: "quick" },
      { ...good, gone: [5] }, { ...good, gone: [1, 1] }, { ...good, gone: null }, { ...good, score: -1 }, { ...good, score: NaN }, { ...good, score: "9" },
    ];
    for (const x of bad) expect(readDraft(x), JSON.stringify(x)).toBeNull();
  });
});
