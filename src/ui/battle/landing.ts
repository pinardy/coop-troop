import { useEffect, useState } from "react";
import { play } from "../../audio/sounds";

// How a win is told: the stars land one at a time, and then whatever else there is to say opens in turn. Only the looks
// and the sounds wait. All of it is on the sheet from the start, at its full size, for a screen reader and for a finger.

/**
 * When each star lands, in milliseconds from the sheet coming up. The win tune goes in steps of 120, and has its last note
 * at 360: the stars go on in time from there, over the cock's crow, and the third lands as the crow dies away.
 */
const LANDS = [480, 840, 1200] as const;
/** How long before that a star is on its way down. CSS has it landing at the same share of the fall. */
const FALL = 190;
/** A breath after the last star, or in the place of the stars where there are none. */
const BREATH = 160;
const NO_STARS = 420;
/** From one piece of news to the next, how many of them take turns before the rest all come at once, and how long one takes. */
const TURN = 90;
const TURNS = 8;
const OPENS = 280;

export const landsAt = (n: number) => LANDS[n - 1];
/** When the first piece of news opens, after so many stars. */
export const newsAt = (stars: number) => (stars ? landsAt(stars) + BREATH : NO_STARS);
/** When it has all been told. */
export const toldBy = (stars: number) => newsAt(stars) + (TURNS - 1) * TURN + OPENS;

const DINGS = ["star1", "star2", "star3"] as const;

/** What has not been heard yet when it is cut short: the last star's own note and no other, or nothing if they are all down. */
export const lastWord = (stars: number, after: number) => (stars && after < landsAt(stars) ? DINGS[stars - 1] : null);

/** When a star or a piece of news is to start moving, for the stylesheet. */
export const falls = (n: number) => ({ "--at": `${landsAt(n) - FALL}ms` }) as React.CSSProperties;
export const opens = (stars: number) => ({ "--from": `${newsAt(stars)}ms`, "--turn": `${TURN}ms` }) as React.CSSProperties;

/** Sounds the stars as they land. A tap, a key or a turn of the wheel ends the show, and is still a tap or a key. True once it is over. */
export function useLanding(stars: number): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (over) return;
    const from = performance.now();
    const waits = DINGS.slice(0, stars).map((ding, i) => window.setTimeout(() => play(ding), landsAt(i + 1)));
    waits.push(window.setTimeout(() => setOver(true), toldBy(stars)));
    const cut = (e: Event) => {
      const note = lastWord(stars, performance.now() - from);
      // Whoever is on their way out through a button has no need of it.
      if (note && !(e.target instanceof Element && e.target.closest("button"))) play(note);
      setOver(true);
    };
    const cuts = ["pointerdown", "keydown", "wheel"] as const;
    for (const k of cuts) window.addEventListener(k, cut, { capture: true, passive: true });
    return () => {
      waits.forEach((t) => window.clearTimeout(t));
      for (const k of cuts) window.removeEventListener(k, cut, { capture: true });
    };
  }, [over, stars]);
  return over;
}
