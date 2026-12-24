import type { FlockId, Game, Level, RaiderId, Terrain, Way, WayDeal, WayMove } from "../core/types";
import { DEALT, FLOCK_ORDER, LOADOUT } from "../birds/flock";
import { fork, next, weighted } from "../core/rng";
import { DRAFT_BOONS, DRAFT_START, DRAFT_THROWERS, draftBoonUseful } from "./draft";
import { ROWS } from "../core/grid";

// The winding road: a run over a small map that forks. At each step the player picks which of the places ahead to go
// to next: a yard to hold, a hard one that pays better, or somewhere to stop. The flock starts as Goldie and Henrietta
// and is built up on the way, spent bales stay spent, and some of the corn left over in a yard goes along in a purse
// for the trader. The first yard lost ends it, and the last place on every way is the same yard with the same boss.
// The player's own flock and its upgrades stay at home, as they do for Scratch flock.
//
// The map, the yards, their raids and everything offered are worked out from the run's seed and what has been done in
// it. What has been done is kept as a list of moves, so a kept run is read back by making them again: one that could
// not have been played cannot be read, and there is nothing to be had by leaving and coming back.

export const WINDING_ID = 160;
export const WINDING_NAME = "The winding road";
/** Places on every way from one end to the other, the last yard among them. */
export const WAY_STEPS = 8;
const LAST = WAY_STEPS - 1;
/** The most corn the purse holds. */
export const PURSE_MOST = 200;
/** What a yard held puts in it: a quarter of what was left over, but never less than this nor more than that. A hard one has some of its own on top. */
export const PURSE_YARD = { least: 30, most: 60, share: 0.25, hard: 40 };
/** Picks after a hard yard. After any other it is one. */
export const HARD_PICKS = 2;

export type PlaceKind = "yard" | "hard" | "rest" | "trader" | "meet" | "boss";

/** A place on the map. */
export interface WayPlace {
  step: number;
  across: number;
  kind: PlaceKind;
  /** The places in the next step it leads to. */
  to: number[];
  name: string;
  /** What is hard about a hard yard, in a word or two. */
  twist?: string;
  /** The yard, if it is one, but for who there is to hold it. */
  level?: Level;
}
export type WayMap = readonly (readonly WayPlace[])[];

/** A generator of its own for each thing there is to work out: which try at the map, and at each place the yard and what is offered. The raids are the fourth, and levels.ts sees to those. */
const MAPS = 4096, YARDS = 1024, STOCK = 3072;
const boxFor = (seed: number, what: number, step = 0, across = 0) => ({ seed: fork(seed, what + step * 4 + across) });

// ---- The map ----

/** What a place on the way may be, and how often. */
const KINDS = { yard: 0.42, hard: 0.2, rest: 0.12, trader: 0.16, meet: 0.1 };
const THREE_WIDE = 0.6;
export const isFight = (kind: PlaceKind) => kind === "yard" || kind === "hard" || kind === "boss";

/** Which places in one step lead to which in the next: a walk down both at once, so that no two paths cross, every place is come to, and none leads to more than two. */
function join(box: { seed: number }, from: number, to: number): number[][] {
  const out = Array.from({ length: from }, () => [] as number[]);
  let a = 0, b = 0;
  out[0].push(0);
  while (a < from - 1 || b < to - 1) {
    const roll = next(box);
    // Along, down or both, as far as there is room. A place that leads to two already has no room for a third.
    const down = b < to - 1 && out[a].length < 2;
    if (a === from - 1 || (down && roll < 0.45)) b++;
    else if (b === to - 1 || (roll < 0.7 && from - a > 1 && to - 1 - b <= 2 * (from - 1 - a) - 1)) a++;
    else { a++; b++; }
    out[a].push(b);
  }
  return out;
}

/** Every way through, as the places come to. */
export function waysOf(map: WayMap): WayPlace[][] {
  const from = (p: WayPlace): WayPlace[][] => (p.step === LAST ? [[p]] : p.to.flatMap((n) => from(map[p.step + 1][n]).map((rest) => [p, ...rest])));
  return map[0].flatMap(from);
}

/**
 * What each way has to be before the last yard of all: so many yards, no more than so many of them hard, the trader
 * once or twice, the other two sorts of stop once at most, and forks enough to pick between.
 */
