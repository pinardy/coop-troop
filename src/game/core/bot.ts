import type { Bird, FlockId, Game, Level, Raider } from "./types";
import { barGate, nextOpening } from "../nights/gate";
import { gild, whyNotGild } from "../nights/golden";
import { crack } from "../puzzles/puzzles";
import { LOADOUT } from "../birds/flock";
import { birdAt, inBarrow, rolling, groundFor, isFlooded } from "./ground";
import { aimBot } from "../nights/aimbot";
import { wheel } from "../nights/barrow";
import { placeFromBelt } from "../nights/belt";
import { takeBoon } from "../nights/boons";
import { lanesFrom } from "../nights/duo";
import { knackOf, sally, whyNotSally } from "../nights/siege";
import { strike, type BargainId } from "../nights/pedlar";
import { dogReady, quarry, sendDog } from "../nights/dog";
import { CAT, GOOSE, friendReady, honksAt, isSneaking, sendHelper, trips } from "../nights/friend";
import { botWants } from "../nights/fete";
import { asks, bound, cartBot, forTheRoad, quietLanes, soaking, spotOnWay } from "../nights/cartbot";
import { pocketLeft } from "../nights/pocket";
import type { AirId } from "../nights/vane";
import { pocketBot } from "../nights/pocketbot";
import { morePerches } from "../nights/farm";
import { promote, promotePrice, rebuild, rebuildPrice, whyNotPromote } from "../birds/grow";
import { doPower } from "../birds/powers";
import { trot, whyNotGo, whyNotStop } from "../birds/fidget";
import { costOf, modsFor, withNeighbours } from "./stats";
import { COLS, HZ, PADDOCK, isFar, isWater, lanesOf, otherEnd } from "./grid";
import { feelsCold, isCold, isWarm } from "../nights/cold";
import { feelsFlood, isKeptDry } from "../nights/flood";
import { feelsHeat, keptCool } from "../nights/heat";
import { callEarly, canCallEarly, collect, place, shoo, waveGap } from "./engine";
import { STILTS, wadeFor } from "../raiders/basics";
import { bySham } from "../raiders/halfway";
import { THROWS } from "./numbers";

// A stand-in player: sensible, not clever. It plays the yard on the title screen, and the tests
// use it to check that every night can be held with the birds a player has by then.

const DPS: Partial<Record<FlockId, number>> = { henrietta: 14, pip: 28, clover: 9, ziggy: 14, duke: 26, puddles: 18, dot: 7, maggie: 8, fidget: 11 };

/** Whether Dot's light is wanted: there is fog, or tall corn, or there are stoats to be lost against the snow. */
const wantsLight = (level: Level) => level.terrain?.fog !== undefined || !!level.terrain?.stalks || (!!level.cold && !!level.pool.stoat);

/** The six cards the stand-in player would take into a night, from the birds it has. */
export function pickLoadout(flock: readonly FlockId[], level: Level, ban: readonly FlockId[] = [], most = LOADOUT + morePerches(level)): FlockId[] {
  if (level.given) return [...level.given];
  const has = (k: FlockId) => flock.includes(k) && !ban.includes(k);
  const pond = !!level.terrain?.pond?.length && !level.terrain.frozen;
  // Corn, something cheap that throws (on a flooded night Puddles is that, and saves a card), something better, and a blast.
  const order: FlockId[] = ["goldie", pond && has("puddles") ? "puddles" : "henrietta"];
  if (has("pip")) order.push("pip");
  // Shelly is the cheap answer to a mole, until there is something better to spend a card on.
  else order.push(level.pool.mole ? "shelly" : "puddles");
  // Who throws both ways, where there are two.
  if (level.ends) order.push("olive");
  order.push(...forTheRoad(level));
  order.push("pepper");
  if (level.pool.mole || level.pool.hawk || level.boss === "boreas" || level.boss === "stilts" || level.boss === "percival") order.push("rusty");
  if (wantsLight(level)) order.push("dot");
  if (isCold(level)) order.push("ember");
  if (level.flood) order.push("brolly");
  if (level.heat) order.push("minty");
  order.push("tom");
  if (level.pool.bucket) order.push("ziggy");
  order.push("duke", "clover", "shelly", "henrietta", "rusty", "puddles", "ziggy");
  // Whoever came later fills what places the twelve leave.
  if (level.pool.bucket) order.push("maggie");
  if (level.pool.mole || level.pool.hawk) order.push("olive");
  order.push("dolly", "flo", "maggie", "fidget", "brolly", "minty");
  const out: FlockId[] = [];
  for (const k of order) if (has(k) && !out.includes(k) && out.length < most) out.push(k);
  return out;
}

