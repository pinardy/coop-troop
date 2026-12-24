import type { Bird, FlockId, Game } from "../core/types";
import type { Mods } from "../core/stats";
import { FLOCK } from "./flock";
import { inBarrow, rolling, birdAt } from "../core/ground";
import { spoil } from "../core/doings";
import { THROWS } from "../core/numbers";

// What chickens do for whoever is standing next to them. Nothing is kept on the birds: it is all worked out from
// where they stand, every time it is asked, so placing, shooing, eating, promoting and wheeling need do nothing
// about it. Each is small, because it comes on top of her upgrade, her promotion and any boons.

/**
 * Where the one who gets it stands, from the one who gives it. "beside" is the square above or the square below:
 * the same column, one lane over. "behind" is the next square towards the henhouse, in the same lane.
 */
export type Side = "beside" | "behind";

export interface Pairing {
  name: string;
  from: FlockId;
  /** Who gets it: these birds, anyone who throws, or anyone who is not another of the giver. */
  to: readonly FlockId[] | "throwers" | "others";
  where: Side;
  mods: Partial<Pick<Mods, "dmg" | "pace">>;
  /** The share of each bite she still takes. */
  guard?: number;
  /** What she gains, to go after her name: for the line under the tray. */
  gets: string;
  /** All of it in one sentence, for the almanac. */
  line: string;
}

/** A pairing that goes both ways is here twice, under one name. */
export const PAIRINGS: readonly Pairing[] = [
  {
    name: "Wake-up call", from: "rusty", to: "throwers", where: "beside", mods: { pace: 0.87 },
    gets: "throws 15% faster", line: "Throwers in the squares above and below Rusty throw 15% faster.",
  },
  {
    name: "Under his wing", from: "tom", to: "others", where: "beside", mods: {}, guard: 0.8,
    gets: "takes 20% less from bites", line: "Chickens in the squares above and below Tom take 20% less from every bite.",
  },
  {
    name: "By lantern light", from: "dot", to: ["goldie"], where: "beside", mods: { pace: 0.88 },
    gets: "scratches up corn 12% sooner", line: "A Goldie in the square above or below Dot scratches up corn every 21 seconds, not every 24.",
  },
  {
    name: "Mother's eye", from: "henrietta", to: ["pip"], where: "behind", mods: { dmg: 1.2 },
    gets: "hits 20% harder", line: "A Pip in the square behind Henrietta hits 20% harder.",
  },
  {
    name: "Showing off", from: "duke", to: ["ziggy"], where: "beside", mods: { dmg: 1.15 },
    gets: "hits 15% harder", line: "Ziggy and Duke, one above the other, each hit 15% harder.",
  },
  {
    name: "Showing off", from: "ziggy", to: ["duke"], where: "beside", mods: { dmg: 1.15 },
    gets: "hits 15% harder", line: "Ziggy and Duke, one above the other, each hit 15% harder.",
  },
  {
    name: "Warm honey", from: "ember", to: ["clover"], where: "beside", mods: { pace: 0.85 },
    gets: "throws 18% faster", line: "A Clover in the square above or below Ember throws 18% faster: warm honey runs.",
  },
];

const suits = (p: Pairing, kind: FlockId) => (p.to === "throwers" ? !!THROWS[kind] : p.to === "others" ? kind !== p.from : p.to.includes(kind));

/** The squares a pairing reaches from where its giver stands, or, `back`, the squares it could come from to where its getter stands. */
const squares = (p: Pairing, row: number, col: number, back = false): [number, number][] =>
  p.where === "beside" ? [[row - 1, col], [row + 1, col]] : [[row, col + (back ? 1 : -1)]];

/** The pairings there are for each kind of bird to get, found once. */
const forKind: Partial<Record<FlockId, Pairing[]>> = {};
const gettable = (kind: FlockId) => (forKind[kind] ??= PAIRINGS.filter((p) => suits(p, kind)));

/** In a barrow on the move she is next to nobody. */
const away = (g: Game, b: Bird) => b.hp <= 0 || (rolling(g) && inBarrow(g) === b);

const NONE: readonly Pairing[] = [];

