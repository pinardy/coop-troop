import {
  ENDLESS, WINDING_ID, TRICKS, TRICK_ORDER, readTrick, MARK_ORDER, BASKET_ID, DAILY_ID, DEN_ID, DEN_YARDS, DRAFT_ID, DRAFT_YARDS, EGG_YARDS,
  FLOCK_ORDER, LEVELS, LOADOUT, LONG_ID, RAIDER_ORDER, ROUNDS, ROWS, RUSH_ID, RUSH, SHOWDOWN, SHOWDOWN_ID, SHOWDOWN_AFTER, SPECIALS, STAND_YARDS, UPGRADE_COST, ROAD,
  WINTER, HARVEST, SPRING, DUO_NIGHTS, SUMMER, BOTH_COST, DIFFICULTIES, fitBoth, fitSecond, fitUpgrades, handicapMost, hatsWon, readWorn, nightOn, todayKey, farmCost, nextStep, readFarm,
  CALENDAR, isCalendar, SETS, SET_ORDER, setOf, SECOND_YEAR, HERS_ID, WEEK_ID, WEEK_NIGHTS, wasNight,
  readTools, readPocket, POCKETS, POCKET_MOST, POCKET_ORDER, WAY_STEPS, readMemory, remember, giveTrait, traitStage, nestAfter, readNest, readRival, rivalLearns,
  hasHard, type TrickId, FRIENDS, FRIEND_ORDER, readFriend, type FriendId, type MarkId,
  type Deeds, type Difficulty, type SetId, type FlockId, type HatId, type Level, type RaiderId, type Worn, type Farm, type PerkId, type PocketId, type ToolId, type Memories,
  type TraitId, type Nest, type RivalRecord, type Week,
} from "../../game";
import type { Outcome } from "../battle/outcome";
import { readHeldWith, readLineups, type HeldWith, type Lineup } from "./lineups";
import { store, stored } from "./store";

// What is kept between visits: which nights have been held and how well, and the settings.

/** The nights that go by stars, and the yards that are puzzles. */
export const STARRED: readonly Level[] = [...ROAD, ...SPECIALS];
/** Nights held together before those that are made for two can be picked. */
export const DUO_AFTER = 5;
/** The nights two have held between them, of whatever sort. */
export const pairHeld = ({ together, pairMore }: Pick<Save, "together" | "pairMore">) => [together, pairMore].reduce((n, of) => n + Object.values(of).filter(Boolean).length, 0);
/** Whether they can. */
export const hasDuo = (save: Save) => pairHeld(save) >= DUO_AFTER;
export const PUZZLE_YARDS: readonly Level[] = [...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS];

/** The nights whose number is theirs alone and where the player picks the cards, so that it is worth remembering what each was held with. */
const DEALS_OWN: readonly Level[] = [...STARRED, ...STAND_YARDS, RUSH, SHOWDOWN, ...SECOND_YEAR, ...CALENDAR, ...Object.values(SETS).flat()].filter((l) => !l.lead && !l.given && !l.belt && !l.den);

export interface Save {
  /** Best stars for each night, by its number, and whether its challenge has been met. */
  stars: Record<number, number>;
  feats: Record<number, boolean>;
  /** Most waves turned back in the endless night. */
  endless: number;
  /** The daily yard: the last date played, the best score that day and whether it was held. */
  daily: { key: string; best: number; won: boolean } | null;
  /** Days in a row the daily yard has been held, and the last of them. */
  streak: number;
  streakKey: string;
  /** The longest there has been, since a day missed starts the count again. */
  streakBest: number;
  /** What each bird has on her head, where it has been chosen. Which hats there are to choose from is worked out from the rest. */
  hats: Worn;
  /** Birds whose upgrade has been bought, in the order they were. What is left to spend is worked out from the stars, so it can never drift. */
  upgrades: FlockId[];
  /** Those of them whose upgrade is the second of her two. From before there were two, nobody: what was bought then was the first. */
  second: FlockId[];
  /** And those of them who have been given the other one as well, in the order they were. */
  both: FlockId[];
  /** What each chicken remembers: the nights held with her, what she did in them, and the trait she has been given since. */
  memory: Memories;
  /** The egg in the nest, and the chicks that have come out of it. */
  nest: Nest;
  /** The cards last taken into a night: six, or seven with the farm's perch. */
  loadout: FlockId[];
  /** Hands of cards that have been kept, and the one each night was last held with. */
  lineups: Lineup[];
  heldWith: HeldWith;
  /** The tools last taken into one. */
  tools: ToolId[];
  /** The trick Fern was last asked to do, if any. */
  trick: TrickId | null;
  /** Who last came along to help. */
  friend: FriendId;
  /** What was last picked for the pocket. It is only there while there is one on the shelf. */
  pocket: PocketId | null;
  sfx: boolean;
  music: boolean;
  /** How loud each is, from 0 to 1, for when it is on. */
  sfxVol: number;
  musicVol: number;
  /** The yard shakes when something big goes off. */
  shake: boolean;
  /** The phone buzzes when a bale goes. */
  buzz: boolean;
  /** The words in the menus and on the sheets are larger. */
  large: boolean;
  /** Corn picks itself up. */
  auto: boolean;
  fast: boolean;
  /** The yard goes at half speed while there is something in hand to put down. */
  slow: boolean;
  /** Nights held on Hard, and on Easy. */
  hard: Record<number, boolean>;
  easy: Record<number, boolean>;
  /** Those of them that are still to be held on Normal. The star each has says only that it has been held. In a save from before there was Easy it is empty, since every star was won on Normal. */
  owed: Record<number, boolean>;
  /** The difficulty last played at, to offer again. */
  diff: Difficulty;
  /** The most points each night has been held for with handicaps on. */
  handicaps: Record<number, number>;
  /** Puzzle yards done, by number, and the longest runs of the two that do not end. */
  puzzles: number[];
  basket: number;
  /** The best run at all ten nights in one: how many were held, and the bales kept over them, which settles a tie. */
  long: { nights: number; bales: number };
  den: number;
  /** The best run with a scratch flock: its score, and how many of the six yards it held. */
  draft: { score: number; yards: number };
  /** The best run along the winding road: how many of its steps were passed, and the score it was done with, which settles a tie. */
  way: { steps: number; score: number };
  /** The boss rush: the best time in ticks, or 0 if it has never been won, and the most rounds seen off. */
  rush: { time: number; rounds: number };
  /** Best stars for each night held by two, and the name the other player sees. */
  together: Record<number, number>;
  /** The best two have done where there are no stars: waves of the endless night, and in the boss rush as it is for one. */
  pairBest: { waves: number; time: number; rounds: number };
  name: string;
  /** Raiders seen so far, for the almanac. */
  met: RaiderId[];
  /** Marks seen so far, on whoever had them. */
  marks: MarkId[];
  /** The tutorial has been played, or skipped. */
  taught: boolean;
  /** The barn, and what its corn has built. */
  barn: Barn;
  /** What has been built is used, on the nights it counts for. */
  farming: boolean;
  /** What Slink knows of the player, and how often he has been beaten. Null until there is anything to know. */
  rival: RivalRecord | null;
  /** How Slink's own night has been held: 1 for Easy, 2 for Normal and 4 for Hard, added up. */
  showdown: number;
  /** Best stars for each night of the second year, by the number it had in the first. */
  year2: Record<number, number>;
  /** Best stars for each night that comes round with the calendar. */
  dates: Record<number, number>;
  /** Best stars for each yard Slink's raid has got into with the player leading it. */
  led: Record<number, number>;
  /** And for each night of the other sets: the travelling coop, the gangs, and one of their own for each of the flock. */
  cart: Record<number, number>;
  gang: Record<number, number>;
  hers: Record<number, number>;
  /** Who has on the look they won on a night of their own. */
  looks: FlockId[];
  /** Best stars two have for the nights that keep them apart: those of the second year and those by the calendar, by the number of the night. */
  pairMore: Record<number, number>;
  /** The best busy week of two, as for one. */
  pairWeek: { nights: number; bales: number };
  /** The best busy week: how many of its nights were held, and the bales kept over them, which settles a tie. */
  week: { nights: number; bales: number };
}