export interface BotOptions {
  /** Stop calling birds out (Pepper aside) once this many have been. */
  cap?: number;
  /** Send for the next wave whenever the yard is quiet. */
  early?: boolean;
  /** Send for it even with this many raiders still about. */
  eager?: number;
  /** Send for it as soon as the yard looks safe, for the run: nobody close, no lane losing, and every lane dealing this much a second. See nights/earlyrun.ts. */
  hurry?: number;
  /** Spend corn it has no better use for on promoting birds and on building bales back up. */
  promote?: boolean;
  /** Which of the two promotions it goes for. */
  rank?: 1 | 2;
  /** Leave the wheelbarrow where it is. */
  still?: boolean;
  /** Tap popcorn too. It leaves it alone otherwise, so that what it can hold is what a player can without. */
  popcorn?: boolean;
  /** Cards to leave on the belt. */
  leave?: readonly FlockId[];
  /** Use every promoted bird's power as soon as it would do something. */
  powers?: boolean;
  /** Send Fern down whichever lane is worst off, as soon as she would do some good there, or whoever is along in her place to where they would. It leaves them where they are otherwise. */
  dog?: boolean;
  /** Use whatever is in the pocket, once a lane is going wrong. It is left there otherwise. */
  pocket?: boolean;
  /** The one weather it turns a vane to. It makes up its own mind otherwise. */
  air?: AirId;
  /** Send nobody up the lanes at the dens. It does otherwise, as there is no holding such a night without. */
  stay?: boolean;
  /** Hold the lanes and leave alone whatever else there is to do tonight. */
  aimless?: boolean;
  /** What it does about a gate: holds the lane behind it, as it does unless it is told otherwise; bars it whenever it can; or leaves both alone. */
  gate?: "hold" | "bar" | "leave";
  /** Which of the pedlar's two bargains it takes, or how it makes up its mind. It sends him away otherwise. */
  bargain?: 0 | 1 | ((offer: readonly BargainId[]) => BargainId | null);
}

/** Raids ahead of the gate opening that it starts to see to the lane behind it. */
const READY_BY = 2;
/** The lanes it minds: all of them, less one behind a gate that nobody is about to come by. */
function lanesFor(g: Game, opts: BotOptions): number[] {
  if (g.duo) return lanesFrom(g, g.who);
  // Nor, for a while, those at the end that nobody comes by yet.
  if (g.ends) return lanesOf(g.level).filter((row) => !isFar(row) || g.wave + READY_BY >= g.level.ends!.from);
  if (!g.gate || g.raiders.some((r) => r.row === PADDOCK)) return lanesOf(g.level).filter((row) => row !== PADDOCK || opts.gate !== "leave");
  const due = g.gate.barred ? null : nextOpening(g);
  return lanesOf(g.level).filter((row) => row !== PADDOCK || (due && opts.gate !== "leave" && g.wave + READY_BY >= due[0]));
}
/** How near a raider is, in squares, when it is no time to be sending for more of them. */
const NEAR = 3.5;
/** What there is to get through, with the biggest counted for no more than she could be asked to. */
const bulk = (rs: Raider[]) => rs.reduce((sum, r) => sum + Math.min(r.hp, 1500) + r.armor, 0);

/** Whether a square will do for a bird. The barrow is for something that throws: Goldie and the rest are as good on the grass. */
const free = (g: Game, k: FlockId, row: number, col: number) => !groundFor(g, k, row, col) && (g.barrow?.col !== col || !!THROWS[k]);

/** The first square that will do for a bird in a lane, looking from one column to another, or -1. */
function spot(g: Game, k: FlockId, row: number, from: number, to: number): number {
  const by = from <= to ? 1 : -1;
  for (let c = from; c !== to + by; c += by) if (free(g, k, row, c)) return c;
  return -1;
}

/** The lanes and who is coming down them, in order of how badly they are losing. `power` is what a lane deals a second. */
const worstFirst = (g: Game, power: (row: number) => number, lanes = lanesOf(g.level), rowOf = (r: Raider) => r.row) =>
  lanes.map((row) => {
    const rs = g.raiders.filter((r) => rowOf(r) === row && r.kind !== "magpie");
    const closest = rs.reduce((m, r) => Math.min(m, r.x), 99);
    return { row, rs, closest, short: bulk(rs) / Math.max(1, closest) - power(row) * 3 };
  }).sort((a, b) => b.short - a.short);

/** Where an Ember would keep the most chickens warm who are not yet, and how many: Goldies and throwers on the squares round her. */
function bestHearth(g: Game) {
  let best = { warms: 0, row: 0, col: 0 };
  for (const row of lanesOf(g.level)) for (let col = 0; col < 6; col++) {
    if (!free(g, "ember", row, col)) continue;
    const warms = g.birds.filter((b) => Math.abs(b.row - row) <= 1 && Math.abs(b.col - col) <= 1 && feelsCold(b) && !isWarm(g, b.row, b.col)).length;
    if (warms > best.warms) best = { warms, row, col };
  }
  return best;
}