const FIGHTS = [4, 5] as const;
const HARD_MOST = 2;
const FORKS = 3;

/** What matters of the way to a place: how many of each kind there have been. */
type Count = Record<PlaceKind, number>;
const NONE: Count = { yard: 0, hard: 0, rest: 0, trader: 0, meet: 0, boss: 0 };

/** Whether a way is a fair mix as far as `step`, or could still come to be one. */
const fairSoFar = (n: Count, step: number) =>
  n.yard + n.hard <= FIGHTS[1] && n.yard + n.hard + LAST - 1 - step >= FIGHTS[0] && n.hard <= HARD_MOST && n.trader <= 2 && n.rest < 2 && n.meet < 2
  && (step < LAST - 1 || n.trader > 0);

/**
 * The ways to each place of a step, from those to each place of the one before, or null if any would not be fair: no
 * two stops come one after the other, and those that come to the same thing are counted once.
 */
function walk(map: WayMap, step: number, before: readonly Count[][]): Count[][] | null {
  const out = map[step].map(() => new Map<string, Count>());
  for (const p of map[step - 1]) for (const to of p.to) {
    const { kind } = map[step][to];
    if (!isFight(kind) && !isFight(p.kind)) return null;
    for (const was of before[p.across]) {
      const n = { ...was, [kind]: was[kind] + 1 };
      if (!fairSoFar(n, step)) return null;
      out[to].set(Object.values(n).join(), n);
    }
  }
  return out.map((m) => [...m.values()]);
}

/** The fewest forks there are on any way from a place to the end. */
const forksFrom = (map: WayMap, { step, to }: WayPlace): number => (step === LAST ? 0 : Math.min(...to.map((n) => forksFrom(map, map[step + 1][n]))) + (to.length > 1 ? 1 : 0));

/** Whether a step has something to pick between: not all of one kind, and no fork that leads to the same sort of stop both ways. */
const choosy = (map: WayMap, step: number) =>
  map[step].some((p) => p.kind !== map[step][0].kind)
  && map[step - 1].every(({ to: [a, b] }) => b === undefined || isFight(map[step][a].kind) || map[step][a].kind !== map[step][b].kind);

/** Goes at a step this many times before the whole map is begun again. */
const GOES = 40;

/**
 * One try at a map: how wide each step is, what leads where, and then what is there, a step at a time so that each fits
 * what comes before it. The first step is yards, since there is nothing to stop for yet. One way through has nothing
 * hard on it, and one as much as there may be. Null if it came to nothing.
 */
function sketch(box: { seed: number }): WayPlace[][] | null {
  const wide = Array.from({ length: WAY_STEPS }, (_, s) => (s === 0 ? 2 : s === LAST ? 1 : next(box) < THREE_WIDE ? 3 : 2));
  const map = wide.map((n, step) => {
    const to = step === LAST ? [[]] : join(box, n, wide[step + 1]);
    return to.map((to, across): WayPlace => ({ step, across, to, kind: step === LAST ? "boss" : "yard", name: "" }));
  });
  if (map[0].some((p) => forksFrom(map, p) < FORKS)) return null;
  let ways: Count[][] = map[0].map(() => [{ ...NONE, yard: 1 }]);
  for (let step = 1; step < LAST; step++) {
    let on: Count[][] | null = null;
    for (let n = 0; !on; n++) {
      if (n === GOES) return null;
      for (const p of map[step]) p.kind = weighted(box, KINDS);
      on = choosy(map, step) ? walk(map, step, ways) : null;
    }
    ways = on;
  }
  const hard = ways.flat().map((n) => n.hard);
  return Math.min(...hard) === 0 && Math.max(...hard) === HARD_MOST ? map : null;
}

let drawn: { seed: number; map: WayMap } | null = null;
/** The map of a run. Most tries at one are not fair, so it goes on until one is. */
export function wayMap(seed: number): WayMap {
  if (drawn?.seed === seed) return drawn.map;
  let map: WayPlace[][] | null = null;
  for (let n = 0; !map; n++) map = sketch(boxFor(seed, MAPS + n));
  const names = [...NAMES];
  const box = boxFor(seed, MAPS - 1);
  for (const p of map.flat()) {
    p.name = p.kind === "yard" || p.kind === "hard" ? names.splice(Math.floor(next(box) * names.length), 1)[0] : p.kind === "boss" ? "The end of the road" : STOPS[p.kind];
    if (isFight(p.kind)) Object.assign(p, yardAt(seed, p));
  }
  drawn = { seed, map };
  return map;
}

