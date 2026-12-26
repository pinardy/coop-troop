import type { Game, Level, RaiderId, FlockId, BoonId, ToolId, Who } from "../core/types";
import { callEarly, collectNear, place, shoo } from "../core/engine";
import { DUO_NIGHTS, ENDLESS, ROAD, isHarvest, isSpring, isSummer, isWinter } from "../nights/levels";
import { RUSH } from "../nights/rush";
import { wheel } from "../nights/barrow";
import { fetchBasket } from "../nights/basket";
import { pointTo } from "../nights/chickline";
import { fillLamp } from "../nights/lamp";
import { changeBelt, placeFromBelt } from "../nights/belt";
import { sendHelper } from "../nights/friend";
import { takeBoon } from "../nights/boons";
import { barGate } from "../nights/gate";
import { strike, type BargainId } from "../nights/pedlar";
import { gild } from "../nights/golden";
import { sally } from "../nights/siege";
import { usePocket } from "../nights/pocket";
import type { AirId } from "../nights/vane";
import { placeTool, turnFence } from "../nights/tools";
import { promote, rebuild } from "../birds/grow";
import { doPower } from "../birds/powers";
import { trot } from "../birds/fidget";
import { crack, send } from "../puzzles/puzzles";
import { clearSand, letIn, pickWave, type Laid, PLENTY } from "../puzzles/sandbox";
import { undo } from "../core/undo";
import { oddForTwo, PAIR_SPECIALS } from "./oddnights";
import { moreForTwo, PAIR_MORE } from "./pairmore";
import { noteShare } from "./shares";
import { give } from "./team";
import { pass, pull } from "./fence";
import { raid, vsMay } from "./versus";
import { sendLed } from "../raiders/lead";

// Everything a player can do to a yard, as plain data, and what it takes for two of them to do it to the same
// yard from two devices. Each has corn and cards of their own, and either's corn comes to both.

export type Act =
  | { k: "place"; bird: FlockId; row: number; col: number }
  | { k: "card"; id: number; row: number; col: number }
  | { k: "shoo"; row: number; col: number }
  | { k: "tool"; tool: ToolId; row: number; col: number }
  | { k: "turn"; row: number; col: number }
  | { k: "undo" }
  | { k: "corn"; x: number; y: number; r: number }
  | { k: "early" }
  | { k: "promote"; row: number; col: number; rank: 1 | 2 }
  | { k: "rebuild"; row: number }
  | { k: "gild"; row: number; col: number }
  | { k: "power"; row: number; col: number }
  | { k: "crack"; id: number }
  | { k: "send"; raider: RaiderId; row: number; col: number }
  | { k: "wheel"; row: number }
  | { k: "dog"; row: number }
  | { k: "bar" }
  | { k: "boon"; id: BoonId }
  | { k: "bargain"; id: BargainId | null }
  | { k: "give"; n: number }
  | { k: "wave"; n: number }
  | { k: "clear"; all: boolean }
  | { k: "sally"; id: number; home?: boolean }
  | { k: "post"; row: number }
  | { k: "oil" }
  | { k: "basket" }
  | { k: "pocket"; row?: number; to?: AirId; id?: number }
  | { k: "trot"; row: number; col: number; toRow: number; toCol: number }
  | { k: "pass"; row: number; col: number; toRow: number; toCol: number }
  | { k: "pull" };

/** Runs something as one of the players: while it runs, `corn` and `recharge` are theirs. With one playing it is just run. */
export function as<T>(g: Game, who: Who, run: () => T): T {
  if (!g.mate || g.who === who) return run();
  const was = g.who;
  swap(g, who);
  try {
    return run();
  } finally {
    swap(g, was);
  }
}

/** Leaves one player's corn and cards uppermost, for the device that player is at. */
export function sitAs(g: Game, who: Who) {
  if (g.mate && g.who !== who) swap(g, who);
}

function swap(g: Game, who: Who) {
  const other = g.mate!;
  g.mate = { corn: g.corn, recharge: g.recharge, ...(other.belt && { belt: changeBelt(g, other.belt) }) };
  g.corn = other.corn;
  g.recharge = other.recharge;
  g.who = who;
}

