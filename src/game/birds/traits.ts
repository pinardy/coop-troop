import type { Bird, FlockId, Game, Level } from "../core/types";
import type { Mods } from "../core/stats";
import { dropCorn } from "../core/corn";
import { hasDifficulty } from "../nights/difficulty";
import { HZ } from "../core/grid";
import { FLOCK, FLOCK_ORDER } from "./flock";

// A chicken who has been through enough with the player has a trait: one small thing about her, picked out of the two
// or three that suit her, and changed for another whenever they like. It is a preference and not something to grind for,
// so each is worth less than an upgrade, and none of them does what an upgrade, a promotion, a neighbour or the farm
// does already. When she has earned one is in memory.ts. What each of them does is all here, and the engine asks.

export type TraitId = "early" | "steady" | "company" | "keen" | "pockets" | "sport";

/** The trait a chicken has tonight, and whether it has had time to grow a little stronger. */
export interface Trait {
  id: TraitId;
  grown: boolean;
}
export type Traits = Partial<Record<FlockId, Trait>>;

// What each comes to at first, and once it has grown.
/** How many of her cards are back sooner, and what is left of the wait for them. */
const EARLY = [1, 2] as const;
const EARLY_REST = 0.5;
const STEADY = [1.15, 1.25] as const;
/** Health a second for whoever stands next to her. */
const COMPANY = [2, 3] as const;
/** What is left of the wait for her power. */
const KEEN = [5 / 6, 3 / 4] as const;
/** Corn in the cob that is left where she stood. */
const POCKETS = [10, 15] as const;
/** The share of what was spent on her that comes back with her. */
const SPORT = [0.6, 0.7] as const;

const of = <T>(both: readonly [T, T], grown: boolean) => both[Number(grown)];
/** Whether somebody is a cock, whose lines say so. */
export const his = (kind: FlockId) => FLOCK[kind].breed === "rooster";
const who = (kind: FlockId) => (his(kind) ? { she: "he", her: "him", hers: "his" } : { she: "she", her: "her", hers: "her" });

export const TRAITS: Record<TraitId, { name: string; line(kind: FlockId, grown: boolean): string }> = {
  early: {
    name: "Early riser",
    line: (k, grown) => (grown ? `${cap(who(k).hers)} first two cards of the night are back in half the time.` : `${cap(who(k).hers)} first card of the night is back in half the time.`),
  },
  steady: { name: "Steady", line: (_, grown) => (grown ? "Takes a quarter more eating." : "Takes 15% more eating.") },
  company: { name: "Good company", line: (k, grown) => `Chickens above, below, behind and in front of ${who(k).her} mend ${of(COMPANY, grown)} health a second.` },
  keen: { name: "Keen", line: (k, grown) => `Once promoted, ${who(k).hers} power is back ${grown ? "a quarter" : "a sixth"} sooner.` },
  pockets: { name: "Full pockets", line: (k, grown) => `Leaves a cob of ${of(POCKETS, grown)} corn behind when ${who(k).she} is ${k === "pepper" ? "gone" : "eaten"}.` },
  sport: { name: "Good sport", line: (k, grown) => `Sent home, ${who(k).she} brings back ${of(SPORT, grown) * 100}% of ${who(k).hers} corn, not half.` },
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * What each can pick from: a quick card only for those whose card is slow, and full pockets for those who are there to
 * be eaten. A code has hers as its place here, so more may be added after these but none moved.
 */
export const OFFERS: Record<FlockId, readonly TraitId[]> = {
  goldie: ["company", "steady", "keen"],
  henrietta: ["steady", "company", "keen"],
  tom: ["early", "keen", "pockets"],
  shelly: ["early", "steady"],
  pepper: ["early", "pockets"],
  clover: ["company", "steady", "keen"],
  puddles: ["steady", "keen", "sport"],
  pip: ["steady", "keen", "sport"],
  rusty: ["early", "keen", "company"],
  ziggy: ["steady", "keen", "sport"],
  duke: ["steady", "keen", "sport"],
  dot: ["company", "steady", "sport"],
  ember: ["early", "company", "keen"],
  flo: ["early", "steady", "keen"],
  maggie: ["steady", "keen", "sport"],
  dolly: ["pockets", "early", "keen"],
  olive: ["steady", "keen", "sport"],
  fidget: ["company", "steady", "keen"],
  brolly: ["early", "company", "steady"],
  minty: ["company", "early", "keen"],
};

/**
 * Whether traits count in a night: where the player brings a flock of their own, and nobody else is measured by it.
 * That is any night with a difficulty, one long night, the endless night and the sandbox.
 */
export const takesTraits = (l: Level): boolean =>
  !l.pair && !l.versus && !l.own && !l.daily && !l.draft && !l.way && !l.rush && !l.given && (hasDifficulty(l) || !!l.leg || !!l.week || !!l.sandbox || (!!l.endless && l.id === 0));

/** Makes traits out of whatever was given or kept: for chickens there are, and out of what each is offered. */
export function readTraits(from: unknown): Traits {
  const out: Traits = {};
  if (!from || typeof from !== "object") return out;
  for (const k of FLOCK_ORDER) {
    const t = (from as Record<string, Partial<Trait> | undefined>)[k];
    if (t && OFFERS[k].includes(t.id!)) out[k] = { id: t.id!, grown: t.grown === true };
  }
  return out;
}

/** What one trait comes to for a kind of chicken tonight, or nothing if it is not the one she has. */
function has<T>(g: Game, kind: FlockId, id: TraitId, both: readonly [T, T]): T | undefined {
  const t = g.traits[kind];
  if (t?.id === id) return of(both, t.grown);
  // A chick has a second, which never grows.
  return g.chicks[kind]?.traits.includes(id) ? both[0] : undefined;
}

/** The one of them that is only numbers. */
export function traitMods(g: Game, kind: FlockId): Partial<Mods> | null {
  const hp = has(g, kind, "steady", STEADY);
  return hp ? { hp } : null;
}

/** What is left of her card's rest, if she is called out now. */
export const earlyRest = (g: Game, kind: FlockId) => ((g.tally.calls[kind] ?? 0) < (has(g, kind, "early", EARLY) ?? 0) ? EARLY_REST : 1);
/** What is left of the wait for her power. */
export const keenly = (g: Game, kind: FlockId) => has(g, kind, "keen", KEEN) ?? 1;
/** The share of her corn that comes back with her, if it is not the usual one. */
export const sportShare = (g: Game, kind: FlockId) => has(g, kind, "sport", SPORT);

/** Once a second, whoever has good company next to her mends a little. However much of it she has, it does no more. */
export function inCompany(g: Game, b: Bird) {
  if (b.age % HZ || b.hp <= 0 || b.hp >= b.maxHp || b.kind === "pepper") return;
  const n = g.birds.reduce((most, o) => (o.hp > 0 && Math.abs(o.row - b.row) + Math.abs(o.col - b.col) === 1 ? Math.max(most, has(g, o.kind, "company", COMPANY) ?? 0) : most), 0);
  if (!n) return;
  b.hp = Math.min(b.maxHp, b.hp + n);
  g.events.push({ type: "mend", row: b.row, col: b.col });
}

/** What was in her pockets falls where she stood, unless corn is no use tonight. It is nobody's doing. */
export function emptyPockets(g: Game, b: Bird) {
  const n = has(g, b.kind, "pockets", POCKETS);
  if (n && !g.belt) dropCorn(g, b.col + 0.5, b.row + 0.35, b.row + 0.72, 0, -2.4 / HZ).value = n;
}