const NAMES = [
  "Nettle Corner", "Long Acre", "Thistle Bank", "Rook Hill", "Barley End", "Mill Side", "The Old Orchard", "Bramble Yard", "Pigeon Loft", "Cold Trough", "Cartwheel Farm", "Dock Leaf Lane",
  "Hollow Oak", "The Goose Green", "Tinker's Rest", "Crooked Gate", "Stony Piece", "Harrow Field", "Widow's Croft", "Lower Muckle",
] as const;
const STOPS = { rest: "The hay barn", trader: "The trader", meet: "Somebody by the road" };

// ---- The yards ----

interface Step {
  time: Level["time"];
  corn: number;
  sky: number;
  waves: number;
  to: number;
  bigEvery: number;
  /** How many kinds of raider come besides foxes. */
  kinds: number;
}

/** What a yard is like at each step, whatever has been done before it: a flock on any way there has had about as much chance to grow. The last is the boss's. */
const STEPS: readonly Step[] = [
  { time: "day", corn: 150, sky: 9, waves: 6, to: 3.2, bigEvery: 6, kinds: 1 },
  { time: "day", corn: 150, sky: 9, waves: 7, to: 6.8, bigEvery: 3, kinds: 1 },
  { time: "day", corn: 175, sky: 9, waves: 7, to: 9.8, bigEvery: 3, kinds: 2 },
  { time: "dusk", corn: 200, sky: 9, waves: 8, to: 14, bigEvery: 4, kinds: 2 },
  { time: "dusk", corn: 225, sky: 9, waves: 8, to: 18.5, bigEvery: 4, kinds: 3 },
  { time: "dusk", corn: 250, sky: 10, waves: 8, to: 22.5, bigEvery: 4, kinds: 3 },
  { time: "night", corn: 275, sky: 11, waves: 8, to: 26, bigEvery: 4, kinds: 3 },
  { time: "night", corn: 300, sky: 11, waves: 9, to: 25, bigEvery: 4, kinds: 4 },
];

/**
 * Who may come besides foxes, none of them wanting any one chicken to answer it: how often, how far into the night, and
 * the first step they are seen in. Whoever joins the game later is not here, or roads already begun would change.
 */
const EXTRAS: readonly [RaiderId, number, number, number][] = [
  ["bucket", 0.4, 0.15, 0], ["weasel", 0.4, 0.15, 0], ["magpie", 0.2, 0.2, 1], ["hawk", 0.35, 0.25, 2], ["badger", 0.3, 0.35, 3],
  ["coat", 0.25, 0.3, 3], ["hedgehog", 0.22, 0.35, 4], ["newt", 0.22, 0.3, 4],
];
const LINES: Record<Level["time"], readonly string[]> = {
  day: ["Open grass, and a gap in the hedge.", "Nobody has kept chickens here for years. The foxes remember."],
  dusk: ["The light is going, and there is somebody at the gate.", "A good yard, if you can keep it till morning."],
  night: ["Not a lamp lit for miles.", "The end is close now. So are they."],
};

/** What makes a hard yard hard. Its raids are bigger as well. */
const HARDER = 1.08;
const TWISTS: readonly { twist: string; line: string; on(l: Level): Partial<Level> }[] = [
  { twist: "Rain", line: "It has rained here all week, and it has not finished.", on: (l) => ({ storm: { every: 11, most: 12 }, terrain: { ...l.terrain, mud: l.terrain?.mud ?? [[2, 6]] } }) },
  { twist: "Fog", line: "Fog, most of the way to the henhouse door.", on: (l) => ({ terrain: { ...l.terrain, fog: 6 }, to: l.to / HARDER }) },
  { twist: "Quick feet", line: "Everything that comes over this fence comes at a run.", on: () => ({ haste: 1.15 }) },
  { twist: "Little corn", line: "Somebody has been at the corn store before you.", on: (l) => ({ startCorn: l.startCorn - 100, sky: l.sky * 1.35 }) },
  { twist: "A crowd", line: "The foxes here have brought their cousins.", on: (l) => ({ to: l.to * 1.12 }) },
];

