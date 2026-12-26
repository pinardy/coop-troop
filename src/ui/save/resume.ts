import {
  CALENDAR, DAILY_ID, LEAD_NAME, SETS, lightWords, DRAFT_NAME, DRAFT_YARDS, LOADOUT, LONG_NAME, RAIDER_ORDER, RUSH_ID, SECOND_YEAR, SHOWDOWN_ID, WAY_STEPS, WEEK_NAME, WINDING_NAME, dayOf, draftPicking, isStill,
  morePerches, newGame, nightLabel, readActs, readFarm, readRivalAt, readTools, readWeather, readVisitor, todayKey, tonight, wayPlace, type FlockId, type Game,
  type HandicapId, type RaiderId, type ToolId, type Way,
} from "../../game";
import { allOf, fits, isBird, isThing, whole, type Loose } from "./fits";
import { broughtUpToDate } from "./older";
import { RUNS, yardFor, type Yard } from "./runs";
import { PUZZLE_YARDS, STARRED } from "./save";
import { store, stored } from "./store";

export { draftIn, wayIn, weekIn, yardFor, type Yard } from "./runs";

// A night in progress, kept so that it is still there after the page has been closed. A yard is plain
// data, so what is kept is the yard itself and what it takes to put the screen back round it.
// There is one of these at most. Like the save, it may fail to be written or read, and one that does not
// fit the game as it is now is dropped.

/** What the yard's own screen knows about the night. */
export interface Going {
  g: Game;
  /** Played on Hard. One on Easy has that on its level. */
  hard: boolean;
  /** The handicaps it is played with, if any. */
  handicaps?: readonly HandicapId[];
  /** The cards taken, and the raiders met so far. */
  loadout: FlockId[];
  met: RaiderId[];
  /** The tools taken along, if any. */
  tools?: ToolId[];
}

export interface Night extends Going {
  yard: Yard;
  /** One long night, stopped between two nights. The yard is the one that comes next, with nothing done in it yet. */
  between?: boolean;
}

const KEY = "coop-troop/night";
/** Goes up when what is kept changes in a way the checks below would not notice. */
const VERSION = 1;

/** The night, where the browser would not store it: it then lasts as long as the page does. */
let memory: string | null = null;

/** The night in progress as text, for the page's host to hold across a reload as well. */
export const nightText = () => memory ?? stored(KEY);
/** Takes that back, if the browser has none of its own. */
export function adoptNight(text: unknown) {
  if (typeof text === "string" && nightText() === null) memory = text;
}

export const keepNight = (yard: Yard, now: Going) => write(textOf(yard, now));

/** A night as it stands just now, as text that `readNight` makes the same night of. */
export function textOf(yard: Yard, { g, hard, handicaps, loadout, met, tools }: Going): string {
  const { level, go, streak, corn, bales, draft, way, week } = yard;
  // The level is worked out again from its number and all that was done to it, and what happened this tick has been seen already.
  const { daily, easy, farm, weather, pedlar, visitor, rival, showdown } = g.level;
  return JSON.stringify({
    v: VERSION, yard: { level, go, streak, corn, bales, draft, way: movesOf(way), week }, day: daily,
    hard, easy, handicaps: handicaps?.length ? handicaps : undefined, farm, weather, pedlar, visitor, rival, acts: showdown,
    loadout, tools: tools?.length ? tools : undefined, met, g: { ...g, level: undefined, events: [] },
  });
}

/**
 * Keeps a run at all ten nights between two of them: only where it had got to, since the next one starts from nothing.
 * A scratch flock is kept so too, with what it has picked up, and so is a run along the winding road, wherever on it
 * that is, and a busy week with who has worked which nights.
 */
export function keepBetween({ level, go, streak, bales, draft, way, week }: Yard) {
  write(JSON.stringify({ v: VERSION, between: true, yard: { level, go, streak, bales, draft, way: movesOf(way), week } }));
}
/** What is written down of a run along the winding road. The rest of it is worked out again from this. */
const movesOf = (way?: Way) => way && { seed: way.seed, log: way.log };

function write(text: string) {
  memory = store(KEY, text) ? null : text;
  // Full, perhaps. An older night must not be left there to come back in place of this one.
  if (memory) store(KEY, null);
}

export function forgetNight() {
  memory = null;
  store(KEY, null);
}

/** The night there is to go back to, if there is one. */
export function waitingNight(): Night | null {
  const text = nightText();
  if (text === null) return null;
  const night = readNight(text);
  if (!night) forgetNight();
  return night;
}

/** Every yard there could be a night of. */
const YARDS = [0, DAILY_ID, ...Object.keys(RUNS).map(Number), RUSH_ID, SHOWDOWN_ID, ...[...STARRED, ...PUZZLE_YARDS, ...SECOND_YEAR, ...CALENDAR, ...Object.values(SETS).flat()].map((l) => l.id)];

