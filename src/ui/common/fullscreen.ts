import { useEffect, useReducer } from "react";

// The whole screen for the game in a browser's tab, where the browser can do it. An installed game has it already, and an
// iPhone gives it to nothing but films.

/** Safari has had all of it for years under names of its own, and only lately under everybody's. */
type Doc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?(): void };
type Root = HTMLElement & { webkitRequestFullscreen?(): void };
/** Not in the language's own list, since some browsers have none of it. */
type Turning = { lock?(way: "landscape"): Promise<void> };

/** What the browser says when the game has gone in or come out. */
const CHANGES = ["fullscreenchange", "webkitfullscreenchange"] as const;
const fills = () => ["fullscreen", "standalone"].some((mode) => matchMedia(`(display-mode: ${mode})`).matches);

/** The game was given the whole screen by its own button, and so can give it back. */
export const isFull = () => !!(document.fullscreenElement ?? (document as Doc).webkitFullscreenElement);

/** Whether there is a button to have, and which: the way in, the way out, or none where it cannot be done or need not be. */
export function wayFull(): "in" | "out" | null {
  if (isFull()) return "out";
  const doc = document as Doc;
  const root = document.documentElement as Root;
  if (!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) || !(root.requestFullscreen ?? root.webkitRequestFullscreen)) return null;
  // Installed, or put there with the browser's own key, which only that key can undo.
  return fills() || (navigator as { standalone?: boolean }).standalone ? null : "in";
}

/** Goes in or comes out. To be called from a tap or a key, or the browser will not have it. `phone` is that it is one, and is to stay on its side. */
export async function flipFull(phone: boolean): Promise<void> {
  const doc = document as Doc;
  const root = document.documentElement as Root;
  try {
    if (isFull()) return void (await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.()));
    await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen?.());
    // Coming out undoes this by itself. Many phones will not hear of it, and the stage is turned for those.
    if (phone) await (screen.orientation as Turning | undefined)?.lock?.("landscape");
  } catch {
    /* it stays as it is, then */
  }
}

/** Has `then` called whenever the game has gone in or come out. Returns what stops it. */
export function onFull(then: () => void): () => void {
  for (const e of CHANGES) document.addEventListener(e, then);
  return () => {
    for (const e of CHANGES) document.removeEventListener(e, then);
  };
}

/** The button there is to have at the moment. */
export function useFull(): "in" | "out" | null {
  const [, look] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const mode = matchMedia("(display-mode: fullscreen)");
    // Older Safaris have no such thing on a query.
    mode.addEventListener?.("change", look);
    const stop = onFull(look);
    return () => {
      mode.removeEventListener?.("change", look);
      stop();
    };
  }, []);
  return wayFull();
}