/** And where a Brolly would keep the most of them dry, in the lanes the river comes into. */
function bestShelter(g: Game) {
  let best = { keeps: 0, row: 0, col: 0 };
  const wet = g.level.flood!.lanes;
  for (const row of lanesOf(g.level)) for (let col = 0; col < 6; col++) {
    if (!free(g, "brolly", row, col)) continue;
    const keeps = g.birds.filter((b) => wet.includes(b.row) && Math.abs(b.row - row) <= 1 && Math.abs(b.col - col) <= 1 && feelsFlood(b) && !isKeptDry(g, b.row, b.col)).length;
    if (keeps > best.keeps) best = { keeps, row, col };
  }
  return best;
}

/** And where a Minty would keep the most of them cool who are out in the sun. */
function bestJug(g: Game) {
  let best = { keeps: 0, row: 0, col: 0 };
  const hot = g.birds.filter((b) => feelsHeat(b) && !keptCool(g, b.row, b.col));
  for (const row of lanesOf(g.level)) for (let col = 0; col < 7; col++) {
    if (!free(g, "minty", row, col)) continue;
    const keeps = hot.filter((b) => Math.abs(b.row - row) <= 1 && Math.abs(b.col - col) <= 1).length;
    if (keeps > best.keeps) best = { keeps, row, col };
  }
  return best;
}

/** Where a Pepper would do most, if her blast goes `reach` squares: a crowd, or something close. */
function bestBlast(g: Game, reach: number) {
  let best = { score: 0, row: 0, col: 0 };
  for (const row of lanesOf(g.level)) for (let col = 0; col < COLS; col++) {
    if (!free(g, "pepper", row, col)) continue;
    const near = g.raiders.filter((r) => Math.abs(r.row - row) <= 1 && Math.abs(r.x - (col + 0.5)) <= reach);
    const score = bulk(near) + (near.some((r) => r.x < 2.5 && !r.under) ? 300 : 0);
    if (score > best.score) best = { score, row, col };
  }
  return best;
}

/** And where a Flo would have the most to look after whom no other Flo has: throwers, and those out in front before the rest. */
function bestWard(g: Game) {
  let best = { minds: 0, row: 0, col: 0 };
  const near = (a: { row: number; col: number }, b: Bird) => Math.abs(b.row - a.row) <= 1 && Math.abs(b.col - a.col) <= 1;
  const front = (b: Bird) => !g.birds.some((o) => o.row === b.row && o.col > b.col);
  const left = g.birds.filter((b) => !BLASTS.includes(b.kind) && !g.birds.some((o) => o.kind === "flo" && near(o, b)));
  for (const row of lanesOf(g.level)) for (let col = 1; col < 6; col++) {
    if (!free(g, "flo", row, col)) continue;
    const minds = left.filter((b) => near({ row, col }, b)).reduce((n, b) => n + (!front(b) ? 0.5 : b.kind === "tom" ? 3 : 2), 0);
    if (minds > best.minds) best = { minds, row, col };
  }
  return best;
}
const BLASTS: readonly FlockId[] = ["shelly", "pepper"];

