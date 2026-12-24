import type { Game, Raider, RaiderId } from "../core/types";
import { ENTRY, makeRaider } from "../core/yard";
import { follow } from "../nights/crossing";
import { HZ, sec } from "../nights/levels";
import { RAIDERS } from "./raiders";

// Raiders who do something besides walk and bite: the rats who come apart, the hedgehog who sees to the others, and
// the newt who mends when it is let alone. Their health, pace and bite are in raiders.ts with everyone else's.

/** Who comes out when one is seen off, two at a time. */
const INSIDE: Partial<Record<RaiderId, RaiderId>> = { coat: "rats", rats: "rat" };
/** How far apart the two of them land, in squares, and seconds before they have their feet under them. */
const APART = 0.5;
const TUMBLE = 0.45;

export const HEDGEHOG = {
  /** Seconds between one round of leaves and the next. */
  every: 3,
  /** Health a leaf gives back, and how far off somebody can be to get one, in squares and in lanes. */
  leaf: 32,
  reach: 1.6,
};

export const NEWT = {
  /** Seconds without a scratch before it starts to mend, and health a second once it has. */
  rest: 1.3,
  mend: 55,
};

/** Whether a newt is mending just now, for the renderer too. */
export const isMending = (r: Raider) => r.kind === "newt" && r.shift <= 0 && r.hp > 0 && r.hp < r.maxHp;

/** How much tougher this one is than the first of its kind, late in a night with no end. */
export const toughOf = (r: Raider) => r.maxHp / RAIDERS[r.kind].hp;

/** A newt that has been let alone long enough grows back what it has lost. */
export function newt(r: Raider) {
  if (r.shift > 0) r.shift--;
  else if (r.hp > 0) r.hp = Math.min(r.maxHp, r.hp + (NEWT.mend * toughOf(r)) / HZ);
}

/** A hedgehog hands a dock leaf to everyone near it who has been hurt. It has none for itself, or for another hedgehog. */
export function hedgehog(g: Game, r: Raider) {
  if (r.shift > 0) r.shift--;
  if (r.shift > 0 || r.hp <= 0) return;
  const hurt = g.raiders.filter((o) => o.kind !== "hedgehog" && o.hp > 0 && o.hp < o.maxHp && !o.under && Math.abs(o.row - r.row) <= 1 && Math.abs(o.x - r.x) <= HEDGEHOG.reach);
  // With nobody to see to it waits with the leaves in its hand.
  if (!hurt.length) return;
  r.shift = sec(HEDGEHOG.every);
  g.events.push({ type: "leaves", row: r.row, x: r.x });
  for (const o of hurt) {
    o.hp = Math.min(o.maxHp, o.hp + HEDGEHOG.leaf * toughOf(r));
    g.events.push({ type: "leaf", row: o.row, x: o.x, kind: o.kind });
  }
}

/**
 * A raider with others inside it has been seen off, and out they tumble: in the same lane, where it fell and just
 * behind, never further on than it had got. Whatever was left of the blow goes on to each of them, so what would have
 * flattened the lot flattens the lot, and an egg takes them a layer at a time.
 */
export function spill(g: Game, r: Raider) {
  const kind = INSIDE[r.kind];
  if (!kind) return;
  g.events.push({ type: "split", row: r.row, x: r.x, kind: r.kind });
  for (const n of [0, 1]) {
    // Never past the henhouse end of the grass, where there would be no time to do anything about them.
    const o = makeRaider(g, kind, r.row, Math.min(ENTRY, Math.max(0.1, r.x) + n * APART));
    o.maxHp = Math.round(o.hp * toughOf(r));
    o.hp = o.maxHp + Math.min(0, r.hp);
    // The honey was on the coat's feet, and they are the same feet.
    Object.assign(o, { slow: r.slow, thick: r.thick, daze: sec(TUMBLE), hurt: 8 });
    // One that lands back over a crossing is still on the path the coat was on, and comes out where the coat did.
    follow(g, o, r.x);
    letOut(g, o);
  }
}

/** Puts one that was inside another on the grass, or sees it off there and then if the blow went right through it. */
export function letOut(g: Game, o: Raider) {
  if (o.hp > 0) return void g.raiders.push(o);
  g.tally.downed++;
  g.events.push({ type: "raiderDown", row: o.row, x: o.x, kind: o.kind, flying: false });
  spill(g, o);
}
