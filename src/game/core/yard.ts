import type { Bale, Bird, Corn, FlockId, Game, MarkId, Raider, RaiderId, Shot, ShotKind, Tool } from "./types";
import { BRUIN, REYNARD } from "../raiders/bosses";
import { COLS, ROWS, isWater, sec, toughness } from "../nights/levels";
import { RAIDERS } from "../raiders/raiders";
import { cameOut, credit, noDoings, spentOn, takenOff, type Doer } from "./doings";
import { NEWT } from "../raiders/tricks";
import { comeMarked, isStubborn, softened } from "../raiders/marks";
import { isBurning, tread } from "../nights/harvest";
import { gale } from "../nights/weather";
import { BOREAS, SLEDGE, STOAT, hush } from "../raiders/winter";
import { TUSKER, charging, startle } from "../raiders/harvest";
import { comeSlink } from "../raiders/rival";
import { next } from "./rng";
import { cobValue, hpOf } from "./stats";

// What a yard is asked, and the small things that are done to one, whatever kind of night it is. The engine is
// built out of these, and so are the rules that only some nights have.

/** Where raiders come in. */
export const ENTRY = 9.7;
/** A bale standing where it should. */
export const READY: Bale = { state: "ready", x: -0.62 };

/** What each thrower throws, how hard, and how often (seconds). */
export const THROWS: Partial<Record<FlockId, { kind: ShotKind; dmg: number; every: number }>> = {
  henrietta: { kind: "egg", dmg: 20, every: 1.4 },
  pip: { kind: "egg", dmg: 20, every: 1.4 },
  clover: { kind: "honey", dmg: 12, every: 1.5 },
  ziggy: { kind: "quill", dmg: 18, every: 1.45 },
  duke: { kind: "boot", dmg: 70, every: 3 },
  puddles: { kind: "stone", dmg: 20, every: 1.4 },
  dot: { kind: "clod", dmg: 11, every: 1.6 },
  maggie: { kind: "nail", dmg: 12, every: 1.5 },
};

/** Seconds a Shelly takes to dig in. */
export const SHELLY_DIG = 6;
/** What a Shelly or a Pepper does to a raider when she goes off. */
export const BLAST = 900;
/** Seconds between a Rusty's crows. */
export const RUSTY_EVERY = 7;

// ---- The ground ----

/** Whether a square is mud just now. In a storm this grows through the night. */
export const isMud = (g: Game, row: number, col: number) => g.mud.some(([r, c]) => r === row && c === col);

export const birdAt = (g: Game, row: number, col: number): Bird | undefined => g.birds.find((b) => b.row === row && b.col === col);
export const toolAt = (g: Game, row: number, col: number): Tool | undefined => g.kit?.out.find((t) => t.row === row && t.col === col);

/** Why no bird, or not this one, can stand on a square: off the grass, in the mud, in the water, in a fire, on the rail and not in a barrow that is standing still, or someone is there already. */
export function groundFor(g: Game, kind: FlockId, row: number, col: number): "" | "off" | "mud" | "water" | "rail" | "fire" | "taken" {
  const { barrow } = g;
  if (g.eggs?.some((e) => e.row === row && e.col === col)) return "taken";
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return "off";
  if (isMud(g, row, col)) return "mud";
  if (isWater(g.level, row) && kind !== "puddles") return "water";
  if (birdAt(g, row, col) || toolAt(g, row, col)) return "taken";
  if (g.harvest && kind !== "ember" && isBurning(g, row, col)) return "fire";
  if (barrow?.col === col && (barrow.at !== barrow.to || barrow.row !== row)) return "rail";
  return "";
}

// ---- Birds ----

/** How long after she is put down a bird first does her thing. */
const firstGo = (kind: FlockId) => (kind === "goldie" ? sec(6) : kind === "rusty" ? sec(1) : kind === "flo" ? sec(1.5) : THROWS[kind] ? sec(0.5) : 0);

/** Stands a bird on a square, however she was come by. The caller has checked that she can go there and paid for her. */
export function settle(g: Game, kind: FlockId, row: number, col: number, paid = 0): Bird {
  const hp = hpOf(g, kind);
  const b: Bird = {
    id: g.nextId++, kind, row, col, hp, maxHp: hp, cd: firstGo(kind), act: 999, hurt: 0, age: 0,
    armed: false, volley: 0, rank: 0, paid, by: g.who, rally: 0, fury: 0, proof: 0, power: 0, did: noDoings(),
    balm: 0, pull: 0, tin: 0,
  };
  g.birds.push(b);
  // She treads down whatever tall corn was there.
  if (g.harvest) tread(g, row, col);
  g.tally.placed++;
  cameOut(g, kind);
  spentOn(g, kind, paid);
  if (!g.tally.used.includes(kind)) g.tally.used.push(kind);
  g.events.push({ type: "place", row, col, kind });
  return b;
}