/** Call once a tick. `flock` is the cards in hand. */
export function botStep(g: Game, flock: readonly FlockId[], opts: BotOptions = {}) {
  if (g.status !== "playing") return;
  if (g.offer) {
    takeBoon(g, g.offer[0]);
    return;
  }
  if (g.pedlar?.offer) {
    const { offer } = g.pedlar;
    strike(g, typeof opts.bargain === "function" ? opts.bargain(offer) : offer[opts.bargain ?? -1] ?? null);
    return;
  }
  for (const d of [...g.drops]) if (d.landed && (d.treat ? g.tick % 20 === 0 && botWants(g, d) : d.life < 600 && (!d.pop || opts.popcorn))) collect(g, d.id);
  if (g.tick % 20 !== 0) return;
  if (g.eggs?.length) crackOne(g);
  if (opts.gate === "bar") barGate(g);
  const lanes = lanesFor(g, opts);
  if (g.gold > 0) spendGold(g);
  if (opts.powers) for (const b of g.birds) if (b.rank) doPower(g, b.row, b.col);
  if (g.belt) return beltBot(g, opts);
  if (g.siege && !opts.stay) siegeBot(g);
  const capped = opts.cap !== undefined && g.tally.placed >= opts.cap;
  const can = (k: FlockId) => flock.includes(k) && g.recharge[k] <= 0 && g.corn >= costOf(g, k) && (!capped || k === "pepper");
  const count = (k: FlockId, row = -1) => g.birds.filter((b) => b.kind === k && (row < 0 || b.row === row)).length;
  const deals = (b: Bird) => {
    const m = withNeighbours(g, b);
    return ((g.ends && b.kind === "olive" ? DPS.henrietta! : DPS[b.kind] ?? 0) * m.dmg) / m.pace;
  };
  // Whoever is in the barrow is only passing through, so no lane counts on her.
  const rider = inBarrow(g);
  /** What a lane deals a second, upgrades, ranks and boons and all. */
  const power = (row: number) => g.birds.reduce((sum, b) => ((b.row !== row && !(g.ends && b.kind === "olive" && b.row === otherEnd(row))) || b === rider ? sum : sum + deals(b)), 0);
  /** What throws in this lane: on water, only Puddles can. */
  const basic = (row: number): FlockId => {
    if (isWater(g.level, row) || (isFlooded(g, row) && flock.includes("puddles"))) return "puddles";
    return (["henrietta", "puddles", "fidget"] as const).find((k) => flock.includes(k)) ?? "pip";
  };
  /** Where there are no waves to count, it goes by the clock. */
  const wave = g.lead ? Math.floor(g.tick / (25 * HZ)) : g.wave;
  /** Puts Rusty where his crow covers most: the second and fourth lanes, a few squares out. */
  const rustyOut = () => (g.ends ? [1, 11, 3, 13].filter((row) => lanes.includes(row)) : [1, 3]).some((row) => !count("rusty", row) && place(g, "rusty", row, spot(g, "rusty", row, 3, 5)));
  const plain = (["henrietta", "puddles", "pip", "fidget"] as const).some((k) => flock.includes(k));

  // With something to throw in every lane and the yard quiet, send for the next wave and take the corn.
  const gap = waveGap(g) * HZ;
  // On the road it looks where that is going, unless it is told not to.
  const heeds = !!g.cart && !opts.aimless;
  const spare = heeds ? quietLanes(g) : [];
  const ready = lanes.every((row) => power(row) > 0 || spare.includes(row));
  const quiet = g.raiders.length <= (opts.eager ?? 0) && g.waveClock >= gap * 0.3 && g.waveClock <= gap * 0.75;
  if (opts.early !== false && ready && quiet && canCallEarly(g)) callEarly(g);
  if (opts.hurry !== undefined && ready && canCallEarly(g) && worstFirst(g, power, lanes).every((n) => n.short <= 0 && n.closest > NEAR && power(n.row) >= opts.hurry!)) callEarly(g);

  if (g.aim && !opts.aimless && aimBot(g, power)) return;
  if (opts.dog) (g.friend ? friendBot : dogBot)(g, worstFirst(g, power, lanes));
  if (opts.pocket && pocketLeft(g.pocket)) pocketBot(g, worstFirst(g, power, lanes), opts.air);

  for (const r of g.raiders) if (r.wade) dodge(g, r);
  for (const r of g.raiders) if (r.kind === "reynard" && r.half && (r.half.at || r.half.on) && unmask(g, r, can)) return;

  // A crowd, or something big and close: Pepper.
  if (can("pepper")) {
    const best = bestBlast(g, 1.4 + modsFor(g, "pepper").reach);
    if (best.score >= 650 && place(g, "pepper", best.row, best.col)) return;
  }

  // On a night with moles, Rusty goes out before they do; but with twice the lanes to see to, not before there is somebody in all of them.
  if (g.level.pool.mole && (!g.ends || ready) && can("rusty") && wave >= 2 + count("rusty") && count("rusty") < 2 && rustyOut()) return;

  // A mole on its way under: something for it to come up on.
  for (const r of g.raiders) {
    if (!r.under || r.x < 4.2 || !can("shelly") || !free(g, "shelly", r.row, 1)) continue;
    if (place(g, "shelly", r.row, 1)) return;
  }

  // Or somebody out in front of where it will come up, or of where a hawk will land, who throws behind her.
  if (can("olive")) for (const r of g.raiders) {
    // A Tom or two good throwers see to a hawk without her.
    const passes = r.under || (r.kind === "hawk" && r.flying && power(r.row) < 28 && !count("tom", r.row));
    if (!passes || r.x < 4 || count("olive", r.row)) continue;
    const col = spot(g, "olive", r.row, 5, 3);
    if (col >= 0 && place(g, "olive", r.row, col)) return;
  }
  for (const b of g.birds) if (b.kind === "fidget" && !whyNotGo(g, b) && fidgetBot(g, b, deals)) return;

  if (g.barrow && !opts.still && barrowBot(g, capped ? [] : flock, deals)) return;

  if (heeds && cartBot(g, can)) return;

  const need = worstFirst(g, power, lanes, heeds ? (r) => bound(g, r) : undefined);

  // A lane with raiders in it and nothing to throw at them comes first.
  for (const n of need) {
    if (!n.rs.length || power(n.row) > 0) continue;
    const k = basic(n.row);
    const col = spot(g, k, n.row, 2, 5);
    if (col >= 0 && n.closest > col + 1.2) {
      if (can(k)) { place(g, k, n.row, col); return; }
      // Not enough corn for that: a mine, far enough ahead to finish digging.
      const ahead = Math.floor(n.closest - 2.4);
      if (can("shelly") && ahead >= 0 && free(g, "shelly", n.row, ahead) && count("shelly", n.row) === 0) { place(g, "shelly", n.row, ahead); return; }
    }
    // Waiting for corn for this lane beats spending it elsewhere.
    if (g.corn < costOf(g, k) + 20 && n.closest < 8 && flock.includes(k) && !capped) return;
  }

  // In the rain, a bird on the wet patch keeps the square dry.
  if (g.wet && g.wet[1] <= 5) {
    const k = basic(g.wet[0]);
    if (can(k) && free(g, k, g.wet[0], g.wet[1]) && place(g, k, g.wet[0], g.wet[1])) return;
  }

  // Corn first: a back row of Goldies, then a second.
  const goldies = count("goldie");
  // A versus night has no waves to count, so it goes by the clock.
  let wanted = Math.min(10, 3 + (g.vs ? Math.floor(g.tick / (25 * HZ)) : wave) + (g.level.sky > 10 ? 2 : 0));
  if (opts.cap !== undefined) wanted = Math.min(wanted, Math.max(4, Math.floor(opts.cap * 0.3)));
  const calm = need[0].short <= 0;
  if (goldies < wanted && can("goldie") && (calm || goldies < 2)) {
    for (const col of [0, 1]) for (const row of [2, 1, 3, 0, 4, PADDOCK, 12, 11, 13, 10, 14]) if (lanes.includes(row) && free(g, "goldie", row, col)) { place(g, "goldie", row, col); return; }
  }

  const covered = need.filter((n) => power(n.row) > 0).length;
  const forRusty = g.level.pool.hawk || ["boreas", "stilts", "percival"].includes(g.level.boss ?? "");
  if (forRusty && can("rusty") && calm && covered >= (g.ends ? lanes.length : 4) && rustyOut()) return;

  // On a cold night a fire where it would do most, once there are enough to sit round it.
  if (isCold(g.level) && can("ember") && calm && covered >= 4) {
    const best = bestHearth(g);
    if (best.warms >= 3 && place(g, "ember", best.row, best.col)) return;
  }

  // Where the river comes up, somebody to keep the wet off them.
  if (g.level.flood && can("brolly") && calm && covered >= 4) {
    const best = bestShelter(g);
    if (best.keeps >= 3 && place(g, "brolly", best.row, best.col)) return;
  }

  // In the sun, a jug of something among those who are out in it.
  if (g.heat && can("minty") && calm && covered >= 4) {
    const best = bestJug(g);
    if (best.keeps >= 3 && place(g, "minty", best.row, best.col)) return;
  }

  // Something for the big ones to chew on.
  for (const n of need) {
    const heavy = n.rs.some((r) => ["badger", "wolf", "bucket", "coat", "newt", "sledge", "reynard", "boreas", "tusker", "toad", "stilts", "goat", "percival"].includes(r.kind));
    if (!heavy || !can("tom") || count("tom", n.row) > 0) continue;
    const col = spot(g, "tom", n.row, 6, 4);
    if (col >= 0 && n.closest > col + 1) { place(g, "tom", n.row, col); return; }
  }

  if (calls(g, need, can, power)) return;

  // More to throw, where it is most needed; on a quiet yard, wherever is thinnest. Lanes with no room are left alone.
  const roomy = need.filter((n) => spot(g, basic(n.row), n.row, 2, 6) >= 0);
  const thin = roomy.length > 0 && !capped && need.some((n) => power(n.row) < 28);
  if (opts.promote && grow(g, flock, thin, calm, need.map((n) => n.row), opts.rank)) return;
  if (!roomy.length) return;
  const worth = (n: { row: number }) => (heeds ? asks(g, n.row, power(n.row)) : power(n.row));
  const { row, rs } = roomy[0].short > 0 ? roomy[0] : [...roomy].sort((a, b) => worth(a) - worth(b))[0];
  const reserve = calm && goldies < wanted ? 50 : 0;
  // What this lane would most like next, best first. The plain thrower is for lanes with next to nothing.
  const pick: FlockId[] = [];
  if (isWater(g.level, row) || (heeds && soaking(g, row) && flock.includes("puddles") && !count("puddles", row))) pick.push("puddles");
  else {
    if (rs.some((r) => r.kind === "bucket") && count("ziggy", row) === 0) pick.push("ziggy");
    if (rs.some((r) => r.armor > 0) && !g.birds.some((b) => b.kind === "maggie" && Math.abs(b.row - row) <= 1)) pick.push("maggie");
    if (wantsLight(g.level) && power(row) >= 14 && count("dot", row) === 0) pick.push("dot");
    if (power(row) >= 28 && count("clover", row) === 0) pick.push("clover");
    if (power(row) >= 28 && count("duke", row) === 0) pick.push("duke");
    if (g.ends && !count("olive", row) && !count("olive", otherEnd(row))) pick.push("olive");
    // An empty lane is not one to be saving up for.
    if (!g.ends || power(row) > 0) pick.push("pip");
    if (power(row) < 28 || !flock.includes("pip")) pick.push("henrietta", "puddles", "fidget");
    // Dealt none of the plain throwers, it makes do.
    if (!plain) pick.push("ziggy", "dot", "clover", "duke", "maggie");
  }
  for (const k of pick) {
    if (!flock.includes(k)) continue;
    const col = heeds ? spotOnWay(g, k, row, 2, 6) : spot(g, k, row, 2, 6);
    if (col < 0) continue;
    if (g.corn - reserve < costOf(g, k) || g.recharge[k] > 0 || capped) {
      // On a quiet yard, wait for the better bird rather than settle for a cheaper one.
      if (calm && THROWS[k]) return;
      continue;
    }
    place(g, k, row, col);
    return;
  }
}

