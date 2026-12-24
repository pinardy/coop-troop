import type { FlockId, Game } from "../core/types";
import { modsFor, type Mods } from "../core/stats";
import { FLOCK, FLOCK_ORDER } from "./flock";
import type { Memories, NightWork } from "./memory";
import { OFFERS, readTraits, type TraitId, type Traits } from "./traits";

// Two chickens who have held many nights each can leave an egg in the nest. It is warmed by the nights that are held with
// both of them out, and what hatches is a chick: one of the two all over again, but with a trait from each. She goes in
// place of the grown one of her kind, on the same card. To begin with she is cheap and there is not much to her, and she
// grows up over the nights held with her. She ends no better than anyone, with two small traits in place of one. What the
// nest and a chick are is all here. A yard only ever knows what it was told of the chicks when it began, in `Game.chicks`.

/** Nights held with a chicken before she can have a share in an egg, and held with both of them before it hatches. */
export const NEST_AFTER = 10;
export const HATCH_AFTER = 3;
/** Nights held with a chick before she is grown. */
export const CHICK_GROWN = 4;
/** One of a kind, and no more than this between them. */
export const CHICKS_MOST = 4;

/** What a chick is of the grown one after so many nights, in health and in price. */
export const CHICK_PART: readonly number[] = [0.6, 0.7, 0.8, 0.9, 1];
/** Rusty's price is ahead of the rest of him, since a crow does as much for a lane whoever it comes from. */
const PRICES: Partial<Record<FlockId, readonly number[]>> = { rusty: [0.6, 0.8, 0.95, 1, 1] };
export const chickPrice = (kind: FlockId, size: number) => (PRICES[kind] ?? CHICK_PART)[size];
/** And how much she does the night after she hatches, which grows by as much each night too. It is a little over what she costs, because she takes up a card and a square as a grown one would. */
const WORK = 0.65;
/** But a young Goldie does more, because what she brings is what all the others are bought with and a night that starts slowly stays slow, and a young Rusty less, because one crow in time is worth so much that a cheap one would be better than he will ever be again. */
const WORKS: Partial<Record<FlockId, number>> = { goldie: 0.85, rusty: 0.5 };

export type Pair = readonly [TraitId, TraitId];

/** The chicks that are along tonight, by the kind of chicken each stands in for. */
export type Chicks = Partial<Record<FlockId, Young>>;
export interface Young {
  /** Her place in CHICK_NAMES. */
  name: number;
  /** Nights she has grown for: CHICK_GROWN is all the way. */
  size: number;
  traits: Pair;
}

/** A chick as she is kept between nights. */
export interface Chick {
  kind: FlockId;
  traits: Pair;
  name: number;
  age: number;
  /** She goes along on nights where that counts. */
  along: boolean;
}
/** The egg in the nest: whose kind it is, who the other of the two is, the traits it will have and the nights it has been warmed for. */
export interface NestEgg {
  kind: FlockId;
  other: FlockId;
  traits: Pair;
  warm: number;
}
export interface Nest {
  egg: NestEgg | null;
  chicks: Chick[];
}

/** What a chick may be called. A code has hers as its place here, so more may be added after these but none moved, and there is room for 48. */
export const CHICK_NAMES: readonly string[] = [
  "Button", "Biscuit", "Pudding", "Pickle", "Crumpet", "Nutmeg", "Poppet", "Tuppence", "Conker", "Dumpling", "Barley", "Clementine", "Marmalade", "Sprout", "Teasel", "Thimble",
  "Toffee", "Truffle", "Bobbin", "Custard", "Fidget", "Muffin", "Noodle", "Peanut", "Scone", "Tansy", "Twiglet", "Waffle", "Acorn", "Bumble", "Parsnip", "Skittle",
];
export const chickName = (c: { name: number }) => CHICK_NAMES[c.name];
/** What she is: one of her kind, and young until she is grown. */
export const chickIs = (kind: FlockId, size: number) => `${size < CHICK_GROWN ? "Young " : ""}${FLOCK[kind].name}`;

// ---- In a night ----

