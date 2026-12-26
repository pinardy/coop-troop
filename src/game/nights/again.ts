import type { Game, Level } from "../core/types";
import { canCallEarly } from "../core/engine";
import { HZ } from "../core/grid";
import type { Difficulty } from "./difficulty";
import { ROAD, SPECIALS } from "./levels";

// Another go from a flag. A night can be lost to its boss eight minutes in, and those are eight minutes to play
// again. So the yard is remembered as each flagged raid draws near, and a night that is lost can be taken up again from there.
// It is worth less: a star at most, and nothing that is for holding a night in one go. `Game.again` is the wave it was
// gone back to, and is all that a yard knows about it. How it is remembered is for ui/save/again.ts.

/** The nights with stars, played alone. Nothing that is dealt by date or seed, scored, timed, or a run of yards. */
export const takesAgain = (l: Level): boolean =>
  (!!l.second || !!l.gang || [...ROAD, ...SPECIALS].some((o) => o.id === l.id)) && !l.pair && !l.versus && !l.own && !l.leg && !l.draft && !l.way && !l.daily && !l.sandbox;

/**
 * The flagged wave that is next, if this is the time to remember the yard by, or 0. That is as soon as it could be sent
 * for: nobody can have done so yet, and there is as much time in hand as there ever is before it. The first wave of a
 * night is not worth it, being where trying again starts from anyway.
 */
export const atFlag = (g: Game): number => (g.wave > 0 && g.plan[g.wave]?.big && (g.called || canCallEarly(g)) ? g.wave + 1 : 0);

/** A night lost sooner than this after it was remembered, in ticks, was as good as lost by then. */
export const TOO_LATE = 15 * HZ;

/** The difficulty that holding a night counts for. Gold is for a night on Hard from start to finish, so with another go it is as if it had been on Normal. */
export const countsAs = (diff: Difficulty, again: number | undefined): Difficulty => (again && diff === "hard" ? "normal" : diff);
