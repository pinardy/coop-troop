import type { BoonId, Draft, FlockId, Game, Level, RaiderId, Terrain } from "../core/types";
import { DEALT, FLOCK_ORDER, LOADOUT } from "../birds/flock";
import { fork, next } from "../core/rng";
import { BOONS } from "./boons";
import { ROWS } from "../core/grid";

// Scratch flock: a run of six yards in which the flock is the thing that is built. It starts as Goldie and
// Henrietta. Every yard held brings a choice of three, each a chicken to join for the rest of the run or a
// boon, and the first yard lost ends it. The player's own flock and its upgrades stay at home, so everyone
// starts level. Corn does not go from one yard to the next, but a bale that has rolled stays rolled, until
// the last yard, which all five are put back for.
// The yards, their raids and the offers are all worked out from the run's seed.

export const DRAFT_ID = -2;
export const DRAFT_NAME = "Scratch flock";
export const DRAFT_YARDS = 6;
/** Who there is to begin with. */
export const DRAFT_START: readonly FlockId[] = ["goldie", "henrietta"];
/** How many there are to pick from. */
const CHOICE = 3;

/** One of the three on offer. */
export type DraftPick = { bird: FlockId; boon?: undefined } | { boon: BoonId; bird?: undefined };

export const newDraft = (seed: number): Draft => ({ seed, held: 0, picked: 0, birds: [...DRAFT_START], boons: [], gone: [], score: 0 });

/** Whether there is a pick to make before the next yard. */
export const draftPicking = (d: Draft) => d.picked < d.held;

/** A generator of its own for each thing a run needs worked out at each yard: the yard, its raids (which levels.ts sees to) and the offer after it. */
const boxFor = (d: Draft, what: 0 | 2) => ({ seed: fork(d.seed, d.held * 4 + what) });

// ---- The yards ----

interface Step {
  name: string;
  line: string;
  time: Level["time"];
  corn: number;
  sky: number;
  waves: number;
  to: number;
  bigEvery: number;
  /** How many kinds of raider come besides foxes. */
  kinds: number;
}

/** Each is about what the night of the same number is, cut short: by then a flock picked with some sense is about the size that night was made for. */
const STEPS: readonly Step[] = [
  { name: "Slim pickings", line: "Two hens, and a few foxes come to see what they amount to.", time: "day", corn: 150, sky: 9, waves: 6, to: 3.2, bigEvery: 6, kinds: 0 },
  { name: "Word gets round", line: "The foxes have told their friends.", time: "day", corn: 150, sky: 9, waves: 6, to: 7, bigEvery: 3, kinds: 1 },
  { name: "Pecking order", line: "More of them, and of more kinds.", time: "dusk", corn: 175, sky: 9, waves: 7, to: 10.5, bigEvery: 4, kinds: 2 },
  { name: "Feathers fly", line: "Dusk, and the hedge is full of eyes.", time: "dusk", corn: 225, sky: 9, waves: 7, to: 12, bigEvery: 4, kinds: 3 },
  { name: "After dark", line: "Night. Less corn falls, and more comes over the fence.", time: "night", corn: 250, sky: 11, waves: 8, to: 11, bigEvery: 4, kinds: 3 },
  {
    name: "Home to roost", line: "The last yard. Hold it and the flock is made. Reynard comes at the end to see that you do not.", time: "night",
    corn: 300, sky: 11, waves: 8, to: 11, bigEvery: 4, kinds: 4,
  },
];

/** Who may come besides foxes, none of them wanting any one chicken to answer it, which is why there are no moles: how often, how far into the night, and the first yard (from 0) they are seen in. */
const EXTRAS: readonly [RaiderId, number, number, number][] = [
  ["bucket", 0.4, 0.15, 1], ["weasel", 0.4, 0.15, 1], ["magpie", 0.2, 0.2, 2], ["hawk", 0.35, 0.25, 3], ["badger", 0.3, 0.35, 3],
];
const FOG_FROM = 6;
const BOSS: RaiderId = "reynard";

