import type { Bird, BoonId, FlockId, Game, Raider, Who } from "../core/types";
import type { Mods } from "../core/stats";
import { HZ, rowsOf } from "../core/grid";
import { next } from "../core/rng";
import { READY, THROWS } from "../core/numbers";
import { RANKS } from "../birds/ranks";

// Every few waves of the endless night there is a choice of three boons, each lasting the rest of the run.
// Most change how a run is played. A few can be taken more than once, so there are always three to offer
// however long the night goes on.

interface BoonDef {
  name: string;
  line: string;
  /** What it says when one like it is already held. Only boons that can be taken again have this. */
  again?: string;
  /** The most that can be held, for one that can be taken again but not for ever. */
  most?: number;
  /** What `n` of them come to, for the list of what is held. */
  sum?(n: number): string;
  /** Over as soon as it is taken, so there is nothing to hold. */
  spent?: boolean;
}

export const BOONS: Record<BoonId, BoonDef> = {
  chilli: { name: "Chilli season", line: "Pepper costs half as much." },
  spade: { name: "Sharp spade", line: "Shelly digs in at once." },
  brambles: { name: "Brambles", line: "Raiders are hurt every time they bite Tom." },
  honey: { name: "Honey everywhere", line: "Honey also sticks to every raider within a square of the one it hits." },
  laces: { name: "Loose laces", line: "Duke's boots jolt a square further." },
  yolks: { name: "Double yolks", line: "Eggs hit half as hard again, but Goldies lay half as often." },
  quick: { name: "Short naps", line: "Every card is ready again a third sooner." },
  feathers: {
    name: "Second wind", line: "The first chicken lost each wave gets back up.", again: "One more lost chicken gets back up each wave.", most: 2,
    sum: (n) => `The first ${n} chickens lost each wave get back up.`,
  },
  cobs: { name: "Fat cobs", line: "Every cob is worth 10 more corn.", again: "Every cob is worth another 10 corn.", sum: (n) => `Every cob is worth ${n * COB_EXTRA} more corn.` },
  sack: { name: "A full sack", line: "500 corn, now.", again: "Another 500 corn, now.", spent: true },
  lull: { name: "A quiet spell", line: "Half a minute's peace before the next wave.", again: "Another half minute's peace before the next wave.", spent: true },
  bale: { name: "Fresh straw", line: "One spent bale is put back, where the raiders are nearest.", again: "Another spent bale is put back, where the raiders are nearest.", spent: true },
  ribbons: {
    name: "Cheap ribbons", line: "Promoting a chicken costs a quarter less.", again: "Promoting a chicken costs another quarter less.", most: 2,
    sum: () => "Promoting a chicken costs half as much.",
  },
  wings: { name: "Limber wings", line: "Everyone who throws does it a sixth faster." },
};

/** A choice comes after every this many waves, and is of this many. */
const BOON_EVERY = 5;
const BOON_CHOICE = 3;

const COB_EXTRA = 10;
/** What each lot of cheap ribbons takes off a promotion. */
const RIBBON_OFF = 0.25;
/** The time between throws with limber wings: a sixth more of them in the same time. */
const LIMBER = 6 / 7;
const SACK = 500;
const PEACE = 30 * HZ;
/** With this much corn in hand a sack of it is no use to anyone. */
const FLUSH = 1000;
/** How far, in squares, honey runs from the raider it hits. */
const RUNS = 1;
/** What a raider takes for each bite of Tom, with brambles round him. */
export const THORNS = 30;

const held = (boons: readonly BoonId[], id: BoonId) => boons.reduce((n, b) => n + (b === id ? 1 : 0), 0);

/** The boons picked, each once, in the order they were first picked, with how many times. */
export const boonsPicked = (boons: readonly BoonId[]): { id: BoonId; n: number }[] => [...new Set(boons)].map((id) => ({ id, n: held(boons, id) }));
/** Those of them still doing something. */
export const boonsHeld = (boons: readonly BoonId[]) => boonsPicked(boons).filter(({ id }) => !BOONS[id].spent);

export function boonMods(boons: readonly BoonId[], kind: FlockId): Partial<Mods> {
  const out: Partial<Mods> = {};
  if (boons.includes("quick")) out.recharge = 2 / 3;
  if (kind === "pepper" && boons.includes("chilli")) out.cost = 0.5;
  if (kind === "shelly" && boons.includes("spade")) out.pace = 0;
  if (kind === "duke" && boons.includes("laces")) out.reach = 1;
  if (boons.includes("yolks")) {
    if (kind === "henrietta" || kind === "pip") out.dmg = 1.5;
    if (kind === "goldie") out.pace = 2;
  }
  if (THROWS[kind] && boons.includes("wings")) out.pace = LIMBER;
  return out;
}

