import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useSteadyBox } from "./steady";

// The game is laid out sideways-on, like the yard: lanes run left to right. On a phone held
// upright the whole stage is turned a quarter, so it fills the screen once the phone is turned,
// whether or not the phone turns its own screen. A window on a desk is left as it is.

interface StageBox {
  /** The stage in CSS pixels: always at least as wide as it is tall on a phone. */
  w: number;
  h: number;
  turned: boolean;
  /** Where a pointer is on the stage, from where it is on the screen. */
  local(e: { clientX: number; clientY: number }): { x: number; y: number };
}

const Ctx = createContext<StageBox>({ w: 0, h: 0, turned: false, local: (e) => ({ x: e.clientX, y: e.clientY }) });
export const useStage = () => useContext(Ctx);

/** What there is to point with is a finger, and so it is most likely a phone. */
export const coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** How much larger the words are when they are asked to be. The boxes they are in are sized by them, and so go along. */
const LARGER = 1.17;
/** No words are smaller than this, in pixels, but on a phone too short for it, where they may be a little. */
const LEAST = 11;

/** The size of the letters on a stage, and the smallest there may be on it. Everything on it is sized by the first. */
export function lettering(w: number, h: number, large = false): { size: number; least: number } {
  const by = large ? LARGER : 1;
  return { size: by * Math.max(11, Math.min(20, 16 * Math.min(w / 860, h / 500))), least: by * (h < 350 ? LEAST - 0.5 : LEAST) };
}

/** `large` is that the player has asked for larger words. */
export function Viewport({ large, children }: { large?: boolean; children: ReactNode }) {
  const fit = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const notch = useRef<HTMLDivElement>(null);
  const size = useSteadyBox(room, notch, coarse);
  const [nudge, setNudge] = useState(false);

  const turned = size.h > size.w * 1.05 && coarse();
  useEffect(() => {
    if (!turned) return setNudge(false);
    setNudge(true);
    const t = window.setTimeout(() => setNudge(false), 5000);
    return () => window.clearTimeout(t);
  }, [turned]);

  const w = turned ? size.h : size.w;
  const h = turned ? size.w : size.h;
  const { size: fontSize, least } = lettering(w, h, large);
  // For styles that depend on the stage's shape. The window's own is no use to them: it changes with a phone's bars, and is upright when the stage is not.
  const shape = `stage${h <= 480 ? " short" : ""}${w >= h * 2 ? " wide" : ""}${large ? " large" : ""}`;
  const box: StageBox = {
    w, h, turned,
    local(e) {
      const r = fit.current!.getBoundingClientRect();
      return turned ? { x: e.clientY - r.top, y: r.right - e.clientX } : { x: e.clientX - r.left, y: e.clientY - r.top };
    },
  };

  return (
    <div className="viewport">
      <div className="room" ref={room} />
      <div className="notch" ref={notch} />
      <div className="fit" ref={fit} style={{ left: size.x, top: size.y, width: size.w, height: size.h }}>
        {w > 0 && (
          <div className={shape} style={{ width: w, height: h, fontSize, "--least": `${least}px`, transform: turned ? `translateX(${h}px) rotate(90deg)` : undefined } as CSSProperties}>
            <Ctx.Provider value={box}>{children}</Ctx.Provider>
          </div>
        )}
      </div>
      {nudge && (
        <div className="nudge" role="status" onPointerDown={() => setNudge(false)}>
          <span className="nudge-phone" aria-hidden="true" />
          Turn your phone sideways
        </div>
      )}
    </div>
  );
}