/** The yard a run has come to: the one after those it has held. */
export function draftYard(d: Draft): Level {
  const n = Math.min(d.held, DRAFT_YARDS - 1);
  const step = STEPS[n];
  const box = boxFor(d, 0);
  const pool: Level["pool"] = { fox: [1, 0] };
  const open = EXTRAS.filter(([, , , from]) => from <= n);
  while (Object.keys(pool).length - 1 < step.kinds && open.length) {
    const [kind, weight, from] = open.splice(Math.floor(next(box) * open.length), 1)[0];
    pool[kind] = [weight, from];
  }
  const terrain: Terrain = {};
  const mud: [number, number][] = [];
  const patches = n ? 1 + Math.floor(next(box) * 3) : 0;
  for (let i = 0; i < patches * 3 && mud.length < patches; i++) {
    const at: [number, number] = [Math.floor(next(box) * ROWS), 3 + Math.floor(next(box) * 4)];
    if (!mud.some(([r, c]) => r === at[0] && c === at[1])) mud.push(at);
  }
  if (mud.length) terrain.mud = mud;
  // Fog on half the nights. Nobody has to have Dot for it: it shortens a throw, and does not stop one.
  if (step.time === "night" && next(box) < 0.5) terrain.fog = FOG_FROM;
  return {
    id: DRAFT_ID, name: step.name, line: step.line, time: step.time,
    startCorn: step.corn, sky: step.sky, lull: 24, gap: 24, waves: step.waves, from: n ? 1.5 : 1, to: step.to, bigEvery: step.bigEvery,
    pool, terrain, given: [...d.birds], boss: n === DRAFT_YARDS - 1 ? BOSS : undefined, draft: d,
  };
}

/** Sets a new yard up as the run has left things: its boons, its spent bales, and nobody's upgrades. */
export function startDraft(g: Game) {
  const d = g.level.draft!;
  g.upgrades = [];
  g.second = [];
  g.both = [];
  g.boons = [...d.boons];
  for (const row of d.gone) g.bales[row].state = "gone";
}

/** The lanes with no bale standing. */
export const spentBales = (g: Game): number[] => g.bales.flatMap((b, row) => (b.state === "ready" ? [] : [row]));

/** The run after a yard has been held: one more to its count, the bales as that yard left them, and what it scored. Reynard is too much for a lane with no bale, so the last yard has all five. */
export const draftAfter = (d: Draft, o: { spent: readonly number[]; score: number }): Draft => ({
  ...d, held: d.held + 1, gone: d.held + 1 < DRAFT_YARDS - 1 ? [...o.spent] : [], score: d.score + o.score,
});

// ---- The offers ----

/** Boons that are over as soon as they are taken have no yard to be taken in here, but for the bale. */
export const DRAFT_BOONS: readonly BoonId[] = ["chilli", "spade", "brambles", "honey", "laces", "yolks", "quick", "feathers", "cobs", "bale", "ribbons", "wings"];
/** Whose boon each is. The rest are for anybody. */
const BOON_FOR: Partial<Record<BoonId, readonly FlockId[]>> = {
  chilli: ["pepper"], spade: ["shelly"], brambles: ["tom"], honey: ["clover"], laces: ["duke"], yolks: ["henrietta", "pip"],
};
/** Fat cobs can be had for ever in a night with no end. Here they would be worth more than any chicken. */
const DRAFT_MOST: Partial<Record<BoonId, number>> = { cobs: 2 };
/** Those who can hold a lane by what they throw. Until one has joined, there is one in every offer. */
export const DRAFT_THROWERS: readonly FlockId[] = ["puddles", "pip", "ziggy", "duke"];
/** How often an offer has two chickens in it and one boon. Otherwise it is the other way about. */
const TWO_BIRDS = 0.6;

/** Whether a boon would do anything for the run as it stands. */
export function draftBoonUseful(d: Pick<Draft, "birds" | "boons" | "gone">, id: BoonId): boolean {
  const { again, most = again ? Infinity : 1 } = BOONS[id];
  if (id === "bale") return d.gone.length > 0;
  if (d.boons.filter((b) => b === id).length >= (DRAFT_MOST[id] ?? most)) return false;
  return BOON_FOR[id]?.some((k) => d.birds.includes(k)) ?? true;
}