/** All the corn that has ever gone into the barn, how much of it was there to begin with, and what has been built. What is left is worked out from the rest, so it can never drift. */
export interface Barn {
  corn: number;
  gift: number;
  farm: Farm;
  /** What has been bought for the pocket and is still on the shelf, and all the corn that has gone on that. Neither is there until something is. */
  shelf?: Shelf;
  spent?: number;
}
export type Shelf = Partial<Record<PocketId, number>>;

const KEY = "coop-troop/save";
/** The longest name there is room for. */
export const NAME_MOST = 14;

/** Whether the system has been asked for less movement. */
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A volume in tenths. Anything that is not one, or is silence, is full: off is kept apart, so that turning it back on is heard. */
const volume = (v: unknown) => (typeof v === "number" && v > 0 && v <= 1 ? Math.max(1, Math.round(v * 10)) / 10 : 1);

/** Makes a save out of whatever was stored, ignoring anything that is not the right shape. Saves from before there were challenges, loadouts or a daily yard load as they are, with those empty. */
export function readSave(from?: unknown): Save {
  let raw = from;
  if (raw === undefined) {
    try {
      raw = JSON.parse(stored(KEY) ?? "null");
    } catch {
      /* not a save at all, then */
    }
  }
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<Save>;
  const stars: Save["stars"] = {}, together: Save["together"] = {}, feats: Save["feats"] = {}, hard: Save["hard"] = {}, easy: Save["easy"] = {}, owed: Save["owed"] = {};
  const starsIn = (n: unknown) => (Number(n) >= 1 && Number(n) <= 3 ? Math.floor(Number(n)) : 0);
  for (const { id } of STARRED) {
    if (starsIn(o.stars?.[id])) stars[id] = starsIn(o.stars?.[id]);
    if (starsIn(o.together?.[id])) together[id] = starsIn(o.together?.[id]);
    if (stars[id] && o.feats?.[id] === true) feats[id] = true;
    if (stars[id] && o.hard?.[id] === true) hard[id] = true;
    if (stars[id] && o.easy?.[id] === true) easy[id] = true;
    // Held one way or another, and so worth the one star.
    if ((hard[id] || easy[id]) && o.owed?.[id] === true) {
      owed[id] = true;
      stars[id] = 1;
    }
  }
  for (const { id } of DUO_NIGHTS) if (starsIn(o.together?.[id])) together[id] = starsIn(o.together?.[id]);
  const handicaps = readBests(o.handicaps, stars);
  // Whoever has a time has seen them all off, and nobody else has.
  const readRush = (r?: Partial<Save["rush"]>) => (count(r?.time) ? { time: count(r?.time), rounds: ROUNDS.length } : { time: 0, rounds: Math.min(ROUNDS.length - 1, count(r?.rounds)) });
  const d = o.daily;
  const save: Save = {
    stars,
    feats,
    endless: count(o.endless),
    daily: typeof d?.key === "string" && Number.isFinite(d.best) ? { key: d.key, best: count(d.best), won: d.won === true } : null,
    streak: count(o.streak),
    streakKey: typeof o.streakKey === "string" ? o.streakKey : "",
    streakBest: Math.max(count(o.streak), count(o.streakBest)),
    hats: {},
    upgrades: Array.isArray(o.upgrades) ? (o.upgrades as FlockId[]).filter((k) => FLOCK_ORDER.includes(k)) : [],
    second: Array.isArray(o.second) ? (o.second as FlockId[]) : [],
    both: Array.isArray(o.both) ? (o.both as FlockId[]) : [],
    memory: readMemory(o.memory),
    nest: readNest(o.nest),
    loadout: Array.isArray(o.loadout) ? FLOCK_ORDER.filter((k) => (o.loadout as unknown[]).includes(k)).slice(0, LOADOUT + 1) : [],
    lineups: readLineups(o.lineups),
    heldWith: readHeldWith(o.heldWith, DEALS_OWN),
    tools: readTools(o.tools),
    trick: readTrick(o.trick),
    friend: readFriend(o.friend),
    pocket: readPocket(o.pocket),
    sfx: o.sfx !== false,
    music: o.music !== false,
    sfxVol: volume(o.sfxVol),
    musicVol: volume(o.musicVol),
    shake: typeof o.shake === "boolean" ? o.shake : !calm(),
    buzz: typeof o.buzz === "boolean" ? o.buzz : !calm(),
    large: o.large === true,
    auto: o.auto === true,
    fast: o.fast === true,
    slow: o.slow !== false,
    hard,
    easy,
    owed,
    diff: DIFFICULTIES.includes(o.diff as Difficulty) ? (o.diff as Difficulty) : "normal",
    handicaps,
    puzzles: Array.isArray(o.puzzles) ? PUZZLE_YARDS.map((l) => l.id).filter((id) => (o.puzzles as unknown[]).includes(id)) : [],
    basket: count(o.basket),
    long: { nights: Math.min(LEVELS.length, count(o.long?.nights)), bales: Math.min(LEVELS.length * ROWS, count(o.long?.bales)) },
    den: count(o.den),
    draft: { score: count(o.draft?.score), yards: Math.min(DRAFT_YARDS, count(o.draft?.yards)) },
    way: { steps: Math.min(WAY_STEPS, count(o.way?.steps)), score: count(o.way?.score) },
    rush: readRush(o.rush),
    together,
    pairBest: { waves: count(o.pairBest?.waves), ...readRush(o.pairBest) },
    name: typeof o.name === "string" ? o.name.slice(0, NAME_MOST) : "",
    met: Array.isArray(o.met) ? RAIDER_ORDER.filter((k) => (o.met as unknown[]).includes(k)) : [],
    marks: Array.isArray(o.marks) ? MARK_ORDER.filter((k) => (o.marks as unknown[]).includes(k)) : [],
    taught: o.taught === true,
    barn: readBarn(o.barn, stars),
    farming: o.farming !== false,
    rival: readRival(o.rival),
    showdown: Math.min(7, count(o.showdown)),
    year2: readStars(o.year2, ROWS_OF_STARS.year2),
    dates: readStars(o.dates, ROWS_OF_STARS.dates),
    led: readStars(o.led, ROWS_OF_STARS.led),
    cart: readStars(o.cart, ROWS_OF_STARS.cart),
    gang: readStars(o.gang, ROWS_OF_STARS.gang),
    hers: readStars(o.hers, ROWS_OF_STARS.hers),
    looks: [],
    pairMore: readStars(o.pairMore, ROWS_OF_STARS.pairMore),
    week: readWeekBest(o.week),
    pairWeek: readWeekBest(o.pairWeek),
  };
  // Any for a bird who has not joined, and the last ones bought if they come to more than has been earned, are dropped.
  const upgrades = fitUpgrades(save.upgrades, flockOf(save), earned(save));
  return { ...save, upgrades, second: fitSecond(save.second, upgrades), both: fitBoth(save.both, upgrades, earned(save)), hats: readWorn(o.hats, FLOCK_ORDER, hatsOf(save)), looks: readLooks(o.looks, save) };
}

