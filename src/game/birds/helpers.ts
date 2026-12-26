import type { Bird, FlockId, Game, Level, Raider } from "../core/types";
import { credit, spoil } from "../core/doings";
import { seesTo } from "../core/sight";
import { modsFor, withNeighbours, type Mods } from "../core/stats";
import { inBarrow, rolling } from "../core/ground";
import { crossingIn } from "../nights/crossing";
import { COLS, HZ, isFar, sec } from "../core/grid";
import { isTagging } from "../raiders/acts";
import { isBoss, isStubborn } from "../raiders/basics";

// Three who win nothing by themselves and make the others better at it: Flo the nurse, Maggie with her magnet, and
// Dolly, who has raiders come over to her. What each does on her own is here, and so is what her power and a golden
// cob have her do more of.

/**
 * Flo's plasters and being gawped at both came long after the two of them did. Where what somebody has done is held up
 * against what was done before that, they are as they always were: on the winding road, in the boss rush, and in any
 * yard that comes out of a date, a code or a hat.
 */
export const fusses = (l: Level): boolean => !(l.way || l.rush || l.draft || l.daily || l.own || l.versus || (l.given && l.set !== "hers"));
/** All there is to say of them there. */
export const OLD_WAYS: Partial<Record<FlockId, string>> = {
  flo: "Flo mends whoever is worst hurt in the squares round her.", dolly: "Raiders in the lanes beside Dolly come over into hers.",
};

// ---- Flo ----

/** Seconds between one mending and the next, and how much health each gives back. It is so much and not a share, so it puts a hen right at one go and only holds Tom up a while longer. */
export const FLO_EVERY = 4;
export const FLO_MEND = 150;
/** Ticks before the same chicken can be mended again, whoever by, or a ring of Flos would make a wall that nothing could eat. */
export const BALM = 2.4 * HZ;
/** What a plaster leaves of a bite. She has one on for as long as she cannot be mended again, so there is nothing more to keep count of. */
export const PLASTER = 2 / 3;
/** However many are looking after her, this much of a bite gets through, or somebody could stand in front of a wolf for good. */
const LEAST = 0.5;
/** Those who are walls already. There is not a plaster big enough. */
const TOO_BIG: readonly FlockId[] = ["tom", "dolly"];
/** What her power gives everyone in three lanes. */
const ROUNDS = 250;
/** For how long nothing hurts anybody after her cob, in ticks. */
const MATRON = 3 * HZ;

/** Those a mending would do any good. A Pepper is past helping. */
const poorly = (g: Game) => g.birds.filter((o) => o.hp > 0 && o.hp < o.maxHp && o.kind !== "pepper");

function mendOne(g: Game, b: Bird, o: Bird, by: number) {
  const n = Math.min(by, o.maxHp - o.hp);
  o.hp += n;
  o.balm = BALM;
  credit(g, b, "helped", n);
  g.events.push({ type: "mend", row: o.row, col: o.col, big: true });
}

/** Whether she has one of Flo's plasters on. */
export const hasPlaster = (g: Game, b: Bird) => b.balm > 0 && !TOO_BIG.includes(b.kind) && fusses(g.level);
/** What is left of a bite of `whole` once a plaster has had its share of what the others have left of it. */
export const plastered = (g: Game, b: Bird, bite: number, whole: number) => (hasPlaster(g, b) ? Math.min(bite, Math.max(Math.round(bite * PLASTER), Math.round(whole * LEAST))) : bite);

/** Flo sees to whoever within a square of her has the smallest share of her health left, and to herself only when there is nobody else. */
export function nurse(g: Game, b: Bird, mods: Mods) {
  if (b.cd > 0) return;
  const near = poorly(g).filter((o) => !(o.balm > 0) && Math.abs(o.row - b.row) <= 1 && Math.abs(o.col - b.col) <= 1);
  const others = near.filter((o) => o !== b);
  if (!near.length) return;
  mods = withNeighbours(g, b, mods, true);
  // The second promotion does the whole ward at once.
  const whom = b.rank === 2 ? near : [(others.length ? others : near).reduce((a, o) => (o.hp / o.maxHp < a.hp / a.maxHp ? o : a))];
  for (const o of whom) mendOne(g, b, o, FLO_MEND * mods.dmg);
  b.cd = sec(FLO_EVERY * mods.pace);
  b.act = 0;
  spoil(g, b.id);
}

/** Who her power would do some good: anyone hurt in three lanes. */
export const wardOf = (g: Game, b: Bird) => poorly(g).filter((o) => Math.abs(o.row - b.row) <= 1);
export const rounds = (g: Game, b: Bird) => wardOf(g, b).forEach((o) => mendOne(g, b, o, ROUNDS));
export function matron(g: Game, b: Bird) {
  for (const o of poorly(g)) mendOne(g, b, o, o.maxHp);
  for (const o of g.birds) if (o.kind !== "pepper") o.proof = Math.max(o.proof, MATRON);
}

// ---- Maggie ----

/** Seconds between one pull and the next, and how far in front of her a bucket can be, in squares. */
export const MAGGIE_EVERY = 8;
export const MAGGIE_REACH = 4.5;
/** What a bucket takes of what would have bitten her, once it is standing in front of her. */
export const TIN = 120;

/**
 * Raiders with something to be pulled off them, in her lane and the ones beside it, nearest first. Nobody pulls the
 * armour off a boss, and she cannot get at what is underground or lost in the fog.
 */
export const tinned = (g: Game, b: Bird, reach: number) =>
  g.raiders.filter((r) => r.armor > 0 && r.hp > 0 && !r.under && !isBoss(r.kind) && Math.abs(r.row - b.row) <= 1 && r.x > b.col + 0.15 && r.x <= Math.min(b.col + 0.5 + reach, seesTo(g, r.row, b.col)))
    .sort((p, q) => p.x - q.x || p.id - q.id);

