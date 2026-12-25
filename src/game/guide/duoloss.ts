import type { Game } from "../core/types";
import { barrenFor, leansOn, ownerOf } from "../nights/duo";

// What to say to two who have lost a yard with a fence across it, when it was for want of helping each other. It is
// said to both of them alike, so it takes no sides.

/** Fewer than this over the fence in a whole night is hardly any. */
const HARDLY = 6;
/** Waves for each ringing of the bell that there might have been. */
const PER_RING = 3;
/** Corn that would have been more use to the other. */
const HOARD = 300;

/** The one thing they might have done for each other, or "" when they did it. */
export function duoAdvice(g: Game): string {
  const { duo, level } = g;
  if (!duo) return "";
  const purses = [g.corn, g.mate?.corn ?? 0];
  if (level.duo!.barren) {
    // The purse on top is that of whoever's screen it is.
    const rich = purses[barrenFor(g, g.who) ? 1 : 0];
    if (rich >= HOARD) return `There were ${rich} corn left on the side where it grows. It is of no use there: send it over the fence.`;
  }
  if (duo.bell && duo.bell.rung * PER_RING < g.wave) {
    const { rung } = duo.bell;
    return `The bell ${rung ? `rang only ${rung === 1 ? "once" : `${rung} times`}` : "never rang"}. Pull a rope when they get close, and whoever sees it down pulls the other.`;
  }
  if (duo.passed < HARDLY) return `${duo.passed ? `Only ${duo.passed}` : "Not one"} of your chickens went over the fence. Each one handed over arrives mended, and throws faster for a while.`;
  const leant = leansOn(g, g.wave) !== null && g.lostRow >= 0 && ownerOf(g, g.lostRow, 0) !== null;
  return leant ? "The paws by the hedge show whose side is next. Send help over before they get there." : "";
}
