import type { Bird, Game, Raider, RaiderId } from "../core/types";
import { dropCorn } from "../core/corn";
import { COLS, HZ, beside, isLane, isWater, sec } from "../core/grid";
import { isFlooded, isMud } from "../core/ground";
import { ENTRY } from "../core/numbers";
import { fogAt } from "../core/sight";
import { hurt, wake } from "../core/yard";
import { BRUIN, isBig, isBoss, isDucked, isHopping, isShowing, isStubborn } from "../raiders/basics";
import { dropBounty } from "../raiders/marks";
import { RAIDERS } from "../raiders/raiders";
import { toughOf } from "../raiders/tricks";
import { isHidden } from "../raiders/winter";
import { isThief } from "./basket";
import { crossingIn } from "./crossing";
import { WADING } from "./flood";
import { dropGold } from "./golden";
import { lostInCorn } from "./harvest";

// Raiders who have been won over. There are treats in a tin in the pocket (see pocket.ts), and whoever is given one turns
// round and works for the henhouse until the night is over, or until they have had enough of it.
//
// What it does goes by what it is, and there are five things: stand in the lane, run at the next few, turn up corn, come
// down on people from above, or see to the chickens' scratches. Once it has changed sides it is in a list of its own and
// not among the raiders, so nothing thrown touches it, no wave waits for it, and no tally has it twice. Raiders bite it,
// if it is on the ground and in their way. Nothing any of them does is left to luck.

export type WonJob = "hold" | "run" | "dig" | "swoop" | "mend";

/** What each kind is good for. The heavy ones stand, the quick ones run, and the rest go on doing what they always did, for somebody else. */
const JOBS: Partial<Record<RaiderId, WonJob>> = {
  bucket: "hold", badger: "hold", coat: "hold", newt: "hold", sledge: "hold", toad: "hold", goat: "hold",
  fox: "run", weasel: "run", wolf: "run", rats: "run", rat: "run", stoat: "run", raccoon: "run", otter: "run", lizard: "run",
  mole: "dig", magpie: "dig", hawk: "swoop", hedgehog: "mend",
};
/** Any that come after these stand if they are slow, and run if they are not. */
export const jobOf = (kind: RaiderId): WonJob => JOBS[kind] ?? (RAIDERS[kind].speed < 0.21 ? "hold" : "run");

export const WON = {
  /** Ticks it stands there eating, and thinking it over. */
  eats: 54,
  /** How much of its health it has at the least once it has eaten, as a share, and what the treat does it good besides. */
  keeps: 0.5,
  good: 20,
  /** From its nose one way round to its nose the other, in squares. */
  turn: 0.9,
  /** How far past the first chicken in a lane one stands, so that all of it is out in front of her, and the furthest out. */
  clear: 1.9,
  far: 8.6,
  /** How much harder it bites for being on this side: one that stands, and one that runs. */
  holds: 1.2,
  runs: 2.5,
  /** How much harder raiders bite it than they would a chicken. They take it personally. */
  spite: 1.5,
  /** How many one that runs will see off, squares a second, and seconds it gets its breath back for after each. */
  few: 3,
  pace: 2.4,
  breath: 0.8,
  /** Seconds between one cob turned up and the next, and how many there are in it. A magpie has further to go, and is as quick about it. */
  digs: 11,
  cobs: 8,
  flies: 1.9,
  /** Seconds a hawk sits between one go and the next, how many it has in it, squares a second, what each takes off, and seconds whoever it was then stands there. */
  sits: 6,
  goes: 6,
  stoop: 5,
  drop: 130,
  daze: 1.2,
  /** Seconds between leaves, how many a hedgehog has on it, what each gives back, and squares a second it goes home at to hand them out. */
  leaves: 4,
  leafs: 20,
  leaf: 45,
  trots: 1.2,
  /** What being run into by Tusker, or by Reynard, takes off it. */
  bowled: 400,
};
/** Where one that works by the henhouse has its nose: on the path, so that it is not on top of whoever is in the first column. */
const HOME = 0.05;

