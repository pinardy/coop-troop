import type { Bird, FlockId, Game, Level, Spawn, Who } from "../core/types";
import type { Mods } from "../core/stats";
import { ROWS, isPond, ownRules, sec } from "../core/grid";
import { READY, THROWS } from "../core/numbers";
import { fork, next } from "../core/rng";
import { FLOCK } from "../birds/flock";
import { RANKS } from "../birds/ranks";
import { isBoss } from "../raiders/basics";
import { markAnother, takesMarks } from "../raiders/marks";
import { ROAD, SPECIALS } from "./levels";
import { seedFor } from "./plan";

// Mr Pye, a magpie who says he has gone straight. On some nights that have been held before he calls with his cart
// between two waves, once or twice, and has two bargains to offer. Each is something for something. The player takes one
// of them or neither, and the yard stands still until they have said.
//
// When he comes and what he brings are drawn from a box of his own, so a night he stays away from is the night it always was.

export const PEDLAR = "Mr Pye";
export type BargainId = "sack" | "pawn" | "fresh" | "brisk" | "straw" | "cob" | "ribbon" | "thin" | "tea" | "tonic";

/** What each of them comes to. */
export const TERMS = {
  sack: { corn: 150, more: 1 / 2 },
  pawn: { corn: 250 },
  fresh: { dry: 20 },
  brisk: { rest: 0.75 },
  ribbon: { dearer: 1.1 },
  thin: { less: 1 / 3, more: 1 / 3 },
  tea: { quick: 0.75, slow: 1.25 },
  tonic: { corn: 125, hp: 1.25 },
};

interface Bargain {
  /** What sort of thing is to be had. The two he offers are never of the same sort. */
  sort: "corn" | "cards" | "bales" | "gold" | "ranks" | "waves" | "flock";
  name: string;
  /** What there is to be had, and the catch, which may depend on who or what is in the yard. */
  gets: string;
  costs: string | ((g: Game) => string);
  /** What is left of it, once it is taken, for as long as it counts for anything. One without is over at once. */
  still?: string;
}

const LANES = ["top", "second", "middle", "fourth", "bottom"];

export const BARGAINS: Record<BargainId, Bargain> = {
  sack: { sort: "corn", name: "A sack of corn", gets: `${TERMS.sack.corn} corn, now.`, costs: "The next wave is half as big again.", still: "The next wave is half as big again." },
  pawn: { sort: "corn", name: "Corn for straw", gets: `${TERMS.pawn.corn} corn, now.`, costs: (g) => `He takes the bale from the ${LANES[pawned(g)] ?? "next"} lane.` },
  fresh: {
    sort: "cards", name: "Smelling salts", gets: "Every card is ready at once.", costs: `No corn falls from the sky for ${TERMS.fresh.dry} seconds.`,
    still: "No corn falls from the sky for now.",
  },
  brisk: {
    sort: "cards", name: "An alarm clock", gets: "Cards come back a quarter sooner tonight.", costs: "No more corn for sending waves early.",
    still: "Cards come back a quarter sooner, and there is no corn for sending waves early.",
  },
  straw: { sort: "bales", name: "A bale, hardly used", gets: "A spent bale is put back.", costs: (g) => `${name(goesHome(g))} goes home with him.` },
  cob: { sort: "gold", name: "A golden cob", gets: "A golden cob, now.", costs: "One more raider in every wave tonight, and marked.", still: "One more raider in every wave, and marked." },
  ribbon: { sort: "ranks", name: "A free ribbon", gets: "The next promotion is free.", costs: "Everybody costs a tenth more tonight.", still: "Everybody costs a tenth more." },
  thin: { sort: "waves", name: "A quiet word", gets: "The next wave is a third smaller.", costs: "The one after is a third bigger.", still: "One small wave, and then a big one." },
  tea: {
    sort: "flock", name: "Strong tea", gets: "Everyone throws a third quicker next wave.", costs: "And a fifth slower in the one after.",
    still: "Quick throwing for a wave, then slow for one.",
  },
  tonic: { sort: "flock", name: "A bottle of tonic", gets: "Everyone is mended, and a quarter tougher tonight.", costs: `${TERMS.tonic.corn} corn.`, still: "Everybody is a quarter tougher." },
};
export const BARGAIN_ORDER = Object.keys(BARGAINS) as readonly BargainId[];
const name = (b?: Bird) => (b ? FLOCK[b.kind].name : "One chicken");
export const costsOf = (g: Game, id: BargainId) => { const { costs } = BARGAINS[id]; return typeof costs === "string" ? costs : costs(g); };