const BOSSES: readonly { boss: RaiderId; to: number; line: string }[] = [
  { boss: "reynard", to: 24, line: "The last yard. Reynard has been ahead of you all the way, and he is waiting." },
  { boss: "bruin", to: 26, line: "The last yard, and it belongs to a bear." },
];
/** Who waits at the end of a run's road. */
export const wayBoss = (seed: number): RaiderId => wayMap(seed)[LAST][0].level!.boss!;

/** Fog on half the ordinary night yards. A hard one has its twist, which is enough. */
const FOG_FROM = 7;

function yardAt(seed: number, { step, across, kind, name }: WayPlace): Pick<WayPlace, "level" | "twist"> {
  const s = STEPS[step];
  const box = boxFor(seed, YARDS, step, across);
  const one = <T>(list: readonly T[]) => list[Math.floor(next(box) * list.length)];
  const pool: Level["pool"] = { fox: [1, 0] };
  const open = EXTRAS.filter(([, , , from]) => from <= step);
  while (Object.keys(pool).length - 1 < s.kinds && open.length) {
    const [k, weight, from] = open.splice(Math.floor(next(box) * open.length), 1)[0];
    pool[k] = [weight, from];
  }
  const mud: [number, number][] = [];
  const patches = step ? Math.floor(next(box) * 4) : 0;
  for (let i = 0; i < patches * 3 && mud.length < patches; i++) {
    const at: [number, number] = [Math.floor(next(box) * ROWS), 3 + Math.floor(next(box) * 4)];
    if (!mud.some(([r, c]) => r === at[0] && c === at[1])) mud.push(at);
  }
  const terrain: Terrain = { ...(mud.length && { mud }), ...(s.time === "night" && kind === "yard" && next(box) < 0.5 && { fog: FOG_FROM }) };
  const level: Level = {
    id: WINDING_ID, name, line: one(LINES[s.time]), time: s.time,
    startCorn: s.corn, sky: s.sky, lull: 24, gap: 24, waves: s.waves, from: step ? 1.5 : 1, to: s.to, bigEvery: s.bigEvery, pool, terrain,
  };
  if (kind === "boss") return { level: { ...level, ...one(BOSSES) } };
  if (kind !== "hard") return { level };
  const { twist, line, on } = one(TWISTS);
  const more = { ...level, to: level.to * HARDER };
  return { twist, level: { ...more, line, ...on(more) } };
}

// ---- Where a run stands ----

/** The place the run has come to, or null before the first. */
export const wayPlace = (w: Way): WayPlace | null => (w.path.length ? wayMap(w.seed)[w.path.length - 1][w.path[w.path.length - 1]] : null);
/** The places that can be gone to next, which is none while there is something to see to where it is. */
export function wayAhead(w: Way): readonly WayPlace[] {
  if (w.at !== "road") return [];
  const here = wayPlace(w), map = wayMap(w.seed);
  return here ? here.to.map((n) => map[here.step + 1][n]) : map[0];
}

export const newWay = (seed: number): Way => ({
  seed, log: [], path: [], at: "road", stock: [], took: [], left: 0, birds: [...DRAFT_START], ups: [], second: [], boons: [], gone: [], corn: 0,
  held: 0, score: 0,
});

/** The yard a run has come to, with its flock. Where it has stopped somewhere else, the last yard stands in, for whoever only wants to know whose run it is. */
export const wayYard = (w: Way): Level => ({ ...(wayPlace(w)?.level ?? wayMap(w.seed)[LAST][0].level!), given: [...w.birds], way: w });

/** Sets a new yard up as the run has left things: its boons, its spent bales, and the upgrades come by on the way in place of the player's own. */
export function startWay(g: Game) {
  const w = g.level.way!;
  g.upgrades = [...w.ups];
  g.second = [...w.second];
  g.both = [];
  g.boons = [...w.boons];
  for (const row of w.gone) g.bales[row].state = "gone";
}

/** What a purse gains from the yard it has come to, once that is held, with so much from what was left over: what a hard one has on top is counted, and what there is no room for is not. */
export const purseGets = (w: Way, corn: number) => Math.min(PURSE_MOST - w.corn, corn + (wayPlace(w)!.kind === "hard" ? PURSE_YARD.hard : 0));

