import type { Bird, FlockId, Game } from "./types";
import { FLOCK } from "../birds/flock";
import { boonMods } from "../nights/boons";
import { bargainMods } from "../nights/pedlar";
import { rankMods } from "../birds/ranks";
import { upgradeMods } from "../birds/upgrades";
import { traitMods, type Traits, sportShare } from "../birds/traits";
import { chickMods, type Chicks, readChicks, withChicks } from "../birds/chicks";
import { guardOf, neighbourMods } from "../birds/neighbours";
import { isStill } from "../puzzles/stand";
import { REFUND } from "./corn";

// What a bird costs, takes and does tonight: her card's numbers, changed by her upgrade, her trait, her
// rank and any boons, and by how big she is if it is a chick. The engine, the tray and the stand-in player all ask here, so they can never disagree.

export interface Mods {
  /** Everything she deals, times this. */
  dmg: number;
  /** The time between one go and the next, times this: under 1 is quicker. For Shelly it is the time to dig in. */
  pace: number;
  hp: number;
  cost: number;
  recharge: number;
  /** Squares added to how far a crow, a blast, a boot's jolt or a splash of honey reaches. */
  reach: number;
}

const FIELDS = ["dmg", "pace", "hp", "cost", "recharge"] as const;

/** Everything that applies to a kind of bird, or to one bird if she is given. */
export function modsFor(g: Game, kind: FlockId, b?: Pick<Bird, "rank">): Mods {
  const out: Mods = { dmg: 1, pace: 1, hp: 1, cost: 1, recharge: 1, reach: 0 };
  const has = g.upgrades.includes(kind);
  const second = g.second.includes(kind);
  for (const m of [
    has ? upgradeMods(kind, second) : null, has && g.both.includes(kind) ? upgradeMods(kind, !second) : null, b?.rank ? rankMods(kind, b.rank) : null,
    traitMods(g, kind), chickMods(g, kind), g.boons.length ? boonMods(g.boons, kind) : null, g.pedlar?.struck.length ? bargainMods(g, kind) : null,
  ]) {
    if (!m) continue;
    for (const f of FIELDS) out[f] *= m[f] ?? 1;
    out.reach += m.reach ?? 0;
  }
  return out;
}

/** Prices stay on the fives, like the corn. */
export const costOf = (g: Game, kind: FlockId) => Math.round((FLOCK[kind].cost * modsFor(g, kind).cost * (g.level.price ?? 1)) / 5) * 5;
/** Seconds before she can be called out again. */
export const rechargeOf = (g: Game, kind: FlockId) => FLOCK[kind].recharge * modsFor(g, kind).recharge * (g.level.weary ?? 1);
export const hpOf = (g: Game, kind: FlockId) => Math.round(FLOCK[kind].hp * modsFor(g, kind).hp);

/**
 * A bird's numbers with whoever is standing next to her counted in: see neighbours.ts. It means looking round her, so
 * the engine asks when she is about to do something and not on every tick, and says that it is `used`. `mods` is what
 * `modsFor` said of her.
 */
export function withNeighbours(g: Game, b: Bird, mods: Mods = modsFor(g, b.kind, b), used = false): Mods {
  const near = neighbourMods(g, b, used);
  return near ? { ...mods, dmg: mods.dmg * near.dmg, pace: mods.pace * near.pace } : mods;
}
/** What a bite takes off a bird, with whoever is shielding her counted in. */
export const biteOn = (g: Game, b: Bird, bite: number) => Math.round(bite * guardOf(g, b, true));

/** Changes who is along while a night has yet to begin. Whoever is standing there already is whichever of the two it now is. */
export function bringChicks(g: Game, traits: Traits | undefined, from: Chicks) {
  const chicks = readChicks(from);
  if (JSON.stringify(chicks) === JSON.stringify(g.chicks)) return;
  g.chicks = chicks;
  g.traits = withChicks(traits ?? {}, chicks);
  for (const b of g.birds) b.hp = b.maxHp = Math.round(FLOCK[b.kind].hp * modsFor(g, b.kind, b).hp);
}

/**
 * What comes back for a bird sent to the coop: half of all that was spent on her, less for what has been eaten of her.
 * Nothing for a Pepper, who is already going off, and all of it while a last stand is still being set out.
 */
export function refundOf(b: Bird, g: Game): number {
  if (isStill(g)) return b.paid;
  if (b.kind === "pepper" || g.sand) return 0;
  return Math.floor((b.paid * (sportShare(g, b.kind) ?? REFUND) * Math.max(0, b.hp)) / b.maxHp / 5) * 5;
}