/** A bargain that has been struck: after which wave, and what is still to run of it. For smelling salts that is ticks, and for a ribbon the promotion. */
export interface Struck {
  id: BargainId;
  wave: number;
  left: number;
}

export interface Pedlar {
  /** The box all of it is drawn from. */
  seed: number;
  /** The wave he next calls after, or 0 when he will not be back, and how many more times he may. */
  wave: number;
  calls: number;
  /** On his way in along the foot of the yard, on his way out, or nowhere to be seen, and for how many ticks. */
  at: "away" | "in" | "out";
  t: number;
  /** What he has on offer. The yard stands still while there is anything. */
  offer: BargainId[] | null;
  /** With two playing: whose turn it is to say. It is for them both. */
  turn: Who;
  /** Everything he has offered tonight, so that he brings something else the next time, and what was taken. */
  shown: BargainId[];
  struck: Struck[];
  /** Whether anything was, the last time. */
  took: boolean;
}

// ---- When he comes ----

/** Ticks it takes him to come in along the foot of the yard, and to go out again. */
export const COMING = sec(2.6);
export const GOING = sec(4.5);
/** Seconds the next wave is put off for, at the most, while the last of the one before are still about and he is waiting to come. */
const PATIENCE = 15;
/** And the fewest there are before it once he has been told, for something to be made of whatever was struck. */
const ROOM = 5;
/** The first wave he comes after, and the fewest there are between two of his calls. */
const FIRST = 2;
const APART = 2;
/** Of the nights that have been held, how many he calls on, and how often it is twice. */
const SHARE = 1 / 3;
const TWICE = 1 / 2;
/** The first three nights are for finding out what is what. */
const FIRST_NIGHT = 4;
/** Which of the things worked out from a night's seed this is, and which from the clock a night was opened at. */
const CART = 0x707965;
const CHANCE = 0x63616c;

/** Whether he may call: on the road's nights and those off it that are paid for in corn, and nowhere that is dealt, timed, a puzzle, somebody's own or part of a run. */
export const takesPedlar = (l: Level) =>
  !l.belt && !l.leg && !l.draft && !l.way && !l.daily && !l.given && !l.own && !l.versus && !l.rush && !l.endless && !l.eggs && !l.den && !l.stand && !l.sandbox && !l.showdown
    && !ownRules(l) && ((ROAD.some((o) => o.id === l.id) && l.id >= FIRST_NIGHT) || SPECIALS.some((o) => o.id === l.id));

/** The same night with him calling, if it is one he calls on. */
export const peddled = (level: Level, on: boolean | undefined): Level => (on && takesPedlar(level) ? { ...level, pedlar: true } : level);

/** Whether he calls on a night that has been held, this time. `seed` is anything that is not the same every time. */
export const pedlarFor = (level: Level, seed: number) => takesPedlar(level) && next({ seed: fork(seed, CHANCE) }) < SHARE;

/** Works out the wave he next calls after: one in each half of a night, and never the last but one or later, so that nothing he does falls on the last. */
function comesNext(p: Pedlar, g: { wave: number }, waves: number) {
  const half = Math.floor(waves / 2);
  const [from, to] = p.shown.length ? [Math.max(half + 1, g.wave + APART), waves - 2] : [FIRST, half];
  const at = from + Math.floor(next(p) * (to - from + 1));
  p.wave = p.calls > 0 && from <= to ? at : 0;
}