/** Whoever Stilts is about to stab goes home first, if she would not live through it, and the beak is stuck. With two squares marked, so does whoever is on the other. */
function dodge(g: Game, r: Raider) {
  const { does, row, col } = r.wade!;
  if (does !== "stab" || r.windup < wadeFor(r) / 2) return;
  for (const at of [col, r.half?.to ?? -1]) {
    const b = birdAt(g, row, at);
    if (!b) continue;
    // She would sooner have the first, and that is as good if it sticks.
    if (b.hp > STILTS.peck || b.proof) return;
    shoo(g, row, at);
  }
}

/** Somebody put down beside Reynard while he shams, to see that he is breathing. Says whether anybody was. */
function unmask(g: Game, r: Raider, can: (k: FlockId) => boolean): boolean {
  for (const k of ["tom", "henrietta", "goldie"] as const) if (can(k))
    for (const row of [r.row, r.row - 1, r.row + 1]) for (let col = Math.floor(r.x); col >= 0 && col > r.x - 3; col--)
      if (bySham(r, row, col) && place(g, k, row, col)) return true;
  return false;
}

/** What a lane has to deal a second before there is corn to spare for somebody who throws nothing. */
const HOLDS = 28;
/** So many raiders about are worth having looked at. */
const CROWD = 4;
/**
 * Flo and Dolly, who are only any use next to somebody. They are no help to a yard already in trouble, where the corn is
 * better spent on another thrower, so they wait until every lane that can be stood in holds its own. Says whether it called either out.
 */
