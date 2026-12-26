import type { Bird, Challenge, Corn, FlockId, Game, Level, Raider, Shot, ShotKind, Wave } from "./types";
import { FLOCK_ORDER } from "../birds/flock";
import { emberStep, quickened } from "../birds/ember";
import { coveredFrom, snapStep } from "../birds/brolly";
import { pourStep } from "../birds/minty";
import { coldStep, numb, skids, slides, slips, warmedBy } from "../nights/cold";
import { RAIDERS } from "../raiders/raiders";
import { HZ, NOWHERE, ROWS, beside, colsOf, fogFrom, isFar, isLane, lanesOf, rowsOf, sec } from "./grid";
import { makePlan, seedFor } from "../nights/plan";
import { between, next } from "./rng";
import { barrowStep, newBarrow } from "../nights/barrow";
import { inBarrow, rolling, flatten, birdAt, groundFor, isFlooded, isMud, isWet, wayThing, type Barred } from "./ground";
import { beltStep, newOwnBelt } from "../nights/belt";
import { dogStep, newDog, takesDog } from "../nights/dog";
import { popcornStep, newPopcorn } from "../nights/popcorn";
import { THORNS, getsUp, honeyed, offerBoons } from "../nights/boons";
import { GOLD_LIES, barrage, carrier, dropGold } from "../nights/golden";
import { MEND, MEND_EVERY, THORNY } from "../birds/grow";
import { RALLY_TICKS, BACK_WALL, BLAST, READY, RUSTY_EVERY, SHELLY_DIG, PAST, THROWS, USED_TO, BOOT_REACH, entryOf, throwsAhead } from "./numbers";
import { powerStep } from "../birds/powers";
import { slip, throwBack } from "../birds/olive";
import { trotStep } from "../birds/fidget";
import { DOLLY_REACH, lure, magnet, nurse, plastered, tinTakes, unwary } from "../birds/helpers";
import { earlyRest, emptyPockets, inCompany, readTraits, takesTraits, type Traits } from "../birds/traits";
import { readChicks, withChicks, type Chicks } from "../birds/chicks";
import { BOILED, FLAT_SKIP, NEW_TUNE, fitSecond, hasSecond } from "../birds/upgrades";
import { startDraft } from "../nights/draft";
import { startWay } from "../nights/winding";
import { follow } from "../nights/crossing";
import { newRush, rushStep } from "../nights/rush";
import { denAte, denStep, layEggs, plantDen } from "../puzzles/puzzles";
import { BRUIN, isBig, isHopping, isStubborn, land, surface } from "../raiders/basics";
import { reynard } from "../raiders/bosses";
import { hedgehog, newt, spill } from "../raiders/tricks";
import { dropBounty, endlessWave, markPlan, newMarks, sneak, takesMarks, unpad } from "../raiders/marks";
import { boreas, isHidden, quickness, tumble, winterStep } from "../raiders/winter";
import { aimLeft, aimStars, aimStep, atAim, goesOff, newAim } from "../nights/aims";
import { WADING, bobbing, driedBy, floodStep, isWading, newFlood } from "../nights/flood";
import { gateStep, newGate } from "../nights/gate";
import { cameByItself, endRun, growRun, newRun, runBonus, takesRun } from "../nights/earlyrun";
import { cornOf, duoStep, mayAt, newDuo, skyAt } from "../nights/duo";
import { endsStep, fromBothEnds, goesRound, newEnds, overRoof, skyHere } from "../nights/ends";
import { friendStep } from "../nights/friend";
import { drooping, heatStep, newHeat } from "../nights/heat";
import { heldBack, pocketStep } from "../nights/pocket";
import { LONG, airOf, isThick } from "../nights/vane";
import { astray, drips, footing } from "../nights/turning";
import { wonStep, wonStops } from "../nights/won";
import { newVisitor, visitorStep } from "../nights/visitor";
import { cowBetween, cowStops, queueAt } from "../nights/cow";
import { holdBack } from "../nights/graze";
import { holdsUp, isAsking, isDry, newPedlar, noBonus, pedlarStep } from "../nights/pedlar";
import { blastDens, newSiege, outThere, siegeStep } from "../nights/siege";
import { harvestStep, headsUp, isHarvestYard, lostInCorn, newHarvest } from "../nights/harvest";
import { comeRound, haulEnds, raccoon, tusker } from "../raiders/harvest";
import { rivalPlan, slink, slinkDown } from "../raiders/rival";
import { otter, springStep, stilts, toad } from "../raiders/spring";
import { gangPlan, callRider, steered } from "../raiders/acts";
import { gangStep, keepTogether, parted, putOff as putOut } from "../raiders/together";
import { goat, isDazzled, percival, summerStep } from "../raiders/summer";
import { halfStep, halfway, isShamming, putOff } from "../raiders/halfway";
import { grandStep } from "../raiders/grand";
import { bringHome, leadStep, openLead } from "../raiders/lead";
import { showdownPlan } from "../raiders/showdown";
import { gust, newWeather, rolls, weatherStep } from "../nights/weather";
import { blowClear, hearsFog, seesTo, sightStep } from "./sight";
import { isStill } from "../puzzles/stand";
import { getsIn, isOut, openSand, sandStep } from "../puzzles/sandbox";
import { biteOn, costOf, modsFor, rechargeOf, withNeighbours, type Mods, refundOf } from "./stats";
import { cobValue, dropCorn, pay, payFor } from "./corn";
import { stormStep } from "../nights/storm";
import { atTool, newKit, shooTool, spook, takesTools, toolStep, trample } from "../nights/tools";
import { newTeam, teamStep, teamsUp } from "../together/team";
import { credit, litBy, throwerOf, type Doer, spoil } from "./doings";
import { putDown, undoLeft } from "./undo";
import { atWall, bogs, byTheGap, cartStep, cornOnWay, hedgeStops, isAfloat, isCaught, isUpOn, openWay, paddles, underBough } from "../nights/cartway";
import { atFete, basks, feteRest, feteStep, isGhostTo, newFete, takeTreat, treatReach, treatStep } from "../nights/fete";
import { pitch, versusStep } from "../together/versus";
import { hurt, loose, settle, spawn, wake } from "./yard";


// The yard, sixty times a second. Everything is measured in cells: a lane is nine cells long,
// raiders walk in from 9 towards 0, and the coop is behind 0. Nothing here touches the DOM or
// Math.random, so a night plays out the same way from the same seed and the same taps.

/** The bale's side of the grass: a raider here sets the bale rolling. Past LOST with no bale, the eggs are gone. */
const BALE_LINE = -0.3;
const LOST = -1.05;

const SHOT_SPEED: Record<ShotKind, number> = { egg: 5.6, honey: 5, quill: 8, boot: 0, stone: 6.4, clod: 5, nail: 6.8, olive: 6.2 };
/** How much of a raider's pace honey takes, and thick honey. */
const STICKY = 0.5;
const THICK = 0.72;
/** How far a heavy egg knocks a raider back, in squares, and how long before another can: however many throw them, they only hold it up so much. */
const KNOCK = 0.12;
const KNOCK_EVERY = 1.3;
/** What a heavy quill takes off a bucket as it goes through. */
const BUST = 160;

/** How much of a skimmed stone's weight is left for the second raider it reaches. */
const SKIP = 0.6;