/** Those whose work is done by going about it often, and not by how hard it lands. A small one is slower at it. */
const BUSY: readonly FlockId[] = ["goldie", "clover", "rusty", "maggie"];

/** What being small does to a chick's numbers. Once she is grown there is nothing to do. */
export function chickMods(g: Game, kind: FlockId): Partial<Mods> | null {
  const size = g.chicks[kind]?.size ?? CHICK_GROWN, work = workOf(g, kind);
  return size === CHICK_GROWN ? null : { cost: chickPrice(kind, size), hp: CHICK_PART[size], ...(BUSY.includes(kind) ? { pace: 1 / work } : { dmg: work }) };
}
/** How much a chicken does tonight, out of what a grown one of her kind would. A small one waits that much longer for her power too. */
export function workOf(g: Game, kind: FlockId): number {
  const least = WORKS[kind] ?? WORK;
  return least + ((1 - least) * (g.chicks[kind]?.size ?? CHICK_GROWN)) / CHICK_GROWN;
}

/** Every trait there is. A code has the second of a chick's as its place here. */
const TRAIT_LIST: readonly TraitId[] = ["early", "steady", "company", "keen", "pockets", "sport"];
const isTrait = (x: unknown): x is TraitId => TRAIT_LIST.includes(x as TraitId);
/** Whether these could be a chick's of this kind: the first one that is offered to her kind, and another that is of use to it. */
const couldHave = (kind: FlockId, of: unknown): of is Pair => Array.isArray(of) && of.length === 2 && OFFERS[kind].includes(of[0]) && isTrait(of[1]) && of[1] !== of[0] && suits(kind, of[1]);
const whole = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;

/** Makes the chicks of a night out of whatever was given or kept, in the order their kinds join. */
export function readChicks(from: unknown): Chicks {
  const out: Chicks = {};
  if (!from || typeof from !== "object") return out;
  for (const k of FLOCK_ORDER) {
    const c = (from as Record<string, Partial<Young> | undefined>)[k];
    if (c && whole(c.name, CHICK_NAMES.length - 1) && whole(c.size, CHICK_GROWN) && couldHave(k, c.traits)) out[k] = { name: c.name, size: c.size, traits: [c.traits[0], c.traits[1]] };
  }
  return out;
}

/** The traits of a night with chicks in it: where there is a chick, the first of hers stands where the grown one's was. The second is only in `Game.chicks`. */
export const withChicks = (traits: Traits, chicks: Chicks): Traits =>
  readTraits({ ...traits, ...Object.fromEntries(FLOCK_ORDER.flatMap((k) => (chicks[k] ? [[k, { id: chicks[k].traits[0], grown: false }]] : []))) });

/** The same night with one more chick in it, to see what she would cost there. */
export const asIfAlong = (g: Game, c: Chick): Game => ({ ...g, chicks: { ...g.chicks, ...chicksOut([{ ...c, along: true }]) } });

/** Changes who is along while a night has yet to begin. Whoever is standing there already is whichever of the two it now is. */
export function bringChicks(g: Game, traits: Traits | undefined, from: Chicks) {
  const chicks = readChicks(from);
  if (JSON.stringify(chicks) === JSON.stringify(g.chicks)) return;
  g.chicks = chicks;
  g.traits = withChicks(traits ?? {}, chicks);
  for (const b of g.birds) b.hp = b.maxHp = Math.round(FLOCK[b.kind].hp * modsFor(g, b.kind, b).hp);
}

// ---- Who can have one ----

/** Whether a trait would do anything for a kind of chicken. It need not be one she is offered: that is what there is to be had from the other of the two. */
export function suits(kind: FlockId, id: TraitId): boolean {
  if (OFFERS[kind].includes(id)) return true;
  const gone = kind === "shelly" || kind === "pepper";
  switch (id) {
    // The wait for a quick card is hardly there to be halved.
    case "early": return FLOCK[kind].recharge >= 10;
    // Those who go off once have no power, and nobody sends them home. Pepper is not there long enough for the rest.
    case "keen": case "sport": case "pockets": return !gone;
    case "steady": case "company": return kind !== "pepper";
  }
}