/** The bucket comes away whole, and clanks down in front of her. */
export function pullOff(g: Game, b: Bird, r: Raider) {
  r.armor = 0;
  b.tin = TIN;
  credit(g, b, "helped");
  spoil(g, b.id);
  g.events.push({ type: "pull", row: b.row, col: b.col, from: r.row, x: r.x });
}

/** Maggie, when there is a bucket in reach. She goes on throwing nails all the while. */
export function magnet(g: Game, b: Bird, mods: Mods) {
  if (b.pull > 0) b.pull--;
  if (b.pull > 0) return;
  // A big magnet takes two at a time.
  const on = tinned(g, b, MAGGIE_REACH + mods.reach).slice(0, b.rank === 2 ? 2 : 1);
  if (!on.length) return;
  for (const r of on) pullOff(g, b, r);
  b.pull = sec(MAGGIE_EVERY * mods.pace);
}

/** What is left of a bite once the bucket has had its share. */
export function tinTakes(b: Bird, bite: number): number {
  const took = Math.min(b.tin, bite);
  b.tin -= took;
  return bite - took;
}

// ---- Dolly ----

/** How far in front of her a raider in the next lane comes over from, in squares. */
export const DOLLY_REACH = 2.9;
/** One any nearer than this has all but gone by. */
const PAST = 0.3;
/** Seconds they spend getting up, those who trip over themselves on the way. */
const TRIP = 1.2;
/** What is thrown at a raider does this much more while it cannot take its eyes off her. */
export const GAWP = 1.5;
/** How far past the middle of her a nose can be, and the rest of it still be busy eating her. */
const NOSE = 0.35;
const mid = (b: Bird) => b.col + 0.5;

/** Whether a raider would give her a second look: it is up and about, and not a boss, a thief on its way home or one who will not be turned. */
const looks = (r: Raider) => r.hp > 0 && !r.flying && !r.under && !r.fled && !r.fleeing && r.kind !== "magpie" && !isBoss(r.kind) && !isStubborn(r) && !isTagging(r);

/**
 * Whether a raider could come over into a Dolly's lane: on foot, in front of her and no further off than `reach`,
 * and `lanes` away at the most. She takes nobody from a meal, and none who is already making for a Dolly. It lands as
 * far along as it was, so there is always the whole of her lane, and the bale at the end of it, still to get past.
 */
function comes(g: Game, b: Bird, r: Raider, reach: number, lanes: number): boolean {
  const off = Math.abs(r.row - b.row);
  if (!off || off > lanes || isFar(r.row) !== isFar(b.row) || !looks(r) || r.eating || r.push > 0 || r.daze > 0) return false;
  if (r.x <= mid(b) + PAST || r.x > mid(b) + reach) return false;
  // Where the paths cross on the way to her, going over would only bring it out in another lane.
  for (const row of [r.row, b.row]) {
    const c = crossingIn(g.level.terrain, row);
    if (c && c.x < r.x && c.x > b.col) return false;
  }
  // Not on top of somebody.
  if (g.birds.some((o) => o !== b && o.row === b.row && Math.abs(r.x - mid(o)) < 0.9)) return false;
  return !g.birds.some((o) => o.kind === "dolly" && o.row === r.row && mid(o) < r.x);
}

function comeOver(g: Game, b: Bird, r: Raider, trips: boolean) {
  const from = r.row;
  r.row = b.row;
  if (trips) r.daze = Math.max(r.daze, sec(TRIP));
  b.act = 0;
  credit(g, b, "helped");
  spoil(g, b.id);
  g.events.push({ type: "lure", row: b.row, x: r.x, from });
}

/** Has every raider who would sooner have a Dolly go over to the nearest. It is done once they have all moved, so that nobody is half way through a step. */
export function lure(g: Game, reachOf: (b: Bird) => number) {
  const dollies = g.birds.filter((b) => b.kind === "dolly" && b.hp > 0 && !(rolling(g) && inBarrow(g) === b));
  if (!dollies.length) return;
  for (const r of g.raiders) {
    const best = dollies.filter((b) => comes(g, b, r, reachOf(b), 1)).reduce<Bird | null>((a, b) => (!a || b.col > a.col ? b : a), null);
    if (best) comeOver(g, best, r, best.rank === 2);
  }
}

/** The Dolly a raider is gawping at, if there is one: in its own lane, no further off than she would call it over from, and still in front of it. */
export function gawpsAt(g: Game, r: Raider): Bird | undefined {
  if (!looks(r) || !fusses(g.level)) return undefined;
  const sees = (b: Bird) => r.x > mid(b) - NOSE && r.x <= mid(b) + DOLLY_REACH + modsFor(g, "dolly", b).reach;
  return g.birds.find((b) => b.kind === "dolly" && b.row === r.row && b.hp > 0 && sees(b));
}

/** What something thrown does to a raider, with what it is looking at counted in. She has done something by it, and cannot be taken back. */
export function unwary(g: Game, r: Raider, dmg: number): number {
  const b = gawpsAt(g, r);
  if (b) spoil(g, b.id);
  return b ? dmg * GAWP : dmg;
}

/** Those her power would bring over from the lanes beside hers, and, for a golden cob, from every lane there is. */
export const charmed = (g: Game, b: Bird, lanes = 1) => g.raiders.filter((r) => comes(g, b, r, COLS, lanes));
export const charm = (g: Game, b: Bird, lanes = 1) => charmed(g, b, lanes).forEach((r) => comeOver(g, b, r, true));