/** Corn for the purse from a yard that has been held. What came back for chickens sent home is not counted, or the yard would be sold every sunrise. */
export const intoPurse = (g: Game): number => {
  const over = Math.floor((Math.max(0, g.corn - g.tally.refund) * PURSE_YARD.share) / 5) * 5;
  return Math.max(PURSE_YARD.least, Math.min(PURSE_YARD.most, over));
};

// ---- What is offered ----

/** Who may join on the way. Ember is for the cold, and there is none. Whoever joins the game later is left out, or roads already begun would change. */
const JOINERS: readonly FlockId[] = [...DEALT, "flo", "maggie", "dolly"];
const WAY_BOONS = DRAFT_BOONS.filter((id) => id !== "bale");
/** What the trader asks. */
export const PRICES = { bird: 90, boon: 70, up: 50, bale: 40 };
/** What a stop pays anyone who wants nothing else there. */
const FOR_CORN = 50;
/** How often there are two chickens and not one among the three after a yard. */
const TWO_BIRDS = 0.6;

/** Whether one of the things on offer can be had by the run as it stands: there is room for her, a bale to put back or to give, and the corn. */
export function canTake(w: Way, d: WayDeal): boolean {
  return (d.bird === undefined || (!w.birds.includes(d.bird) && w.birds.length < LOADOUT))
    && (d.up === undefined || (w.birds.includes(d.up) && !w.ups.includes(d.up)))
    && (d.boon === undefined || draftBoonUseful(w, d.boon))
    && ((d.bales ?? 0) <= 0 || w.gone.length > 0) && w.gone.length - (d.bales ?? 0) <= ROWS
    && w.corn + (d.corn ?? 0) >= 0;
}

/** What there is where the run has come to, once a yard there has been held. */
function stockAt(w: Way, place: WayPlace): WayDeal[] {
  const box = boxFor(w.seed, STOCK, place.step, place.across);
  const draw = <T>(from: T[]): T | undefined => from.splice(Math.floor(next(box) * from.length), 1)[0];
  let birds = w.birds.length < LOADOUT ? JOINERS.filter((k) => !w.birds.includes(k)) : [];
  const boons = WAY_BOONS.filter((id) => draftBoonUseful(w, id));
  const ups = w.birds.filter((k) => !w.ups.includes(k));
  const room = LOADOUT - w.birds.length;
  /** Until someone has joined who throws harder than Henrietta, the first chicken on offer is one who does. */
  let weak = !DRAFT_THROWERS.some((k) => w.birds.includes(k));
  const bird = (): WayDeal[] => {
    const k = draw(weak ? birds.filter((k) => DRAFT_THROWERS.includes(k)) : [...birds]);
    weak = false;
    birds = birds.filter((b) => b !== k);
    return k ? [{ bird: k }] : [];
  };
  const boon = (): WayDeal[] => {
    const id = draw(boons);
    return id ? [{ boon: id }] : [];
  };
  const up = (): WayDeal[] => {
    const k = draw(ups);
    return k ? [{ up: k, second: next(box) < 0.5 }] : [];
  };
  const priced = (d: WayDeal[], corn: number) => d.map((o) => ({ ...o, corn: -corn }));
  const paid: WayDeal = { corn: FOR_CORN };
  switch (place.kind) {
    case "yard": case "hard": {
      // One more to choose from where two are taken, and enough boons that there is always a second.
      const n = place.kind === "hard" ? 4 : 3;
      const two = n === 4 || next(box) < TWO_BIRDS;
      const out = [...bird(), ...(two && room > 1 ? bird() : [])].sort((a, b) => FLOCK_ORDER.indexOf(a.bird!) - FLOCK_ORDER.indexOf(b.bird!));
      if (w.gone.length && next(box) < 0.35) out.push({ bales: 1 });
      while (out.length < n && boons.length) out.push(...boon());
      while (out.length < n) out.push(paid);
      return out;
    }
    case "trader": return [
      ...priced(bird(), PRICES.bird), ...priced(boon(), PRICES.boon), ...priced(up(), PRICES.up),
      ...(w.gone.length ? [{ bales: 1, corn: -PRICES.bale }] : priced(boon(), PRICES.boon)),
    ];
    case "rest": return [...(w.gone.length ? [{ bales: ROWS }] : []), ...up(), ...(w.gone.length ? [] : up()), paid].slice(0, 2);
    default: {
      const bare = w.gone.length === ROWS;
      const met = [...(room && !bare ? ["stray"] : []), ...(w.gone.length ? ["cart"] : []), ...(ups.length && boons.length && !bare ? ["wise"] : [])];
      const who = draw(met);
      return who === "stray"
        ? [...bird().map((d) => ({ ...d, bales: -1 })), paid]
        : who === "cart" ? [{ bales: 2 }, paid] : who === "wise" ? [...boon().map((d) => ({ ...d, bales: -1 })), ...up()] : [...up(), paid];
    }
  }
}