/** Corn added to what each cob is worth. */
export const cornBonus = (boons: readonly BoonId[]): number => held(boons, "cobs") * COB_EXTRA;

/** What is left of the price of a promotion. */
export const ribbonsOff = (boons: readonly BoonId[]): number => 1 - held(boons, "ribbons") * RIBBON_OFF;

/** The raiders a pot of honey sticks to: the one it hits, and with runny honey those round it. */
export function honeyed(g: Game, struck: Raider): Raider[] {
  if (!g.boons.includes("honey")) return [struck];
  return g.raiders.filter((r) => r === struck || (!r.under && Math.abs(r.row - struck.row) <= 1 && Math.abs(r.x - struck.x) <= RUNS));
}

/** Whether a chicken who has just been lost gets back up. She does it where she stood, as good as new. */
export function getsUp(g: Game, b: Bird): boolean {
  const n = held(g.boons, "feathers");
  if (!n) return false;
  if (g.risen.wave !== g.wave) g.risen = { wave: g.wave, n: 0 };
  if (g.risen.n >= n) return false;
  g.risen.n++;
  b.hp = b.maxHp;
  b.hurt = 0;
  g.events.push({ type: "getUp", row: b.row, col: b.col, kind: b.kind });
  return true;
}

/** The spent bale to put back: the lane whose nearest raider is furthest along, or the top one if they are all quiet. -1 if none is spent. */
function spentBale(g: Game): number {
  let best = -1;
  let near = Infinity;
  for (let row = 0; row < rowsOf(g.level); row++) {
    if (g.bales[row].state !== "gone") continue;
    const x = g.raiders.reduce((m, r) => (r.row === row && r.kind !== "magpie" ? Math.min(m, r.x) : m), 99);
    if (x < near) {
      near = x;
      best = row;
    }
  }
  return best;
}

/** Whether a boon would do anything for this run. The six cards are not known here, so the birds called out so far stand in for them. */
export function boonUseful(g: Game, id: BoonId): boolean {
  const { again, most = again ? Infinity : 1 } = BOONS[id];
  if (held(g.boons, id) >= most) return false;
  const uses = (...kinds: FlockId[]) => kinds.some((k) => g.tally.used.includes(k));
  switch (id) {
    case "chilli": return uses("pepper");
    case "spade": return uses("shelly");
    case "brambles": return uses("tom");
    case "honey": return uses("clover");
    case "laces": return uses("duke");
    case "yolks": return uses("henrietta", "pip");
    case "sack": return Math.min(g.corn, g.mate?.corn ?? Infinity) < FLUSH;
    case "bale": return spentBale(g) >= 0;
    case "ribbons": return g.tally.used.some((k) => RANKS[k]);
    case "wings": return g.tally.used.some((k) => THROWS[k]);
    default: return true;
  }
}

/** Called when an endless wave is about to start. Returns true, having set `g.offer`, if there is a choice to make first. */
export function offerBoons(g: Game): boolean {
  if (g.wave === 0 || g.wave % BOON_EVERY !== 0 || g.offered === g.wave) return false;
  const pool = (Object.keys(BOONS) as BoonId[]).filter((id) => boonUseful(g, id));
  // Late on, with everything else taken and corn to spare, there may be only two left: then more corn makes up the three.
  if (pool.length < BOON_CHOICE) pool.push("sack");
  const offer: BoonId[] = [];
  while (offer.length < BOON_CHOICE && pool.length) offer.push(...pool.splice(Math.floor(next(g) * pool.length), 1));
  g.offered = g.wave;
  g.offer = offer;
  g.events.push({ type: "offer", boons: offer });
  return true;
}

/** With two playing they pick by turns, the host first, and what is picked is for them both. Alone it is always the player. */
export const boonPicker = (g: Game): Who => (g.mate && g.offered % (2 * BOON_EVERY) === 0 ? 1 : 0);

/** Takes one of the boons on offer, and lets the yard move again. */
export function takeBoon(g: Game, id: BoonId): boolean {
  if (!g.offer?.includes(id) || (g.mate && g.who !== boonPicker(g))) return false;
  g.offer = null;
  g.boons.push(id);
  g.events.push({ type: "boon", boon: id });
  if (id === "sack") {
    g.corn += SACK;
    if (g.mate) g.mate.corn += SACK;
  }
  if (id === "lull") {
    // The wave that was due is put off, though it can still be sent for.
    g.called = false;
    g.waveClock = g.level.gap * HZ - PEACE;
  }
  if (id === "bale") {
    const row = spentBale(g);
    g.bales[row] = { ...g.bales[row], ...READY };
    g.events.push({ type: "rebuild", row });
  }
  return true;
}