function calls(g: Game, need: ReturnType<typeof worstFirst>, can: (k: FlockId) => boolean, power: (row: number) => number): boolean {
  if (!need.every((n) => power(n.row) >= HOLDS || (isWater(g.level, n.row) && !power(n.row)))) return false;
  if (can("flo")) {
    const { minds, row, col } = bestWard(g);
    if (minds >= 5 && place(g, "flo", row, col)) return true;
  }
  // A Minty up the lane with the most in it, for each of them to stop at.
  if (can("minty") && g.raiders.length >= CROWD) for (const n of [...need].sort((a, b) => b.rs.length - a.rs.length)) {
    if (n.rs.length < 2 || g.birds.some((b) => b.kind === "minty" && b.row === n.row)) continue;
    const at = spot(g, "minty", n.row, 6, 3);
    if (at >= 0 && n.closest > at + 1) return place(g, "minty", n.row, at);
  }
  // One Dolly, out in front of whichever lane throws hardest with one either side of it to draw from.
  if (!can("dolly") || g.raiders.length < CROWD || g.birds.some((b) => b.kind === "dolly")) return false;
  const row = [2, 1, 3].filter((r) => need.some((n) => n.row === r)).sort((a, b) => power(b) - power(a))[0];
  const col = row === undefined ? -1 : spot(g, "dolly", row, 6, 4);
  return col >= 0 && place(g, "dolly", row, col);
}

/** Promotes a bird, or builds a bale back up, with corn that nothing on the cards needs. `rows` are the lanes, worst off first. */
function grow(g: Game, flock: readonly FlockId[], thin: boolean, calm: boolean, rows: readonly number[], rank: 1 | 2 = 1): boolean {
  // While a lane with room in it is thinly held, enough is kept back for the dearest card. After that, for a Pepper.
  const keep = thin ? Math.max(...flock.map((k) => costOf(g, k))) : flock.includes("pepper") ? costOf(g, "pepper") : 0;
  const spare = g.corn - keep;
  // An open lane is worth more than another bird, once nobody is pressing.
  if (calm || spare >= rebuildPrice(g)) for (const row of rows) if (rebuild(g, row)) return true;
  let best: { score: number; row: number; col: number } | null = null;
  for (const b of g.birds) {
    if (whyNotPromote(g, b) || promotePrice(g, b) > spare) continue;
    // The hardest throwers in the worst lanes, then a Tom who is being eaten, then whoever is left.
    const score = (DPS[b.kind] ?? 0) + (b.kind === "tom" ? (b.hp < b.maxHp * 0.6 ? 40 : 4) : 5) - rows.indexOf(b.row) * 3;
    if (!best || score > best.score) best = { score, row: b.row, col: b.col };
  }
  return !!best && promote(g, best.row, best.col, rank);
}