/** Whether a chicken has been through enough to have a share in an egg. */
export const canNest = (memory: Memories, kind: FlockId) => !!memory[kind]?.trait && memory[kind].nights >= NEST_AFTER;

/** What a chick of `kind` would have from the two of them. Where the other's trait is the same as her own parent's, or no use to her, she has the next of those her own kind is offered. */
export function bred(kind: FlockId, own: TraitId, others: TraitId): { traits: Pair; instead: "" | "same" | "useless" } {
  const instead = own === others ? "same" : suits(kind, others) ? "" : "useless";
  return { traits: [own, instead ? OFFERS[kind].find((id) => id !== own)! : others], instead };
}

/** Why there can be no egg of `kind` from it and `other`, or "" when there can: they are one and the same, one of them has not been through enough, there is a chick of that kind already, or there is no room for another. */
export function whyNotLay(nest: Nest, memory: Memories, kind: FlockId, other: FlockId): "" | "same" | "young" | "kind" | "full" {
  if (kind === other) return "same";
  if (!canNest(memory, kind) || !canNest(memory, other)) return "young";
  if (nest.chicks.some((c) => c.kind === kind)) return "kind";
  return nest.chicks.length >= CHICKS_MOST ? "full" : "";
}

/** Puts an egg in the nest, in place of any there is. What it will have is settled now, whatever traits the two of them are given after. */
export const lay = (nest: Nest, memory: Memories, kind: FlockId, other: FlockId): Nest =>
  whyNotLay(nest, memory, kind, other) ? nest : { ...nest, egg: { kind, other, traits: bred(kind, memory[kind]!.trait!, memory[other]!.trait!).traits, warm: 0 } };

/** Another farm has her. */
export const giveAway = (nest: Nest, kind: FlockId): Nest => ({ ...nest, chicks: nest.chicks.filter((c) => c.kind !== kind) });
export const takeAlong = (nest: Nest, kind: FlockId, along: boolean): Nest => ({ ...nest, chicks: nest.chicks.map((c) => (c.kind === kind ? { ...c, along } : c)) });
/** The chicks that a night is told of. */
export const chicksOut = (chicks: readonly Chick[]): Chicks => Object.fromEntries(chicks.filter((c) => c.along).map((c) => [c.kind, { name: c.name, size: c.age, traits: c.traits }]));

/** What a night that is over does for the nest. A chick who was called out grows, and an egg is warmer if both of its parents were. A chick stands in for her own kind there, as she does in the yard. */
export function nestAfter(nest: Nest, work: NightWork | undefined, memory: Memories): Nest {
  if (!work) return nest;
  const { egg } = nest;
  const chicks = nest.chicks.map((c) => (work.chicks?.includes(c.kind) && c.age < CHICK_GROWN ? { ...c, age: c.age + 1 } : c));
  if (!egg || work.did[egg.kind] === undefined || work.did[egg.other] === undefined) return { egg, chicks };
  if (egg.warm + 1 < HATCH_AFTER) return { egg: { ...egg, warm: egg.warm + 1 }, chicks };
  // Which name she has goes by how much the two of them have been through, so that it is as good as drawn from a hat and yet the same each time it is asked.
  let name = ((memory[egg.kind]?.nights ?? 0) * 7 + (memory[egg.other]?.nights ?? 0) * 3) % CHICK_NAMES.length;
  while (chicks.some((c) => c.name === name)) name = (name + 1) % CHICK_NAMES.length;
  return { egg: null, chicks: [...chicks, { kind: egg.kind, traits: egg.traits, name, age: 0, along: true }] };
}

/** Whoever has hatched or grown up between one nest and a later one. */
export const nestNews = (was: Nest, now: Nest): Chick[] =>
  now.chicks.filter((c) => {
    const before = was.chicks.find((o) => o.kind === c.kind);
    return !before || (c.age === CHICK_GROWN && before.age < CHICK_GROWN);
  });

// ---- Keeping it ----

