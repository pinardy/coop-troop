// The one thing the game does to the hand and not to the ear or the eye: a short buzz when a bale goes.

/** Long enough to be felt through a case, and over before it is a nuisance. */
const LONG = 60;

let on = false;

/** Whether the browser has such a thing. Some have it with nothing behind it, and cannot be told apart. */
export const hasBuzz = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

export const setBuzz = (to: boolean) => void (on = to);

/** Buzzes, if that is wanted and there is somebody looking. */
export function buzz() {
  if (!on || !hasBuzz() || document.hidden) return;
  try {
    navigator.vibrate(LONG);
  } catch {
    /* some frames will not allow it */
  }
}
