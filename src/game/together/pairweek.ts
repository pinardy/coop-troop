import type { FlockId, Level, Week } from "../core/types";
import { FLOCK_ORDER } from "../birds/flock";
import { pickLoadout } from "../core/bot";
import { fork } from "../core/rng";
import { WEEK_NIGHTS, isAsleep, readWeek, takeHand, weekNight, weekYard } from "../nights/busyweek";
import { PAIR_CARDS, pairLevel } from "./pair";

// A busy week for two: one week with one flock between them, so whoever works tonight works for one of the two and not
// for both, and is as tired tomorrow whichever of them had her. As far as the week goes the two hands are one, and that
// is how it is kept. Whose each card was matters only for as long as the night lasts.

/** What each of the two has picked for tonight, the host's first. */
export type Hands = [FlockId[], FlockId[]];

/** The most that can work one night. */
const WEEK_MOST = 2 * PAIR_CARDS;

/** The week with both hands settled, or the very same week if they cannot be: neither may be empty or too big, nor may anybody be in both, or be asleep. */
export function takeHands(w: Week, [a, b]: Readonly<Hands>): Week {
  return [a, b].every((h) => h.length > 0 && h.length <= PAIR_CARDS) ? takeHand(w, [...a, ...b], WEEK_MOST) : w;
}

/** A week for two made out of what was kept of one, or sent. It has nobody picked for tonight: that goes by the two hands. */
export function readPairWeek(x: unknown): Week | null {
  const w = readWeek(x, WEEK_MOST);
  if (!w || w.held >= WEEK_NIGHTS) return null;
  const { tonight: _, ...rest } = w;
  return rest;
}

/** A hand as it has come from the other device: whoever in it there is, awake, and no more than there may be. */
export const readPicks = (w: Week, x: unknown): FlockId[] => FLOCK_ORDER.filter((k) => Array.isArray(x) && x.includes(k) && !isAsleep(w, k)).slice(0, PAIR_CARDS);
/** Both, or null if a night cannot be begun with them. */
export function readHands(w: Week, x: unknown): Hands | null {
  if (!Array.isArray(x)) return null;
  const hands: Hands = [readPicks(w, x[0]), readPicks(w, x[1])];
  return takeHands(w, hands) === w ? null : hands;
}

/** Tonight's yard, for a week with the hands settled. */
export const pairWeekYard = (w: Week): Level => pairLevel(weekYard(w));

const NIGHT = 0x9a12;
/** What a night of a week is known by, and played from: the same on both devices without either saying, and the same again if the night has to be begun afresh. */
export const pairWeekSeed = ({ seed, held }: Week) => fork(seed, NIGHT + held) & 0x7fffffff;

/** Some sensible ones for whoever would rather not choose, out of those who are awake and not taken. While there are few of them, no more than half. */
export function pickForMe(w: Week, flock: readonly FlockId[], theirs: readonly FlockId[]): FlockId[] {
  const awake = flock.filter((k) => !isAsleep(w, k));
  const free = awake.filter((k) => !theirs.includes(k));
  const most = Math.min(PAIR_CARDS, Math.ceil(awake.length / 2));
  return FLOCK_ORDER.filter((k) => pickLoadout(free, weekNight(w.seed, w.held)).slice(0, most).includes(k));
}
