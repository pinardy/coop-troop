import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSize } from "./hooks";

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

const coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

export function Viewport({ children }: { children: ReactNode }) {
  const fit = useRef<HTMLDivElement>(null);
  const size = useSize(fit);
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
  const fontSize = Math.max(11, Math.min(20, 16 * Math.min(w / 860, h / 500)));
  const box: StageBox = {
    w, h, turned,
    local(e) {
      const r = fit.current!.getBoundingClientRect();
      return turned ? { x: e.clientY - r.top, y: r.right - e.clientX } : { x: e.clientX - r.left, y: e.clientY - r.top };
    },
  };

  return (
    <div className="viewport">
      <div className="fit" ref={fit}>
        {w > 0 && (
          <div className="stage" style={{ width: w, height: h, fontSize, transform: turned ? `translateX(${h}px) rotate(90deg)` : undefined }}>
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
