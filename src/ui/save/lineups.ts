import { FLOCK, FLOCK_ORDER, LOADOUT, nightLabel, pickLoadout, type FlockId, type Level } from "../../game";

// Line-ups: hands of cards the player has kept, each under a name, and the hand each night was last held with, which is
// remembered by itself. Only chickens are in them. The tools stay with the Extras, where they are remembered already:
// they are not to be had on every night, and most who want the same six want them for a night the tools do not suit.

/** A hand of cards under a name. */
export interface Lineup {
  name: string;
  cards: FlockId[];
}
/** The last hand each night was held with, by the night's number. */
export type HeldWith = Record<number, FlockId[]>;

/** The most that are kept, and the longest name there is room for. */
export const LINEUPS_MOST = 4;
export const LINEUP_NAME = 20;

// ---- Reading and writing ----

// For a code each chicken is one letter, by her place in the order they join.
const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const wordOf = (cards: readonly FlockId[]) => cards.map((k) => LETTERS[FLOCK_ORDER.indexOf(k)]).join("");

/** A hand out of whatever was kept, or out of its word in a code: known birds, once each, and no more than there is ever room for. */
function readCards(from: unknown): FlockId[] {
  const has = typeof from === "string" ? (k: FlockId) => from.includes(LETTERS[FLOCK_ORDER.indexOf(k)]) : Array.isArray(from) ? (k: FlockId) => from.includes(k) : () => false;
  return FLOCK_ORDER.filter(has).slice(0, LOADOUT + 1);
}

/** A name with no odd spaces in it, and no longer than there is room for. */
export const tidyName = (name: unknown): string => (typeof name === "string" ? [...name.replace(/\s+/g, " ").trim()].slice(0, LINEUP_NAME).join("").trim() : "");

/** The kept hands. One with nobody left in it is dropped, and one whose name has been lost goes by its number. */
export function readLineups(from: unknown): Lineup[] {
  if (!Array.isArray(from)) return [];
  const out: Lineup[] = [];
  for (const x of from as unknown[]) {
    if (out.length === LINEUPS_MOST) break;
    const [name, was] = Array.isArray(x) ? x : x && typeof x === "object" ? [(x as Lineup).name, (x as Lineup).cards] : [];
    const cards = readCards(was);
    if (cards.length) out.push({ name: tidyName(name) || `Line-up ${out.length + 1}`, cards });
  }
  return out;
}

/** And the hands nights were held with, for the nights that have one. */
export function readHeldWith(from: unknown, nights: readonly Level[]): HeldWith {
  const out: HeldWith = {};
  if (!from || typeof from !== "object") return out;
  for (const { id } of nights) {
    const cards = readCards((from as Record<number, unknown>)[id]);
    if (cards.length) out[id] = cards;
  }
  return out;
}

/** The same two for a code, where a hand is a word. */
export const packLineups = (all: readonly Lineup[]) => all.map(({ name, cards }) => [name, wordOf(cards)]);
export const packHeldWith = (held: HeldWith) => Object.fromEntries(Object.entries(held).map(([id, cards]) => [id, wordOf(cards)]));

// ---- Taking one ----

export const sameCards = (a: readonly FlockId[], b: readonly FlockId[]) => a.length === b.length && a.every((k) => b.includes(k));

/** A hand as it would go into a night: who is taken, and what had to be done to it. */
export interface Fitted {
  cards: FlockId[];
  /** Those who cannot come, and whoever goes in their place. */
  out: FlockId[];
  instead: FlockId[];
  /** Those there is no room for. */
  over: FlockId[];
  /** Places left that somebody could have. */
  room: number;
}

/**
 * Makes a hand fit a night. A place whose chicken cannot come goes to whoever would be sensible there, so that nobody
 * sets off one short without having meant to. A hand that was small to begin with is left so, since that may well be the point of it.
 */
export function fitLineup(cards: readonly FlockId[], { level, flock, most }: { level: Level; flock: readonly FlockId[]; most: number }): Fitted {
  const can = cards.filter((k) => flock.includes(k));
  const taken = can.slice(0, most);
  const want = Math.min(cards.length, most, flock.length);
  const instead: FlockId[] = [];
  for (const k of [...pickLoadout(flock, level, [], flock.length), ...flock]) if (taken.length + instead.length < want && !taken.includes(k) && !instead.includes(k)) instead.push(k);
  const all = [...taken, ...instead];
  return {
    cards: FLOCK_ORDER.filter((k) => all.includes(k)), out: cards.filter((k) => !flock.includes(k)), instead, over: can.slice(most), room: Math.min(most, flock.length) - all.length,
  };
}

const names = (birds: readonly FlockId[]) => birds.map((k) => FLOCK[k].name).join(", ").replace(/, ([^,]*)$/, " and $1");
const many = (birds: readonly FlockId[], one: string, more: string) => (birds.length === 1 ? one : more);

const NUMBERS = ["none", "one", "two", "three", "four", "five", "six", "seven"];

/** What the player should know before taking it, or "" if it goes just as it was kept. */
export function fitWords({ out, instead, over, room }: Fitted, barred: readonly FlockId[] = []): string {
  const said: string[] = [];
  const home = out.filter((k) => barred.includes(k)), unmet = out.filter((k) => !barred.includes(k));
  if (home.length) said.push(`${names(home)} ${many(home, "is", "are")} staying in tonight.`);
  if (unmet.length) said.push(`${names(unmet)} ${many(unmet, "has", "have")} not joined yet.`);
  if (instead.length) said.push(`${names(instead)} ${many(instead, "goes", "go")} instead.`);
  if (over.length) said.push(`No room for ${names(over)}.`);
  if (room > 0) said.push(`Room for ${NUMBERS[room]} more.`);
  return said.join(" ");
}

// ---- What to call one ----

/** Cut to length at a space, if there is one to be had. */
function short(name: string): string {
  if (name.length <= LINEUP_NAME) return name;
  const cut = name.slice(0, LINEUP_NAME + 1).replace(/\s+\S*$/, "");
  return tidyName(cut);
}

/** Names to offer for a hand, so that nobody has to type one: the night it was picked for, the two in it that cost the most, and a few that suit anybody. */
export function nameIdeas(cards: readonly FlockId[], level: Level | undefined, taken: readonly string[]): string[] {
  const [a, b] = [...cards].sort((x, y) => FLOCK[y].cost - FLOCK[x].cost).map((k) => FLOCK[k].name);
  const all = [...(level ? [short(nightLabel(level))] : []), b ? short(`${a} and ${b}`) : `Just ${a}`, "Favourites", "For bosses", "For a dare"];
  return [...new Set(all)].filter((n) => !taken.includes(n));
}

// ---- Changing them ----

/** Keeps a hand, under the first name that is not in use. With as many as there may be, or none in it, nothing changes. */
export function keepLineup(all: readonly Lineup[], cards: readonly FlockId[], level?: Level): Lineup[] {
  if (all.length >= LINEUPS_MOST || !cards.length) return [...all];
  return [...all, { name: nameIdeas(cards, level, all.map((l) => l.name))[0], cards: [...cards] }];
}
/** Puts other cards in one, or another name on it. A name with nothing in it is no name, and the old one stays. */
export const changeLineup = (all: readonly Lineup[], i: number, to: Partial<Lineup>): Lineup[] =>
  all.map((l, n) => (n === i ? { name: tidyName(to.name) || l.name, cards: to.cards?.length ? [...to.cards] : l.cards } : l));
export const dropLineup = (all: readonly Lineup[], i: number): Lineup[] => all.filter((_, n) => n !== i);