export const GOLDIE_EVERY = 24;
export const PEPPER_FUSE = 0.85;
/** How long a boot is in the air. */
const BOOT_TICKS = sec(1.05);
export const HONEY_TICKS = sec(5);
/** How far a crow shoves a raider, in squares, and how long it then stands blinking. */
const RUSTY_PUSH = 1.35;
const RUSTY_DAZE = 1.5;

export const RUSTY_REACH = 3.6;
export const PEPPER_REACH = 1.65;

/** How much of a boot's weight its jolt has. */
const BOOT_SPLASH = 0.4;
/** Where a mole comes up, and how fast it goes while it is under. */
export const MOLE_UP = 1.9;
const MOLE_PACE = 0.3;
/** What a bale does to a boss, as a share of the health it started with. */
const BALE_ON_BOSS = 0.423;
/** And to anything else, coat and all that is in it. */
const FLAT = 1e6;
/** Corn for each second a wave is sent early. */
const EARLY_RATE = 2;
/** And what sending for one has to be worth before it counts as early. */
const IN_HAND = 10;

export function newGame(level: Level, seed: number, opts: { upgrades?: readonly FlockId[]; second?: readonly FlockId[]; both?: readonly FlockId[]; traits?: Traits; chicks?: Chicks } = {}): Game {
  const recharge = Object.fromEntries(FLOCK_ORDER.map((id) => [id, 0])) as Record<FlockId, number>;
  const lanes = <T>(fill: (row: number) => T) => Array.from({ length: rowsOf(level) }, (_, row) => fill(row));
  const chicks = takesTraits(level) ? readChicks(opts.chicks) : {};
  const fixed = level.daily || level.stand || level.lead || level.set === "hers";
  const g: Game = {
    level, seed: seedFor(level, seed), tick: 0, nextId: 1, status: "playing", lostRow: -1, lostTo: null,
    corn: level.startCorn, recharge, who: 0, mate: level.pair ? { corn: level.startCorn, recharge: { ...recharge }, ...(level.belt && { belt: newOwnBelt() }) } : null,
    birds: [], raiders: [], shots: [], drops: [], events: [], put: [null, null], gold: 0, autoCollect: false,
    // A number that no lane has (see `isLane`) has no bale either.
    bales: lanes((row) => ({ ...READY, state: level.hard || level.den || level.lead?.gone?.includes(row) || !isLane(level, row) ? "gone" : "ready" })),
    plan: gangPlan(level,
      fromBothEnds(level, markPlan(level, showdownPlan(level, rivalPlan(level, makePlan(level, seed), seed)), seedFor(level, seed)), seed), seedFor(level, seed)), wave: 0, waveClock: 0, queue: [],
    called: false, upcoming: null, skyClock: sec(Math.min(5, level.sky)),
    // The daily yard and a last stand are the same for everyone, so nobody brings upgrades to them.
    // Nor to one they are there to rob, whose chickens are somebody else's, nor to a night made for one chicken as she is.
    upgrades: fixed ? [] : [...(opts.upgrades ?? [])], boons: [], offer: null, offered: 0, risen: { wave: 0, n: 0 },
    second: fixed ? [] : fitSecond(opts.second ?? [], opts.upgrades ?? []),
    both: fixed ? [] : fitSecond(opts.both ?? [], opts.upgrades ?? []),
    traits: takesTraits(level) ? withChicks(readTraits(opts.traits), chicks) : {}, chicks,
    belt: level.belt ? [] : null, beltClock: 0, dealt: [], eggs: null, nests: null, barrow: newBarrow(level), pop: newPopcorn(level, seed),
    mud: (level.terrain?.mud ?? []).map(([r, c]) => [r, c]), wet: null, stormClock: level.storm ? sec(level.storm.every) : 0, clear: lanes(() => 0),
    tally: { placed: 0, lost: 0, downed: 0, corn: 0, early: 0, promoted: 0, refund: 0, used: [], calls: {}, eaten: lanes(() => 0), did: {} },
  };
  if (level.eggs) layEggs(g);
  if (level.den) plantDen(g);
  if (level.versus) pitch(g);
  if (level.rider && g.barrow) settle(g, level.rider, g.barrow.row, g.barrow.col);
  if (level.endless) g.upcoming = endlessWave(level, 0, g);
  if (level.draft) startDraft(g);
  if (level.way) startWay(g);
  const rush = newRush(level);
  if (rush) g.rush = rush;
  if (level.sandbox) openSand(g);
  if (takesTools(level)) g.kit = newKit();
  if (takesDog(level)) g.dog = newDog();
  if (teamsUp(level)) g.team = newTeam();
  if (takesMarks(level)) g.marks = newMarks();
  if (isHarvestYard(level) || cornOnWay(level)) g.harvest = newHarvest(level, seed);
  if (level.weather) g.weather = newWeather(level, seed);
  if (level.rival || level.showdown || level.lead?.slink) g.rival = "due";
  if (level.lead) openLead(g);
  if (level.aim) g.aim = newAim(level, seed);
  if (level.gate) g.gate = newGate(level);
  if (level.siege) g.siege = newSiege(g);
  if (level.flood) g.flood = newFlood(level, seed);
  if (level.pedlar) g.pedlar = newPedlar(level, seed);
  if (level.heat) g.heat = newHeat(level, seed);
  if (level.ends) g.ends = newEnds(level, seed);
  if (level.visitor) g.visitor = newVisitor(level, seed);
  if (level.duo) g.duo = newDuo(level, seedFor(level, seed));
  if (takesRun(level)) g.run = newRun();
  if (level.fete) g.fete = newFete(level, seed);
  if (level.cart) openWay(g);
  // Whoever is there to begin with has not just arrived.
  g.events.length = 0;
  return g;
}

/** Why a bird cannot be called out here, or "" when it can. The ground is checked first, then the card. */
export function whyNot(g: Game, kind: FlockId, row: number, col: number): Barred | "corn" | "recharge" | "still" {
  const ground = groundFor(g, kind, row, col);
  if (ground) return ground;
  // She would go off with nobody there.
  if (kind === "pepper" && isStill(g)) return "still";
  if (g.recharge[kind] > 0) return "recharge";
  if (g.corn < costOf(g, kind)) return "corn";
  return "";
}

export function place(g: Game, kind: FlockId, row: number, col: number): boolean {
  if (g.status !== "playing" || whyNot(g, kind, row, col)) return false;
  const price = costOf(g, kind);
  g.corn -= price;
  // While a last stand is being set out nobody needs to get her breath back, and in the sandbox nobody ever does.
  g.recharge[kind] = isStill(g) || g.sand ? 0 : sec(rechargeOf(g, kind) * earlyRest(g, kind) * feteRest(g, row));
  putDown(g, kind, row, col, price);
  const bough = g.cart && wayThing(g, row, col);
  if (bough?.kind === "bough") underBough(g, g.cart!, birdAt(g, row, col)!, bough);
  return true;
}

/** Sends a bird back to the coop, and some of the corn with her, to whoever spent it. */
export function shoo(g: Game, row: number, col: number): boolean {
  const b = birdAt(g, row, col);
  if (!b) return shooTool(g, row, col);
  if (g.status !== "playing" || g.nests || !mayAt(g, row, col)) return false;
  g.birds.splice(g.birds.indexOf(b), 1);
  const back = refundOf(b, g);
  if (g.mate && b.by !== g.who) g.mate.corn += back;
  else g.corn += back;
  g.tally.refund += back;
  g.events.push({ type: "shoo", row, col, back });
  return true;
}