/** Whose night in a set of their own has been held, and so who has a look to put on. */
export const looksWon = ({ hers }: Pick<Save, "hers">): FlockId[] => FLOCK_ORDER.filter((_, i) => hers[HERS_ID + i + 1] > 0);
/** Puts it on her, or takes it off. */
export const wearLook = (s: Save, k: FlockId, on: boolean): Save =>
  ({ ...s, looks: on ? looksWon(s).filter((o) => o === k || s.looks.includes(o)) : s.looks.filter((o) => o !== k) });
const readLooks = (from: unknown, save: Save) => (Array.isArray(from) ? looksWon(save).filter((k) => from.includes(k)) : []);

/** A whole number from nothing up, whatever was stored. */
const count = (n: unknown) => (Number.isFinite(n) ? Math.max(0, Math.floor(n as number)) : 0);
const readWeekBest = (from: { nights?: unknown; bales?: unknown } | null | undefined) =>
  ({ nights: Math.min(WEEK_NIGHTS, count(from?.nights)), bales: Math.min(WEEK_NIGHTS * ROWS, count(from?.bales)) });

/** What each of these has stars for, in the order they go into a code. Any more of them belong at the end, or the codes there are would be read wrong. */
const ROWS_OF_STARS = {
  year2: SECOND_YEAR.map((l) => wasNight(l.id)), dates: CALENDAR.map((l) => l.id), pairMore: [...SECOND_YEAR, ...CALENDAR].map((l) => l.id),
  ...(Object.fromEntries(SET_ORDER.map((k) => [k, SETS[k].map((l) => l.id)])) as Record<SetId, number[]>),
};

/** The stars of one of them as a figure for each, or nothing if there are none: a good deal shorter to send. */
export const packStars = (k: keyof typeof ROWS_OF_STARS) => (stars: Record<number, number>) => ROWS_OF_STARS[k].map((id) => stars[id] ?? 0).join("").replace(/0+$/, "");

