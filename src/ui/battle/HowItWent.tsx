import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { falls, opens } from "./landing";
import "../../styles/win.css";

// The inside of the sheet for a night that was held, down to its buttons.

/** Three stars, the ones that were earned coming down onto their places. */
export function LandingStars({ stars }: { stars: number }) {
  return (
    <p className="stars" role="img" aria-label={`${stars} of 3 stars`}>
      {[1, 2, 3].map((n) => <span key={n}>★{n <= stars && <b style={falls(n)}>★</b>}</span>)}
    </p>
  );
}

/**
 * `children` says how it went and is there at once. `lines` are the short things to say after the stars, and `news` whoever
 * and whatever is new. With `over` there is no more waiting for any of it. It scrolls if it must, with the buttons under it and not in it, so they are always to be had.
 */
export function HowItWent({ id, stars, over, children, lines, news }: { id: string; stars: number; over: boolean; children: ReactNode; lines: ReactNode; news: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  /** There is more than there is room for, and some of it is still further down. */
  const [long, setLong] = useState(false);
  const [below, setBelow] = useState(false);
  const measure = () => {
    const { scrollHeight, clientHeight, scrollTop } = box.current!;
    setLong(scrollHeight > clientHeight + 4);
    setBelow(scrollHeight - clientHeight - scrollTop > 4);
  };
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [box.current!, ...box.current!.children]) ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /** A tap to hurry it along leaves the keyboard where it was, which is on the way to the next night. */
  const keepFocus = (e: React.MouseEvent) => {
    if (!(e.target as Element).closest("button, textarea")) e.preventDefault();
  };
  return (
    <div
      ref={box} className={`won-told${over ? " over" : ""}${long ? " long" : ""}${below ? " below" : ""}`} style={opens(stars)} onScroll={measure} onMouseDown={keepFocus}
      {...(long && { tabIndex: 0, role: "group", "aria-label": "How it went" })}
    >
      <div className="won-main">
        <div className="won-said" id={id}>{children}</div>
        <div className="won-lines">{lines}</div>
      </div>
      <div className="won-news">{news}</div>
    </div>
  );
}