/** Whether there is anything to pick up within `radius` cells of a tap. */
export const cornNear = (g: Game, x: number, y: number, radius: number) => g.drops.some((d) => Math.hypot(d.x - x, d.y - y) <= treatReach(d, radius) && (cornOf(g, d) ?? g.who) === g.who);

/** Picks up one piece of corn. */
export function collect(g: Game, id: number): boolean {
  const i = g.drops.findIndex((d) => d.id === id);
  if (i < 0) return false;
  const d = g.drops[i];
  if ((cornOf(g, d) ?? g.who) !== g.who) return false;
  g.drops.splice(i, 1);
  if (d.gold) g.gold++;
  if (d.treat) takeTreat(g, d);
  // That was a rocket, and there is nothing to put in the store.
  if (d.treat === "rocket") return true;
  payFor(g, d);
  g.tally.corn += d.value;
  credit(g, d.by, "earned", d.value);
  g.events.push({ type: "collect", x: d.x, y: d.y, value: d.value, ...(d.pop && { pop: true }), ...(d.treat && { treat: d.treat }) });
  return true;
}

/** Picks up whatever corn is within `radius` cells of a tap. Returns how many pieces. */
export function collectNear(g: Game, x: number, y: number, radius: number): number {
  let n = 0;
  for (const d of [...g.drops]) if (Math.hypot(d.x - x, d.y - y) <= treatReach(d, radius) && collect(g, d.id)) n++;
  return n;
}

/** How many waves there are, and the seconds from the last one, or from the start, to the next. */
const waveCount = (g: Game) => (g.level.endless ? Infinity : g.plan.length);
export const waveGap = (g: Game) => (g.wave === 0 ? g.level.lull : g.level.gap);

/** How far through the night it is, from 0 to 1, for the bar at the top. */
export function progress(g: Game): number {
  if (g.level.endless || g.wave === 0) return 0;
  const all = g.plan[g.wave - 1].spawns.length;
  return (g.wave - 1 + (all - g.queue.length) / all) / g.plan.length;
}

/** Whether the next wave can be sent for now: there is one, the one before is all in, and it has had a third of its time. */
export function canCallEarly(g: Game): boolean {
  if (g.status !== "playing" || g.called || g.queue.length > 0) return false;
  // In the sandbox any of them can be sent, as often as anyone likes.
  if (g.sand) return true;
  if (g.wave >= waveCount(g)) return false;
  // Otherwise the whole night could be sent for in the first second, for the corn.
  return g.wave === 0 || g.waveClock >= sec(g.level.gap / 3);
}

/** The corn on offer for sending the next wave now. None on a night with a belt, where it is a card instead, or in a last stand, where there is only the pile. */
export const earlyBonus = (g: Game): number => (g.belt || g.level.stand || g.sand || noBonus(g) ? 0 : timeSaved(g) + runMore(g));
/** How much of that is for the run it would be part of: see earlyrun.ts. One that would not count as early is no part of any. */
export const runMore = (g: Game): number => (timeSaved(g) >= IN_HAND ? runBonus(g) : 0);

/** What the time saved by sending the next wave now is worth: two for every second, to the nearest five. */
function timeSaved(g: Game): number {
  if (!canCallEarly(g)) return 0;
  return worthOf(sec(waveGap(g)) - g.waveClock);
}
const worthOf = (wait: number) => Math.max(0, Math.floor((wait / HZ) * EARLY_RATE / 5) * 5);

/** Sends for the next wave and pays the bonus, or has the belt's next card come at once. Returns the bonus, or -1 if there is no wave to send for. */
export function callEarly(g: Game): number {
  if (!canCallEarly(g)) return -1;
  const bonus = earlyBonus(g);
  // Only a wave sent with time in hand counts as early.
  if (timeSaved(g) >= IN_HAND) {
    g.tally.early++;
    growRun(g, runMore(g));
  } else endRun(g, "slow");
  g.called = true;
  pay(g, bonus);
  if (g.belt) g.beltClock = 0;
  if (g.mate?.belt) g.mate.belt.clock = 0;
  g.events.push({ type: "early", bonus });
  return bonus;
}

/** The wave that comes next, or null after the last. */
export const nextWave = (g: Game): Wave | null => (g.level.endless || g.sand ? g.upcoming : g.plan[g.wave] ?? null);

/** Seconds until the first raiders, while the yard is still quiet. */
export const lullLeft = (g: Game) => (g.wave === 0 ? Math.max(0, g.level.lull - g.waveClock / HZ) : 0);

/** How much of its pace is left to a raider with honey on its feet. */
const paceOf = (r: Raider) => (r.slow > 0 ? 1 - (r.thick > 0 ? THICK : STICKY) * RAIDERS[r.kind].give : 1);

/**
 * The raider furthest along lane `row` that a bird in column `col` could throw at: not underground, not lost in the fog,
 * against the snow or in tall corn. Nor behind a cow or a hedge, but for what goes `over`.
 */
function target(g: Game, row: number, col: number, over = false): Raider | null {
  const far = seesTo(g, row, col, false, over);
  let best: Raider | null = null;
  for (const r of g.raiders) {
    if (r.row !== row || r.hp <= 0 || r.under || r.x < col + PAST || r.x > far || isHidden(g, r) || lostInCorn(g, r) || isShamming(r)) continue;
    if (g.visitor && !over && cowBetween(g, row, col + 0.5, r.x)) continue;
    if (!best || r.x < best.x) best = r;
  }
  return best;
}

function waves(g: Game) {
  // Nobody sets out into a fog like that, so the clock waits with them.
  if (!isThick(g)) g.waveClock++;
  // Send whoever is due.
  while (g.queue.length && g.queue[0].at <= g.waveClock) {
    const s = g.queue.shift()!;
    spawn(g, s.kind, s.row, s.gold, s.mark, s.act);
  }
  if (g.sand) return sandStep(g);
  if (g.rush) rushStep(g, g.rush);
  if (g.wave >= waveCount(g)) return;
  // Waves come on the clock, unless the next one has been sent for.
  const due = g.called || g.waveClock >= sec(waveGap(g)) + heldBack(g);
  // A wave never starts on top of the one before it.
  if (!due || g.queue.length || holdsUp(g)) return;
  // In the endless night there may be a boon to pick first. The wave is still due when that is done.
  if (g.level.endless && offerBoons(g)) return;
  if (g.run && !g.called) cameByItself(g, roomToSend(g, g.wave));
  const wave = nextWave(g)!;
  if (g.level.endless) g.upcoming = endlessWave(g.level, g.wave + 1, g);
  g.wave++;
  g.waveClock = 0;
  g.called = false;
  g.queue = carrier(g, wave.spawns);
  g.events.push({ type: "wave", big: wave.big, last: g.wave === waveCount(g), n: g.wave });
}

function sky(g: Game) {
  if (g.level.sky <= 0 || isDry(g)) return;
  if (--g.skyClock > 0) return;
  g.skyClock = sec(g.level.sky * between(g, 0.85, 1.15));
  if (g.ends) return skyHere(g);
  const x = between(g, 0.7, colsOf(g.level) - 0.7), y = between(g, 0.7, rowsOf(g.level) - 0.5);
  const at = g.duo ? skyAt(g, x, y) : [x, y];
  dropCorn(g, at[0], -1.1, at[1], 0, 1.25 / HZ);
}