/** Does it, if it can be done. An act that has come from another device is checked just as a tap here would be. */
export function act(g: Game, a: Act, who: Who = 0): boolean {
  // Only one chicken can be on the rail, so she is the one that is meant, though the other player may have wheeled her off in the meantime.
  if (g.barrow && (a.k === "shoo" || a.k === "promote" || a.k === "gild" || a.k === "power") && a.col === g.barrow.col) a = { ...a, row: g.barrow.row };
  if (g.vs && !vsMay(g, a, who)) return false;
  // Whoever leads the raid sends raiders, and has no more to do with the yard than that.
  if (g.lead && a.k !== "send") return false;
  const had = g.fete?.had ?? 0;
  const done = as(g, who, () => {
    switch (a.k) {
      case "place": return place(g, a.bird, a.row, a.col);
      case "card": return placeFromBelt(g, a.id, a.row, a.col);
      case "shoo": return shoo(g, a.row, a.col);
      case "tool": return placeTool(g, a.tool, a.row, a.col);
      case "turn": return turnFence(g, a.row, a.col);
      case "undo": return undo(g);
      case "corn": return collectNear(g, a.x, a.y, a.r) > 0;
      case "early": return callEarly(g) >= 0;
      case "promote": return promote(g, a.row, a.col, a.rank);
      case "rebuild": return rebuild(g, a.row);
      case "gild": return gild(g, a.row, a.col);
      case "power": return doPower(g, a.row, a.col);
      case "crack": return crack(g, a.id);
      case "send": return g.vs ? raid(g, a.raider, a.row) : g.lead ? sendLed(g, a.raider, a.row) : g.sand ? letIn(g, a.raider, a.row) : send(g, a.raider, a.row, a.col);
      case "wheel": return wheel(g, a.row);
      case "dog": return sendHelper(g, a.row);
      case "bar": return barGate(g);
      case "boon": return takeBoon(g, a.id);
      case "bargain": return strike(g, a.id);
      case "give": return give(g, a.n);
      case "wave": return pickWave(g, a.n);
      case "clear": return clearSand(g, a.all);
      case "sally": return sally(g, a.id, a.home);
      case "post": return pointTo(g, a.row);
      case "oil": return fillLamp(g);
      case "basket": return fetchBasket(g);
      case "pocket": return usePocket(g, a.row, a.to, a.id);
      case "trot": return trot(g, a.row, a.col, a.toRow, a.toCol);
      case "pass": return pass(g, a.row, a.col, a.toRow, a.toCol);
      case "pull": return pull(g);
      default: return false;
    }
  });
  if (done) noteShare(g, a, who, (g.fete?.had ?? 0) - had);
  return done;
}

/** How many cards each player takes. */
export const PAIR_CARDS = 4;

/** What there is for two to hold together: every night on the road, those off it, the boss rush, the night with no end, the second year and those by the calendar. */
export const PAIR_NIGHTS: readonly Level[] = [...ROAD, ...PAIR_SPECIALS, ...DUO_NIGHTS, RUSH, ENDLESS, ...PAIR_MORE];

/**
 * A night for two: the same raiders, and more of them. In the winter and at harvest, by when they know each other, more
 * again. The rush has rounds of its own for two, the endless night grows faster, and those off the road are done one by one.
 */
export const pairLevel = (level: Level): Level => (level.duo
  // One made for two is the size it was made.
  ? { ...level, pair: true }
  : { ...level, pair: true, challenge: undefined, from: level.from * 1.6, to: level.to * crowdFor(level), ...oddForTwo(level), ...moreForTwo(level) });
/** Tusker is handful enough without as many as that behind him. */
const crowdFor = (level: Level) => (level.boss === "tusker" ? 1.7 : isWinter(level.id) || isHarvest(level.id) || isSpring(level.id) || isSummer(level.id) ? 2.3 : 1.75);

/** Stands a flock in a new yard, as far as the ground there allows. */
export function layOut(g: Game, flock: readonly Laid[]) {
  for (const { kind, row: was, col, rank } of flock) {
    // Whoever was in the wheelbarrow goes wherever it is now.
    const row = g.barrow?.col === col ? g.barrow.row : was;
    if (act(g, { k: "place", bird: kind, row, col }) && rank) act(g, { k: "promote", row, col, rank });
    g.corn = PLENTY;
  }
  // They were there already, as far as the player is concerned.
  g.put = [null, null];
  g.events.length = 0;
}