export interface Won {
  /** The number it had as a raider. */
  id: number;
  kind: RaiderId;
  row: number;
  /** Where its nose is, as with a raider, but that it looks the other way. */
  x: number;
  hp: number;
  maxHp: number;
  hurt: number;
  stride: number;
  /** Eating what it was given; at its work, which for a flier means sitting down; on its way out to somebody, or back; or on its way home for good. */
  doing: "eats" | "work" | "out" | "back" | "off";
  /** Ticks left of eating, or gone of leaving. For one that runs, 1 once it has its teeth into whoever it is after. */
  t: number;
  /** Ticks before it can be bowled over again. */
  shook: number;
  /** Ticks before it bites again, digs, sets off or hands out a leaf. */
  wait: number;
  /** How many more it will see off, dig up or hand out. One that stands has no such number in it. */
  left: number;
  /** Who it is after, or 0, and the lane it sits in when it is after nobody. */
  prey: number;
  lane: number;
}
/** What there is to tell of one: it has come over, bitten somebody, been beaten, had enough, turned up corn, handed out a leaf or come down on somebody. */
export type WonNews = "over" | "bite" | "beaten" | "tired" | "corn" | "leaf" | "swoop" | "bowled";

const say = (g: Game, w: Won, what: WonNews, x = w.x, row = w.row) => void g.events.push({ type: "wonOver", what, kind: w.kind, row, x });

// ---- Who can be ----

/** Why somebody will not have one: still in the hedge, a boss, Slink, a stubborn one, with its mouth full, on its way home, or not to be seen. */
export type NoTreat = "hedge" | "boss" | "slink" | "stubborn" | "full" | "home" | "unseen";

export function whyNotWin(g: Game, r: Raider): NoTreat | "" {
  if (r.hp <= 0 || r.fled) return "home";
  if (isBig(r)) return "boss";
  if (r.under) return "unseen";
  if (r.x > WON.far) return "hedge";
  if (r.x > fogAt(g, r.row) || isHidden(g, r) || isDucked(r) || lostInCorn(g, r)) return "unseen";
  if (r.kind === "slink") return "slink";
  if (r.loot > 0 || r.haul || isThief(g, r)) return "full";
  if (r.fleeing) return "home";
  return isStubborn(r) ? "stubborn" : "";
}

const first = (rs: Raider[]) => rs.reduce<Raider | undefined>((a, b) => (!a || b.x < a.x ? b : a), undefined);
/** Everybody who would have one now. */
export const toWin = (g: Game, row?: number) => g.raiders.filter((r) => (row === undefined || r.row === row) && !whyNotWin(g, r));
/** The one a treat goes to: whoever is meant by number, or the furthest along in a lane of those who would have it. */
export const meantFor = (g: Game, row?: number, id?: number) => (id === undefined ? first(toWin(g, row)) : toWin(g).find((r) => r.id === id));

/** Why nobody can be given one, there or anywhere: going by whoever is meant, or failing that by the furthest along. */
export function whyNotTreat(g: Game, row?: number, id?: number): NoTreat | "" | "off" | "nobody" {
  if (id === undefined && row !== undefined && !isLane(g.level, row)) return "off";
  if (meantFor(g, row, id)) return "";
  const r = first(g.raiders.filter((o) => (id === undefined ? (row === undefined || o.row === row) && o.hp > 0 && o.x <= COLS : o.id === id)));
  return r ? whyNotWin(g, r) : "nobody";
}

/** It takes the treat, and that is that. Whatever it had on it for whoever saw it off falls where it stands, and it counts as seen off. */
export function winOver(g: Game, r: Raider) {
  g.raiders.splice(g.raiders.indexOf(r), 1);
  g.tally.downed++;
  if (r.gold) dropGold(g, r);
  if (r.mark) dropBounty(g, r);
  const maxHp = Math.round(r.maxHp + RAIDERS[r.kind].armor * toughOf(r) + WON.good);
  const job = jobOf(r.kind);
  const w: Won = {
    id: r.id, kind: r.kind, row: r.row, x: r.x + WON.turn, maxHp, hp: Math.round(Math.min(maxHp, Math.max(r.hp + r.armor, r.maxHp * WON.keeps) + WON.good)),
    hurt: 0, stride: r.stride, doing: "eats", t: WON.eats, shook: 0, wait: 0, prey: 0, lane: r.row,
    left: job === "hold" ? 0 : { run: WON.few, dig: WON.cobs, swoop: WON.goes, mend: WON.leafs }[job],
  };
  (g.won ??= []).push(w);
  say(g, w, "over", r.x);
}

// ---- What happens to one ----

/** In the air, where nobody can get at it. A mole on its way home is as well out of it under the grass. */
export const isAloft = (w: Won) => w.kind === "hawk" || w.kind === "magpie";
export const isBurrowing = (w: Won) => w.kind === "mole" && w.doing !== "eats" && (w.doing === "off" || w.x > HOME);
/** Whether it can be bitten. */
const inTheWay = (w: Won) => w.doing !== "off" && w.hp > 0 && !isAloft(w) && !isBurrowing(w);