/** Stars, from 1 to 3, for whichever of `ids` have any: by number, or as `packStars` leaves them. */
function readStars(from: unknown, ids: readonly number[]): Record<number, number> {
  const kept = (typeof from === "string" ? Object.fromEntries(ids.map((id, i) => [id, from[i]])) : from && typeof from === "object" ? from : {}) as Record<number, unknown>;
  return Object.fromEntries(ids.flatMap((id) => (Number(kept[id]) >= 1 && Number(kept[id]) <= 3 ? [[id, Math.floor(Number(kept[id]))]] : [])));
}

/** The handicap points kept for each night: whole, no more than the night can be worth, and only for a night that has been held. */
function readBests(from: unknown, stars: Save["stars"]): Save["handicaps"] {
  const out: Save["handicaps"] = {};
  if (!from || typeof from !== "object" || Array.isArray(from)) return out;
  for (const level of STARRED) {
    const n = Math.min(handicapMost(level), Math.floor(Number((from as Record<number, unknown>)[level.id])));
    if (stars[level.id] && n >= 1) out[level.id] = n;
  }
  return out;
}

/** Corn for each night held before there was a barn to put any in. */
export const BARN_GIFT = 20;
/** More than anyone could ever have put in, so that a number that is not one does no harm. */
const BARN_FULL = 1e6;

/** The barn. A save from before there was one has never been without it since, so it is only then that the nights already held bring something. */
function readBarn(from: unknown, stars: Save["stars"]): Barn {
  if (from === undefined) {
    const gift = BARN_GIFT * Object.keys(stars).length;
    return { corn: gift, gift, farm: {} };
  }
  const b = (from && typeof from === "object" ? from : {}) as Partial<Barn>;
  const whole = (n: unknown) => (Number.isFinite(n) ? Math.min(BARN_FULL, Math.max(0, Math.floor(n as number))) : 0);
  const corn = whole(b.corn);
  const farm = readFarm(b.farm, corn);
  // What has been built comes first, so nothing wrong here can take any of it away.
  const spent = Math.min(whole(b.spent), corn - farmCost(farm));
  const shelf = shelfOf((id) => Math.min(POCKET_MOST, whole((b.shelf as Shelf | null | undefined)?.[id])));
  return { corn, gift: Math.min(corn, whole(b.gift)), farm, ...(Object.keys(shelf).length > 0 && { shelf }), ...(spent > 0 && { spent }) };
}

/** A shelf with so many of each on it, and nothing said of those there are none of. */
const shelfOf = (many: (id: PocketId) => number): Shelf => Object.fromEntries(POCKET_ORDER.flatMap((id) => (many(id) > 0 ? [[id, many(id)]] : [])));

/** Every night's best with handicaps, added up, and the most that could come to. */
export const handicapTotal = (save: Save) => STARRED.reduce((n, l) => n + (save.handicaps[l.id] ?? 0), 0);
export const HANDICAP_MOST = STARRED.reduce((n, l) => n + handicapMost(l), 0);

/** Where there is no storage the game still plays. It just forgets. */
export const writeSave = (save: Save) => store(KEY, JSON.stringify(save));

/** The last night held, counting up from the first without a gap. */
export function held(save: Save): number {
  let n = 0;
  while (n < ROAD.length && save.stars[n + 1]) n++;
  return n;
}

/** The medals a night has: bronze for Easy, silver for Normal and gold for Hard. Each is for holding it at that difficulty and no other. */
export type Medals = Record<Difficulty, boolean>;
const bitOf = (d: Difficulty) => 1 << DIFFICULTIES.indexOf(d);
export const medalsOf = (save: Save, id: number): Medals => (id === SHOWDOWN_ID
  ? (Object.fromEntries(DIFFICULTIES.map((d) => [d, !!(save.showdown & bitOf(d))])) as Medals)
  : { easy: !!save.easy[id], normal: !!save.stars[id] && !save.owed[id], hard: !!save.hard[id] });

/** Whether a night of the second year can be played, which is once its own of the first has been held, on whatever difficulty. */
export const isSecondOpen = (save: Save, id: number) => id !== wasNight(id) && !!save.stars[wasNight(id)];
/** Whether there is anything of the second year to play yet. */
export const hasSecond = (save: Save) => SECOND_YEAR.some((l) => isSecondOpen(save, l.id));
/** The best stars for a night of the second year, and how many of them have been held. */
export const secondStars = (save: Save, id: number) => save.year2[wasNight(id)] ?? 0;
export const secondHeld = (save: Save) => SECOND_YEAR.filter((l) => secondStars(save, l.id)).length;

/** How many more times Slink has to be beaten before he wants to settle it. Once he does, that is not taken back. */
export const showdownIn = (save: Save) => (save.showdown ? 0 : Math.max(0, SHOWDOWN_AFTER - (save.rival?.beaten ?? 0)));
/** He wants to settle it, and it has not been. */
export const showdownWaits = (save: Save) => !save.showdown && !showdownIn(save);

/** Whether a night has ever been held with somebody. */
const hasPaired = (save: Save) => pairHeld(save) > 0 || save.pairWeek.nights > 0;

/** Someone who has yet to do anything at all, and someone who has still to hold a night: who the tutorial is offered to, and how strongly. */
export const isNew = (save: Save) => needsTeaching(save) && !save.met.length;
export const needsTeaching = (save: Save) => !save.taught && !Object.keys(save.stars).length && !hasPaired(save);

/** The first night not held yet, which is the one the title offers. Any night may be played, whatever has been held. */
export const reach = (save: Save) => Math.min(ROAD.length, held(save) + 1);
/** All ten have been held, and nothing yet of the winter that comes after them. */
export const winterWaits = (save: Save) => LEVELS.every((l) => save.stars[l.id]) && !WINTER.some((l) => save.stars[l.id]);
/** The same of the harvest, once the winter has been held as well. */
export const harvestWaits = (save: Save) => [...LEVELS, ...WINTER].every((l) => save.stars[l.id]) && !HARVEST.some((l) => save.stars[l.id]);