export function newPedlar(level: Level, seed: number): Pedlar {
  const p: Pedlar = { seed: fork(seedFor(level, seed), CART), wave: 0, calls: 1, at: "away", t: 0, offer: null, turn: 0, shown: [], struck: [], took: false };
  if (next(p) < TWICE) p.calls = 2;
  if (next(p) < 0.5) p.turn = 1;
  comesNext(p, { wave: 0 }, level.waves);
  return p;
}

/** Whether the yard is standing still for him. */
export const isAsking = (g: Game) => !!g.pedlar?.offer;
/** And whether he is on his way to it. */
export const isComing = (g: Game) => g.pedlar?.at === "in" && !g.pedlar.offer;
/** He is waiting for the yard to be quiet, in a wave he may call after. */
const isDue = (g: Game, p: Pedlar) => p.at === "away" && !!p.wave && g.wave >= p.wave && g.wave <= g.plan.length - 2;
/** The next wave is his to hold up: while he comes, and for a little while before that if there are any left of the last. One that has been sent for waits as well. */
export const holdsUp = (g: Game) => !!g.pedlar && (g.pedlar.at === "in" || (isDue(g, g.pedlar) && !g.called && g.waveClock < sec(g.level.gap + PATIENCE)));

/** Once a tick, before the waves. Only called on a night he calls on. */
export function pedlarStep(g: Game) {
  const p = g.pedlar!;
  for (const s of p.struck) if (s.id === "fresh" && s.left > 0) s.left--;
  if (p.at === "away") {
    if (!isDue(g, p) || g.raiders.length || g.queue.length) return;
    p.at = "in";
    p.t = 0;
    g.events.push({ type: "pedlar", what: "in" });
  } else if (p.at === "in") {
    if (++p.t < COMING) return;
    p.offer = brings(g, p);
    p.calls--;
    if (!p.offer) leaves(g, p);
  } else if (++p.t >= GOING) {
    p.at = "away";
    p.t = 0;
  }
}

function leaves(g: Game, p: Pedlar) {
  p.offer = null;
  p.at = "out";
  p.t = 0;
  if (!g.called) g.waveClock = Math.min(g.waveClock, sec(g.level.gap - ROOM));
  p.turn = p.turn ? 0 : 1;
  comesNext(p, g, g.plan.length);
}

// ---- What he brings ----

/** The most corn anyone can have in hand and still want a sack of it, or a bale turned into some. */
const FLUSH = 500;
/** Fewer than this many chickens are not worth a tonic, or cannot spare one. */
const FEW = 6;

const poorest = (g: Game) => Math.min(g.corn, g.mate?.corn ?? Infinity);
/** Whoever counts when a wave is made bigger or smaller: anyone but a boss, or Slink, of whom there is only one. */
const ordinary = (s: Spawn) => !isBoss(s.kind) && s.kind !== "slink";
const throwersIn = (g: Game, row: number) => g.birds.filter((b) => b.row === row && THROWS[b.kind]).length;

/** The bale he would have: the one in the lane that needs it least. -1 if there is none he could. */
function pawned(g: Game): number {
  const rows = g.bales.flatMap((b, row) => (b.state === "ready" ? [row] : []));
  return rows.length ? rows.reduce((a, b) => (throwersIn(g, b) > throwersIn(g, a) ? b : a)) : -1;
}
/** The spent bale he would put back: the one in the lane that needs it most. -1 if none is spent. */
function spent(g: Game): number {
  const rows = g.bales.flatMap((b, row) => (b.state === "gone" ? [row] : []));
  return rows.length ? rows.reduce((a, b) => (throwersIn(g, b) < throwersIn(g, a) ? b : a)) : -1;
}
/** Whoever he would have in exchange: of those who throw and have not been promoted, the one who cost most. He has an eye for it. */
export function goesHome(g: Game): Bird | undefined {
  const all = g.birds.filter((b) => THROWS[b.kind] && !b.rank && b.col !== g.barrow?.col);
  return all.length ? all.reduce((a, b) => (b.paid > a.paid ? b : a)) : undefined;
}