function leaves(g: Game, w: Won, what: "beaten" | "tired") {
  Object.assign(w, { doing: "off", t: 0, prey: 0 });
  say(g, w, what);
}
function struck(g: Game, w: Won, dmg: number) {
  w.hp = Math.max(0, w.hp - dmg);
  w.hurt = 8;
  if (w.hp <= 0) leaves(g, w, "beaten");
}

/** A raider on foot has come up against one, and stops to bite it, or for Bruin, to swat it. Says whether it did. */
export function wonStops(g: Game, r: Raider, stuck: number): boolean {
  // One on its way out with something, or on its way under, has no time for it.
  if (r.under || r.flying || r.haul || r.fleeing) return false;
  const w = g.won!.find((o) => o.row === r.row && inTheWay(o) && r.x - o.x < 0.12 && r.x - o.x > -WON.turn);
  if (!w) return false;
  const { bite, biteEvery } = RAIDERS[r.kind];
  r.eating = true;
  if (r.kind === "bruin") {
    if (++r.windup < BRUIN.swat) return true;
    r.windup = 0;
    struck(g, w, w.maxHp);
  } else if (--r.biteCd <= 0) {
    r.biteCd = Math.round(sec(biteEvery) / stuck);
    struck(g, w, bite * WON.spite);
    g.events.push({ type: "bite", row: r.row, x: r.x });
  }
  return true;
}

/** One of the two who run at things has come through at full tilt. It does not stop them, but they do it no good. */
function bowledOver(g: Game, w: Won) {
  if (w.shook > 0 || !inTheWay(w)) return;
  if (!g.raiders.some((r) => r.row === w.row && r.landAt !== null && (r.kind === "tusker" || r.kind === "reynard") && r.x - w.x < 0.12 && r.x - w.x > -WON.turn)) return;
  struck(g, w, WON.bowled);
  if (w.doing === "off") return;
  w.shook = HZ;
  say(g, w, "bowled");
}

// ---- What each does ----

const wet = (g: Game, row: number) => isWater(g.level, row) || isFlooded(g, row);

/** Along the lane towards the hedge, over a crossing if there is one, and never back. */
function goOut(g: Game, w: Won, to: number, pace: number) {
  const was = w.x;
  const step = Math.min(to - was, (pace * (wet(g, w.row) || isMud(g, w.row, Math.floor(was)) ? WADING : 1)) / HZ);
  if (step <= 0) return;
  w.x += step;
  w.stride += step * 14;
  const c = crossingIn(g.level.terrain, w.row);
  if (c && was <= c.x && w.x > c.x) w.row = c.to;
}

/** Back from the hedge a little, where whoever it is biting can be thrown at as well. */
const backUp = (w: Won) => void (w.x = Math.max(WON.far, w.x - (RAIDERS[w.kind].speed * 2) / HZ));

/** Clear of the first chicken in its lane. She may have been put down since. */
function post(g: Game, w: Won): number {
  const front = g.birds.reduce((n, b) => (b.row === w.row ? Math.max(n, b.col) : n), -1);
  // With two of them in a lane, the one who was there second stands in front.
  const first = g.won!.find((o) => o.row === w.row && o.doing !== "off" && jobOf(o.kind) === "hold");
  const second = !!first && first !== w && jobOf(w.kind) === "hold";
  return front < 0 && !second ? w.x : Math.min(WON.far, second ? first.x + 1 : front + WON.clear);
}

const onFoot = (r: Raider) => r.hp > 0 && !r.fled && !r.flying && !r.under && !isHopping(r);

/** It bites whoever it is nose to nose with, as often as it always did. */
function biteAt(g: Game, w: Won, r: Raider, harder: number) {
  // Nobody bites a peacock with his tail open. They are looking at it.
  if (w.wait > 0 || isShowing(r)) return;
  const { bite, biteEvery } = RAIDERS[w.kind];
  w.wait = sec(biteEvery);
  hurt(g, r, bite * harder);
  say(g, w, "bite", r.x);
}

function hold(g: Game, w: Won) {
  const r = first(g.raiders.filter((o) => o.row === w.row && onFoot(o) && o.x - w.x < 0.35 && o.x - w.x > -WON.turn));
  if (r) biteAt(g, w, r, WON.holds);
  else if (w.x > WON.far) backUp(w);
  else goOut(g, w, post(g, w), RAIDERS[w.kind].speed * 2);
}