function blast(g: Game, row: number, x: number, reachX: number, rows: number, dmg: number, size: number, by: Doer) {
  for (const r of g.raiders) if (Math.abs(r.row - row) <= rows && Math.abs(r.x - x) <= reachX) hurt(g, r, dmg, true, by);
  if (g.harvest) flatten(g, (r, c) => Math.abs(r - row) <= rows && Math.abs(c + 0.5 - x) <= reachX);
  if (g.siege) blastDens(g, row, x, reachX, rows, by);
  g.events.push({ type: "blast", row, x, size });
}

/** A mother hen does those round her good. */
function mend(g: Game, b: Bird) {
  for (const o of g.birds) {
    if (o.hp <= 0 || o.hp >= o.maxHp || Math.abs(o.row - b.row) > 1 || Math.abs(o.col - b.col) > 1) continue;
    // Half as much where a nurse has just been, or the two of them would make a wall out of Tom that three badgers could not eat.
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * MEND * (o.balm > 0 ? 0.5 : 1));
    g.events.push({ type: "mend", row: o.row, col: o.col });
  }
}

/** Rusty, when there is somebody to crow at. */
function crow(g: Game, b: Bird, mods: Mods) {
  const reach = b.col + 0.5 + RUSTY_REACH + mods.reach;
  const near = g.raiders.filter((r) => Math.abs(r.row - b.row) <= 1 && r.x > b.col + 0.1 && r.x < reach);
  if (!near.length && !hearsFog(g, b, reach)) return;
  b.cd = sec(RUSTY_EVERY * mods.pace);
  b.act = 0;
  credit(g, b, "helped", near.length);
  for (const r of near) {
    hurt(g, r, 18 * mods.dmg, true, b);
    // A magpie does not wait to hear it twice.
    if (r.kind === "magpie") r.fleeing = true;
    else wake(g, r, RUSTY_PUSH, RUSTY_DAZE, RAIDERS[r.kind].give * Math.pow(hasSecond(g, "rusty") ? NEW_TUNE : USED_TO, r.heard++));
  }
  blowClear(g, b.row);
  headsUp(g, [b.row - 1, b.row, b.row + 1]);
  if (b.rank === 2) for (const o of g.birds) if (Math.abs(o.row - b.row) <= 1 && THROWS[o.kind]) o.rally = RALLY_TICKS;
  spoil(g, b.id);
  g.events.push({ type: "crow", row: b.row, col: b.col });
}

/** Anyone who throws, when there is something to throw at. */
function throwAt(g: Game, b: Bird, mods: Mods) {
  const { kind, dmg: weight, every } = THROWS[b.kind]!;
  // Pip's second egg follows the first.
  if (b.volley > 0 && b.act === 10) {
    b.volley--;
    loose(g, b, weight * withNeighbours(g, b, mods, true).dmg);
  }
  if (b.cd > 0 || isDazzled(g, b)) return;
  // The second promotion is something new, and not only numbers.
  const special = b.rank === 2;
  // And so is the second upgrade, for some.
  const second = hasSecond(g, b.kind);
  const sides = special && b.kind === "pip" ? [b.row - 1, b.row + 1].filter((row) => isLane(g.level, row)) : [];
  const aim = target(g, b.row, b.col, kind === "boot") ?? sides.map((row) => target(g, row, b.col)).find(Boolean);
  if (!aim) return;
  credit(g, litBy(g, b, aim), "helped");
  credit(g, warmedBy(g, b), "helped");
  if (g.flood) credit(g, driedBy(g, b), "helped");
  // Now that she has something to throw at, whoever is standing next to her counts.
  mods = withNeighbours(g, b, mods, true);
  const dmg = weight * mods.dmg;
  b.cd = sec(every * mods.pace);
  b.act = 0;
  if (b.kind === "pip") b.volley = 1;
  if (kind === "boot") {
    const from = b.col + 0.6;
    // Thrown at where the raider will be, if it keeps walking.
    const lead = aim.eating || aim.push > 0 ? 0 : RAIDERS[aim.kind].speed * paceOf(aim) * quickness(g, aim) * (g.level.haste ?? 1) * (BOOT_TICKS / HZ);
    const to = Math.max(b.col + 0.9, aim.x - lead - 0.15) + (airOf(g) === "wind" ? LONG : 0);
    loose(g, b, dmg, b.row, { x: from, lob: { from, to, t: 0, dur: BOOT_TICKS }, reach: BOOT_REACH + mods.reach });
    return;
  }
  loose(g, b, dmg, b.row, {
    reach: b.kind === "clover" ? mods.reach : undefined,
    heavy: special && b.kind === "henrietta",
    thick: special && b.kind === "clover",
    bust: special && b.kind === "ziggy",
    skips: (special && b.kind === "puddles" ? 4 : 1) + (second && b.kind === "puddles" ? 1 : 0),
    keep: second && b.kind === "puddles" ? FLAT_SKIP : undefined,
    through: second && b.kind === "henrietta" ? BOILED : undefined,
  });
  for (const row of sides) loose(g, b, dmg, row);
}

function birds(g: Game) {
  const rider = rolling(g) ? inBarrow(g) : undefined;
  for (const b of [...g.birds]) {
    b.age++;
    b.act++;
    if (b.hurt > 0) b.hurt--;
    if (b.proof > 0) b.proof--;
    if (b.balm > 0) b.balm--;
    if (b.legs) b.legs--;
    inCompany(g, b);
    // On the move she can only hold on, and whatever she was waiting for waits too. A Pepper is lit already.
    if (b === rider && b.kind !== "pepper") continue;
    // Nor can she throw and swim, nor from the inside of a hedge.
    if (g.cart && !b.fury && (isAfloat(g, b) || isCaught(g, b))) continue;
    if (b.cd > 0 && !numb(g, b) && !bobbing(g, b) && !drooping(g, b) && !drips(g, b) && !bogs(g, b)) b.cd--;
    if (b.rank) powerStep(g, b);
    if (b.rally > 0 && b.rally-- % 2 && b.cd > 0) b.cd--;
    if (b.cd > 0 && quickened(g, b)) b.cd--;
    if (b.cd > 0 && (basks(g, b) || paddles(g, b))) b.cd--;
    if (b.fury > 0) {
      barrage(g, b);
      continue;
    }
    const mid = b.col + 0.5;
    const mods = modsFor(g, b.kind, b);
    switch (b.kind) {
      case "goldie":
        // Nobody scratches up corn for the foxes.
        if (g.nests) break;
        if (b.rank === 2 && b.age % MEND_EVERY === 0) mend(g, b);
        if (b.cd > 0) break;
        b.cd = sec(GOLDIE_EVERY * withNeighbours(g, b, mods, true).pace * between(g, 0.92, 1.08));
        b.act = 0;
        dropCorn(g, mid + 0.1, b.row + 0.35, b.row + between(g, 0.62, 0.86), between(g, -0.5, 0.5) / HZ, -2.4 / HZ, b);
        g.events.push({ type: "lay", x: mid, y: b.row + 0.4 });
        break;
      case "shelly":
        // Under water she neither digs nor goes off, and the hole she had begun fills in.
        if (isFlooded(g, b.row) || isWet(g, b.row, b.col)) {
          if (!b.armed) b.age = Math.max(0, b.age - 2);
          break;
        }
        if (!b.armed && b.age >= sec(SHELLY_DIG * mods.pace)) {
          b.armed = true;
          g.events.push({ type: "armed", row: b.row, col: b.col });
        }
        if (b.armed && g.raiders.some((r) => r.row === b.row && !r.flying && !r.under && !isHopping(r) && r.x - mid < 0.5 && r.x - mid > -0.6)) {
          g.birds.splice(g.birds.indexOf(b), 1);
          blast(g, b.row, mid + 0.2, 1 + mods.reach, 0, BLAST * mods.dmg, 1, b);
        }
        break;
      case "pepper":
        if (b.age >= sec(PEPPER_FUSE)) {
          g.birds.splice(g.birds.indexOf(b), 1);
          blast(g, b.row, mid, PEPPER_REACH + mods.reach, 1, BLAST * mods.dmg, 2, b);
          emptyPockets(g, b);
        }
        break;
      case "rusty":
        if (b.cd <= 0) crow(g, b, mods);
        break;
      case "ember":
        emberStep(g, b, mods);
        break;
      case "tom":
      case "dolly":
        break;
      case "brolly":
        snapStep(g, b, mods);
        break;
      case "minty":
        pourStep(g, b, mods);
        break;
      case "flo":
        nurse(g, b, mods);
        break;
      case "maggie":
        magnet(g, b, mods);
        throwAt(g, b, mods);
        break;
      case "olive":
        throwBack(g, b, mods);
        break;
      default:
        throwAt(g, b, mods);
    }
  }
}