/** Whether a bargain makes sense in the yard as it is: there is something to be had by it, and something to lose. */
export function bargainFits(g: Game, id: BargainId): boolean {
  const bales = !g.level.hard;
  /** There is a wave after the next, and it is not the last. */
  const two = g.wave + 1 < g.plan.length - 1;
  switch (id) {
    case "sack": return poorest(g) < FLUSH;
    // On Easy a bale that goes is put back for nothing.
    case "pawn": return bales && !g.level.easy && poorest(g) < FLUSH && pawned(g) >= 0;
    case "fresh": return g.level.sky > 0 && g.tally.used.filter((k) => g.recharge[k] > 0).length >= 2;
    case "brisk": return true;
    case "straw": return bales && spent(g) >= 0 && g.birds.length > FEW && !!goesHome(g);
    case "cob": return takesMarks(g.level);
    case "ribbon": return g.birds.some((b) => RANKS[b.kind] && !b.rank);
    case "thin": return two && g.plan[g.wave].spawns.filter(ordinary).length >= 3;
    case "tea": return two && g.birds.filter((b) => THROWS[b.kind]).length >= FEW;
    case "tonic": return poorest(g) >= TERMS.tonic.corn && g.birds.length >= FEW;
  }
}

/** Two of those that make sense, of different sorts and not seen yet tonight, or null when there are not two. */
function brings(g: Game, p: Pedlar): BargainId[] | null {
  const pool = BARGAIN_ORDER.filter((id) => !p.shown.includes(id) && bargainFits(g, id));
  const draw = (from: readonly BargainId[]) => from[Math.floor(next(p) * from.length)];
  const first = draw(pool);
  const others = pool.filter((id) => BARGAINS[id].sort !== BARGAINS[first].sort);
  if (!others.length) return null;
  const offer = [first, draw(others)];
  p.shown.push(...offer);
  return offer;
}

// ---- What comes of it ----

/** Takes one of the two, or with null neither of them, and lets the yard move again. */
export function strike(g: Game, id: BargainId | null): boolean {
  const p = g.pedlar;
  if (!p?.offer || (id && !p.offer.includes(id)) || (g.mate && g.who !== p.turn)) return false;
  p.took = !!id;
  if (id) {
    p.struck.push({ id, wave: g.wave, left: id === "fresh" ? sec(TERMS.fresh.dry) : Number(id === "ribbon") });
    settleUp(g, p, id);
  }
  g.events.push({ type: "bargain", id });
  leaves(g, p);
  return true;
}

/** Corn for everyone who is playing, or from them. */
function corn(g: Game, n: number) {
  g.corn = Math.max(0, g.corn + n);
  if (g.mate) g.mate.corn = Math.max(0, g.mate.corn + n);
}

/** What is done there and then. Whatever goes on for longer is asked about as it is wanted: see below. */
function settleUp(g: Game, p: Pedlar, id: BargainId) {
  switch (id) {
    case "sack":
      corn(g, TERMS.sack.corn);
      return more(g, p, g.wave, TERMS.sack.more);
    case "pawn": {
      const row = pawned(g);
      if (row < 0) return;
      corn(g, TERMS.pawn.corn);
      g.bales[row] = { ...g.bales[row], state: "gone" };
      return;
    }
    case "fresh":
      for (const cards of [g.recharge, g.mate?.recharge]) for (const k in cards) cards[k as FlockId] = 0;
      return;
    case "straw": {
      const [row, b] = [spent(g), goesHome(g)];
      if (row < 0 || !b) return;
      g.birds.splice(g.birds.indexOf(b), 1);
      // It guards the lane like one that is paid for, and is no more counted for a star than that is.
      g.bales[row] = { ...READY, rebuilt: (g.bales[row].rebuilt ?? 0) + 1 };
      g.events.push({ type: "shoo", row: b.row, col: b.col, back: 0 }, { type: "rebuild", row });
      return;
    }
    case "cob":
      g.gold++;
      for (let i = g.wave; i < g.plan.length; i++) g.plan[i] = markAnother(g.level, g.plan[i], p);
      return;
    case "thin":
      fewer(g, p, g.wave, TERMS.thin.less);
      return more(g, p, g.wave + 1, TERMS.thin.more);
    case "tonic":
      corn(g, -TERMS.tonic.corn);
      for (const b of g.birds) b.hp = b.maxHp = Math.round(b.maxHp * TERMS.tonic.hp);
  }
}