/** Lets a shot go from where a bird stands, down her own lane or another. */
export function loose(g: Game, b: Bird, dmg: number, row = b.row, extra: Partial<Shot> = {}) {
  const { kind } = THROWS[b.kind]!;
  g.shots.push({ id: g.nextId++, kind, row, x: b.col + 0.8, dmg: dmg * gale(g), hit: [], lob: null, from: b.id, thrower: b.kind, ...extra });
  g.events.push({ type: "throw", kind, row, x: b.col + 0.8 });
}

// ---- Corn ----

/** Corn for everyone who is playing: each gets all of it. */
export function pay(g: Game, n: number) {
  // In a versus night it is the keeper's and nobody else's.
  if (g.vs) return void ((g.who === g.vs.keeper ? g : g.mate!).corn += n);
  g.corn += n;
  if (g.mate) g.mate.corn += n;
}

/** `by` is whoever scratched it up, and gets the credit if it is picked up. */
export function dropCorn(g: Game, x: number, y: number, restY: number, vx: number, vy: number, by?: Doer): Corn {
  const d: Corn = { id: g.nextId++, x, y, vx, vy, restY, landed: false, life: sec(11), value: cobValue(g), ...(by && { by: { id: by.id, kind: by.kind } }) };
  g.drops.push(d);
  return d;
}

// ---- Raiders ----

/** Ticks before a raider first does whatever it is that `shift` is counting to. */
const firstShift = (kind: RaiderId) =>
  sec(kind === "reynard" ? REYNARD.first : kind === "sledge" ? SLEDGE.run : ["newt", "hedgehog", "stoat", "boreas", "tusker"].includes(kind) ? 0 : BRUIN.shiftEvery);

/** A raider as it comes out of the hedge. */
export function makeRaider(g: Game, kind: RaiderId, row: number, x: number): Raider {
  const def = RAIDERS[kind];
  return {
    id: g.nextId++, kind, row, x, hp: def.hp, maxHp: def.hp, armor: def.armor,
    slow: 0, thick: 0, knock: 0, gold: false, biteCd: sec(def.biteEvery), eating: false,
    flying: kind === "hawk" || kind === "magpie", landAt: null, hurt: 0, push: 0, daze: 0, heard: 0, stride: next(g) * 6,
    under: kind === "mole", fleeing: false, loot: 0, fled: false,
    roar: sec(kind === "boreas" ? BOREAS.first : kind === "tusker" ? TUSKER.first : BRUIN.roarEvery * 0.6), shift: firstShift(kind), windup: 0,
  };
}

export function spawn(g: Game, kind: RaiderId, row: number, gold = false, mark?: MarkId) {
  if (kind === "slink") return comeSlink(g, row);
  const r = makeRaider(g, kind, row, ENTRY + next(g) * 0.5);
  if (g.level.endless) {
    const tough = toughness(g.wave);
    r.hp = r.maxHp = Math.round(r.hp * tough);
    r.armor = Math.round(r.armor * tough);
  }
  r.gold = gold;
  if (mark) comeMarked(g, r, mark);
  g.raiders.push(r);
}

/** Hurts a raider. Buckets take it first, unless it goes straight through. `by` is the bird whose doing it is, if it is anyone's. Returns whether the bucket took it. */
export function hurt(g: Game, r: Raider, dmg: number, through = false, by?: Doer): boolean {
  r.hurt = 8;
  dmg = softened(g, r, dmg, through);
  // Everything does more to Tusker while he reels.
  if (r.kind === "tusker" && r.shift > 0) dmg *= TUSKER.soft;
  credit(g, by, "dealt", takenOff(r, dmg, through));
  if (r.kind === "newt") r.shift = sec(NEWT.rest);
  if (r.kind === "stoat") r.shift = sec(STOAT.seen);
  if (r.armor > 0 && !through) {
    r.armor -= dmg;
    if (r.armor <= 0) {
      r.hp += r.armor;
      r.armor = 0;
      g.events.push({ type: "bucketOff", row: r.row, x: r.x });
    }
    return true;
  }
  r.hp -= dmg;
  return false;
}

/** A hawk comes down where it is. */
export function land(g: Game, r: Raider) {
  r.flying = false;
  r.landAt = null;
  g.events.push({ type: "land", row: r.row, x: r.x });
}

/** A mole comes up where it is. */
export function surface(g: Game, r: Raider) {
  r.under = false;
  g.events.push({ type: "surface", row: r.row, x: r.x });
}

/** Out of the ground and out of the air, `push` squares back down the lane, and left blinking for `daze` seconds. `give` is how much of that gets through to it. */
export function wake(g: Game, r: Raider, push: number, daze: number, give = RAIDERS[r.kind].give) {
  if (isStubborn(r)) return;
  if (charging(r)) return;
  r.push = Math.max(r.push, push * give);
  r.daze = Math.max(r.daze, sec(daze * give));
  if (r.under) surface(g, r);
  if (r.flying) land(g, r);
  hush(g, r);
  startle(g, r);
}