/** And of the spring, once all twenty have. */
export const springWaits = (save: Save) => [...LEVELS, ...WINTER, ...HARVEST].every((l) => save.stars[l.id]) && !SPRING.some((l) => save.stars[l.id]);

/** And of the summer, once the spring has been held as well. */
export const summerWaits = (save: Save) => [...LEVELS, ...WINTER, ...HARVEST, ...SPRING].every((l) => save.stars[l.id]) && !SUMMER.some((l) => save.stars[l.id]);

/** The night that is on by the calendar, if it has not been held yet, for somebody who has held one of the others. */
export const dateWaits = (save: Save, today: string) => {
  const on = nightOn(today)?.level;
  return !!on && !save.dates[on.id] && Object.keys(save.stars).length > 0;
};

/** The furthest night held. Nights can be held in any order, so there may be some before it that have not been. */
export const furthest = (save: Save) => ROAD.reduce((n, l) => (save.stars[l.id] ? l.id : n), 0);

/** Tools can be taken into a night once this one, or any after it, has been held. */
const TOOLS_AFTER = 3;
export const hasTools = (save: Save) => furthest(save) >= TOOLS_AFTER;
/** Whether holding a night is what opens them. */
export const opensTools = (save: Save, id: number) => !hasTools(save) && id >= TOOLS_AFTER && id <= LEVELS.length;

/** What Fern has learnt so far, which goes by the furthest night held, and what holding a night would teach her. */
export const tricksOf = (save: Save): TrickId[] => TRICK_ORDER.filter((k) => furthest(save) >= TRICKS[k].after);
export const teaches = (save: Save, id: number): TrickId
  | null => (id > ROAD.length ? null : [...TRICK_ORDER].reverse().find((k) => id >= TRICKS[k].after && furthest(save) < TRICKS[k].after) ?? null);

/** Who there is to come along and help, which goes by the furthest night held too, and who holding a night would bring. */
export const friendsOf = (save: Save): FriendId[] => FRIEND_ORDER.filter((k) => furthest(save) >= FRIENDS[k].after);
export const befriends = (save: Save, id: number): FriendId
  | null => (id > ROAD.length ? null : [...FRIEND_ORDER].reverse().find((k) => id >= FRIENDS[k].after && furthest(save) < FRIENDS[k].after) ?? null);

/** Goldie and Henrietta, and whoever the first `n` nights bring. */
const joinedBy = (n: number): FlockId[] => ["goldie", "henrietta", ...ROAD.flatMap((l) => (l.id <= n && l.unlock ? [l.unlock] : []))];

/**
 * Who has joined so far: Goldie and Henrietta, whoever the nights up to the furthest one held bring, and whoever a night
 * off the main road has brought. Holding a night that was skipped ahead to brings along those the nights before it would have.
 */
export function flockOf(save: Save): FlockId[] {
  const out = joinedBy(furthest(save));
  for (const level of SPECIALS) if (save.stars[level.id] && level.unlock) out.push(level.unlock);
  return FLOCK_ORDER.filter((k) => out.includes(k));
}

/** Where a yard comes on the main road: the last of the numbered nights that it was made to come after. */
function placeOf(level: Level): number {
  // One long night was made for a flock that has held all ten.
  if (level.leg) return LEVELS.length;
  // A week needs enough of them that some can sleep.
  if (level.week) return LEVELS.length;
  // And so was the boss rush, since that is who it takes to stop them.
  if (level.rush || level.showdown) return LEVELS.length;
  // The second year was made for the flock at the end of the first. Come to early, it is played with those of the ten nights at least.
  if (level.second) return Math.max(LEVELS.length, level.second.was);
  if (level.special) return level.after ?? 0;
  if (level.id === 0) return ENDLESS_AFTER;
  if (level.id === DAILY_ID) return DAILY_AFTER;
  if (STAND_YARDS.some((l) => l.id === level.id)) return STAND_AFTER;
  return ROAD.some((l) => l.id === level.id) ? level.id - 1 : 0;
}

/**
 * Who can be taken into a yard. Every yard is open from the start, so one may be come to early. The flock is then made up, for
 * that yard only, with whoever would have joined had the nights before it been held in order. No yard is played with fewer
 * birds than it was made for.
 */
export function flockFor(save: Save, level: Level): FlockId[] {
  const out = [...flockOf(save), ...joinedBy(placeOf(level))];
  return FLOCK_ORDER.filter((k) => out.includes(k));
}

/** What there has ever been to spend on the flock: 1 for each star, for each challenge met and for each night held on Hard. */
export const earned = (save: Save) => STARRED.reduce((n, l) => n + (save.stars[l.id] ?? 0) + (save.feats[l.id] ? 1 : 0) + (save.hard[l.id] ? 1 : 0), 0);
export const toSpend = (save: Save) => earned(save) - UPGRADE_COST * save.upgrades.length - BOTH_COST * save.both.length;

/** The hats won so far. */
export const hatsOf = (save: Save): HatId[] => hatsWon(deeds(save));

/** What has been done, as the hats count it. */
export function deeds(save: Save): Deeds {
  const sum = (yards: readonly Level[], of: (id: number) => number) => yards.reduce((n, l) => n + of(l.id), 0);
  const stars = (id: number) => save.stars[id] ?? 0;
  const feats = (id: number) => Number(!!save.feats[id]);
  const hard = (id: number) => Number(!!save.hard[id]);
  const done = (id: number) => Number(save.puzzles.includes(id));
  return {
    stars: sum(STARRED, stars), feats: sum(STARRED, feats), hard: sum(STARRED, hard),
    roadStars: sum(LEVELS, stars), roadFeats: sum(LEVELS, feats), roadHard: sum(LEVELS, hard), nights: LEVELS.length,
    eggs: sum(EGG_YARDS, done), eggYards: EGG_YARDS.length, den: sum(DEN_YARDS, done), denYards: DEN_YARDS.length,
    waves: save.endless, days: save.streakBest, together: Object.values(save.together).filter(Boolean).length || Number(hasPaired(save)), second: secondHeld(save), nightsAgain: SECOND_YEAR.length,
    dates: Object.keys(save.dates).length,
  };
}

