import { TOO_LATE, atFlag, backInPocket, takesAgain, type Game, type Level } from "../../game";
import { readNight, textOf, type Going, type Night } from "./resume";
import type { Yard } from "./runs";

// The yard as it was before each flagged raid, for a night that is lost to be taken up again from: see game/nights/again.ts.
// It is written out just as a night left part way is, but only held here and not stored, so it lasts as long as the page
// does. That is through leaving the yard and coming back to it, since it goes by which night it is and not by the screen.

interface Flag {
  wave: number;
  /** When it was remembered, on the yard's own clock. */
  tick: number;
  text: string;
}
let kept: { night: string; flags: Flag[] } = { night: "", flags: [] };
/** Which night that is: the same one while it is left and come back to, until it is begun again. */
const nameOf = ({ level, go }: Yard) => `${level} ${go}`;

/** How many waves further back a flag has to be to make any difference. The last of a night can come right after another. */
const LONGER = 3;

/** What the yard's screen is given on a night that can be gone back to. */
export interface Flags {
  /** A new night begins, and none of that is any use to it. */
  forget(): void;
  /** Remembers the yard, if a flagged raid has just come next. Asked every tick, so it is quick to say no. */
  remember(g: Game, now: () => Going): void;
  /** The nights there are to go back to from one that has been lost, the last flag first. */
  offers(g: Game): Night[];
}

export const flagsFor = (yard: Yard, level: Level): Flags | undefined => (takesAgain(level) ? {
  forget: () => void (kept = { night: nameOf(yard), flags: [] }),
  remember(g, now) {
    const wave = atFlag(g);
    if (!wave) return;
    if (kept.night !== nameOf(yard)) this.forget();
    if (kept.flags[kept.flags.length - 1]?.wave === wave) return;
    // Any further on are from before it was gone back to, and are not how it went this time.
    kept.flags = [...kept.flags.filter((f) => f.wave < wave), { wave, tick: g.tick, text: textOf(yard, now()) }];
  },
  offers(g) {
    if (kept.night !== nameOf(yard)) return [];
    // One it was as good as lost by is nothing to go back to. The flag before it is.
    const flags = kept.flags.filter((f) => g.tick - f.tick >= TOO_LATE).reverse();
    const last = flags.slice(0, 1);
    // Once is a second chance. If that went the same way, a longer run at it may be what is wanted.
    const before = last.length && g.again === last[0].wave ? flags.filter((f) => f.wave <= last[0].wave - LONGER).slice(0, 1) : [];
    return [...last, ...before].flatMap((f) => {
      const back = readNight(f.text);
      if (back) backInPocket(back.g, g);
      return back ? [{ ...back, g: { ...back.g, again: f.wave } }] : [];
    });
  },
} : undefined);
