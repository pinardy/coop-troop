import type { Game, Level, Raider } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";
import { HZ, rowsOf, sec } from "../core/grid";
import { ENTRY, THROWS } from "../core/numbers";
import { blowClear } from "../core/sight";
import { hurt, wake } from "../core/yard";
import { isBig } from "../raiders/basics";
import { RAIDERS } from "../raiders/raiders";
import { takesFarm } from "./farm";
import { headsUp } from "./harvest";
import { ROAD, SPECIALS } from "./levels";
import { airStep, canTurn, turnTo, whyNotTurn } from "./turning";
import type { AirId, Turned } from "./vane";
import { WON_MOST, meantFor, whyNotTreat, winOver, type NoTreat } from "./won";

// One thing in a pocket, bought with corn from the barn, to be used once in a night, or twice for the weathervane and the
// treats. Each is for a trouble of its own: one lane, the next raid, the flock, the whole yard at once, the weather, or one
// raider. None is worth more than an upgrade is, and since each has to be bought again they cost no stars. A yard with one
// is as fixed by its seed and its taps as any other.

export type PocketId = "firework" | "bell" | "lolly" | "flour" | "vane" | "treats";
export const POCKET_ORDER: readonly PocketId[] = ["firework", "bell", "lolly", "flour", "vane", "treats"];

export const FIREWORK = {
  /** What it takes off everybody it goes past, whatever they are wearing, and off a boss. */
  dmg: 900,
  boss: 450,
  /** How far it shoves a boss and how long he stands there, for one who minded everything. */
  shove: 1.5,
  daze: 3,
  /** Squares a second it goes at, and where it starts and goes out. */
  pace: 16,
  from: -0.5,
  to: ENTRY + 0.8,
};
/** Seconds the bell holds the next raid back for. */
export const BELL_HOLDS = 20;
/** Seconds the flock throws half as fast again for with a lolly inside it. */
export const LOLLY_LASTS = 15;
/** Seconds everybody stands sneezing for, and seconds nobody can hide after. */
export const FLOUR = { sneeze: 6, shows: 10 };

/** The most of each there is room for on the shelf. */
export const POCKET_MOST = 3;

interface PocketDef {
  /** By itself, and in the middle of a sentence. */
  name: string;
  a: string;
  /** What it does, for the farm and the panel. */
  line: string;
  /** Corn from the barn. */
  cost: number;
  /** How many goes there are in one, where it is not the one. */
  goes?: number;
}
/** A night that is held puts about fifty corn in the barn, so this is something for the pocket every night or two. */
export const POCKETS: Record<PocketId, PocketDef> = {
  firework: { name: "Firework", a: "a firework", line: "Clears a lane of all but the biggest, and gives a boss a fright.", cost: 70 },
  bell: { name: "Supper bell", a: "a supper bell", line: `Raiders go back for their supper. The next raid is ${BELL_HOLDS} seconds late.`, cost: 60 },
  lolly: { name: "Lollies", a: "lollies", line: `Every card and power is ready, and throwers go half as fast again for ${LOLLY_LASTS} seconds.`, cost: 60 },
  flour: { name: "Bag of flour", a: "a bag of flour", line: `Raiders stop and sneeze for ${FLOUR.sneeze} seconds. Nobody stays hidden, underground or in the air.`, cost: 60 },
  vane: { name: "Weathervane", a: "a weathervane", line: "Turns the weather for a while, twice. Wind, rain or fog, and each cuts both ways.", cost: 80, goes: 2 },
  treats: { name: "Tin of treats", a: "a tin of treats", line: "Two treats. Give one to a raider, and it changes sides.", cost: 70, goes: WON_MOST },
};

export interface Pocket {
  id: PocketId;
  /** The wave it was first used in, or 0 until then. */
  used: number;
  /** How many goes have been had, of a thing with more than one in it. Not there until the first. */
  had?: number;
  /** It has been paid for already, on the go at this night that was lost before it was gone back to a flag: see `backInPocket`. */
  paid?: true;
  /** A firework on its way down a lane: where it has got to, in squares, and the raiders it has been past. */
  fly?: { row: number; at: number; past: number[] };
  /** What a weathervane is turned to, for as long as that lasts: see vane.ts. */
  turned?: Turned;
}

/** Goes left in it: none once it has been used, but for a thing with more than one. */
export const pocketLeft = (p: Pocket | undefined): number => (p ? (POCKETS[p.id].goes ?? 1) - (p.used ? p.had ?? 1 : 0) : 0);

export const readPocket = (x: unknown): PocketId | null => POCKET_ORDER.find((k) => k === x) ?? null;

/**
 * The nights there may be something in a pocket on: those with stars, wherever the farm counts. A medal for Hard, points
 * for handicaps and a score all mean what they always have. With a hedge at either end there is nowhere for it to hang.
 */
export const takesPocket = (l: Level): boolean => takesFarm(l) && !l.showdown && !l.duo && !l.ends && !l.endless && (!!l.second || [...ROAD, ...SPECIALS].some((o) => o.id === l.id));

/** Puts something in the pocket, or nothing. It is for before the night begins. */
export function fillPocket(g: Game, id: PocketId | null | undefined) {
  if (g.pocket?.id === (id ?? undefined)) return;
  if (id && takesPocket(g.level)) g.pocket = { id, used: 0 };
  else delete g.pocket;
}

// ---- What it costs ----
//
// One comes off the shelf the moment it is used and not before, so a night left, lost or begun again with it still in the
// pocket has cost nothing. One that has been used is gone, and beginning again wants another. A night that is gone back
// to a flag has it in the pocket once more, if that was before it was used: it has been paid for, and the yard is as it was.