/** The boot lands: full weight on whatever is under it, a jolt for everything near. */
function thud(g: Game, s: Shot) {
  const by = throwerOf(s);
  for (const r of g.raiders) {
    if (r.kind === "magpie" || isHopping(r)) continue;
    const dx = Math.abs(r.x + 0.15 - s.x);
    if (Math.abs(r.row - s.row) <= 1 && dx <= (s.reach ?? BOOT_REACH)) unpad(g, r);
    if (r.row === s.row && dx <= 0.6) hurt(g, r, unwary(g, r, s.dmg), false, by);
    else if (Math.abs(r.row - s.row) <= 1 && dx <= (s.reach ?? BOOT_REACH)) hurt(g, r, unwary(g, r, s.dmg * BOOT_SPLASH), false, by);
  }
  if (s.from !== undefined) spoil(g, s.from);
  if (g.harvest) flatten(g, (r, c) => r === s.row && Math.abs(c + 0.5 - s.x) <= 0.6);
  g.events.push({ type: "blast", row: s.row, x: s.x, size: 0 });
}

/** Honey on a raider's feet. Only one that had none counts as another slowed. */
function stick(g: Game, r: Raider, by: Doer | undefined) {
  if (r.slow <= 0) credit(g, by, "helped");
  r.slow = HONEY_TICKS;
}

/** What a shot does to the raider it hits. */
function strike(g: Game, s: Shot, r: Raider) {
  const by = throwerOf(s);
  const onBucket = hurt(g, r, unwary(g, r, s.dmg), s.kind === "quill", by);
  if (s.back && s.heavy) slip(r);
  else if (s.heavy && !isStubborn(r) && r.knock <= 0 && !r.flying && r.landAt === null) {
    r.knock = sec(KNOCK_EVERY);
    const was = r.x;
    r.x = Math.min(entryOf(g.level), r.x + KNOCK * RAIDERS[r.kind].give);
    follow(g, r, was);
    skids(g, r);
  }
  if (s.bust && r.armor > 0) {
    credit(g, by, "dealt", Math.min(BUST, r.armor));
    r.armor = Math.max(0, r.armor - BUST);
    if (!r.armor) g.events.push({ type: "bucketOff", row: r.row, x: r.x });
  }
  if (s.kind === "honey") {
    if (s.thick) r.thick = HONEY_TICKS;
    for (const o of honeyed(g, r)) stick(g, o, by);
    // Runny honey splashes on to whatever is near it in the lane.
    if (s.reach) for (const o of g.raiders) if (o.row === s.row && !o.under && Math.abs(o.x - r.x) <= s.reach) stick(g, o, by);
  }
  if (s.kind === "clod" && r.flying) {
    // Dirt on the wings: a hawk comes down where it is, and a magpie goes home.
    if (fogFrom(g.level) >= NOWHERE && !r.fleeing) credit(g, by, "helped");
    if (r.kind === "magpie") r.fleeing = true;
    else land(g, r);
  }
  g.events.push({ type: "hit", kind: s.kind, row: s.row, x: r.x, armor: onBucket });
}

function shots(g: Game) {
  // Whatever is still in the air afterwards.
  g.shots = g.shots.filter((s) => {
    if (s.lob) {
      s.lob.t++;
      s.x = s.lob.from + (s.lob.to - s.lob.from) * (s.lob.t / s.lob.dur);
      if (s.lob.t < s.lob.dur) return true;
      thud(g, s);
      return false;
    }
    const to = s.back ? -1 : 1;
    s.x += (to * SHOT_SPEED[s.kind] * gust(g, to)) / HZ;
    if (s.x > entryOf(g.level) + 0.4 || (s.x < BACK_WALL && !overRoof(g, s))) return false;
    // The nearest raider the shot has reached, and not already gone through.
    let struck: Raider | null = null;
    for (const r of g.raiders) {
      if (r.row !== s.row || r.hp <= 0 || r.under || isHopping(r) || s.hit.includes(r.id)) continue;
      if (s.x >= r.x - 0.05 && s.x <= r.x + 0.75 && (!struck || r.x * to < struck.x * to)) struck = r;
    }
    if (!struck) return !(g.visitor && cowStops(g, s.row, s.x)) && !(g.cart && hedgeStops(g, s.row, s.x));
    strike(g, s, struck);
    s.hit.push(struck.id);
    if (s.kind === "quill") return true;
    // A hard-boiled egg goes through the first it hits, with less behind it, and no further.
    if (s.through && s.hit.length === 1) {
      s.dmg *= s.through;
      return true;
    }
    // A skimmed stone skips on, with less behind it. So does an olive, if it is the great one.
    if (s.hit.length > (s.kind === "stone" ? s.skips ?? 1 : s.back || s.over ? s.skips ?? 0 : 0)) return false;
    s.dmg *= s.keep ?? SKIP;
    return true;
  });
}

/** A magpie: to the nearest corn on the grass, or to the store if there is none, and away with a piece. */
function magpie(g: Game, r: Raider, stuck: number) {
  const pace = (RAIDERS.magpie.speed * stuck) / HZ;
  r.stride++;
  if (r.fleeing) {
    r.x += pace * 1.5;
    if (r.x > entryOf(g.level) + 0.9) r.fled = true;
    return;
  }
  let best: Corn | null = null;
  let near = Infinity;
  for (const d of g.drops) {
    if (!d.landed || d.gold || d.pop || d.treat || isFar(Math.floor(d.y)) !== isFar(r.row)) continue;
    const far = Math.abs(d.x - r.x) + Math.abs(d.y - 0.75 - r.row) * 1.2;
    if (far < near) {
      near = far;
      best = d;
    }
  }
  if (best) {
    const row = Math.max(0, Math.min(rowsOf(g.level) - 1, Math.floor(best.y)));
    const dx = best.x - r.x;
    if (Math.abs(dx) < 2.5) r.row = row;
    r.x += Math.max(-pace, Math.min(pace, dx));
    if (Math.abs(dx) < 0.12 && r.row === row) {
      g.drops.splice(g.drops.indexOf(best), 1);
      r.loot = best.value;
      r.fleeing = true;
      g.events.push({ type: "steal", row: r.row, x: r.x, fromStore: false });
    }
    return;
  }
  r.x -= pace;
  if (r.x <= 0.3) {
    // With two stores to pick from, it takes from the fuller.
    const store = g.mate && g.mate.corn > g.corn ? g.mate : g;
    r.loot = Math.min(cobValue(g), store.corn);
    store.corn -= r.loot;
    r.fleeing = true;
    g.events.push({ type: "steal", row: r.row, x: r.x, fromStore: true });
  }
}