export const canUpgrade = (save: Save, k: FlockId) => toSpend(save) >= UPGRADE_COST && flockOf(save).includes(k) && !save.upgrades.includes(k);
/** Whether a bird who has one of her two could be given the other as well. */
export const canBoth = (save: Save, k: FlockId) => toSpend(save) >= BOTH_COST && save.upgrades.includes(k) && !save.both.includes(k);
/** Whether there is anything on the flock's page that could be bought now. */
export const canUpgradeAny = (save: Save) => FLOCK_ORDER.some((k) => canUpgrade(save, k) || canBoth(save, k));

/**
 * Gives a bird one of her two upgrades, or takes it back for all it cost. One who has the other hands that back for this one,
 * which comes to the same price, so it can be done with nothing to spend. Asking for what cannot be done changes nothing.
 */
export function buyUpgrade(save: Save, k: FlockId, second = false): Save {
  const others = save.second.filter((x) => x !== k);
  if (save.both.includes(k)) return save;
  if (save.upgrades.includes(k)) return save.second.includes(k) === second ? save : { ...save, second: second ? [...others, k] : others };
  return canUpgrade(save, k) ? { ...save, upgrades: [...save.upgrades, k], second: second ? [...others, k] : others } : save;
}
/** The third step: gives a bird the other of her two as well as the one she has. */
export const buyBoth = (save: Save, k: FlockId): Save => (canBoth(save, k) ? { ...save, both: [...save.both, k] } : save);

/** Takes back all a bird has, for all it cost. Told which of the two, from one who has both, it takes that one back and leaves her with the other. */
export function returnUpgrade(save: Save, k: FlockId, which?: boolean): Save {
  if (!save.upgrades.includes(k)) return save;
  const second = save.second.filter((x) => x !== k);
  const both = save.both.filter((x) => x !== k);
  if (which !== undefined && save.both.includes(k)) return { ...save, second: which ? second : [...second, k], both };
  return { ...save, upgrades: save.upgrades.filter((x) => x !== k), second, both };
}

/** Whoever in the flock has been through enough for a trait, and has yet to be given one. */
export const traitsWaiting = (save: Save): FlockId[] => flockOf(save).filter((k) => traitStage(save.memory[k]) > 0 && !save.memory[k]!.trait);
/** Gives a chicken a trait, in place of the one she has if she has one. It costs nothing, however often. */
export const pickTrait = (save: Save, k: FlockId, id: TraitId): Save => ({ ...save, memory: giveTrait(save.memory, k, id) });

// ---- The farm ----

/** Corn in the barn that has not been built with. */
export const inBarn = ({ barn }: Save) => barn.corn - farmCost(barn.farm) - (barn.spent ?? 0);
/** One of the nights that go by stars, or of those that come round with the calendar, whose stars are kept apart. */
const isStarred = ({ id, second, set }: Level) => !!second || !!set || STARRED.some((l) => l.id === id) || isCalendar(id);
/** Whether corn left over in a yard goes into the barn. */
export const fillsBarn = (level: Level) => isStarred(level) || level.id === 0 || !!level.daily;
/** The farm a yard may be played with: whether it counts for much there goes by how it is played too, which is for `farmed` to say. */
export const farmFor = (save: Save, level: Level): Farm | undefined => (save.farming && (isStarred(level) || level.id === 0) ? save.barn.farm : undefined);

export const canBuild = (save: Save, id: PerkId) => inBarn(save) >= (nextStep(save.barn.farm, id)?.cost ?? Infinity);
/** Builds the next step of a perk. Asking for what cannot be done changes nothing. */
export const build = (save: Save, id: PerkId): Save => (canBuild(save, id) ? withPerk(save, id, (save.barn.farm[id] ?? 0) + 1) : save);
/** Takes the last step of a perk back, for all it cost. */
export const unbuild = (save: Save, id: PerkId): Save => (save.barn.farm[id] ? withPerk(save, id, save.barn.farm[id]! - 1) : save);
function withPerk(save: Save, id: PerkId, n: number): Save {
  const { [id]: _, ...rest } = save.barn.farm;
  return { ...save, barn: { ...save.barn, farm: n ? { ...rest, [id]: n } : rest } };
}

/** How many of something there are on the shelf. */
export const onShelf = ({ barn }: Save, id: PocketId) => barn.shelf?.[id] ?? 0;
export const canStock = (save: Save, id: PocketId) => onShelf(save, id) < POCKET_MOST && inBarn(save) >= POCKETS[id].cost;
/** `n` more of something on the shelf, or fewer, for so much corn. */
function restock(save: Save, id: PocketId, n: number, corn: number): Save {
  const { shelf: _, spent: was = 0, ...barn } = save.barn;
  const shelf = shelfOf((k) => onShelf(save, k) + (k === id ? n : 0));
  const spent = Math.max(0, was + corn);
  return { ...save, barn: { ...barn, ...(Object.keys(shelf).length > 0 && { shelf }), ...(spent > 0 && { spent }) } };
}
/** Buys one for the pocket, takes one back for all it cost, and uses one, which is gone. Asking for what cannot be done changes nothing. */
export const stock = (save: Save, id: PocketId): Save => (canStock(save, id) ? restock(save, id, 1, POCKETS[id].cost) : save);
export const unstock = (save: Save, id: PocketId): Save => (onShelf(save, id) ? restock(save, id, -1, -POCKETS[id].cost) : save);
export const useUp = (save: Save, id: PocketId): Save => (onShelf(save, id) ? restock(save, id, -1, 0) : save);
/** Whether there is a choice to be made about the pocket: something is on the shelf, or there is the corn for it. */
export const hasPockets = (save: Save) => POCKET_ORDER.some((id) => onShelf(save, id) || canStock(save, id));

