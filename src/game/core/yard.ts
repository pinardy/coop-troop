import type { ActId, Bird, FlockId, Game, MarkId, Raider, RaiderId, Shot } from "./types";
import { NEWT, OTTER, PERCIVAL, STOAT, TOAD, TUSKER, charging, hush, isBoss, isDucked, isReeling, isShowing, isStubborn, land, makeRaider, surface } from "../raiders/basics";
import { sec } from "./grid";
import { toughness } from "../nights/plan";
import { toughened } from "../nights/swell";
import { RAIDERS } from "../raiders/raiders";
import { cameOut, credit, noDoings, spentOn, takenOff, type Doer } from "./doings";
import { comeMarked, softened } from "../raiders/marks";
import { comeTogether } from "../raiders/acts";
import { tread } from "./ground";
import { gale } from "../nights/weather";
import { startle } from "../raiders/harvest";
import { dropTail } from "../raiders/summer";
import { comeSlink } from "../raiders/showdown";
import { madeOf, strengthOf } from "../raiders/halfway";
import { next } from "./rng";
import { hpOf } from "./stats";
import { BACK_FROM, THROWS, entryOf } from "./numbers";

// The small things that are done to a yard, whatever kind of night it is: a bird is stood on it, something is thrown, a
// raider comes in, is hurt or is woken. The engine is built out of these, and so are the rules that only some nights have.

// ---- Birds ----

/** How long after she is put down a bird first does her thing. */
const firstGo = (kind: FlockId) => (kind === "goldie" ? sec(6) : kind === "rusty" || kind === "brolly" || kind === "minty" ? sec(1) : kind === "flo" ? sec(1.5) : THROWS[kind] ? sec(0.5) : 0);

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

/** Lets a shot go from where a bird stands, down her own lane or another, or `back` towards the henhouse. */
export function loose(g: Game, b: Bird, dmg: number, row = b.row, extra: Partial<Shot> = {}) {
  const { kind } = THROWS[b.kind]!;
  const x = b.col + (extra.back ? BACK_FROM : 0.8);
  g.shots.push({ id: g.nextId++, kind, row, x, dmg: dmg * gale(g, extra.back ? -1 : 1), hit: [], lob: null, from: b.id, thrower: b.kind, ...extra });
  g.events.push({ type: "throw", kind, row, x });
}

// ---- Raiders ----

export function spawn(g: Game, kind: RaiderId, row: number, gold = false, mark?: MarkId, act?: ActId) {
  if (kind === "slink") return comeSlink(g, row);
  const r = makeRaider(g, kind, row, entryOf(g.level) + next(g) * 0.5);
  const tough = g.level.endless ? toughness(g.wave) : isBoss(kind) ? 1 : toughened(g.level, g.wave - 1);
  if (g.level.endless || tough !== 1) {
    r.hp = r.maxHp = Math.round(r.hp * tough);
    r.armor = Math.round(r.armor * tough);
  }
  if (g.level.halfway) r.hp = r.maxHp = Math.round(r.hp * strengthOf(g, kind));
  r.gold = gold;
  if (mark) comeMarked(g, r, mark);
  g.raiders.push(r);
  if (act) comeTogether(g, r, act, tough);
}

/** Hurts a raider. Buckets take it first, unless it goes straight through. `by` is the bird whose doing it is, if it is anyone's. Returns whether the bucket took it. */
export function hurt(g: Game, r: Raider, dmg: number, through = false, by?: Doer): boolean {
  r.hurt = 8;
  dmg = softened(g, r, dmg, through);
  // Most of it goes over an otter with its head under, but not a stone that skims the water.
  if (isDucked(r) && !through && by?.kind !== "puddles") dmg *= OTTER.under;
  // Everything does more to Tusker while he reels, and to Stilts with her beak stuck.
  if (isReeling(r)) dmg *= TUSKER.soft;
  if (isShowing(r)) dmg *= PERCIVAL.soft;
  if (r.half) dmg *= madeOf(r, through);
  credit(g, by, "dealt", takenOff(r, dmg, through));
  if (r.kind === "newt") r.shift = sec(NEWT.rest);
  if (r.kind === "stoat") r.shift = sec(STOAT.seen);
  if (r.kind === "otter") r.shift = sec(OTTER.gasp);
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
  if (r.kind === "lizard" && r.hp <= 0 && !through) dropTail(g, r);
  return false;
}

/** Out of the ground and out of the air, `push` squares back down the lane, and left blinking for `daze` seconds. `give` is how much of that gets through to it. */
export function wake(g: Game, r: Raider, push: number, daze: number, give = RAIDERS[r.kind].give) {
  if (isStubborn(r)) return;
  if (charging(r)) return;
  r.push = Math.max(r.push, push * give);
  r.daze = Math.max(r.daze, sec(daze * give));
  if (r.under) surface(g, r);
  if (r.flying) land(g, r);
  // A toad comes down where it is, and has to get its breath back.
  if (r.kind === "toad") Object.assign(r, { landAt: null, windup: 0, shift: sec(TOAD.rest) });
  hush(g, r);
  startle(g, r);
}