/** What a cob does for those whose shot goes down every lane, as a share of all there is out there. */
const EVERY_LANE: Partial<Record<FlockId, number>> = { ziggy: 0.5, duke: 0.5, puddles: 0.35, rusty: 0.2 };

/** Gives a golden cob to whoever would do most with it, once a lane is in trouble. */
function spendGold(g: Game) {
  // Whoever is close counts twice.
  const all = lanesOf(g.level).map((row) => g.raiders.reduce((n, r) => (r.row === row && r.kind !== "magpie" ? n + bulk([r]) * (r.x < 4 ? 2 : 1) : n), 0));
  const total = all.reduce((a, b) => a + b, 0);
  const worth = (b: Bird) => {
    if (b.kind === "henrietta") return Math.min(all[b.row], 720);
    if (b.kind === "pip") return Math.min(all[b.row] + ((all[b.row - 1] ?? 0) + (all[b.row + 1] ?? 0)) * 0.7, 1100);
    if (b.kind === "maggie") return Math.min(all[b.row], 680);
    return total * (EVERY_LANE[b.kind] ?? 0);
  };
  let best: { score: number; row: number; col: number } | null = null;
  for (const b of g.birds) {
    if (whyNotGild(g, b)) continue;
    const score = worth(b);
    if (!best || score > best.score) best = { score, row: b.row, col: b.col };
  }
  if (best && best.score > (g.gold > 1 ? 450 : 650)) gild(g, best.row, best.col);
}

/** Sends whoever would do most up a lane with a den at the end of it, while that lane can spare her. */
function siegeBot(g: Game) {
  const might = (b: Bird) => {
    const { peck, every } = knackOf(b.kind);
    return b.kind === "shelly" ? 0 : (peck / every) * Math.min(1, b.hp / 160);
  };
  for (const { row, hp } of [...g.siege!.dens].sort((a, b) => a.hp - b.hp)) {
    if (hp <= 0) continue;
    const near = g.raiders.filter((r) => r.row === row && r.kind !== "magpie");
    // Not into a crowd, nor with somebody already half way down the yard.
    if (bulk(near) > 1400 || near.some((r) => r.x < 4)) continue;
    const able = g.birds.filter((b) => b.row === row && !whyNotSally(g, b) && might(b) >= 15);
    // Somebody has to stay behind who throws.
    const stays = (b: Bird) => g.birds.some((o) => o !== b && o.row === row && THROWS[o.kind]);
    const goes = able.filter(stays).sort((a, b) => might(b) - might(a))[0];
    if (goes && sally(g, goes.id)) return;
  }
}

/** The next egg to crack: a sure one if there is one, or else the furthest out in the lane best able to deal with a fox. */
function crackOne(g: Game) {
  const sure = g.eggs!.find((e) => e.sure);
  if (sure) return void crack(g, sure.id);
  // One at a time, and not until the cards in hand are down.
  if (g.raiders.length || g.belt!.some((c) => THROWS[c.kind])) return;
  const power = (row: number) => g.birds.reduce((n, b) => n + (b.row === row ? DPS[b.kind] ?? 0 : 0), 0);
  const score = (e: { row: number; col: number }) => power(e.row) + e.col * 6;
  const pick = g.eggs!.reduce((a, b) => (score(b) > score(a) ? b : a));
  crack(g, pick.id);
}

/** Sends Fern where somebody is being eaten, or is close and there is more of them than the lane can see to. */
function dogBot(g: Game, need: ReturnType<typeof worstFirst>) {
  if (!dogReady(g)) return;
  for (const n of need) {
    const r = quarry(g, n.row);
    if (r && (r.eating || r.x < 2 || n.short > 0) && sendDog(g, n.row)) return;
  }
}

/** Stands the goose where she hears whoever is sneaking up, or failing that in the worst lane, and calls the cat to where he could trip somebody up. */
function friendBot(g: Game, need: ReturnType<typeof worstFirst>) {
  const f = g.friend!;
  if (!friendReady(g)) return;
  if (f.id === "cat") {
    for (const n of need) {
      const r = trips(g, n.row);
      if (r && (r.eating || r.x < 2 || n.short > 0) && r.x < CAT.reach && sendHelper(g, n.row)) return;
    }
    return;
  }
  if (f.rest > 0 || honksAt(g, f.row)) return;
  const coming = g.raiders.filter((r) => r.x <= GOOSE.reach + 1.5 && isSneaking(g, r)).sort((a, b) => a.x - b.x)[0];
  const row = coming ? coming.row : need.find((n) => n.closest < 2.5 && n.short > 0)?.row ?? f.row;
  if (Math.abs(row - f.row) > (coming ? 1 : 0)) sendHelper(g, row);
}

