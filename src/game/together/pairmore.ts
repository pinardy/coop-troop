import type { Level } from "../core/types";
import { CALENDAR } from "../nights/calendar";
import { SECOND_YEAR } from "../nights/secondyear";

// The second year, the nights by the calendar and the busy week, as two hold them. None of their rules is changed: what
// is fixed about a night of the second year is as fixed for two, and what the day brings on the others may be had by
// either. A pancake, an egg or a rocket goes to whoever's tap gets there first, the host's if both come at once, and what
// it pays goes to both, as all corn does. All that is said here is how many come.

/** Those with stars of their own for two, which are kept apart from the rest: see `pairMore` in the save. */
export const PAIR_MORE: readonly Level[] = [...SECOND_YEAR, ...CALENDAR];

/**
 * How many times as big as for one the last raid is. These were found night by night, so that two stand-in players with a
 * hand of four each hold most of them and one with somebody looking on holds none. They are far apart because some of what
 * is fixed about a night costs one player much more than two. The long night without Tom is the other way about: its last
 * raid has been made up for him already, and it is the moles that get in.
 */
const CROWD: Partial<Record<number, number>> = {
  601: 2.45, 602: 2.8, 603: 3.1, 604: 2.4, 605: 3.8, 606: 4.4, 607: 3, 608: 4.9, 609: 1.2, 610: 5,
  611: 3.7, 612: 2.95, 613: 5.5, 614: 3.85, 615: 2.5, 616: 3.5, 617: 3.5, 618: 2.15, 619: 2.8, 620: 2.95,
  621: 3.55, 622: 2.5, 623: 3, 624: 2.6, 625: 2.6, 626: 2.6, 627: 3.5, 628: 2.2, 629: 2.1, 630: 2.1,
  801: 3.5, 802: 3.6, 803: 3.8, 804: 5.5, 805: 5.4, 806: 3.8, 807: 3.3, 808: 4.5, 809: 3.4,
};
/** And for each day of a busy week. */
const WEEK_CROWD = [3.2, 2.9, 2.7, 2.3, 2.1, 2.2, 2.3];

/** What is changed about one of these nights for two, or nothing for any other. */
export function moreForTwo(level: Level): Partial<Level> {
  const by = level.week ? WEEK_CROWD[Math.min(level.week.held, WEEK_CROWD.length - 1)] : CROWD[level.id];
  return by ? { to: level.to * by } : {};
}