/** Whether somebody is on the path it is on, which past a crossing is in the other lane. */
function onItsPath(g: Game, w: Won, r: Raider): boolean {
  const c = crossingIn(g.level.terrain, w.row);
  return r.row === (c && w.x > c.x !== r.x > c.x ? c.to : w.row);
}

/** Who one that runs would go for: the furthest along in its own lane, and then in one beside it. It has met the bosses, and goes nowhere near a lane with one in it. */
function nextFor(g: Game, w: Won): Raider | undefined {
  const lanes = [w.row, ...(g.level.terrain?.cross ? [] : beside(w.row).filter((row) => !isWater(g.level, row)))];
  for (const row of lanes) {
    const here = g.raiders.filter((r) => (row === w.row ? onItsPath(g, w, r) : r.row === row) && r.hp > 0 && r.x <= COLS + 0.2);
    const r = here.some(isBig) ? undefined : first(here.filter((o) => onFoot(o) && whyNotWin(g, o) !== "unseen"));
    if (r) return r;
  }
}

/** To a place in its lane at a run, whichever way that is. Says whether it is there. */
function runTo(g: Game, w: Won, to: number): boolean {
  w.doing = w.x > to + 0.2 ? "back" : "work";
  if (w.doing === "work") {
    goOut(g, w, to, WON.pace);
    return to - w.x < 0.3;
  }
  const was = w.x;
  w.x -= WON.pace / HZ;
  w.stride += 0.4;
  const c = crossingIn(g.level.terrain, w.row);
  if (c && was > c.x && w.x <= c.x) w.row = c.to;
  return false;
}

function run(g: Game, w: Won) {
  let r = w.prey ? g.raiders.find((o) => o.id === w.prey && o.hp > 0) : undefined;
  if (w.prey && !r) {
    // That is one more, if it had got as far as getting its teeth into it.
    if (w.t > 0 && --w.left <= 0) return leaves(g, w, "tired");
    Object.assign(w, { prey: 0, t: 0, wait: sec(WON.breath) });
  }
  if (r && (!onFoot(r) || !(r.row === w.row || onItsPath(g, w, r)))) r = undefined;
  r ??= w.wait > 0 ? undefined : nextFor(g, w);
  // With nobody to go for, it is back to where it can see who comes next.
  if (!r) return void runTo(g, w, Math.min(WON.far, post(g, w)));
  if (r.id !== w.prey) {
    Object.assign(w, { prey: r.id, t: 0 });
    if (!onItsPath(g, w, r)) w.row = r.row;
  }
  // Round in front of it, if it had got past.
  if (!runTo(g, w, r.x - 0.08)) return;
  w.t = 1;
  biteAt(g, w, r, WON.runs);
}

/** Back to the henhouse, for those who do what they do there. */
function goHome(w: Won, pace: number) {
  w.x = Math.max(HOME, w.x - pace / HZ);
  w.stride += pace * 0.16;
}

/** Turns up a cob by the henhouse, or on a night with a belt, where corn is no use, has the next card come at once. */
function findCorn(g: Game, w: Won) {
  if (g.belt) g.beltClock = 0;
  else dropCorn(g, w.x + 0.6, w.row + 0.35, w.row + 0.74, 0.35 / HZ, -2.4 / HZ);
  w.wait = sec(w.kind === "mole" ? WON.digs : WON.breath);
  say(g, w, "corn");
  if (--w.left <= 0) leaves(g, w, "tired");
}

function dig(g: Game, w: Won) {
  if (w.kind === "magpie") return fetch(g, w);
  if (w.x > HOME) {
    goHome(w, WON.flies);
    if (w.x <= HOME) w.wait = sec(WON.digs / 2);
    return;
  }
  // It is no mole's idea of digging with the river up.
  if (w.wait <= 0 && !wet(g, w.row)) findCorn(g, w);
}

/** Over the hedge, to wherever it is that they keep it, and home with a cob. */
function fetch(g: Game, w: Won) {
  w.stride++;
  if (w.doing === "work") {
    if (w.wait <= 0) w.doing = "out";
  } else if (w.doing === "out") {
    w.x += WON.flies / HZ;
    if (w.x > ENTRY + 0.8) w.doing = "back";
  } else {
    w.x = Math.max(HOME, w.x - WON.flies / HZ);
    if (w.x > HOME) return;
    w.doing = "work";
    findCorn(g, w);
  }
}