/** The yard at a flag, for a night that was lost: what was used after it is back in the pocket, and is not paid for twice. */
export function backInPocket(back: Game, lost: Game) {
  if (back.pocket && !back.pocket.used && (lost.pocket?.used || lost.pocket?.paid)) back.pocket.paid = true;
}

/** A night that has been waiting, and whether there is still one on the shelf to use in it. It may have been put back since. */
export function checkPocket(g: Game, shelf: Partial<Record<PocketId, number>>) {
  if (g.pocket && !g.pocket.used && !g.pocket.paid && !shelf[g.pocket.id]) delete g.pocket;
}

// ---- Using it ----

export type NoPocket = "" | "over" | "used" | "off" | "nobody" | "early" | "last" | "sent" | "same" | "there" | "lit" | NoTreat;

/** Whether anybody is out of the hedge, down one lane or any of them. */
const anyone = (g: Game, row?: number) => g.raiders.some((r) => (row === undefined || r.row === row) && r.hp > 0 && !r.fled && r.x <= FIREWORK.to);

/** Why it cannot be used, or "" when it can. `row` is the lane a firework is meant for; without one, it is whether there is any lane to be had. `to` is the same for a weathervane. */
export function whyNotPocket(g: Game, row?: number, to?: AirId, id?: number): NoPocket {
  const p = g.pocket;
  if (!p || g.status !== "playing") return "over";
  if (!pocketLeft(p)) return "used";
  switch (p.id) {
    case "firework":
      if (row !== undefined && !(Number.isInteger(row) && row >= 0 && row < rowsOf(g.level))) return "off";
      return anyone(g, row) ? "" : "nobody";
    case "bell": return !g.wave ? "early" : !g.plan[g.wave] ? "last" : g.called ? "sent" : "";
    // Before anybody has come every card is ready as it is.
    case "lolly": return g.wave ? "" : "early";
    case "flour": return anyone(g) ? "" : "nobody";
    case "vane": return (to ? whyNotTurn(g, to) : canTurn(g) ? "" : "same") || (anyone(g) ? "" : "nobody");
    case "treats": return whyNotTreat(g, row, id);
  }
}

/** `row` is the lane it is for, and `id` the raider, for something that is for one of them. */
export function usePocket(g: Game, row?: number, to?: AirId, id?: number): boolean {
  const p = g.pocket!;
  if (whyNotPocket(g, row, to, id) || (p?.id === "firework" && row === undefined) || (p?.id === "vane" && !to)) return false;
  const who = p.id === "treats" && (row ?? id) !== undefined && meantFor(g, row, id);
  if (p.id === "treats" && !who) return false;
  if (POCKETS[p.id].goes) p.had = (p.had ?? 0) + 1;
  p.used ||= Math.max(1, g.wave);
  if (p.id === "firework") p.fly = { row: row!, at: FIREWORK.from, past: [] };
  if (p.id === "lolly") treat(g);
  if (p.id === "flour") throwFlour(g);
  if (who) winOver(g, who);
  g.events.push({ type: "pocket", id: p.id, row: row ?? (who ? who.row : 0) });
  if (p.id === "vane") turnTo(g, to!);
  return true;
}

/** Ticks the next wave is put off for by the bell. Sending for it early pays by the clock as it always does, and nothing for any of this. */
export const heldBack = (g: Game): number => (g.pocket?.id === "bell" && g.pocket.used > 0 && g.pocket.used === g.wave ? sec(BELL_HOLDS) : 0);

/** A lolly for everybody. */
function treat(g: Game) {
  for (const k of FLOCK_ORDER) g.recharge[k] = 0;
  // On a belt there are no cards to get their breath back, so the next one comes at once.
  if (g.belt) g.beltClock = 0;
  for (const b of g.birds) {
    b.power = 0;
    // Nobody is hot with one of those.
    delete b.sun;
    if (THROWS[b.kind]) b.rally = Math.max(b.rally, sec(LOLLY_LASTS));
  }
}

function throwFlour(g: Game) {
  const lanes = g.bales.map((_, row) => row);
  for (const row of lanes) if (row % 3 === 1 || row === lanes.length - 1) blowClear(g, row);
  // It hangs about for longer than a crow is heard.
  g.clear = g.clear.map((n) => (n ? sec(FLOUR.shows) : n));
  headsUp(g, lanes, FLOUR.shows);
  for (const r of g.raiders) {
    if (r.x > FIREWORK.to) continue;
    // These two count how long they can be seen for: see winter.ts and spring.ts.
    if (r.kind === "stoat" || r.kind === "otter") r.shift = Math.max(r.shift, sec(FLOUR.shows));
    if (r.kind === "magpie") r.fleeing = true;
    else wake(g, r, 0, FLOUR.sneeze);
  }
}

/** A firework going past somebody. */
function scorch(g: Game, r: Raider) {
  hurt(g, r, isBig(r) ? FIREWORK.boss : FIREWORK.dmg, true);
  if (r.hp > 0) wake(g, r, FIREWORK.shove, FIREWORK.daze, RAIDERS[r.kind].give);
}

/** Once a tick, before the waves: a firework on its way down its lane, and whatever weather there is out of it. */
export function pocketStep(g: Game) {
  if (g.pocket!.turned) airStep(g);
  const f = g.pocket!.fly;
  if (!f) return;
  f.at += FIREWORK.pace / HZ;
  for (const r of g.raiders) {
    if (r.row !== f.row || r.hp <= 0 || r.x > f.at || f.past.includes(r.id)) continue;
    f.past.push(r.id);
    scorch(g, r);
  }
  if (f.at < FIREWORK.to) return;
  g.events.push({ type: "firework", row: f.row, x: FIREWORK.to });
  delete g.pocket!.fly;
}
