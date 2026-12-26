import { SETS } from "./sets";
import { CALENDAR } from "./calendar";
import { SECOND_YEAR } from "./secondyear";
import type { RaiderId, Level, Terrain, FlockId } from "../core/types";
import { twisted } from "./twists";
import { hash } from "./plan";
import { next } from "../core/rng";
import { ROWS } from "../core/grid";
import { DEALT, LOADOUT, FLOCK_ORDER } from "../birds/flock";
import { DUO_NIGHTS, ENDLESS, ROAD, SPECIALS } from "./levels";
import { EGG_YARDS, DEN_YARDS } from "../puzzles/yards";
import { STAND_YARDS } from "../puzzles/stand";
import { RUSH } from "./rush";
import { SHOWDOWN } from "./showdown";

// The daily yard, dealt from its date so that it is the same for everybody, and how any yard is found by its number.

export const DAILY_ID = -1;
/** The first day a daily yard may have a wheelbarrow in it, so that those before it are as they were. How many do, and where the rail goes. */
const BARROW_FROM = "2026-12-24";
const BARROW_DAYS = 0.3;
const BARROW_COL = 2;

/** The first day one may have the raiders with tricks in it, how many do, and how each comes. */
const TRICKS_FROM = "2026-12-27";
const TRICKS_DAYS = 0.45;
const TRICKS: readonly [RaiderId, number, number][] = [["coat", 0.25, 0.3], ["hedgehog", 0.25, 0.35], ["newt", 0.25, 0.3]];

/** Today, as the daily yard knows it: the player's own calendar date. */
export function todayKey(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The yard for a date: the one below, with the twist the day has. */
export const dailyLevel = (key: string): Level => twisted(dealtLevel(key));

/** The yard for a date before its twist: its weather, its ground, who comes, and the six birds everyone is dealt. */
export function dealtLevel(key: string): Level {
  const box = { seed: hash(`coop-troop ${key}`) };
  const time = (["day", "dusk", "night"] as const)[Math.floor(next(box) * 3)];
  // Three or four kinds of raider besides foxes, the tougher ones arriving later in the night.
  const pool: Level["pool"] = { fox: [1, 0] };
  const extras: [RaiderId, number, number][] = [["bucket", 0.4, 0.15], ["weasel", 0.4, 0.15], ["magpie", 0.2, 0.2], ["hawk", 0.35, 0.25], ["badger", 0.3, 0.35], ["mole", 0.3, 0.3]];
  const want = 3 + Math.floor(next(box) * 2);
  while (Object.keys(pool).length - 1 < want) {
    const [kind, weight, from] = extras[Math.floor(next(box) * extras.length)];
    pool[kind] ??= [weight, from];
  }
  if (next(box) < 0.3) pool.wolf = [0.06, 0.95];
  const terrain: Terrain = {};
  if (next(box) < 0.35) terrain.pond = [1 + Math.floor(next(box) * 3)];
  const mud: [number, number][] = [];
  const patches = 2 + Math.floor(next(box) * 4);
  for (let i = 0; i < patches * 3 && mud.length < patches; i++) {
    const at: [number, number] = [Math.floor(next(box) * ROWS), 3 + Math.floor(next(box) * 4)];
    if (!terrain.pond?.includes(at[0]) && !mud.some(([r, c]) => r === at[0] && c === at[1])) mud.push(at);
  }
  terrain.mud = mud;
  if (time === "night") terrain.fog = 6;
  // The flock: Goldie, something that throws, whatever the ground and the raiders call for, and the rest by lot.
  const given: FlockId[] = ["goldie", next(box) < 0.5 ? "henrietta" : "pip"];
  if (terrain.pond) given.push("puddles");
  if (pool.mole) given.push(next(box) < 0.5 ? "rusty" : "shelly");
  const called = given.length;
  const rest = DEALT.filter((k) => !given.includes(k) && k !== "henrietta" && k !== "pip" && k !== "dot");
  while (given.length < LOADOUT) given.push(rest.splice(Math.floor(next(box) * rest.length), 1)[0]);
  const to = 11 + Math.floor(next(box) * 3);
  // On half the foggy days Dot takes the place of one of those drawn by lot. This is drawn for last, so nothing else about the yard depends on it.
  if (terrain.fog !== undefined && next(box) < 0.5) given[called + Math.floor(next(box) * (LOADOUT - called))] = "dot";
  // After that comes the wheelbarrow, for the same reason. The mud never reaches its column.
  if (key >= BARROW_FROM && !terrain.pond && next(box) < BARROW_DAYS) terrain.barrow = BARROW_COL;
  // These have a box of their own, so that nothing else about any yard has to be drawn before or after them.
  const more = { seed: hash(`coop-troop tricks ${key}`) };
  if (key >= TRICKS_FROM && next(more) < TRICKS_DAYS) {
    const [kind, weight, from] = TRICKS[Math.floor(next(more) * TRICKS.length)];
    pool[kind] = [weight, from];
  }
  given.sort((a, b) => FLOCK_ORDER.indexOf(a) - FLOCK_ORDER.indexOf(b));
  return {
    id: DAILY_ID, name: "Daily yard", line: "One yard a day, the same for everyone, with the birds you are dealt.", time,
    startCorn: 175, sky: time === "night" ? 13 : time === "dusk" ? 11 : 9, lull: 24, gap: 24, waves: 10, from: 2, to, bigEvery: 5,
    pool, terrain, given, daily: key,
  };
}

export const levelById = (id: number): Level =>
  id === DAILY_ID ? dailyLevel(todayKey()) : [
    ENDLESS, ...ROAD, ...SPECIALS, ...DUO_NIGHTS, ...EGG_YARDS, ...DEN_YARDS, ...STAND_YARDS, RUSH, SHOWDOWN, ...SECOND_YEAR, ...CALENDAR, ...Object.values(SETS).flat(),
  ].find((l) => l.id === id)!;