/** Makes a wave bigger by a share of what it was, with more of the same down any lane. */
function more(g: Game, p: Pedlar, i: number, by: number) {
  const { big, spawns } = g.plan[i];
  const all = spawns.filter(ordinary);
  const n = Math.max(1, Math.round(all.length * by));
  const dry = Array.from({ length: ROWS }, (_, r) => r).filter((r) => !isPond(g.level, r));
  const extra = !all.length ? [] : Array.from({ length: n }, (_, j): Spawn => {
    const { at, kind } = all[Math.floor(((j + next(p)) * all.length) / n)];
    // A mole cannot tunnel under water.
    const row = kind === "mole" ? dry[Math.floor(next(p) * dry.length)] : Math.floor(next(p) * ROWS);
    return { at: at + sec(0.4 + next(p) * 1.2), kind, row };
  });
  g.plan[i] = { big, spawns: [...spawns, ...extra].sort((a, b) => a.at - b.at) };
}

/** And smaller, by letting that share of them stay at home. */
function fewer(g: Game, p: Pedlar, i: number, by: number) {
  const { big, spawns } = g.plan[i];
  const stays = spawns.filter(ordinary);
  const home = new Set<Spawn>();
  for (let n = Math.round(stays.length * by); n > 0; n--) home.add(stays.splice(Math.floor(next(p) * stays.length), 1)[0]);
  g.plan[i] = { big, spawns: spawns.filter((s) => !home.has(s)) };
}

const taken = (g: Game, id: BargainId) => g.pedlar?.struck.find((s) => s.id === id);

/** What strong tea does to those who throw in this wave: quicker in the one after it was drunk, slower in the next, and nothing before or since. */
function tea(g: Game): number {
  const s = taken(g, "tea");
  return !s ? 1 : g.wave === s.wave + 1 ? TERMS.tea.quick : g.wave === s.wave + 2 ? TERMS.tea.slow : 1;
}

/** What has been struck and does something to a chicken's numbers. */
export function bargainMods(g: Game, kind: FlockId): Partial<Mods> {
  const out: Partial<Mods> = {};
  if (taken(g, "brisk")) out.recharge = TERMS.brisk.rest;
  if (taken(g, "ribbon")) out.cost = TERMS.ribbon.dearer;
  if (taken(g, "tonic")) out.hp = TERMS.tonic.hp;
  if (THROWS[kind]) out.pace = tea(g);
  return out;
}

/** No corn falls from the sky just now. */
export const isDry = (g: Game) => !!taken(g, "fresh")?.left;
/** Nothing is paid for sending a wave early. */
export const noBonus = (g: Game) => !!taken(g, "brisk");
/** A promotion has been paid for already, and what sees that it is the only one. */
export const freeRibbon = (g: Game) => !!taken(g, "ribbon")?.left;
export function spendRibbon(g: Game) {
  const s = taken(g, "ribbon");
  if (s) s.left = 0;
}
/** Bales he has put back, which make none that are paid for any dearer. */
export const hisBales = (g: Game) => (taken(g, "straw") ? 1 : 0);

/** Those that have been struck and still count for something, and what they come to now. */
export function stillStruck(g: Game): { id: BargainId; line: string }[] {
  return (g.pedlar?.struck ?? []).flatMap(({ id, wave, left }) => {
    const { still } = BARGAINS[id];
    const over = id === "sack" ? g.wave > wave : id === "thin" ? g.wave > wave + 1 : id === "tea" ? g.wave > wave + 2 : id === "fresh" && !left;
    if (!still || over) return [];
    return [{ id, line: id === "ribbon" && left ? `The next promotion is free. ${still}` : still }];
  });
}
