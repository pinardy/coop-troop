import type { Bird, FlockId, Game, Rank } from "../core/types";
import type { Mods } from "../core/stats";
import { FLOCK } from "./flock";
import { HZ, ROWS } from "../nights/levels";
import { costOf, modsFor } from "../core/stats";
import { spentOn } from "../core/doings";
import { ribbonsOff } from "../nights/boons";
import { loftOff, ribbonBox } from "../nights/farm";
import { spoil } from "../core/undo";
import { READY, birdAt } from "../core/yard";
import { firstPower } from "./powers";

// Somewhere for corn to go once the yard is full: promoting a bird, and building a bale back up.

interface Promotion {
  name: string;
  /** What she gains, in as few words as will do. */
  line: string;
  mods: Partial<Mods>;
}

/**
 * The two promotions there are for each bird, of which she gets one. The first is more of what she does already;
 * the second is something new, and where it is more than numbers the engine looks for it by her rank. Either costs
 * two of her and takes no more room, so it is worth a little less than two of her would be. The two that go off
 * once and are gone have nothing here, and cannot be promoted.
 */
export const RANKS: Partial<Record<FlockId, readonly [Promotion, Promotion]>> = {
  goldie: [
    { name: "Busy feet", line: "Nearly twice the corn", mods: { pace: 0.54, hp: 1.5 } },
    { name: "Mother hen", line: "Heals every chicken round her", mods: { hp: 2 } },
  ],
  henrietta: [
    { name: "Quick eggs", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Heavy eggs", line: "Harder, and knock raiders back", mods: { dmg: 1.4, hp: 1.5 } },
  ],
  pip: [
    { name: "Quick eggs", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Side eggs", line: "One down each lane beside hers too", mods: { hp: 1.5 } },
  ],
  puddles: [
    { name: "Quick stones", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Long skips", line: "Stones skip on through four more", mods: { dmg: 1.3, hp: 1.5 } },
  ],
  ziggy: [
    { name: "Quick quills", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Bucket breaker", line: "Harder, and knocks buckets off", mods: { dmg: 1.45, hp: 1.5 } },
  ],
  dot: [
    { name: "Quick clods", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Big lantern", line: "Lights three lanes, hits harder", mods: { dmg: 1.5, hp: 1.5 } },
  ],
  clover: [
    { name: "Quick honey", line: "Throws far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Thick honey", line: "Slows raiders to a crawl", mods: { dmg: 1.2, hp: 1.5 } },
  ],
  tom: [
    { name: "Thick skin", line: "More than twice as tough", mods: { hp: 2.4 } },
    { name: "Thorny", line: "Tougher, and hurts what bites", mods: { hp: 1.5 } },
  ],
  rusty: [
    { name: "Big voice", line: "Crows sooner and further", mods: { dmg: 1.5, pace: 0.68, hp: 1.5, reach: 1.2 } },
    { name: "Rallying cry", line: "Each crow hurries nearby throwers", mods: { hp: 1.5 } },
  ],
  duke: [
    { name: "Big boots", line: "Harder boots, wider jolt", mods: { dmg: 1.45, pace: 0.88, hp: 1.5, reach: 0.5 } },
    { name: "Quick lobs", line: "Lobs far more often", mods: { pace: 0.6, hp: 1.5 } },
  ],
  ember: [
    { name: "Bigger fire", line: "Warms and singes two squares off", mods: { hp: 1.5, reach: 1 } },
    { name: "Banked coals", line: "Throwers round her throw sooner", mods: { dmg: 1.25, hp: 1.5 } },
  ],
  flo: [
    { name: "Quick hands", line: "Mends far more often", mods: { pace: 0.6, hp: 1.5 } },
    { name: "Whole ward", line: "Mends everyone round her at once", mods: { hp: 1.5 } },
  ],
  maggie: [
    { name: "Quick nails", line: "Throws and pulls far more often", mods: { pace: 0.59, hp: 1.5 } },
    { name: "Big magnet", line: "Two buckets at a time, from further", mods: { dmg: 1.4, hp: 1.5, reach: 1.5 } },
  ],
  dolly: [
    { name: "Well padded", line: "More than twice as sturdy", mods: { hp: 2.2 } },
    { name: "Head turner", line: "Draws them from further, and they trip", mods: { hp: 1.5, reach: 1.5 } },
  ],
};

/** A mother hen: ticks between one bit of healing and the next, and how much of a bird's full health each is. */
export const MEND_EVERY = HZ;
export const MEND = 0.05;
/** How long a rallying cry hurries a thrower for. */
export const RALLY_TICKS = 5 * HZ;
/** What a thorny Tom gives back for each bite. */
export const THORNY = 11;

export const rankMods = (kind: FlockId, rank: Rank = 1): Partial<Mods> => (rank && RANKS[kind]?.[rank - 1].mods) || {};

/** Two of her, at tonight's price, less whatever ribbons have been marked down by. */
export const promotePrice = (g: Game, b: Bird) => Math.round((costOf(g, b.kind) * 2 * ribbonsOff(g.boons) * ribbonBox(g)) / 5) * 5;

/** Why a bird cannot be promoted, or "" when she can: there is no corn on a belt night, some are used up in one go, once is all, or it costs too much. */
export function whyNotPromote(g: Game, b: Bird): "" | "over" | "belt" | "once" | "done" | "corn" {
  if (g.status !== "playing" || b.hp <= 0 || g.nests) return "over";
  if (g.belt) return "belt";
  if (!RANKS[b.kind]) return "once";
  if (b.rank) return "done";
  return g.corn < promotePrice(g, b) ? "corn" : "";
}

/** Promotes the bird on a square, one way or the other: her rank, and her health filled up to its new full. */
export function promote(g: Game, row: number, col: number, rank: 1 | 2 = 1): boolean {
  const b = birdAt(g, row, col);
  if (!b || whyNotPromote(g, b)) return false;
  const price = promotePrice(g, b);
  g.corn -= price;
  b.paid += price;
  spentOn(g, b.kind, price);
  b.rank = rank;
  spoil(g, b.id);
  b.maxHp = Math.round(FLOCK[b.kind].hp * modsFor(g, b.kind, b).hp);
  b.hp = b.maxHp;
  // What she is already waiting for comes sooner too, or Goldie would seem no quicker for half a minute.
  b.cd = Math.round(b.cd * (rankMods(b.kind, rank).pace ?? 1));
  b.power = firstPower(b.kind, g);
  g.tally.promoted++;
  g.events.push({ type: "promote", row, col, kind: b.kind });
  return true;
}

const REBUILD = 200;
const REBUILD_MORE = 100;

/** Each bale built back up makes the next one dearer, in whichever lane it is. The one Easy puts back in a lane is not counted. */
export function rebuildPrice(g: Game): number {
  const bought = g.bales.reduce((n, b) => n + Math.max(0, (b.rebuilt ?? 0) - (g.level.easy ? 1 : 0)), 0);
  return (REBUILD + REBUILD_MORE * bought) * loftOff(g, bought);
}

/** Why a bale cannot be built back up, or "" when it can. A raider whose nose is past the grass is standing where it goes. */
export function whyNotRebuild(g: Game, row: number): "" | "over" | "belt" | "standing" | "raider" | "corn" {
  if (g.status !== "playing" || row < 0 || row >= ROWS || g.level.hard || g.nests) return "over";
  if (g.belt) return "belt";
  if (g.bales[row].state !== "gone") return "standing";
  if (g.raiders.some((r) => r.row === row && r.kind !== "magpie" && r.hp > 0 && r.x < 0)) return "raider";
  return g.corn < rebuildPrice(g) ? "corn" : "";
}

/** Puts a new bale at the end of a lane. It guards the lane as the first one did, but earns no star: see `keptBales`. */
export function rebuild(g: Game, row: number): boolean {
  if (whyNotRebuild(g, row)) return false;
  g.corn -= rebuildPrice(g);
  g.bales[row] = { ...READY, rebuilt: (g.bales[row].rebuilt ?? 0) + 1 };
  g.events.push({ type: "rebuild", row });
  return true;
}

/** Whether there is corn to spare and a yard full enough that promoting is the thing to do with it: when to teach it. */
export const timeToPromote = (g: Game) => g.tally.promoted === 0 && g.corn >= 200 && g.birds.length >= 9 && g.birds.some((b) => !whyNotPromote(g, b));
