import { CALENDAR, PAIR_MORE, nightOn, readPairWeek, wasNight, type Day, type Level, type Week } from "../../game";
import { isSecondOpen, type Save } from "../save/save";
import { store, stored } from "../save/store";

// Which of the nights that open one by one there are for the two of them, and a busy week that has been left between
// two of its nights. Either of them having what opens a night is enough, so each tells the other what they bring.

/** The nights of the second year and by the calendar this player can open: those they have held, alone or with somebody, and a second year's once the first's has been. */
export const brings = (save: Save): number[] =>
  PAIR_MORE.filter(({ id, second }) => save.pairMore[id] || (second ? isSecondOpen(save, id) || save.together[wasNight(id)] : save.dates[id])).map((l) => l.id);

/** The same as it has come from the other device. */
export const readBrings = (x: unknown): number[] => PAIR_MORE.map((l) => l.id).filter((id) => Array.isArray(x) && x.includes(id));

/** Whether the two can play a night, given what the one who picks can open and what the other can: `today` is the host's. */
export const isPairOpen = (id: number, mine: readonly number[], theirs: readonly number[], today: Day): boolean =>
  !PAIR_MORE.some((l) => l.id === id) || mine.includes(id) || theirs.includes(id) || nightOn(today)?.level.id === id;

/** Those by the calendar that are open, but for the one that is on, which has a place of its own. */
export const datesOpen = (mine: readonly number[], theirs: readonly number[], today: Day): Level[] =>
  CALENDAR.filter(({ id }) => id !== nightOn(today)?.level.id && isPairOpen(id, mine, theirs, today));

// ---- A week that has been left ----

/** A week for two between two of its nights, and who it is with. */
export interface Left {
  week: Week;
  pal: string;
}
const KEY = "coop-troop/pairweek";

/** Both devices write it down, so that it is there whichever of the two makes the next invite. Nothing is kept of one that is over, or has not got anywhere. */
export const keepWeek = (left: Left | null) => store(KEY, left?.week.held ? JSON.stringify({ ...left, week: { ...left.week, tonight: undefined } }) : null);

/** One has been lost, or held right through. Any other that is waiting is left where it is. */
export const endWeek = ({ seed }: Week) => void (keptWeek()?.week.seed === seed && keepWeek(null));

/** Writes it down as it stands if it is the one that is waiting. One that has only been begun takes nobody's place. */
export const keepUp = (week: Week, pal: string) => void (week.held && keepWeek({ week, pal }));

export function keptWeek(): Left | null {
  try {
    const { week, pal } = (JSON.parse(stored(KEY) ?? "null") ?? {}) as Partial<Left>;
    const read = readPairWeek(week);
    return read?.held ? { week: read, pal: typeof pal === "string" ? pal : "" } : null;
  } catch {
    return null;
  }
}

/** The week these two can go on with: one that both have, as far as whichever of them got further has it. One may have closed the page before a night was over. */
export const sharedWeek = (mine: Week | null | undefined, theirs: Week | null | undefined): Week | null =>
  (mine && theirs && mine.seed === theirs.seed ? (theirs.held > mine.held ? theirs : mine) : null);
