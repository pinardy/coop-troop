import { useEffect, type RefObject } from "react";
import { coarse } from "../common/stage";
import type { LiveYard } from "./hand";

// What a night listens to the page for.

/** Has `away` called whenever the player steps away from the page, and `keep` when it is closed. `alone` is that there is nobody else to wait for them. */
export function useStepAway(away: () => void, keep: () => void, alone: boolean) {
  useEffect(() => {
    // None of these can be counted on alone: a phone may close a hidden page without another word.
    const hide = () => document.hidden && away();
    // A phone's notifications pulled down over the page do not hide it, but they do take its focus. On a desk that may
    // only be a click in another window, with the yard still in view. The strip the phone's bars take off the page at the
    // same time is no sign of it: a swipe at the edge brings those back by itself, in the middle of play.
    const blur = () => alone && coarse() && !document.hasFocus() && away();
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", blur);
    };
  }, []);
}

/** Asks for a fresh picture when the page has done something to the last one. */
export function useFreshPicture(canvasRef: RefObject<HTMLCanvasElement>, yard: LiveYard) {
  useEffect(() => {
    const fresh = () => yard.redraw();
    // Words drawn before the font arrives are in the wrong one.
    void document.fonts.ready.then(fresh);
    document.fonts.addEventListener("loadingdone", fresh);
    // Some browsers drop what is on a canvas while the page is hidden, or when the graphics card is reset.
    const canvas = canvasRef.current!;
    document.addEventListener("visibilitychange", fresh);
    canvas.addEventListener("contextrestored", fresh);
    return () => {
      document.fonts.removeEventListener("loadingdone", fresh);
      document.removeEventListener("visibilitychange", fresh);
      canvas.removeEventListener("contextrestored", fresh);
    };
  }, []);
}
