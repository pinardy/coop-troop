import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Puts a sheet or a page away on Esc. */
export function useEscape(onBack: () => void) {
  const back = useRef(onBack);
  back.current = onBack;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && back.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** For a button that asks if you are sure: whether it is asking, which it gives up after `ms`. */
export function useSure(ms: number): [boolean, (sure: boolean) => void] {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), ms);
    return () => window.clearTimeout(t);
  }, [sure]);
  return [sure, setSure];
}

/** How large an element is, kept up with as that changes. */
export function useSize(ref: RefObject<HTMLElement>): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return size;
}