/** Makes a night out of what was kept, or nothing at all if any of it is not as it should be. */
export function readNight(text: string, today = todayKey()): Night | null {
  try {
    const o = JSON.parse(text) as Loose;
    if (!isThing(o) || o.v !== VERSION || !isThing(o.yard)) return null;
    const { level: id, go, streak, corn } = o.yard;
    if (!YARDS.includes(id as number) || !Number.isFinite(go)) return null;
    if (corn !== undefined && !Number.isFinite(corn)) return null;
    // A run says how far along it is, and no other yard does. What it brings with it is its own, and nothing comes with what is not.
    const run = RUNS[id as number];
    if (run ? !whole(streak, 0, run.most) : streak !== undefined) return null;
    if ((["bales", "draft", "way", "week"] as const).some((k) => k !== run?.brings && (o.yard as Loose)[k] !== undefined)) return null;
    const between = o.between === true;
    const brought = run?.read ? run.read(o.yard, streak as number, between) : {};
    if (!brought) return null;
    if (between) {
      if (!run?.next || !(streak || brought.way)) return null;
      const yard = { level: id, go, streak, ...brought } as Yard;
      return { yard, g: newGame(yardFor(yard), 1), hard: false, loadout: [], met: [], between };
    }
    // Yesterday's daily yard is over.
    if (id === DAILY_ID && o.day !== today) return null;
    if (!allOf(o.loadout, isBird) || !Array.isArray(o.met)) return null;
    const yard = { level: id, go, streak, corn, ...brought } as Yard;
    const hard = o.hard === true;
    // Handicaps the night does not take are dropped, and what is left is done to it again.
    // The farm is as it was when the night began, whatever has been built or taken back since.
    const level = tonight(yardFor(yard), {
      diff: hard ? "hard" : o.easy === true ? "easy" : "normal", handicaps: o.handicaps as HandicapId[] | undefined,
      farm: readFarm(o.farm), weather: readWeather(o.weather), pedlar: o.pedlar === true, visitor: readVisitor(o.visitor), rival: readRivalAt(o.rival),
      acts: readActs(o.acts),
    });
    if (o.loadout.length > LOADOUT + morePerches(level)) return null;
    // Whoever works a night of a busy week is written down in the week.
    if (level.week && String(o.loadout) !== String(level.week.tonight)) return null;
    const handicaps = level.handicaps ?? [];
    const g: Loose = { ...broughtUpToDate(o.g, level), level, events: [] };
    if (!fits(g, level)) return null;
    return {
      yard, g, hard, handicaps, loadout: (o.loadout as FlockId[]).filter((k) => !level.barred?.includes(k)),
      met: RAIDER_ORDER.filter((k) => (o.met as unknown[]).includes(k)), tools: readTools(o.tools),
    };
  } catch {
    return null;
  }
}

/** What a kept night is called, and how far it had got. */
export function nightWords({ yard, g, hard, between }: Night): string {
  const { level } = g;
  const far = between ? "not begun" : g.wave ? `wave ${g.wave}` : "before the first wave";
  if (level.draft) return `${DRAFT_NAME}, ${draftPicking(level.draft) ? `${level.draft.held} of ${DRAFT_YARDS} held, with one to pick` : `yard ${level.draft.held + 1}, ${far}`}`;
  if (level.way) return `${WINDING_NAME}, step ${level.way.path.length} of ${WAY_STEPS}: ${wayWords(level.way, far)}`;
  if (g.lead) return `${LEAD_NAME}, ${level.name}: ${lightWords(g).toLowerCase()}`;
  if (level.week) return `${WEEK_NAME}, ${dayOf(level.week)}, ${far}`;
  if (level.leg) return `${LONG_NAME}, night ${level.leg}, ${far}`;
  const n = level.handicaps?.length ?? 0;
  const name = `${nightLabel(level)}${hard ? ", on Hard" : level.easy ? ", on Easy" : ""}${n ? `, ${n} ${n === 1 ? "handicap" : "handicaps"}` : ""}`;
  if (yard.streak !== undefined) return `${name}, yard ${yard.streak + 1}`;
  if (g.eggs || g.nests) return name;
  if (isStill(g)) return `${name}, still being set out`;
  if (g.rush) return `${name}, ${g.wave ? `round ${g.wave}` : "before the first round"}`;
  return `${name}, ${far}`;
}

/** Where along the winding road it was left. */
function wayWords(way: Way, far: string): string {
  const { kind, name } = wayPlace(way)!;
  if (way.at === "road") return "with a way to pick";
  if (way.at === "yard") return `${name}, ${far}`;
  if (kind === "trader") return "at the trader";
  return kind === "rest" || kind === "meet" ? "stopped by the road" : `${name} held, with something to pick`;
}