/**
 * The pairings a bird is getting something from just now. Two of the same giver count once. `used` is for the engine,
 * when she acts on her numbers or is bitten: whoever helped with that has done something and cannot be taken back,
 * or one Dot put down and taken back would do for every Goldie in the yard.
 */
export function boostsOn(g: Game, b: Bird, used?: "mods" | "guard"): readonly Pairing[] {
  const could = gettable(b.kind);
  if (!could.length || away(g, b)) return NONE;
  let out: Pairing[] | null = null;
  for (const o of g.birds) {
    // Above her or below her, or in the square in front.
    const beside = o.col === b.col && (o.row === b.row - 1 || o.row === b.row + 1);
    if (!beside && (o.row !== b.row || o.col !== b.col + 1)) continue;
    if (away(g, o)) continue;
    for (const p of could) {
      if (p.from !== o.kind || (p.where === "beside") !== beside) continue;
      if (used && (used === "guard") === (p.guard !== undefined)) spoil(g, o.id);
      if (!out?.includes(p)) (out ??= []).push(p);
    }
  }
  return out ?? NONE;
}

/** What her neighbours do to her numbers, or null when it is nothing. */
export function neighbourMods(g: Game, b: Bird, used = false): { dmg: number; pace: number } | null {
  const on = boostsOn(g, b, used ? "mods" : undefined);
  if (!on.length) return null;
  const out = { dmg: 1, pace: 1 };
  for (const p of on) {
    out.dmg *= p.mods.dmg ?? 1;
    out.pace *= p.mods.pace ?? 1;
  }
  return out;
}

/** The share of a bite she takes, with whoever is shielding her. */
export const guardOf = (g: Game, b: Bird, used = false) => boostsOn(g, b, used ? "guard" : undefined).reduce((n, p) => n * (p.guard ?? 1), 1);

/** One pairing a bird would be part of if she stood on a square: the square the other one is on, and which of them gets it. */
export interface Link {
  row: number;
  col: number;
  pairing: Pairing;
  /** She is the one who gives it. */
  gives: boolean;
  other: FlockId;
}

/** Every pairing a `kind` would make with the birds already out, if she stood on this square. One she has already from another neighbour is still listed. */
export function linksAt(g: Game, kind: FlockId, row: number, col: number): Link[] {
  const out: Link[] = [];
  for (const p of PAIRINGS) {
    for (const gives of [false, true]) {
      if (gives ? p.from !== kind : !suits(p, kind)) continue;
      for (const [r, c] of squares(p, row, col, !gives)) {
        const o = birdAt(g, r, c);
        if (!o || away(g, o) || (gives ? !suits(p, o.kind) : o.kind !== p.from)) continue;
        out.push({ row: r, col: c, pairing: p, gives, other: o.kind });
      }
    }
  }
  return out;
}

/** The squares a `kind` standing here would do something for, whether or not anyone is on them: the shape of what she gives. */
export function givesTo(kind: FlockId, row: number, col: number): [number, number][] {
  const out: [number, number][] = [];
  for (const p of PAIRINGS) if (p.from === kind) for (const s of squares(p, row, col)) if (!out.some(([r, c]) => r === s[0] && c === s[1])) out.push(s);
  return out;
}

/** The pairings a kind of bird has a part in, each once, for her page in the almanac. */
export const pairingsOf = (kind: FlockId): Pairing[] =>
  PAIRINGS.filter((p, i) => (p.from === kind || (p.to !== "others" && suits(p, kind))) && PAIRINGS.findIndex((o) => o.name === p.name) === i);

/** What putting her on a square would do, in a line, or "" if nothing. What she would get comes before what she would give. */
export function linkLine(g: Game, kind: FlockId, row: number, col: number): string {
  const links = linksAt(g, kind, row, col);
  const l = links.find((o) => !o.gives) ?? links[0];
  if (!l) return "";
  const { gets, where } = l.pairing;
  return l.gives ? `${FLOCK[l.other].name} ${gets} with ${FLOCK[kind].name} here.` : `${FLOCK[kind].name} ${gets} here, ${where} ${FLOCK[l.other].name}.`;
}
