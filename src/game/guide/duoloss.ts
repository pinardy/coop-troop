import type { Game } from "../core/types";
import { isFar, otherEnd } from "../core/grid";
import { throwsAhead } from "../core/numbers";
import { barrenFor, leansOn, ownerOf } from "../nights/duo";
import { sideName } from "./ends";

// What to say to two who have lost a yard with a fence across it, when it was for want of helping each other. It is
// said to both of them alike, so it takes no sides.

/** Fewer than this over the fence in a whole night is hardly any. */
const HARDLY = 6;
/** Waves for each ringing of the bell that there might have been. */
const PER_RING = 3;
/** Corn that would have been more use to the other. */
const HOARD = 300;

/** With an end each: where it was the end that wanted help, and there was some to be had. The lanes and the rest of it are seen to as they are for one. */
function endAdvice(g: Game): string {
  if (g.lostRow < 0) return "";
  const at = (far: boolean) => g.birds.filter((b) => isFar(b.row) === far && (throwsAhead(b.kind) || b.kind === "olive")).length;
  const far = isFar(g.lostRow), here = at(far), there = at(!far), side = sideName(g.lostRow), other = sideName(otherEnd(g.lostRow));
  const { passed } = g.duo!;
  if (!here) return `Nobody at the ${side} end could throw. They come by both from the first raid on, and anybody can be sent through the henhouse from the ${other}.`;
  const spare = there >= Math.max(4, here * 1.5);
  if (g.raiders.some((r) => r.row === g.lostRow && r.round === "been" && r.x < 1))
    return `That one had been turned away on the ${other} already. Whoever sees a badger go round should say so, and send somebody through after it.`;
  if (spare) return `${there} who throw were on the ${other}, and only ${here} on the ${side}. ${passed ? "Send more of them" : "Nobody was sent"} through the henhouse: each one arrives mended.`;
  if (there > 1 && !g.birds.some((b) => b.row === g.lostRow && (throwsAhead(b.kind) || b.kind === "olive")))
    return `Nobody in that lane could throw, and there were ${there} who can on the ${other}. Send one through the henhouse, to any square that is free.`;
  // The purse on top is that of whoever's screen it is, and either may be the one at the end that was lost.
  const purses = [g.corn, g.mate?.corn ?? 0], rich = purses[ownerOf(g, g.lostRow, 0) === g.who ? 1 : 0];
  return rich >= HOARD ? `There were ${rich} corn unspent on the ${other}. Tap the plate at the foot of the yard to send some across.` : "";
}

/** The one thing they might have done for each other, or "" when they did it. */
export function duoAdvice(g: Game): string {
  const { duo, level } = g;
  if (!duo) return "";
  if (g.ends) return endAdvice(g);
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