/** Who is met by the road, which shows in what there is to pick between. */
export const metBy = (stock: readonly WayDeal[]): "stray" | "cart" | "wise" => (stock[0]?.bird ? "stray" : stock[0]?.bales ? "cart" : "wise");

/** Bales are put back from the middle out, since that is where the last of them comes, and given up from the edges in. */
const byMiddle = (a: number, b: number) => Math.abs(a - 2) - Math.abs(b - 2) || a - b;

function take(w: Way, { bird, up, second, boon, bales = 0, corn = 0 }: WayDeal): Way {
  const gone = [...w.gone].sort(byMiddle);
  const standing = [0, 1, 2, 3, 4].filter((r) => !gone.includes(r)).sort(byMiddle);
  return {
    ...w, corn: Math.min(PURSE_MOST, w.corn + corn),
    birds: bird ? FLOCK_ORDER.filter((k) => k === bird || w.birds.includes(k)) : w.birds,
    ups: up ? [...w.ups, up] : w.ups, second: up && second ? [...w.second, up] : w.second,
    boons: boon ? [...w.boons, boon] : w.boons,
    gone: (bales >= 0 ? gone.slice(bales) : [...gone, ...standing.slice(bales)]).sort(),
  };
}

// ---- What is done ----

const whole = (n: unknown, lo: number, hi: number): n is number => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;

/** The run after a move. One that cannot be made as things stand changes nothing, and gives back the very same run. */
export function wayMove(w: Way, m: WayMove): Way {
  const done = (over: Partial<Way>): Way => ({ ...w, ...over, log: [...w.log, m] });
  switch (m.k) {
    case "go": {
      if (!wayAhead(w).some((p) => p.across === m.to)) return w;
      const to = done({ path: [...w.path, m.to], took: [] });
      const place = wayPlace(to)!;
      if (isFight(place.kind)) return { ...to, at: "yard" };
      const stock = stockAt(to, place);
      return { ...to, at: "stop", stock, left: place.kind === "trader" ? stock.length : 1 };
    }
    case "held": {
      const place = wayPlace(w);
      if (w.at !== "yard" || !place || !Array.isArray(m.gone) || !m.gone.every((r, i) => whole(r, 0, ROWS - 1) && !m.gone.slice(0, i).includes(r))) return w;
      if (!whole(m.corn, 0, PURSE_YARD.most) || !whole(m.score, 0, 1e6)) return w;
      const to = done({ held: w.held + 1, score: w.score + m.score, gone: [...m.gone].sort(), corn: w.corn + purseGets(w, m.corn) });
      return place.kind === "boss" ? { ...to, at: "end" } : { ...to, at: "stop", stock: stockAt(to, place), left: place.kind === "hard" ? HARD_PICKS : 1 };
    }
    case "take": {
      const deal = w.stock[m.n];
      if (w.at !== "stop" || !deal || w.took.includes(m.n) || !canTake(w, deal)) return w;
      const left = w.left - 1;
      const to = take(done({ left, took: [...w.took, m.n] }), deal);
      return left ? to : onward(to);
    }
    case "on": return w.at === "stop" && wayPlace(w)!.kind === "trader" ? onward(done({})) : w;
    default: return w;
  }
}
const onward = (w: Way): Way => ({ ...w, at: "road", stock: [], took: [], left: 0 });

/** Makes a run out of what was kept of one, or nothing at all if it could not have been played. What is kept is its seed and its moves, and the rest follows from them. */
export function readWay(x: unknown): Way | null {
  const { seed, log } = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  if (!whole(seed, -0x80000000, 0x7fffffff) || !Array.isArray(log) || log.length > 100) return null;
  let w = newWay(seed);
  for (const m of log) {
    const to = m && typeof m === "object" ? wayMove(w, m as WayMove) : w;
    if (to === w) return null;
    w = to;
  }
  return w;
}