/** Who a hawk comes down on: anybody else who flies, wherever they are, and failing that whoever is nearest the henhouse. */
function belowIt(g: Game): Raider | undefined {
  const seen = g.raiders.filter((r) => r.hp > 0 && !r.fled && !isBig(r) && r.x > HOME && r.x <= COLS - 0.2 && whyNotWin(g, r) !== "unseen");
  return first(seen.filter((r) => r.flying)) ?? first(seen);
}

function swoop(g: Game, w: Won) {
  w.stride++;
  const step = WON.stoop / HZ;
  if (w.doing === "back" || w.x > HOME && w.doing === "work") {
    w.row = w.lane;
    w.x = Math.max(HOME, w.x - step * 0.6);
    if (w.x <= HOME) w.doing = "work";
    return;
  }
  if (w.doing === "work") {
    const r = w.wait > 0 ? undefined : belowIt(g);
    if (r) Object.assign(w, { doing: "out", prey: r.id });
    return;
  }
  const r = g.raiders.find((o) => o.id === w.prey && o.hp > 0 && !o.under);
  if (!r) return void Object.assign(w, { doing: "back", prey: 0, wait: sec(WON.breath) });
  w.row = r.row;
  w.x = Math.min(r.x, w.x + step);
  if (w.x < r.x) return;
  say(g, w, "swoop");
  hurt(g, r, WON.drop, true);
  if (r.hp > 0) {
    wake(g, r, 0, WON.daze);
    // It had something to say about that.
    struck(g, w, RAIDERS[r.kind].bite);
    if (w.hp <= 0) return;
  }
  Object.assign(w, { doing: "back", prey: 0, wait: sec(WON.sits) });
  if (--w.left <= 0) leaves(g, w, "tired");
}

/** A leaf for whichever chicken needs one most, in its own lane or one beside. */
function mend(g: Game, w: Won) {
  if (w.x > HOME) return goHome(w, WON.trots);
  if (w.wait > 0) return;
  const share = (b: Bird) => b.hp / b.maxHp;
  const b = g.birds.filter((o) => Math.abs(o.row - w.row) <= 1 && o.hp > 0 && o.hp < o.maxHp && o.kind !== "pepper").reduce<Bird | undefined>((a, o) => (!a || share(o) < share(a) ? o : a), undefined);
  if (!b) return;
  b.hp = Math.min(b.maxHp, b.hp + WON.leaf);
  w.wait = sec(WON.leaves);
  say(g, w, "leaf", b.col + 0.5, b.row);
  if (--w.left <= 0) leaves(g, w, "tired");
}

const DOES: Record<WonJob, (g: Game, w: Won) => void> = { hold, run, dig, swoop, mend };

/** Once a tick, after the raiders have had theirs. */
export function wonStep(g: Game) {
  for (const w of g.won!) {
    if (w.hurt > 0) w.hurt--;
    if (w.wait > 0) w.wait--;
    if (w.shook > 0) w.shook--;
    if (w.doing === "off") {
      // A mole goes the way it came, and the rest go home over the hedge.
      w.t++;
      if (isAloft(w)) w.x += WON.flies / HZ;
      else if (w.kind !== "mole") goOut(g, w, ENTRY + 2, WON.pace / 2);
      w.stride += 0.1;
      continue;
    }
    bowledOver(g, w);
    // That may have been enough.
    if (w.hp <= 0) continue;
    if (w.doing === "eats") {
      if (--w.t <= 0) w.doing = "work";
    } else DOES[jobOf(w.kind)](g, w);
  }
  g.won = g.won!.filter((w) => w.doing !== "off" || (w.kind === "mole" ? w.t < HZ : w.x < ENTRY + 1.2));
}

/** What there is of them that has to be the same on two devices. */
export const wonSum = (g: Game) => (g.won ?? []).flatMap((w) => [w.id, w.row, w.x, w.hp, w.t, w.wait, w.left, w.prey]);

/** The most of them there can ever be about at once, which is as many as there are treats in a tin. */
export const WON_MOST = 2;
export const canBeWon = (kind: RaiderId) => !isBoss(kind) && kind !== "slink";

// ---- What is said of them ----

/** What one would do for you, in as few words as will go over its head. */
export function jobWords(g: Game, kind: RaiderId): string {
  if (kind === "mole") return g.belt ? "Digs up cards" : "Digs up corn";
  if (kind === "magpie") return g.belt ? "Fetches cards" : "Fetches corn";
  return { hold: "Holds the lane", run: "Sees off three", dig: "Digs up corn", swoop: "Swoops on them", mend: "Mends chickens" }[jobOf(kind)];
}