/** Makes a nest out of whatever was kept, or out of what `packNest` made. A chick that could not be is left out, and so is an egg there would be no room for once it hatched. */
export function readNest(from: unknown): Nest {
  const raw = (typeof from === "string" ? unpack(from) : from && typeof from === "object" ? from : {}) as { egg?: unknown; chicks?: unknown };
  const chicks: Chick[] = [];
  for (const c of Array.isArray(raw.chicks) ? (raw.chicks as (Partial<Chick> | null)[]) : []) {
    if (!c || !FLOCK_ORDER.includes(c.kind!) || !couldHave(c.kind!, c.traits) || !whole(c.name, CHICK_NAMES.length - 1) || !whole(c.age, CHICK_GROWN)) continue;
    if (chicks.length < CHICKS_MOST && !chicks.some((o) => o.kind === c.kind || o.name === c.name)) chicks.push({ kind: c.kind!, traits: [c.traits[0], c.traits[1]], name: c.name, age: c.age, along: c.along !== false });
  }
  const e = raw.egg as Partial<NestEgg> | null | undefined;
  const sound = !!e && typeof e === "object" && FLOCK_ORDER.includes(e.kind!) && FLOCK_ORDER.includes(e.other!) && e.kind !== e.other && couldHave(e.kind!, e.traits) && whole(e.warm, HATCH_AFTER - 1);
  const room = sound && chicks.length < CHICKS_MOST && !chicks.some((c) => c.kind === e.kind);
  return { egg: room ? { kind: e.kind!, other: e.other!, traits: [e.traits![0], e.traits![1]], warm: e.warm! } : null, chicks };
}

// For a code the egg is three letters and so is each chick. Each is one number, made of these parts, with room for so many values of each.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LONG = 3;
const EGG_ROOM = [HATCH_AFTER + 1, 8, 3, 20, 20];
const CHICK_ROOM = [2, CHICK_GROWN + 1, 48, 8, 3, 20];

function word(room: readonly number[], parts: readonly number[]): string {
  let n = 0, out = "";
  for (let i = room.length - 1; i >= 0; i--) n = n * room[i] + parts[i];
  for (let i = 0; i < LONG; i++, n = Math.floor(n / 64)) out += LETTERS[n % 64];
  return out;
}
function parted(room: readonly number[], text: string): number[] {
  let n = [...text].reverse().reduce((n, c) => n * 64 + Math.max(0, LETTERS.indexOf(c)), 0);
  return room.map((r) => {
    const part = n % r;
    n = Math.floor(n / r);
    return part;
  });
}

/** All of it as a word, or an empty one if there is nothing in it. An egg is written with a warmth of one more than it has, so that none at all is all noughts. */
export function packNest({ egg, chicks }: Nest): string {
  if (!egg && !chicks.length) return "";
  const both = (kind: FlockId, [a, b]: Pair) => [TRAIT_LIST.indexOf(b), OFFERS[kind].indexOf(a), FLOCK_ORDER.indexOf(kind)];
  return (egg ? word(EGG_ROOM, [egg.warm + 1, ...both(egg.kind, egg.traits), FLOCK_ORDER.indexOf(egg.other)]) : "A".repeat(LONG))
    + chicks.map((c) => word(CHICK_ROOM, [Number(c.along), c.age, c.name, ...both(c.kind, c.traits)])).join("");
}

function unpack(text: string): { egg: unknown; chicks: unknown[] } {
  const [first = "", ...rest] = text.match(/.{3}/gsu) ?? [];
  const both = (b: number, a: number, k: number) => ({ kind: FLOCK_ORDER[k], traits: [OFFERS[FLOCK_ORDER[k]]?.[a], TRAIT_LIST[b]] });
  const [warm, b, a, k, other] = parted(EGG_ROOM, first);
  return {
    egg: warm ? { ...both(b, a, k), other: FLOCK_ORDER[other], warm: warm - 1 } : null,
    chicks: rest.map((w) => parted(CHICK_ROOM, w)).map(([along, age, name, b, a, k]) => ({ ...both(b, a, k), along: along === 1, age, name })),
  };
}
