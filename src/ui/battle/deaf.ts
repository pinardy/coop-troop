import { useEffect, useRef, useState, type RefObject } from "react";

// A sheet with a choice on it that comes up unasked in the middle of a night: a tap or a key meant for the yard may
// already be on its way, so for a moment nothing on it can be picked.

/** How long the cards are deaf for. */
const DEAF_MS = 700;

/**
 * Whether the cards on a sheet can hear yet, and `fair`, which says if the press now under way began after that. Number
 * keys pick, and the arrows go from card to card. `shut` is for the other of two players, who only looks on.
 */
export function useDeaf(sheet: RefObject<HTMLElement>, { cards, shut = false, onKey }: { cards: string; shut?: boolean; onKey(n: number): void }) {
  const [ready, setReady] = useState(false);
  const fair = useRef(true);
  const live = useRef({ ready, onKey });
  live.current = { ready, onKey };

  useEffect(() => {
    // The sheet itself takes the focus and not a card, or a press of Space to send the next wave would pick one.
    sheet.current?.focus({ preventScroll: true });
    const t = shut ? 0 : window.setTimeout(() => setReady(true), DEAF_MS);
    const onDown = () => (fair.current = live.current.ready);
    const onPress = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      fair.current = live.current.ready;
      const all = [...(sheet.current?.querySelectorAll<HTMLButtonElement>(cards) ?? [])];
      const n = Number(e.key);
      if (live.current.ready && n >= 1) live.current.onKey(n);
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        const step = e.key === "ArrowRight" ? 1 : -1;
        all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.focus();
        e.preventDefault();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onPress);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onPress);
    };
  }, []);

  return { ready, may: () => ready && fair.current };
}
