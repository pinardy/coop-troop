import type { Bird, Game, Raider } from "../core/types";
import { credit } from "../core/doings";
import { seesTo } from "../core/sight";
import { withNeighbours, type Mods } from "../core/stats";
import { spoil } from "../core/undo";
import { inBarrow, rolling } from "../nights/barrow";
import { crossingIn } from "../nights/crossing";
import { COLS, HZ, sec } from "../nights/levels";
import { isBoss } from "../raiders/bosses";
import { isStubborn } from "../raiders/marks";

// Three who win nothing by themselves and make the others better at it: Flo the nurse, Maggie with her magnet, and
// Dolly, who has raiders come over to her. What each does on her own is here, and so is what her power and a golden
// cob have her do more of.

// ---- Flo ----

/** Seconds between one mending and the next, and how much health each gives back. It is so much and not a share, so it puts a hen right at one go and only holds Tom up a while longer. */
export const FLO_EVERY = 4;
export const FLO_MEND = 150;
/** Ticks before the same chicken can be mended again, whoever by, or a ring of Flos would make a wall that nothing could eat. */
const BALM = 2.4 * HZ;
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

/** Raiders with something to be pulled off them, in her lane and the ones beside it, nearest first. Nobody pulls the armour off a boss, and she cannot get at what is underground or lost in the fog. */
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
const mid = (b: Bird) => b.col + 0.5;

/**
 * Whether a raider could come over into a Dolly's lane: on foot, in front of her and no further off than `reach`,
 * and `lanes` away at the most. She takes nobody from a meal, and none who is already making for a Dolly. It lands as
 * far along as it was, so there is always the whole of her lane, and the bale at the end of it, still to get past.
 */
function comes(g: Game, b: Bird, r: Raider, reach: number, lanes: number): boolean {
  const off = Math.abs(r.row - b.row);
  if (!off || off > lanes || r.hp <= 0 || r.flying || r.under || r.fled || r.fleeing || r.eating || r.push > 0 || r.daze > 0 || r.kind === "magpie" || isBoss(r.kind) || isStubborn(r)) return false;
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

/** Those her power would bring over from the lanes beside hers, and, for a golden cob, from every lane there is. */
export const charmed = (g: Game, b: Bird, lanes = 1) => g.raiders.filter((r) => comes(g, b, r, COLS, lanes));
export const charm = (g: Game, b: Bird, lanes = 1) => charmed(g, b, lanes).forEach((r) => comeOver(g, b, r, true));
