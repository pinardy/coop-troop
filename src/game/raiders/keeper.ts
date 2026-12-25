import type { Game } from "../core/types";
import { sec } from "../core/grid";
import { botStep } from "../core/bot";
import { step } from "../core/engine";

// Whoever keeps the yard on a night the player leads the raid: the stand-in player, thinking no faster than they are said to.
// It is apart from lead.ts because the yard itself has to know of that, and the stand-in has to know of the yard.

/** The keeper's turn: one thing at a time, and then they have to think again. All of it goes by the yard and the clock, so it is as fixed as the rest. */
export function keepYard(g: Game) {
  const { every, promotes, most } = g.level.lead!;
  if (g.tick % sec(every) === 0) botStep(g, g.level.given!, { early: false, promote: promotes, cap: most });
}

/** One tick of any night at all: the yard's, and after it the keeper's where there is one. */
export function playTick(g: Game) {
  step(g);
  if (g.lead) keepYard(g);
}
