import type { Bird, Game } from "../core/types";
import { type Mods, costOf, modsFor } from "../core/stats";
import { FLOCK } from "./flock";
import { HZ, rowsOf } from "../core/grid";
import { spentOn, spoil } from "../core/doings";
import { ribbonsOff } from "../nights/boons";
import { loftOff, ribbonBox } from "../nights/farm";
import { freeRibbon, hisBales, spendRibbon } from "../nights/pedlar";
import { READY } from "../core/numbers";
import { birdAt } from "../core/ground";
import { mayAt } from "../nights/duo";
import { firstPower } from "./powers";
import { RANKS, rankMods } from "./ranks";

// Somewhere for corn to go once the yard is full: promoting a bird, and building a bale back up.

export interface Promotion {
  name: string;
  /** What she gains, in as few words as will do. */
  line: string;
  mods: Partial<Mods>;
}

/** A mother hen: ticks between one bit of healing and the next, and how much of a bird's full health each is. */
export const MEND_EVERY = HZ;
export const MEND = 0.05;

/** What a thorny Tom gives back for each bite. */
export const THORNY = 11;

/** Two of her, at tonight's price, less whatever ribbons have been marked down by. */
export const promotePrice = (g: Game, b: Bird) => freeRibbon(g) ? 0 : Math.round((costOf(g, b.kind) * 2 * ribbonsOff(g.boons) * ribbonBox(g)) / 5) * 5;

/** Why a bird cannot be promoted, or "" when she can: there is no corn on a belt night, some are used up in one go, once is all, or it costs too much. */
export function whyNotPromote(g: Game, b: Bird): "" | "over" | "belt" | "once" | "done" | "corn" {
  if (g.status !== "playing" || b.hp <= 0 || g.nests || !mayAt(g, b.row, b.col)) return "over";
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
  spendRibbon(g);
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
  const bought = g.bales.reduce((n, b) => n + Math.max(0, (b.rebuilt ?? 0) - (g.level.easy ? 1 : 0)), 0) - hisBales(g);
  return (REBUILD + REBUILD_MORE * bought) * loftOff(g, bought);
}

/** Why a bale cannot be built back up, or "" when it can. A raider whose nose is past the grass is standing where it goes. */
export function whyNotRebuild(g: Game, row: number): "" | "over" | "belt" | "standing" | "raider" | "corn" {
  if (g.status !== "playing" || row < 0 || row >= rowsOf(g.level) || g.level.hard || g.nests || !mayAt(g, row, 0)) return "over";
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
