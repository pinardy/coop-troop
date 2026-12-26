import type { Doings, FlockId, Game } from "../core/types";
import { DAILY_ID } from "../nights/daily";
import { CALENDAR } from "../nights/calendar";
import { SETS } from "../nights/sets";
import { ENDLESS, ROAD, SPECIALS, YEAR_TWO, isPuzzle, wasNight } from "../nights/levels";
import { DRAFT_ID, DRAFT_NAME } from "../nights/draft";
import { RUSH_ID } from "../nights/rush";
import { SHOWDOWN_ID } from "../nights/showdown";
import { WINDING_ID, WINDING_NAME } from "../nights/winding";
import { WEEK_ID } from "../nights/busyweek";
import { FLOCK_ORDER } from "./flock";
import { OFFERS, his, type TraitId, type Traits } from "./traits";

// What each of the flock remembers: the nights that were held with her out on the grass, and what she has to show for
// them. It is counted from the first night after there was anywhere to count it, and nothing in a yard ever looks at
// it but for whether she has been through enough to have a trait, and whether that has grown.

export interface Memory {
  /** Nights held that the player called her out in. */
  nights: number;
  /** What she has done over them of the one thing she is for: see WORK. */
  did: number;
  /** The most of it in one night, and which that was, as PLACES has it. */
  best: number;
  at?: number;
  /** The trait she has been given, once she has earned one. */
  trait?: TraitId;
}
export type Memories = Partial<Record<FlockId, Memory>>;

/** Nights held with her before she has a trait to pick, and before it grows a little stronger. */
export const TRAIT_AFTER = 5;
export const GROWN_AFTER = 20;
/** The endless night is never held, so there it is this many waves turned back that count as a night. */
export const ENDLESS_NIGHT = 10;

// ---- One night ----

/** What a night that is over has to be remembered by: which it was, and what each chicken the player called out did in it. */
export interface NightWork {
  at: number;
  did: Partial<Record<FlockId, number>>;
  /** Those of them who were a chick out of the nest. What she did goes down to her kind, as it would have for the grown one. */
  chicks?: FlockId[];
}

/** A puzzle, and a yard out of the editor, go by what they are and not by which. */
const PUZZLE = -3;
const OWN = -4;
/** Every place a best night can have been. A code has it as its place in this list, so more go at the end. */
const PLACES: readonly number[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  101, 102, 103, 104, 0, -1, -2, 160, 150, PUZZLE, OWN, SHOWDOWN_ID, 105, 106, 107, 108, 109, 110, 111, 21, 22, 23, 24, 25,
  112, 113, 114, 115, 116, 26, 27, 28, 29, 30,
  ...ROAD.map((l) => YEAR_TWO + l.id),
];

/** What each is for, as the tally has it, and what that is called: one of it, more of it, and whether it is counted or weighed. */
const DAMAGE = ["dealt", "damage", "damage", "it"] as const;
const WORK: Record<FlockId, readonly [what: keyof Doings, one: string, more: string, of: "it" | "them"]> = {
  goldie: ["earned", "corn", "corn", "it"],
  henrietta: DAMAGE,
  tom: ["helped", "bite taken", "bites taken", "them"],
  shelly: DAMAGE,
  pepper: DAMAGE,
  clover: ["helped", "raider slowed", "raiders slowed", "them"],
  puddles: DAMAGE,
  pip: DAMAGE,
  rusty: ["helped", "raider shoved", "raiders shoved", "them"],
  ziggy: DAMAGE,
  duke: DAMAGE,
  dot: DAMAGE,
  ember: DAMAGE,
  flo: ["helped", "health mended", "health mended", "it"],
  maggie: ["helped", "bucket pulled off", "buckets pulled off", "them"],
  dolly: ["helped", "raider drawn over", "raiders drawn over", "them"],
  olive: DAMAGE,
  fidget: DAMAGE,
  brolly: DAMAGE,
  minty: ["helped", "glass poured", "glasses poured", "them"],
};

/**
 * What the player at this device will be remembered by for a night that is over, or nothing if it was not held. In a
 * versus night and in the sandbox there is nothing to hold, and on the foxes' turn the chickens are not theirs. With two
 * who both called the same chicken out nobody can say who did what, so then it is only the night that counts.
 */
