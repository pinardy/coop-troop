import { useLayoutEffect, useState, type RefObject } from "react";
import { isFull, onFull } from "./fullscreen";

// Pulling down the notifications on a phone brings its own bars back over a full-screen game, and the page loses a
// strip along an edge until they go. The game keeps its size through that, and lets the bars cover the strip.

/** The part of the screen the game has, clear of the notches, in CSS pixels. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The most a phone's bars take from one side to the other: on an upright phone, the status bar and three buttons together. */
export const BARS = 110;
/** In a browser's tab a strip can also be lost for good, to a toolbar. After this long it is taken to be. */
const FOR_GOOD = 8000;
/** When the game is given the whole screen, or gives it back, the browser's bars go or come for good, and take about this long over it. */
const CHANGING = 1500;

/** The box to use, given the one in use and the one there is now: the same size still, if all that has gone is a strip. */
export function steady(held: Box, now: Box): Box {
  const dw = held.w - now.w, dh = held.h - now.h;
  const strip = dw >= 0 && dh >= 0 && dw + dh > 0 && dw <= BARS && dh <= BARS;
  if (!strip) return now;
  // A side that has lost nothing goes where the page now says, since the page may have moved to clear a notch by itself.
  return { x: dw ? held.x : now.x, y: dh ? held.y : now.y, w: held.w, h: held.h };
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
const fullScreen = () => isFull() || matchMedia("(display-mode: fullscreen)").matches;

/**
 * The box of `room`, which fills the screen less its notches, kept steady where `holds` says so.
 * `notch` is as large as the left and top notches are, so that turning a phone end for end is noticed too.
 */
export function useSteadyBox(room: RefObject<HTMLElement>, notch: RefObject<HTMLElement>, holds: () => boolean): Box {
  const [box, setBox] = useState<Box>({ x: 0, y: 0, w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = room.current!;
    let held: Box | null = null;
    let timer = 0;
    /** Until when every size is taken as it comes. */
    let changing = 0;
    const read = (): Box => ({ x: el.offsetLeft, y: el.offsetTop, w: el.clientWidth, h: el.clientHeight });
    const use = (next: Box) => {
      if (held && same(held, next)) return;
      held = next;
      setBox(next);
    };
    const giveUp = () => {
      // The page has no focus while the notifications are open over it.
      if (!document.hasFocus()) timer = window.setTimeout(giveUp, FOR_GOOD);
      else {
        timer = 0;
        use(read());
      }
    };
    const measure = () => {
      const now = read();
      const next = held && holds() && performance.now() > changing ? steady(held, now) : now;
      use(next);
      const holding = next.w !== now.w || next.h !== now.h;
      if (holding && !fullScreen()) timer ||= window.setTimeout(giveUp, FOR_GOOD);
      else {
        window.clearTimeout(timer);
        timer = 0;
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(notch.current!);
    // Either of this and the new size may come first.
    const stop = onFull(() => {
      changing = performance.now() + CHANGING;
      measure();
    });
    return () => {
      stop();
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  return box;
}
