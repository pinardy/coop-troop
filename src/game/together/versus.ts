import type { Game, Level, RaiderId, Who } from "../core/types";
import { HZ, ROWS, sec } from "../core/grid";
import { next } from "../core/rng";
import { ENTRY } from "../core/numbers";
import { makeRaider } from "../raiders/basics";
import { SEND_PRICE, whyNotSend } from "../puzzles/puzzles";
import { whyNotLet } from "../puzzles/sandbox";
import { leadPrice, whyNotLead } from "../raiders/lead";
import type { Act } from "./pair";

// Versus: two players and one yard, and they are not on the same side. One keeps the coop, with chickens, corn
// and bales as on any night. The other has the den: corn of their own that comes in by itself, faster as the
// night goes on, and a pack to spend it on, each sent from the hedge down whichever lane they like.
//
// The keeper wins by lasting until dawn: after that nobody else can be sent, and the night is held once the last
// raider on the grass has been seen off. The den wins the moment a raider gets into the henhouse, which means down
// a lane whose bale has already gone. Nothing may be sent during the lull at the start.
//
// It is played in step like any night for two (see lockstep.ts), so all of it goes by the tick and the seed.

/** What a versus night is known by between two devices: one more than this if the host keeps the coop, two more if the guest does. */
export const VS_ID = 400;

/** How long the night is, and how long before the first raider may be sent, in seconds. */
export const VS_NIGHT = 240;
export const VS_LULL = 20;

/** Who the den can send, and for how much. */
export const VS_PACK: readonly RaiderId[] = ["fox", "weasel", "bucket", "hawk", "mole", "badger", "wolf"];
export const VS_PRICE: Partial<Record<RaiderId, number>> = { fox: 50, weasel: 75, bucket: 125, hawk: 100, mole: 125, badger: 225, wolf: 650 };

/**
 * What the den starts with, and the corn a second that comes in at the start of the night and at the end of it. It
 * rises as the square of the time gone, as a flock's own corn does: a trickle a bare yard can meet, and by the end
 * enough to trouble a full one. About 4,500 corn over the whole night.
 */
export const VS_DEN = { starts: 50, from: 3, to: 50 };
/** It comes in this much at a time. */
const DRIP = 5;

/** The yard it is played in. `keeper` is the seat that keeps the coop: 0 is the host. */
export const versusLevel = (keeper: Who): Level => ({
  id: VS_ID + 1 + keeper, name: "Versus", line: "One of you keeps the coop until dawn. The other sends the raiders.", time: "dusk",
  startCorn: 150, sky: 9, lull: VS_LULL, gap: 0, waves: 0, from: 0, to: 0, bigEvery: 99,
  // Nobody comes by themselves. This is who might be sent, for anything that asks what to be ready for.
  pool: Object.fromEntries(VS_PACK.map((k) => [k, [1, 0]])) as Level["pool"],
  pair: true, versus: { keeper },
});

/** The versus yard an id stands for, or null if it is not one. */
export const versusById = (id: number): Level | null => (id === VS_ID + 1 || id === VS_ID + 2 ? versusLevel((id - VS_ID - 1) as Who) : null);
/** The same again with the sides the other way round. */
export const swapSides = (id: number) => (id === VS_ID + 1 ? VS_ID + 2 : VS_ID + 1);

/** Who has the den. */
export const raiderOf = (g: Game): Who => (g.vs!.keeper ? 0 : 1);
/** One player's corn, whoever's is uppermost just now. */
const purse = (g: Game, who: Who) => (g.who === who ? g : g.mate!);
export const denCorn = (g: Game) => purse(g, raiderOf(g)).corn;

/** Ticks between one lot of corn for the den and the next, at a given tick of the night. */
function dripEvery(tick: number): number {
  const gone = Math.min(1, tick / sec(VS_NIGHT));
  return Math.round((DRIP * HZ) / (VS_DEN.from + (VS_DEN.to - VS_DEN.from) * gone * gone));
}

/** Sets a new yard up for it: each side's corn, and the den's clock. */
export function pitch(g: Game) {
  const { keeper } = g.level.versus!;
  g.vs = { keeper, clock: dripEvery(0), sent: 0 };
  purse(g, keeper).corn = g.level.startCorn;
  purse(g, raiderOf(g)).corn = VS_DEN.starts;
}

/** Seconds until dawn, whether it has come, and what the clock says of it. */
export const dawnIn = (g: Game) => Math.max(0, VS_NIGHT - g.tick / HZ);
export const isDawn = (g: Game) => g.tick >= sec(VS_NIGHT);
export function dawnWords(g: Game): string {
  if (isDawn(g)) return "Dawn";
  const left = Math.ceil(dawnIn(g));
  return `Dawn in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/** Why a raider cannot be sent down a lane, or "" when it can: too soon, too late, or not the corn. */
export function whyNotRaid(g: Game, kind: RaiderId, row: number): "" | "over" | "off" | "lull" | "dawn" | "corn" {
  const price = VS_PRICE[kind];
  if (g.status !== "playing" || !g.vs || !price || !VS_PACK.includes(kind)) return "over";
  if (!Number.isInteger(row) || row < 0 || row >= ROWS) return "off";
  if (g.tick < sec(VS_LULL)) return "lull";
  if (isDawn(g)) return "dawn";
  return denCorn(g) < price ? "corn" : "";
}

/** Sends a raider in from the hedge, for the den's corn. */
export function raid(g: Game, kind: RaiderId, row: number): boolean {
  if (whyNotRaid(g, kind, row)) return false;
  purse(g, raiderOf(g)).corn -= VS_PRICE[kind]!;
  const r = makeRaider(g, kind, row, ENTRY + next(g) * 0.5);
  g.raiders.push(r);
  g.vs!.sent++;
  g.events.push({ type: "send", row, x: r.x, kind });
  return true;
}

/** What sending a raider costs, and whether one cannot be sent from a square, in whichever kind of yard has raiders sent: this one, or the foxes' turn. */
export const sendPrice = (g: Game, kind: RaiderId) => (g.sand ? 0 : g.lead ? leadPrice(g, kind) : (g.vs ? VS_PRICE : SEND_PRICE)[kind]);
export const cannotSend = (g: Game, kind: RaiderId, row: number, col: number): boolean => !!(
  g.vs ? whyNotRaid(g, kind, row) : g.lead ? whyNotLead(g, kind, row) : g.sand ? whyNotLet(g, kind, row) : whyNotSend(g, kind, row, col)
);

/** Whether a player may do something at all: the den sends raiders and nothing else, and the keeper does everything but. */
export const vsMay = (g: Game, a: Act, who: Who) => a.k !== "sally" && a.k !== "bar" && a.k !== "pocket" && a.k !== "pass" && a.k !== "pull" && (a.k === "send") === (who === raiderOf(g));

/** The den's corn coming in, and whether the night is over: see the top of the page. Getting into the henhouse is the engine's business. */
export function versusStep(g: Game) {
  if (g.status !== "playing") return;
  const v = g.vs!;
  if (!isDawn(g)) {
    if (--v.clock > 0) return;
    v.clock = dripEvery(g.tick);
    purse(g, raiderOf(g)).corn += DRIP;
  } else if (!g.raiders.length) {
    g.status = "won";
    g.events.push({ type: "won" });
  }
}

/** Who won, once it is over. */
export const vsWinner = (g: Game): Who | null => (!g.vs || g.status === "playing" ? null : g.status === "won" ? g.vs.keeper : raiderOf(g));
