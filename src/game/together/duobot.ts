import type { FlockId, Game, Who } from "../core/types";
import { botStep, type BotOptions } from "../core/bot";
import { costOf } from "../core/stats";
import { sec } from "../core/grid";
import { THROWS } from "../core/numbers";
import { isBoss } from "../raiders/basics";
import { barrenFor, lanesFrom, leansOn, ownerOf, wantsCorn } from "../nights/duo";
import { act, as } from "./pair";
import { pass, whyNotLand, whyNotPass, whyNotPull } from "./fence";
import { GIFT } from "./team";

// Two stand-in players on a night made for two, for the tests. Each plays their own side as the one player's stand-in
// would, and looks over the fence now and then to see how the other is getting on. It is told what may go over.

export interface Neighbourly extends BotOptions {
  /** They hand corn over, and chickens, and ring the bell. All of it unless it is told otherwise. */
  corn?: boolean;
  birds?: boolean;
  bell?: boolean;
}

/** How often each looks over, in ticks, and how long the second is about finding their rope. */
const LOOKS = 60;
const FINDS = 40;
/** Corn that is kept back for one's own side. */
const KEEPS = 100;
/** Goldies there are before any of it goes over. */
const FIRST = 4;
/** And how much of what is picked up does. */
const SHARE = 0.5;

/** Throwers who stay at home in each lane, so that the side is not left bare. */
const HOME = 1;
/** How long before the raids change sides the help starts back the other way, in ticks. */
const TURNS = 14 * 60;

/** Whose side the raids are at, or very soon will be, or null when that is not how they come. */
function pressedBy(g: Game): Who | null {
  const now = leansOn(g, g.wave), then = leansOn(g, g.wave + 1);
  return then !== null && (now === null || sec(g.level.gap) - g.waveClock < TURNS) ? then : now;
}

/** How hard pressed a player's own lanes are, the worst first, by who is coming down each and what throws there. */
const lanesOf = (g: Game, who: Who) => lanesFrom(g, who).map((row) => {
  const near = g.raiders.filter((r) => r.row === row).reduce((n, r) => n + (Math.min(r.hp, 1500) + r.armor) / Math.max(1, r.x), 0);
  return { row, n: near - g.birds.filter((b) => b.row === row && THROWS[b.kind]).length * 40 };
}).sort((a, b) => b.n - a.n);
const trouble = (g: Game, who: Who) => lanesOf(g, who)[0].n;

/** Once a tick, for one of the two. */
export function duoBot(g: Game, who: Who, hand: readonly FlockId[], opts: Neighbourly = {}) {
  if (g.status !== "playing") return;
  const pal: Who = who ? 0 : 1;
  const poor = barrenFor(g, pal);
  // Whoever has all the corn sees to the other's share of it before spending their own, once there are a few Goldies at it.
  if (opts.corn !== false && poor && g.tick % 20 === 0) {
    const scratching = g.birds.filter((b) => b.kind === "goldie").length >= FIRST;
    if (scratching && g.team!.given[who] < g.tally.corn * SHARE) act(g, { k: "give", n: GIFT }, who);
  }
  // There is no use in saving up for a Goldie where nothing grows.
  const cards = hand.filter((k) => !(wantsCorn(k) && barrenFor(g, who)));
  as(g, who, () => botStep(g, cards, { early: false, ...opts }));
  if (opts.bell !== false && g.duo!.bell) ring(g, who);
  // Not both at once.
  if (g.tick % LOOKS !== who * 20) return;
  const mine = trouble(g, who), theirs = trouble(g, pal);
  const has = as(g, who, () => g.corn), left = as(g, pal, () => g.corn);
  // While the raids lean on one side it is the other's to help, however quiet it may be just then.
  const side = pressedBy(g);
  const pressed = side === null ? theirs > Math.max(0, mine) : side === pal;
  if (opts.corn !== false && !g.level.duo!.barren && pressed && has >= KEEPS + GIFT && left < has) act(g, { k: "give", n: GIFT }, who);
  // Whoever has the corn, and only four columns to stand anybody in, sends the overflow along.
  if (opts.birds !== false && (poor ? has >= KEEPS : pressed)) over(g, who, pal, poor);
}

/** Hands over the hardest thrower who is near enough the fence, whoever's she was to begin with, to the lane that wants her most. */
function over(g: Game, who: Who, pal: Who, poor: boolean) {
  as(g, who, () => {
    // Not out of a lane that is anybody's, where she is of as much use to them both.
    const at = (row: number) => g.birds.filter((o) => o.row === row && THROWS[o.kind]).length;
    const may = g.birds.filter((o) => THROWS[o.kind] && ownerOf(g, o.row, o.col) === who && (poor || at(o.row) > HOME) && !whyNotPass(g, o));
    const b = may.sort((x, y) => y.rank - x.rank || costOf(g, y.kind) - costOf(g, x.kind))[0];
    if (!b) return;
    for (const { row } of lanesOf(g, pal)) for (const col of [2, 3, 4, 5, 6]) {
      if (!whyNotLand(g, b, row, col)) return void pass(g, b.row, b.col, row, col);
    }
  });
}

/** The first pulls when there is a crowd, or a boss well in. The other sees the rope go and follows. */
function ring(g: Game, who: Who) {
  const { down, rest } = g.duo!.bell!;
  if (rest > 0 || as(g, who, () => whyNotPull(g))) return;
  const theirs = down[who ? 0 : 1];
  if (theirs > 0) return void (theirs < 150 - FINDS && act(g, { k: "pull" }, who));
  const near = g.raiders.filter((r) => r.x < 6 && r.hp > 0);
  if (who === 0 && g.tick % 20 === 0 && (near.length >= 5 || near.some((r) => r.x < 2.5 || isBoss(r.kind)))) act(g, { k: "pull" }, who);
}