export function nightWork(g: Game): NightWork | undefined {
  const { level, tally } = g;
  if (g.vs || g.lead || g.sand || g.nests || !(g.status === "won" || (level.endless && g.wave > ENDLESS_NIGHT))) return undefined;
  const did: NightWork["did"] = {};
  for (const k of FLOCK_ORDER) {
    const all = tally.calls[k] ?? 0, theirs = tally.guest?.[k] ?? 0;
    const mine = g.who ? theirs : all - theirs;
    if (mine > 0) did[k] = mine === all ? Math.round(tally.did[k]?.[WORK[k][0]] ?? 0) : 0;
  }
  const chicks = FLOCK_ORDER.filter((k) => did[k] !== undefined && g.chicks[k]);
  return { at: level.own ? OWN : isPuzzle(level) ? PUZZLE : level.leg ?? level.id, did, ...(chicks.length > 0 && { chicks }) };
}

/** Puts a night into what the flock remembers. */
export function remember(memory: Memories, work: NightWork | undefined): Memories {
  if (!work) return memory;
  const out = { ...memory };
  for (const k of FLOCK_ORDER) {
    const did = work.did[k];
    if (did === undefined) continue;
    const m = out[k] ?? { nights: 0, did: 0, best: 0 };
    out[k] = { ...m, nights: Math.min(NIGHTS_MOST, m.nights + 1), did: Math.min(DID_MOST, m.did + did), ...(did > m.best && { best: Math.min(BEST_MOST, did), at: work.at }) };
  }
  return out;
}

// ---- Traits ----

/** 0 until she has a trait to pick, 1 once she has, and 2 once it has grown. */
export const traitStage = (m: Memory | undefined) => (!m || m.nights < TRAIT_AFTER ? 0 : m.nights < GROWN_AFTER ? 1 : 2);
/** Gives her one of those she is offered, in place of any she has. Asking for what cannot be done changes nothing. */
export function giveTrait(memory: Memories, kind: FlockId, trait: TraitId): Memories {
  const m = memory[kind];
  return m && traitStage(m) && OFFERS[kind].includes(trait) ? { ...memory, [kind]: { ...m, trait } } : memory;
}
/** The traits the flock goes into a night with. */
export function traitsOf(memory: Memories): Traits {
  const out: Traits = {};
  for (const k of FLOCK_ORDER) {
    const m = memory[k];
    if (m?.trait) out[k] = { id: m.trait, grown: traitStage(m) === 2 };
  }
  return out;
}

// ---- In words ----

/** The first three figures are as many as anyone wants to read, and as many as a code has. */
const roughly = (n: number) => {
  const by = 10 ** Math.max(0, String(Math.floor(n)).length - 3);
  return Math.floor(n / by) * by;
};
const count = (n: number) => roughly(n).toLocaleString("en-GB");

function placeName(at: number): string {
  const level = [...ROAD, ...SPECIALS, ...CALENDAR, ...Object.values(SETS).flat()].find((l) => l.id === at);
  if (level) return level.special || level.set ? level.name : `night ${at}`;
  if (at > YEAR_TWO && wasNight(at) !== at) return `night ${wasNight(at)} of the second year`;
  switch (at) {
    case ENDLESS.id: return "the endless night";
    case DAILY_ID: return "a daily yard";
    case DRAFT_ID: return DRAFT_NAME;
    case WINDING_ID: return WINDING_NAME;
    case RUSH_ID: return "a boss rush";
    case WEEK_ID: return "a busy week";
    case SHOWDOWN_ID: return "Slink's own night";
    case OWN: return "a yard from the editor";
    default: return "a puzzle";
  }
}

/** Her record, for her own sheet: a line on the nights, and one on what she did in them if there is anything to say. */
export function memoryWords(kind: FlockId, m: Memory | undefined): string[] {
  const her = his(kind) ? "his" : "her", him = his(kind) ? "him" : "her";
  if (!m?.nights) return [`No nights held with ${him} yet.`];
  const [, one, more, of] = WORK[kind];
  const out = [`${m.nights.toLocaleString("en-GB")} ${m.nights === 1 ? "night" : "nights"} held with ${him}.`];
  if (m.did) {
    const best = m.best && m.best < m.did ? ` in all, ${count(m.best)} of ${of} on ${her} best night` : "";
    const where = m.at === undefined ? "" : m.best < m.did ? `, ${placeName(m.at)}` : ` on ${placeName(m.at)}`;
    out.push(`${count(m.did)} ${m.did === 1 ? one : more}${best}${where}.`);
  }
  return out;
}