/** What a yard is told of the farm. */
export interface FarmHere {
  /** What it may be played with. */
  farm?: Farm;
  /** Something has been built, and whether it has been switched off. */
  built: boolean;
  off: boolean;
  /** Corn left over goes into the barn, and what is in it now. */
  fills: boolean;
  corn: number;
}
export const farmHere = (save: Save, level: Level): FarmHere => ({
  farm: farmFor(save, level), built: Object.keys(save.barn.farm).length > 0, off: !save.farming, fills: fillsBarn(level), corn: inBarn(save),
});

/**
 * Everything is open from the start. These are where the yards off the main road were made to come on it, which is who they
 * were made to be played with: the night that does not end after the fifth night, and the daily yard and the last stands after the third.
 */
const ENDLESS_AFTER = 5;
const DAILY_AFTER = 3;
const STAND_AFTER = 3;

/** The day before a date key, as a key. */
export function dayBefore(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return todayKey(new Date(y, m - 1, d - 1));
}

/** The streak as it stands today: it lapses if yesterday was missed. */
export const streakOn = (save: Save, today: string) => (save.streakKey === today || save.streakKey === dayBefore(today) ? save.streak : 0);

/** The best there has been in a yard with no end or no stars to it: today's score, how far a run has got, or in a boss rush the time to beat. */
export const bestAt = (save: Save, level: Level): number => {
  const { id, daily } = level, set = setOf(level);
  return set ? save[set][id] ?? 0 : daily ? (save.daily?.key === daily ? save.daily.best : 0) : (BESTS[id]?.best ?? BESTS[ENDLESS.id].best!)(save);
};

// ---- What a yard leaves behind ----

const metIn = (save: Save, o: Outcome) => ({ met: [...new Set([...save.met, ...o.met])], marks: [...new Set([...save.marks, ...(o.marks ?? [])])] });

/** What the flock has to show for it, and what it did for the nest. */
const remembered = ({ memory, nest }: Save, { work }: Outcome) => ({ memory: remember(memory, work), nest: nestAfter(nest, work, memory) });

/** Whichever yard it was, and however it went: who was met, and the cards that were taken. */
export const afterAny = (save: Save, o: Outcome): Save => ({ ...save, ...metIn(save, o), ...remembered(save, o), loadout: o.loadout.length ? o.loadout : save.loadout });

/** What two have done at all there is besides, which none of it adds to: a night of the second year, one by the calendar, or a night of a busy week, with the week as it came into that. */
function afterPairMore(save: Save, id: number, o: Outcome, week?: Week): Save {
  if (!o.won) return save;
  if (!week) return { ...save, pairMore: { ...save.pairMore, [id]: Math.max(save.pairMore[id] ?? 0, o.stars) } };
  const nights = week.held + 1, bales = week.bales + o.bales;
  return weekBeats(nights, bales, save.pairWeek) ? { ...save, pairWeek: { nights, bales } } : save;
}

/** A night played by two, held or not. */
export function afterPair(before: Save, id: number, o: Outcome, week?: Week): Save {
  const save = { ...before, ...metIn(before, o), ...remembered(before, o) };
  const best = save.pairBest;
  if (id === 0) return { ...save, pairBest: { ...best, waves: Math.max(best.waves, o.waves) } };
  if (id === RUSH_ID) return { ...save, pairBest: { ...best, ...afterRush(best, o) } };
  if (week || ROWS_OF_STARS.pairMore.includes(id)) return afterPairMore(save, id, o, week);
  return o.won ? { ...save, together: { ...save.together, [id]: Math.max(save.together[id] ?? 0, o.stars) } } : save;
}

/** A night held with handicaps on: the points, if they are the most there have been for it. The night's stars are seen to as ever. */
const afterHandicaps = (save: Save, id: number, o: Outcome): Save =>
  o.won && o.handicaps && o.handicaps > (save.handicaps[id] ?? 0) && STARRED.some((l) => l.id === id) ? { ...save, handicaps: { ...save.handicaps, [id]: o.handicaps } } : save;

/** A night held with cards the player picked: which they were, to be offered the next time. While everybody there is comes along there is nothing in it. */
const afterHeld = (save: Save, level: Level, o: Outcome): Save =>
  o.won && o.loadout.length && DEALS_OWN.some((l) => l.id === level.id) && flockFor(save, level).length > LOADOUT
    ? { ...save, heldWith: { ...save.heldWith, [level.id]: o.loadout } } : save;

const diffOf = (o: Outcome): Difficulty => (o.hard ? "hard" : o.easy ? "easy" : "normal");

/** A night held on Easy or on Hard: its medal, and a star if it has none, since it has been held. The other stars go by bales, on Normal. */
function afterOther(save: Save, id: number, which: "easy" | "hard"): Save {
  const out = { ...save, [which]: { ...save[which], [id]: true } };
  return save.stars[id] ? out : { ...out, stars: { ...save.stars, [id]: 1 }, owed: { ...save.owed, [id]: true } };
}

const afterBarn = (save: Save, level: Level, o: Outcome): Save =>
  o.barn && fillsBarn(level) ? { ...save, barn: { ...save.barn, corn: save.barn.corn + o.barn } } : save;

/**
 * The yards with a place of their own in the save, where the stars and the medals of the rest do not go: the best there
 * has been, for those that show it, and what one more go changes. `now` is how many yards of a run have been held with
 * this one, and `bales` how many it has kept.
 */