/** Bruin's own business: roaring for more foxes, and wandering from lane to lane. */
function bruin(g: Game, r: Raider) {
  if (r.x > 9.4) return;
  if (--r.roar <= 0) {
    r.roar = sec(BRUIN.roarEvery);
    g.events.push({ type: "roar", row: r.row, x: r.x });
    for (let i = callRider(g, r) ? 1 : 0; i < 2; i++) spawn(g, next(g) < 0.6 ? "fox" : "weasel", Math.floor(next(g) * ROWS));
  }
  // Half beaten, he goes where his nose takes him: see halfway.ts.
  if (r.half) return;
  if (--r.shift <= 0 && !r.eating) {
    r.shift = sec(BRUIN.shiftEvery * between(g, 0.8, 1.2));
    const lanes = beside(r.row);
    if (lanes.length) r.row = steered(r, lanes, (row) => g.birds.filter((b) => b.row === row && throwsAhead(b.kind)).length) ?? lanes[Math.floor(next(g) * lanes.length)];
  }
}

/** A hawk on the wing: over the first chicken ahead, and down behind her. */
function fly(g: Game, r: Raider, stuck: number) {
  r.stride += 1;
  if (r.landAt === null) {
    let first: Bird | null = null;
    for (const b of g.birds) if (b.row === r.row && b.col + 0.5 < r.x && (!first || b.col > first.col)) first = b;
    if (first && r.x <= first.col + 1.25) {
      // Nobody flies over Tom.
      if (first.kind === "tom") land(g, r);
      else r.landAt = first.col - 0.12;
    }
  }
  r.x -= (RAIDERS[r.kind].speed * 1.7 * stuck) / HZ;
  if (r.flying && ((r.landAt !== null && r.x <= r.landAt) || r.x <= 0.2)) land(g, r);
}

/** On foot: a raider eats whoever is in its way, and walks on when there is nobody. Sliding, it goes past them all. */
function walk(g: Game, r: Raider, stuck: number) {
  if (slides(r, stuck)) return;
  if (g.won && wonStops(g, r, stuck)) return;
  const def = RAIDERS[r.kind];
  let meal: Bird | null = null;
  for (const b of g.siege ? [...g.birds, ...outThere(g)] : g.birds) {
    // Stilts has her in between her legs, and goes on.
    if (b.row !== r.row || r.wade?.over.includes(b.id)) continue;
    // Its nose has to be at her cell.
    const d = r.x - (b.col + 0.5);
    if (g.cart && d < 0.42 && isUpOn(g, r, b)) continue;
    if (r.sheet !== undefined && d < 0.42 && d > -0.35 && isGhostTo(g, r, b)) continue;
    // A dug-in Shelly is not there to be eaten: she goes off instead.
    if (d < 0.42 && d > -0.35 && !(b.kind === "shelly" && b.armed) && (!meal || b.col > meal.col)) meal = b;
  }
  r.eating = !!meal;
  if (!meal && g.aim && atAim(g, r)) return;
  if (!meal && g.kit && atTool(g, r, stuck)) return;
  if (!meal && g.fete && atFete(g, r, stuck)) return;
  if (!meal && g.cart && atWall(g, r, stuck)) return;
  if (!meal && g.visitor && r.x <= (queueAt(g, r) ?? -9)) return;
  if (!meal) {
    r.windup = 0;
    const wading = Math.min(isMud(g, r.row, Math.floor(r.x)) || isWading(g, r) ? WADING : 1, footing(g, r));
    const step = (def.speed * stuck * wading) / HZ;
    r.x -= step;
    r.stride += step * 14;
    slips(g, r, r.x + step);
  } else if (r.kind === "bruin") {
    // He does not bite. He draws a paw back, and then she is gone.
    if (++r.windup < BRUIN.swat) return;
    r.windup = 0;
    if (!meal.proof) meal.hp = 0;
    if (meal.kind === "tom") credit(g, meal, "helped");
    g.events.push({ type: "swat", row: meal.row, col: meal.col });
  } else if (--r.biteCd <= 0) {
    r.biteCd = Math.round(sec(def.biteEvery) / stuck);
    if (!meal.proof) meal.hp -= tinTakes(meal, plastered(g, meal, coveredFrom(g, meal, biteOn(g, meal, def.bite)), def.bite));
    meal.hurt = 8;
    if (meal.kind === "tom") credit(g, meal, "helped");
    spoil(g, meal.id);
    if (meal.kind === "tom" && g.boons.includes("brambles")) hurt(g, r, THORNS, false, meal);
    if (meal.kind === "tom" && meal.rank === 2) hurt(g, r, THORNY, false, meal);
    g.events.push({ type: "bite", row: r.row, x: meal.col + 0.5 });
  }
}

/** At the henhouse end: into a nest, on to a bale, or through to the eggs. */
function arrive(g: Game, r: Raider) {
  // One seen off in the same moment has not got there.
  if (r.x >= BALE_LINE || r.hp <= 0) return;
  if (g.nests) {
    // The foxes' turn: in at the pop-hole, and off with the eggs.
    r.fled = true;
    if (!g.nests[r.row]) g.events.push({ type: "nest", row: r.row });
    g.nests[r.row] = true;
    return;
  }
  const bale = g.bales[r.row];
  if (bale.state === "ready") {
    bale.state = "rolling";
    bale.wave = g.wave;
    g.events.push({ type: "bale", row: r.row });
    if (g.run) endRun(g, "bale");
  }
  if (r.x < LOST && g.sand) return getsIn(g, r);
  if (r.x < LOST && g.status === "playing") {
    g.status = "lost";
    g.lostRow = r.row;
    g.lostTo = r.kind;
    g.events.push({ type: "lost", row: r.row });
  }
}