// ---- Keeping it ----

const NIGHTS_MOST = 999;
const DID_MOST = 9_990_000;
const BEST_MOST = 999_000;

const whole = (n: unknown, most: number) => (Number.isFinite(n) ? Math.max(0, Math.min(most, Math.floor(n as number))) : 0);

/** Makes sense of one chicken's: a best is no more than all there is, and a trait is one she is offered and has earned. With no nights there is nothing to remember. */
function readOne(kind: FlockId, x: unknown): Memory | undefined {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Memory>;
  const nights = whole(o.nights, NIGHTS_MOST);
  if (!nights) return undefined;
  const did = whole(o.did, DID_MOST);
  const best = Math.min(did, whole(o.best, BEST_MOST));
  const m: Memory = { nights, did, best };
  if (best && PLACES.includes(o.at!)) m.at = o.at;
  if (traitStage(m) && OFFERS[kind].includes(o.trait!)) m.trait = o.trait;
  return m;
}

/** Makes what the flock remembers out of whatever was kept, or out of what `packMemory` made. */
export function readMemory(from: unknown): Memories {
  const out: Memories = {};
  const raw = typeof from === "string" ? unpack(from) : from;
  if (!raw || typeof raw !== "object") return out;
  for (const k of FLOCK_ORDER) {
    const m = readOne(k, (raw as Record<string, unknown>)[k]);
    if (m) out[k] = m;
  }
  return out;
}

// For a code each chicken is one number, eight letters long, in the order they join. Its parts are these, each with how
// many values it has room for. The two amounts go as their first three figures and how many noughts come after.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LONG = 8;
const ROOM = { trait: 4, at: 256, bestNoughts: 4, best: 1000, didNoughts: 5, did: 1000, nights: 1000 };
/** There was room for fewer places once, in a word a letter shorter. Codes made then are still about, and what tells one is that this mark is not in front. */
const ROOMY = ".";
const LONG_ONCE = 7;
const ROOM_ONCE: typeof ROOM = { ...ROOM, at: 48 };
type Part = keyof typeof ROOM;
const PARTS = Object.keys(ROOM) as Part[];
const noughts = (n: number) => Math.max(0, String(n).length - 3);

/** All of it as a word, or an empty one if there is nothing to remember. */
export function packMemory(memory: Memories): string {
  const words = FLOCK_ORDER.map((k) => {
    const m = memory[k];
    if (!m) return "A".repeat(LONG);
    const parts: Record<Part, number> = {
      trait: m.trait ? OFFERS[k].indexOf(m.trait) + 1 : 0, at: m.at === undefined ? 0 : PLACES.indexOf(m.at) + 1, nights: m.nights,
      best: Math.floor(m.best / 10 ** noughts(m.best)), bestNoughts: noughts(m.best), did: Math.floor(m.did / 10 ** noughts(m.did)), didNoughts: noughts(m.did),
    };
    let n = 0;
    for (const p of [...PARTS].reverse()) n = n * ROOM[p] + parts[p];
    let word = "";
    for (let i = 0; i < LONG; i++, n = Math.floor(n / 64)) word += LETTERS[n % 64];
    return word;
  });
  const all = words.join("").replace(/A+$/, "");
  return all && ROOMY + all;
}

function unpack(word: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const now = word.startsWith(ROOMY);
  const [text, long, room] = now ? [word.slice(1), LONG, ROOM] : [word, LONG_ONCE, ROOM_ONCE];
  FLOCK_ORDER.forEach((k, i) => {
    let n = 0;
    for (const c of [...text.slice(i * long, (i + 1) * long)].reverse()) n = n * 64 + Math.max(0, LETTERS.indexOf(c));
    const parts = {} as Record<Part, number>;
    for (const p of PARTS) {
      parts[p] = n % room[p];
      n = Math.floor(n / room[p]);
    }
    out[k] = { nights: parts.nights, did: parts.did * 10 ** parts.didNoughts, best: parts.best * 10 ** parts.bestNoughts, at: PLACES[parts.at - 1], trait: OFFERS[k][parts.trait - 1] };
  });
  return out;
}