/** What a boon says here. The bale has no raiders to go by between yards. */
export const draftBoonLine = (d: Pick<Draft, "boons">, id: BoonId): string =>
  id === "bale" ? "One spent bale is put back before the next yard." : (d.boons.includes(id) && BOONS[id].again) || BOONS[id].line;

/**
 * The three to pick from after a yard. Never a chicken who has joined already, and none at all once six have, which is as
 * many as there are cards for. While there is room there is always a chicken and always a boon, so it is never three of a
 * kind, and a flock with only Henrietta to throw is always offered someone who throws harder. The same run is always
 * offered the same things: there is nothing to be had by leaving and coming back.
 */
export function draftOffer(d: Draft): DraftPick[] {
  const box = boxFor(d, 2);
  const draw = <T>(from: T[]) => from.splice(Math.floor(next(box) * from.length), 1)[0];
  const birds = d.birds.length < LOADOUT ? DEALT.filter((k) => !d.birds.includes(k)) : [];
  const boons = DRAFT_BOONS.filter((id) => draftBoonUseful(d, id));
  const two = next(box) < TWO_BIRDS;
  const want = Math.min(birds.length, Math.max(two ? 2 : 1, CHOICE - boons.length));
  const out: DraftPick[] = [];
  const weak = !DRAFT_THROWERS.some((k) => d.birds.includes(k));
  if (weak && want) {
    const bird = draw(DRAFT_THROWERS.filter((k) => birds.includes(k)));
    birds.splice(birds.indexOf(bird), 1);
    out.push({ bird });
  }
  while (out.length < want) out.push({ bird: draw(birds) });
  out.sort((a, b) => FLOCK_ORDER.indexOf(a.bird!) - FLOCK_ORDER.indexOf(b.bird!));
  while (out.length < CHOICE && boons.length) out.push({ boon: draw(boons) });
  return out;
}

/** The run with one of those taken. Anything that was not on offer changes nothing. */
export function takeDraft(d: Draft, pick: DraftPick): Draft {
  if (!draftPicking(d) || !draftOffer(d).some((o) => o.bird === pick.bird && o.boon === pick.boon)) return d;
  const picked = d.picked + 1;
  if (pick.bird) return { ...d, picked, birds: FLOCK_ORDER.filter((k) => k === pick.bird || d.birds.includes(k)) };
  // The bale that goes back is the one nearest the middle, where the last of them comes.
  if (pick.boon === "bale") {
    const row = [...d.gone].sort((a, b) => Math.abs(a - 2) - Math.abs(b - 2) || a - b)[0];
    return { ...d, picked, gone: d.gone.filter((r) => r !== row) };
  }
  return { ...d, picked, boons: [...d.boons, pick.boon] };
}

// ---- Reading one back ----

const whole = (n: unknown, lo: number, hi: number): n is number => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
const apart = (list: unknown[]) => new Set(list).size === list.length;

/** Makes a run out of what was kept of one, or nothing at all if any of it is not as it should be. */
export function readDraft(x: unknown): Draft | null {
  if (!x || typeof x !== "object") return null;
  const { seed, held, picked, birds, boons, gone, score } = x as Record<string, unknown>;
  if (!whole(seed, -0x80000000, 0x7fffffff) || !whole(held, 0, DRAFT_YARDS - 1) || !whole(picked, Math.max(0, held - 1), held)) return null;
  if (!Array.isArray(birds) || !Array.isArray(boons) || !Array.isArray(gone) || !whole(score, 0, 1e7)) return null;
  if (!birds.every((k) => DEALT.includes(k)) || !apart(birds) || birds.length > LOADOUT || !DRAFT_START.every((k) => birds.includes(k))) return null;
  if (!boons.every((id) => DRAFT_BOONS.includes(id) && id !== "bale") || !gone.every((r) => whole(r, 0, ROWS - 1)) || !apart(gone)) return null;
  // No more came of the picks than there were picks.
  if (birds.length - DRAFT_START.length + boons.length > picked) return null;
  return { seed, held, picked, birds: FLOCK_ORDER.filter((k) => birds.includes(k)), boons: [...boons], gone: [...gone].sort(), score };
}