function raiders(g: Game) {
  // A copy, because a roar adds to the list.
  const all = [...g.raiders];
  const were = all.map((r) => r.x);
  for (const r of all) {
    if (r.hurt > 0) r.hurt--;
    if (r.sip) r.sip--;
    if (r.kind === "newt") newt(r);
    // Whatever has been put on its feet, it takes no notice.
    if (isStubborn(r)) r.slow = r.thick = 0;
    winterStep(r);
    comeRound(r);
    springStep(g, r);
    summerStep(g, r);
    if (r.half) halfStep(g, r);
    if (g.ends && goesRound(g, r)) continue;
    const stuck = paceOf(r) * quickness(g, r) * (g.level.haste ?? 1);
    if (r.slow > 0) r.slow--;
    if (r.thick > 0) r.thick--;
    if (r.knock > 0) r.knock--;
    if (g.kit && r.flying && !r.fleeing) spook(g, r);
    if (g.pocket?.turned && astray(g, r)) continue;
    if (r.kind === "magpie") {
      magpie(g, r, stuck);
      continue;
    }
    if (r.push > 0 || r.daze > 0) {
      // Crowed backwards, or blinking after it: no walking, no biting.
      r.eating = false;
      r.windup = 0;
      if (r.half) putOff(g, r);
      if (r.with) putOut(g, r);
      if (r.push > 0) {
        skids(g, r);
        const d = Math.min(r.push, 0.07);
        r.push -= d;
        r.x = Math.min(entryOf(g.level), r.x + d);
        r.landAt = null;
        if (r.push <= 0) delete r.skid;
      } else r.daze--;
      continue;
    }
    if (r.kind === "slink" && slink(g, r, stuck)) continue;
    if (r.with && gangStep(g, r, stuck)) continue;
    if (r.under) {
      r.x -= (MOLE_PACE * stuck) / HZ;
      r.stride += 0.3;
      if (r.x <= MOLE_UP) surface(g, r);
      continue;
    }
    if (g.aim && goesOff(g, r, stuck)) continue;
    if (g.kit) trample(g, r);
    if (g.level.halfway && halfway(g, r)) continue;
    if (r.kind === "bruin") bruin(g, r);
    if (r.kind === "hedgehog") hedgehog(g, r);
    if (r.mark) sneak(g, r);
    if (r.kind === "reynard" && reynard(g, r)) continue;
    if (r.kind === "boreas" && boreas(g, r)) continue;
    if (r.kind === "tusker" && tusker(g, r, stuck)) continue;
    if (r.kind === "raccoon" && raccoon(g, r, stuck)) continue;
    if (r.kind === "otter" && otter(g, r)) continue;
    if (r.kind === "stilts" && stilts(g, r)) continue;
    if (r.kind === "goat" && goat(g, r)) continue;
    if (r.kind === "percival" && percival(g, r)) continue;
    if (r.kind === "toad" && toad(g, r, stuck)) {
      // Its hops take it all the way in.
      arrive(g, r);
      continue;
    }
    if (r.flying) fly(g, r, stuck);
    else walk(g, r, stuck);
    arrive(g, r);
  }
  if (g.visitor) all.forEach((r, i) => holdBack(g, r, were[i]));
  if (g.cart) all.forEach((r) => byTheGap(g, r));
  // Wherever their feet, or a crow, have taken them.
  if (g.level.terrain?.cross) all.forEach((r, i) => follow(g, r, were[i]));
  lure(g, (b) => DOLLY_REACH + modsFor(g, b.kind, b).reach);
  if (g.level.gang) keepTogether(g);
}

function bales(g: Game) {
  g.bales.forEach((b, row) => {
    if (b.state !== "rolling") return;
    b.x += 6.5 / HZ;
    if (g.harvest) flatten(g, (r, c) => r === row && c === Math.floor(b.x));
    for (const r of g.raiders) {
      if (r.row !== row || r.kind === "magpie" || Math.abs(r.x + 0.2 - b.x) >= 0.6) continue;
      if (!isBig(r)) r.hp = -FLAT;
      else {
        // Too big to flatten: the bale bursts on it and sends it back up the lane.
        hurt(g, r, Math.round((r.grand === undefined ? RAIDERS[r.kind].hp : r.maxHp) * BALE_ON_BOSS), true);
        r.push = 3.5;
        b.state = "gone";
        g.events.push({ type: "blast", row, x: r.x, size: 0 });
      }
    }
    if (b.x > entryOf(g.level) + 1.2) b.state = "gone";
  });
  if (g.level.easy) g.bales.forEach((b, row) => {
    // The first one a lane spends is put back for nothing. Like one that is paid for, it guards the lane and is not counted.
    if (b.state !== "gone" || b.rebuilt || !isLane(g.level, row)) return;
    g.bales[row] = { ...READY, rebuilt: 1 };
    g.events.push({ type: "rebuild", row });
  });
}

function drops(g: Game) {
  for (const d of [...g.drops]) {
    if (!d.landed) {
      d.x += d.vx;
      d.y += d.vy;
      // Corn a hen scratches up hops and comes down; corn from the sky just falls.
      if (d.vy < 0 || d.vx !== 0) d.vy += 0.2 / HZ;
      if (d.y >= d.restY && d.vy > 0) {
        d.y = d.restY;
        d.landed = true;
        if (d.pop) g.events.push({ type: "popcorn", x: d.x, y: d.y, gone: false });
        if (d.treat) g.events.push({ type: "fete", what: "flop", row: Math.floor(d.restY), x: d.x });
      }
      continue;
    }
    if (d.treat) {
      const what = treatStep(g, d);
      if (what === "take") collect(g, d.id);
      else if (what === "gone") g.drops.splice(g.drops.indexOf(d), 1);
      continue;
    }
    d.life--;
    // A golden cob is too heavy for the wind to move.
    const blown = (g.weather || g.pocket?.turned) && !d.gold ? rolls(g, d) : "";
    if (blown === "home" && !d.pop) {
      collect(g, d.id);
      continue;
    }
    if (blown === "gone" && !d.pop) {
      g.drops.splice(g.drops.indexOf(d), 1);
      continue;
    }
    // Popcorn never picks itself up, whatever the setting: tapping it is all there is to it.
    if (g.autoCollect && !d.pop && d.life <= (d.gold ? GOLD_LIES : sec(11)) - sec(0.5)) collect(g, d.id);
    else if (d.life <= 0) {
      g.drops.splice(g.drops.indexOf(d), 1);
      if (d.pop) g.events.push({ type: "popcorn", x: d.x, y: d.y, gone: true });
    }
  }
}

function sweep(g: Game) {
  if (g.level.showdown) grandStep(g);
  for (const b of [...g.birds]) {
    if (b.hp > 0 || getsUp(g, b)) continue;
    g.birds.splice(g.birds.indexOf(b), 1);
    g.tally.lost++;
    if (throwsAhead(b.kind)) g.tally.eaten[b.row]++;
    emptyPockets(g, b);
    if (g.nests) denAte(g, b);
    g.events.push({ type: "birdDown", row: b.row, col: b.col, kind: b.kind });
  }
  for (const r of [...g.raiders]) {
    if (r.hp > 0 && !r.fled) continue;
    g.raiders.splice(g.raiders.indexOf(r), 1);
    haulEnds(g, r);
    // Clear of the yard with what it came for.
    if (r.fled) {
      if (g.lead) bringHome(g, r);
      continue;
    }
    g.tally.downed++;
    if (r.gold) dropGold(g, r);
    if (r.mark) dropBounty(g, r);
    if (r.kind === "slink") slinkDown(g, r);
    // What a magpie was carrying falls where it was hit.
    if (r.loot > 0) dropCorn(g, Math.max(0.3, Math.min(colsOf(g.level) - 0.3, r.x + 0.3)), r.row + 0.3, r.row + 0.78, 0, 1.6 / HZ);
    g.events.push({ type: "raiderDown", row: r.row, x: r.x, kind: r.kind, flying: r.flying });
    spill(g, r);
    tumble(g, r);
    if (r.with) parted(g, r);
  }
}

