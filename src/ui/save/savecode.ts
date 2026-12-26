import { seal, squeeze, unseal, unsqueeze } from "../../codec";
import { DRAFT_NAME, LEVELS, ROUNDS, clockWords, ROAD, WHOLE_FARM, SECOND_YEAR, farmSteps, WAY_STEPS, WEEK_NIGHTS, WINDING_NAME, packMemory, packNest, packRival } from "../../game";
import { packHeldWith, packLineups } from "./lineups";
import { PUZZLE_YARDS, STARRED, held, packStars, readSave, secondHeld, type Save } from "./save";

// The save as a code short enough to paste into a message, for moving it to another device or another copy of the game.

/** Which parts of a save are what the player has done, and go with the code. The rest are how this device is set up, and stay. */
const GOES: Record<keyof Save, boolean> = {
  stars: true, feats: true, hard: true, easy: true, owed: true, handicaps: true, together: true, pairBest: true, endless: true, daily: true,
  streak: true, streakKey: true, streakBest: true, hats: true,
  upgrades: true, second: true, both: true, memory: true, nest: true, loadout: true, lineups: true, heldWith: true, tools: true, puzzles: true, basket: true, long: true, den: true,
  draft: true, way: true, rush: true, met: true, marks: true, name: true, taught: true, barn: true, rival: true, showdown: true,
  year2: true, dates: true, led: true, week: true, cart: true, gang: true, hers: true, looks: true, pairMore: true, pairWeek: true,
  trick: false, friend: false, pocket: false, farming: false, diff: false, sfx: false, music: false, auto: false, fast: false, slow: false, sfxVol: false, musicVol: false, shake: false,
  buzz: false, large: false,
};
const parts = Object.keys(GOES).filter((k) => GOES[k as keyof Save]) as (keyof Save)[];

const MARK = "CT1";

const empty = (x: unknown) => !x || (typeof x === "object" && Object.keys(x).length === 0);
/** Two have done nothing yet that is kept there. Most have not, and it need not make the code longer. */
const unpaired = (k: keyof Save, x: unknown) => (k === "pairBest" || k === "week" || k === "pairWeek") && !Object.values(x as Save["pairBest" | "week" | "pairWeek"]).some(Boolean);
/** What is kept as a short word or a few, and is left out if there is nothing in it. */
const PACKS: { [K in keyof Save]?: (x: Save[K]) => unknown } = {
  memory: packMemory, nest: packNest, rival: (x) => x && packRival(x), lineups: packLineups, heldWith: packHeldWith,
  year2: packStars("year2"), dates: packStars("dates"), led: packStars("led"),
  cart: packStars("cart"), gang: packStars("gang"), hers: packStars("hers"), pairMore: packStars("pairMore"),
};
const packed = <K extends keyof Save>(save: Save, k: K): unknown => (PACKS[k] ? PACKS[k](save[k]) : save[k]);

export async function codeOf(save: Save): Promise<string> {
  const kept = Object.fromEntries(parts.filter((k) => !empty(packed(save, k)) && !unpaired(k, save[k])).map((k) => [k, packed(save, k)]));
  return seal(MARK, await squeeze(JSON.stringify(kept)));
}

/** Why a pasted code was no good: it is not one, some of it is missing, or this browser cannot open it. */
export type Unread = "none" | "torn" | "old";

/** Reads a code back. Anything round it, and any line breaks put into it on the way, do no harm. The settings are those of `here`. */
export async function readCode(text: string, here: Save): Promise<Save | Unread> {
  const code = unseal(MARK, text);
  if (typeof code === "string") return code;
  let raw: unknown;
  try {
    raw = JSON.parse(await unsqueeze(code.body));
  } catch {
    // All of it is there, so it is the browser that cannot undo the squeezing.
    return "old";
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "none";
  const save = readSave(raw);
  const mine = Object.fromEntries((Object.keys(here) as (keyof Save)[]).filter((k) => !GOES[k]).map((k) => [k, here[k]]));
  return { ...save, ...mine, name: save.name || here.name };
}

/** One line of what two saves have, side by side. */
export interface Line {
  what: string;
  here: number;
  there: number;
  of?: number;
  /** How a number is written, where it is not as it stands. */
  words?(n: number): string;
  /** The smaller one is the better, unless it is none at all. */
  low?: boolean;
}

/** Whether `a` is better than `b`, on a line of its kind. */
export const beats = (l: Line, a: number, b: number) => (l.low ? a > 0 && (!b || a < b) : a > b);

const yes = (marks: Record<number, unknown>) => Object.values(marks).filter(Boolean).length;
const sum = (marks: Record<number, number>) => Object.values(marks).reduce((a, b) => a + b, 0);

/** What each has. Lines where neither has anything are left out, but for the first two. */
export function compare(here: Save, there: Save): Line[] {
  const line = (what: string, of: (s: Save) => number, most?: number): Line => ({ what, here: of(here), there: of(there), of: most });
  return [
    line("Nights held", held, ROAD.length),
    line("Stars", (s) => sum(s.stars), STARRED.length * 3),
    line("Second year held", secondHeld, SECOND_YEAR.length),
    line("Second year stars", (s) => sum(s.year2), SECOND_YEAR.length * 3),
    line("Challenges met", (s) => yes(s.feats)),
    line("Held on Hard", (s) => yes(s.hard), STARRED.length),
    line("Held on Easy", (s) => yes(s.easy), STARRED.length),
    line("Handicap points", (s) => sum(s.handicaps)),
    line("Held by two", (s) => yes(s.together)),
    line("Best endless night for two, in waves", (s) => s.pairBest.waves),
    line("Boss rush for two, rounds seen off", (s) => s.pairBest.rounds, ROUNDS.length),
    { ...line("Best boss rush for two", (s) => s.pairBest.time), words: (n: number) => (n ? clockWords(n, true) : "None"), low: true },
    line("Puzzles done", (s) => s.puzzles.length, PUZZLE_YARDS.length),
    line("Best endless night, in waves", (s) => s.endless),
    line("Nights held in one long night", (s) => s.long.nights, LEVELS.length),
    line("Best bottomless basket", (s) => s.basket),
    line("Best night as the foxes", (s) => s.den),
    line(`Best ${DRAFT_NAME.toLowerCase()}`, (s) => s.draft.score),
    line(`Steps along ${WINDING_NAME.toLowerCase()}`, (s) => s.way.steps, WAY_STEPS),
    line("Nights held in a busy week", (s) => s.week.nights, WEEK_NIGHTS),
    line("Boss rush, rounds seen off", (s) => s.rush.rounds, ROUNDS.length),
    { ...line("Best boss rush", (s) => s.rush.time), words: (n: number) => (n ? clockWords(n, true) : "None"), low: true },
    line("Chickens with a trait", (s) => Object.values(s.memory).filter((m) => m.trait).length),
    line("Chicks", (s) => s.nest.chicks.length),
    line("Built on the farm", (s) => farmSteps(s.barn.farm), farmSteps(WHOLE_FARM)),
  ].filter((l, i) => i < 2 || l.here > 0 || l.there > 0);
}