const BESTS: Readonly<Record<number, { best?(save: Save): number; after(save: Save, level: Level, o: Outcome, now: number, bales: number): Partial<Save> }>> = {
  [ENDLESS.id]: { best: (s) => s.endless, after: ({ endless }, _, o) => ({ endless: Math.max(endless, o.waves) }) },
  [BASKET_ID]: { best: (s) => s.basket, after: ({ basket }, _, __, now) => ({ basket: Math.max(basket, now) }) },
  [DEN_ID]: { best: (s) => s.den, after: ({ den }, _, __, now) => ({ den: Math.max(den, now) }) },
  [LONG_ID]: {
    best: (s) => s.long.nights,
    after: ({ long }, _, o, now, bales) => (o.won && (now > long.nights || (now === long.nights && bales > long.bales)) ? { long: { nights: now, bales } } : {}),
  },
  [DRAFT_ID]: {
    best: (s) => s.draft.score,
    // It scores for the yard it is lost in too.
    after(save, level, o, now) {
      const score = level.draft!.score + o.score;
      return score > save.draft.score ? { draft: { score, yards: now } } : {};
    },
  },
  [WINDING_ID]: {
    // And so does this, by how far along it that was.
    after(save, level, o) {
      const steps = level.way!.path.length - (o.won ? 0 : 1), score = level.way!.score + o.score;
      return wayBeats(steps, score, save.way) ? { way: { steps, score } } : {};
    },
  },
  [WEEK_ID]: {
    best: (s) => s.week.nights,
    after({ week }, level, o, now) {
      const bales = level.week!.bales + o.bales;
      return o.won && weekBeats(now, bales, week) ? { week: { nights: now, bales } } : {};
    },
  },
  [RUSH_ID]: { best: (s) => s.rush.time, after: ({ rush }, _, o) => ({ rush: afterRush(rush, o) }) },
  [SHOWDOWN_ID]: { after: ({ showdown }, _, o) => (o.won ? { showdown: showdown | bitOf(diffOf(o)) } : {}) },
};

/** A night of the second year held. Its stars are its own: they buy nothing, and nothing the first year has is changed by them. On Easy there is one to be had. */
const afterSecond = (save: Save, id: number, o: Outcome): Save =>
  ({ ...save, year2: { ...save.year2, [wasNight(id)]: Math.max(secondStars(save, id), o.easy ? 1 : o.stars) } });
/** What is to be offered the next time a night has a difficulty. Where there is no Hard, holding off from it says nothing of what somebody likes. */
const likes = ({ diff }: Save, level: Level, o: Outcome): Difficulty => (!hasHard(level) && diff === "hard" && !o.easy ? diff : diffOf(o));

/** `run` is how many yards of a run were held before this one, and `bales` how many it has kept, these included. */
export function afterNight(before: Save, level: Level, o: Outcome, run: number, bales: number): Save {
  const { id, daily } = level;
  // The player's chickens had the night off, so nothing of theirs is any the wiser for it.
  if (level.lead) return { ...before, ...metIn(before, o), ...(o.won && { led: { ...before.led, [id]: Math.max(before.led[id] ?? 0, o.stars) } }) };
  const seen = { ...before, rival: rivalLearns(before.rival, o.rival) };
  const any = afterAny(isStarred(level) && !level.fete && !level.set ? { ...seen, diff: likes(seen, level, o) } : seen, o);
  const save = afterBarn(afterHeld(afterHandicaps(any, id, o), level, o), level, o);
  const now = run + (o.won ? 1 : 0);
  const of = BESTS[id];
  if (of) return { ...save, ...of.after(save, level, o, now, bales) };
  if (daily) return afterDaily(save, daily, o);
  if (!o.won) return save;
  if (level.second) return afterSecond(save, id, o);
  // These have stars of their own, which are nothing to spend. One is all there is on Easy.
  if (isCalendar(id)) return { ...save, dates: { ...save.dates, [id]: Math.max(save.dates[id] ?? 0, o.stars) } };
  if (level.set) return { ...save, [level.set]: { ...save[level.set], [id]: Math.max(save[level.set][id] ?? 0, o.stars) } };
  if (PUZZLE_YARDS.some((l) => l.id === id)) return { ...save, puzzles: [...new Set([...save.puzzles, id])] };
  // On Hard, another go from a flag wins no gold. It is a night held all the same, and counts as one on Normal.
  if ((o.hard && !o.again) || o.easy) return afterOther(save, id, o.hard ? "hard" : "easy");
  const { [id]: _, ...owed } = save.owed;
  return { ...save, owed, stars: { ...save.stars, [id]: Math.max(save.stars[id] ?? 0, o.stars) }, feats: o.feat ? { ...save.feats, [id]: true } : save.feats };
}

/** Whether a run along the winding road is better than the best there has been: further, or as far for a higher score. */
export const wayBeats = (steps: number, score: number, best: Save["way"] = { steps: 0, score: 0 }) => steps > best.steps || (steps === best.steps && score > best.score);

/** The same of a busy week: more nights held, or as many with more bales kept. */
export const weekBeats = (nights: number, bales: number, best: Save["week"] = { nights: 0, bales: 0 }) => nights > best.nights || (nights === best.nights && bales > best.bales);

function afterRush(best: Save["rush"], { won, time = 0, rounds = 0 }: Outcome): Save["rush"] {
  return { time: won && time && (!best.time || time < best.time) ? time : best.time, rounds: Math.max(best.rounds, rounds) };
}

/** The best score of the day, and a day more on the run of days if this is the first time that day it was held. `key` is the yard's own day, which may be over by the time the yard is. */
function afterDaily(save: Save, key: string, o: Outcome): Save {
  const had = save.daily?.key === key ? save.daily : null;
  const daily = { key, best: Math.max(had?.best ?? 0, o.score), won: o.won || !!had?.won };
  if (!o.won || save.streakKey === key) return { ...save, daily };
  const streak = save.streakKey === dayBefore(key) ? save.streak + 1 : 1;
  return { ...save, daily, streak, streakBest: Math.max(save.streakBest, streak), streakKey: key };
}