/** One sixtieth of a second in the yard. */
export function step(g: Game) {
  g.events.length = 0;
  // Nothing moves while there is a boon to pick, or the pedlar is waiting to be told.
  if (g.status !== "playing" || g.offer || isAsking(g)) return;
  g.tick++;
  for (const id of FLOCK_ORDER) {
    if (g.recharge[id] > 0) g.recharge[id]--;
    if (g.mate && g.mate.recharge[id] > 0) g.mate.recharge[id]--;
  }
  // A last stand waits to be set out. The flock settles in, and nothing else happens.
  if (isStill(g)) return birds(g);
  if (g.pedlar) pedlarStep(g);
  if (g.pocket) pocketStep(g);
  if (isAsking(g)) return;
  if (g.gate) gateStep(g);
  waves(g);
  if (g.ends) endsStep(g);
  if (g.offer) return;
  sky(g);
  if (g.pop) popcornStep(g);
  if (g.belt) beltStep(g);
  // In the sandbox it only rains while there is a raid on, or the yard would be all mud before it was set out.
  if (g.level.storm && airOf(g) !== "wind" && (!g.sand || isOut(g))) stormStep(g);
  if (g.level.cold) coldStep(g);
  // Nor does anything catch fire there before a raid is on.
  if (g.harvest && (!g.sand || isOut(g))) harvestStep(g);
  if (g.weather) weatherStep(g);
  // Nor does the river come up.
  if (g.flood && (!g.sand || isOut(g))) floodStep(g);
  // And the sun does nobody any harm there until then.
  if (g.heat && (!g.sand || isOut(g))) heatStep(g);
  if (g.visitor) visitorStep(g);
  if (g.duo) duoStep(g);
  if (g.fete) feteStep(g);
  if (g.cart) cartStep(g);
  sightStep(g);
  if (g.barrow) barrowStep(g);
  if (g.dog) dogStep(g);
  if (g.friend) friendStep(g);
  if (g.trots) trotStep(g);
  birds(g);
  shots(g);
  raiders(g);
  if (g.won) wonStep(g);
  bales(g);
  drops(g);
  sweep(g);
  if (g.kit) toolStep(g);
  if (g.team) teamStep(g.team);
  if (g.aim) aimStep(g);
  if (g.siege) siegeStep(g);
  if (g.nests) return denStep(g);
  if (g.vs) return versusStep(g);
  if (g.lead) return leadStep(g);
  if (g.sand) return;
  if (g.status === "playing" && !g.siege && g.wave >= waveCount(g) && !g.queue.length && !g.raiders.length && !g.eggs?.length && !(g.aim && aimLeft(g))) {
    g.status = "won";
    g.events.push({ type: "won" });
  }
}

/** Bales that have stood all night. One built back up guards its lane but is not counted, for stars or for the score. */
export const keptBales = (g: Game) => g.bales.filter((b) => b.state === "ready" && !b.rebuilt).length;

/**
 * Bales kept all night: three stars for every one, two if no more than two are gone, one otherwise. One is all there is on Easy,
 * and after another go from a flag. Where there is something else to do, they are for how well that was done.
 */
export function stars(g: Game): number {
  if (g.level.easy || g.again) return 1;
  if (g.aim) return aimStars(g.aim);
  const left = keptBales(g);
  const all = lanesOf(g.level).length;
  return left === all ? 3 : left >= all - 2 ? 2 : 1;
}

/** Whether the night's challenge was met. Only a night that was held counts, and in one go. */
export function challengeMet(g: Game, c: Challenge | undefined = g.level.challenge): boolean {
  if (!c || g.status !== "won" || g.again) return false;
  switch (c.kind) {
    case "noLoss": return g.tally.lost === 0;
    case "maxBirds": return g.tally.placed <= c.n;
    case "without": return !c.birds.some((k) => g.tally.used.includes(k));
    case "early": return g.tally.early >= c.n;
    case "unbarred": return !g.gate?.bars;
  }
}

/** How a challenge stands part way through a night. */
export interface Standing {
  /** Still to play for; met, if the yard is only held; or missed, whatever is done from here on. */
  state: "on" | "met" | "missed";
  /** Missed, but the chicken who did it can still be taken back, and then it is not. */
  back?: boolean;
  /** So many of so many, where there is something to count: waves to send early, or chickens there may be. */
  now?: number;
  of?: number;
}

/**
 * How the night's challenge stands just now. A count to reach can be met before the night is over, and a thing not to do
 * only when it is. Once a night is over it says what challengeMet does. After another go from a flag it is not to be had.
 */
export function challengeStands(g: Game, c: Challenge | undefined = g.level.challenge): Standing | null {
  if (!c || g.again) return null;
  const { tally } = g;
  const over = g.status !== "playing";
  /** Not to be done: kept to as far as it goes, or broken. `spare` is whether it would not be but for the last chicken out. */
  const kept = (ok: boolean, spare: boolean): Standing => (ok ? { state: over ? "met" : "on" } : { state: "missed", ...(spare && lastOut(g) && { back: true }) });
  const stands = (): Standing => {
    switch (c.kind) {
      case "noLoss": return kept(!tally.lost, false);
      case "maxBirds": return { ...kept(tally.placed <= c.n, tally.placed - 1 <= c.n), now: tally.placed, of: c.n };
      case "without": {
        const out = c.birds.filter((k) => tally.used.includes(k));
        const last = lastOut(g)?.kind;
        return kept(!out.length, out.length === 1 && out[0] === last && tally.calls[last] === 1);
      }
      case "early": return { state: tally.early >= c.n ? "met" : !over && tally.early + earlyLeft(g) >= c.n ? "on" : "missed", now: tally.early, of: c.n };
      case "unbarred": return kept(!g.gate?.bars, false);
    }
  };
  return g.status === "lost" ? { ...stands(), state: "missed", back: undefined } : stands();
}

/** The last chicken put down, while there is still time to take her back. */
const lastOut = (g: Game): Bird | undefined => (undoLeft(g) ? g.birds.find((b) => b.id === g.put[g.who]!.id) : undefined);

/** Ticks there are to send for wave `i` in and have it count as early, from when the one before is all in. */
function roomToSend(g: Game, i: number): number {
  const before = i ? g.plan[i - 1].spawns : [];
  const allIn = before.length ? before[before.length - 1].at : 0;
  return sec((i ? g.level.gap : g.level.lull) - IN_HAND / EARLY_RATE) - Math.max(allIn, i ? sec(g.level.gap / 3) : 0);
}

/** The most waves that could still be sent for early: those to come, less any the one before leaves no time for. */
function earlyLeft(g: Game): number {
  let n = 0;
  // One that has been sent for already is in the tally.
  for (let i = g.wave + (g.called ? 1 : 0); i < g.plan.length; i++) {
    const before = i === g.wave ? g.queue : g.plan[i - 1].spawns;
    const allIn = before.length ? before[before.length - 1].at : 0;
    const from = Math.max(allIn, i ? sec(g.level.gap / 3) : 0, i === g.wave ? g.waveClock : 0);
    if (worthOf(sec(i ? g.level.gap : g.level.lull) - from) >= IN_HAND) n++;
  }
  return n;
}

/**
 * The daily yard's score: raiders seen off, bales kept, waves sent early, and, if it was held, the corn left over. Corn
 * from birds sent home is left out, or the way to win would be to sell the yard at the end.
 */
export function scoreOf(g: Game): number {
  const { downed, early, refund } = g.tally;
  const held = g.status === "won" ? 500 + Math.min(500, Math.floor(Math.max(0, g.corn - refund) / 2)) : 0;
  return downed * 10 + keptBales(g) * 150 + early * 40 + held;
}
