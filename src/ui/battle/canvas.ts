import type { Cue } from "../../render/cues";
import { buzz } from "../../audio/buzz";
import { play } from "../../audio/sounds";
import { useStage } from "../common/stage";

// What a night and the tutorial share: the canvas a yard is drawn on, and its noises.

/** There is a mouse, and so most likely a keyboard. */
export const fine = () => typeof matchMedia === "function" && matchMedia("(pointer: fine)").matches;

/** The canvas for a yard. On a tall window the yard keeps its shape and sits in the middle, rather than growing a mile of sky. `under` is how much is kept clear below it, in pixels. */
export function useYardCanvas(under = 0) {
  const box = useStage();
  const w = Math.max(1, box.w);
  const h = Math.max(1, Math.min(box.h - under, Math.round(box.w / 1.3)));
  const top = Math.round((box.h - under - h) / 2);
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  return {
    w, h, top, sharp,
    size: { width: Math.round(w * sharp), height: Math.round(h * sharp), style: { width: w, height: h, top } },
    /** Where a pointer is on it, in the stage's units, of which each is `u` pixels. */
    at(e: { clientX: number; clientY: number }, u: number) {
      const p = box.local(e);
      return { x: p.x / u, y: (p.y - top) / u };
    },
  };
}

/** Plays the noises a tick calls for, and buzzes when a bale goes. The same one twice in a breath is just louder, so only one is let through. */
export function cuePlayer() {
  const last = new Map<Cue, number>();
  return (cues: readonly Cue[], now: number) => {
    for (const cue of cues) {
      if (now - (last.get(cue) ?? -1e9) < 45) continue;
      last.set(cue, now);
      play(cue);
      if (cue === "bale") buzz();
    }
  };
}