/** What a barrow might be asked to do by the stand-in player: hold something that throws, and go where the birds that stay put are coping worst. Says whether it did anything. */
function barrowBot(g: Game, flock: readonly FlockId[], dps: (b: Bird) => number): boolean {
  const b = g.barrow!;
  const rider = inBarrow(g);
  if (!rider) {
    if (rolling(g)) return false;
    return (["pip", "henrietta", "puddles"] as const).some((k) => flock.includes(k) && place(g, k, b.row, b.col));
  }
  if (rolling(g) || b.want >= 0 || b.rest > 0) return false;
  const need = lanesOf(g.level).map((row) => {
    const rs = g.raiders.filter((r) => r.row === row && r.kind !== "magpie" && !r.under && r.x > b.col + 0.4);
    const near = rs.reduce((m, r) => Math.min(m, r.x), 99);
    const fixed = g.birds.reduce((n, o) => n + (o !== rider && o.row === row ? dps(o) : 0), 0);
    return rs.length ? Math.max(0, bulk(rs) / Math.max(0.7, near - b.col) - fixed * 4) + 1 : 0;
  });
  const row = need.indexOf(Math.max(...need));
  // Not for a small difference: every trip is time not spent throwing.
  return need[row] > need[b.row] * 1.4 + 8 && wheel(g, row);
}

/** Sends a Fidget to the lane that is coping worst without her, or out of the way of whoever is about to eat her. Says whether she went. */
function fidgetBot(g: Game, b: Bird, dps: (b: Bird) => number): boolean {
  const lanes = lanesOf(g.level).map((row) => {
    const rs = g.raiders.filter((r) => r.row === row && r.kind !== "magpie" && !r.under && r.x > 1.5);
    const near = rs.reduce((m, r) => Math.min(m, r.x), 99);
    const fixed = g.birds.reduce((n, o) => n + (o !== b && o.row === row ? dps(o) : 0), 0);
    return { row, near, need: rs.length ? Math.max(0, bulk(rs) / Math.max(0.7, near) - fixed * 4) + 1 : 0 };
  });
  const here = lanes.find((l) => l.row === b.row)!;
  const { row, near, need } = lanes.reduce((best, l) => (l.need > best.need ? l : best), here);
  const eaten = here.near < b.col + 1.1;
  if (!eaten && need <= here.need * 1.4 + 8) return false;
  for (let col = 4; col >= 0; col--) if (near > col + 2 && !whyNotStop(g, row, col)) return trot(g, b.row, b.col, row, col);
  return false;
}

/** The stand-in player for a night with a belt. Called now and then, and plays at most one card a time. */
function beltBot(g: Game, opts: BotOptions) {
  const card = (test: (k: FlockId) => boolean) => g.belt!.find((c) => test(c.kind) && !opts.leave?.includes(c.kind));
  const dps = (k: FlockId) => (THROWS[k] ? (THROWS[k]!.dmg / THROWS[k]!.every) * (k === "pip" ? 2 : 1) : 0);
  const power = (row: number) => g.birds.reduce((sum, b) => sum + (b.row === row ? dps(b.kind) : 0), 0);
  const has = (k: FlockId, row: number) => g.birds.some((b) => b.kind === k && b.row === row);
  const lanes = worstFirst(g, power);

  const gap = waveGap(g) * HZ;
  const quiet = g.raiders.length <= (opts.eager ?? 0) && g.waveClock <= gap * 0.75;
  if (opts.early !== false && quiet && lanesOf(g.level).every((row) => power(row) > 0) && canCallEarly(g)) callEarly(g);

  const pepper = card((k) => k === "pepper");
  if (pepper) {
    const best = bestBlast(g, 1.4);
    if (best.score >= 600 && placeFromBelt(g, pepper.id, best.row, best.col)) return;
  }

  // Something that throws: a lane with raiders and nothing to meet them, then the worst off, then the thinnest.
  const thrower = card((k) => !!THROWS[k]);
  if (thrower) {
    const roomy = lanes.filter((n) => spot(g, thrower.kind, n.row, 1, 5) >= 0);
    const bare = roomy.find((n) => n.rs.length > 0 && power(n.row) === 0);
    const pick = bare ?? (roomy.length && roomy[0].short > 0 ? roomy[0] : [...roomy].sort((a, b) => power(a.row) - power(b.row))[0]);
    if (pick) {
      const col = spot(g, thrower.kind, pick.row, 1, 5);
      if (pick.closest > col + 0.8 && placeFromBelt(g, thrower.id, pick.row, col)) return;
    }
  }

  for (const n of lanes) {
    if (!n.rs.length) continue;
    const tom = card((k) => k === "tom");
    if (tom && !has("tom", n.row)) {
      const col = spot(g, "tom", n.row, 6, 4);
      if (col >= 0 && n.closest > col + 1 && placeFromBelt(g, tom.id, n.row, col)) return;
    }
    const shelly = card((k) => k === "shelly");
    const ahead = Math.min(COLS - 1, Math.floor(n.closest - 2.4));
    if (shelly && ahead >= 0 && !has("shelly", n.row) && placeFromBelt(g, shelly.id, n.row, ahead)) return;
  }
}
