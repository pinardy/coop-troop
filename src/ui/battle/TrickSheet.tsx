import { useEffect, useRef } from "react";
import { TRICKS, TRICK_ORDER, type TrickId } from "../../game";
import { drawDog, drawTrick } from "../../render/yard/dog";
import "../../styles/tools.css";

// Fern's tricks, as the sheet before a night shows them: a picture of each, and what they are picked on.

/** Fern on a small canvas of her own, sitting as she is or doing one of her tricks. */
export function DogPicture({ trick, size = 48 }: { trick: TrickId | null; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * sharp);
    const ctx = canvas.getContext("2d")!;
    ctx.scale((size * sharp) / 100, (size * sharp) / 100);
    if (trick) return drawTrick(ctx, trick);
    ctx.translate(50, 94);
    ctx.scale(1.2, 1.2);
    drawDog(ctx, { how: "sit", t: 0 });
  }, [trick, size]);
  return <canvas ref={ref} className="portrait" style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Her tricks to pick from. `open` is what she has learnt so far. Of two players only the one who sent the invite picks, and for the other it is shut. */
export function TrickChoice({ on, open, pair, shut: closed, onPick }: { on: TrickId | null; open: readonly TrickId[]; pair?: boolean; shut?: boolean; onPick(id: TrickId | null): void }) {
  return (
    <>
      <p className="fine">She does one of them a night, as well as barking. {pair ? "There is one of her between you, so whoever sent the invite picks." : "Tap the one that is on to have her do none."}</p>
      <div className="tool-grid">
        {TRICK_ORDER.map((k) => {
          const is = on === k, shut = !open.includes(k) && !is;
          return (
            <button key={k} className={is ? "tool on" : "tool"} aria-pressed={is} disabled={shut || closed} onClick={() => onPick(is ? null : k)}>
              <DogPicture trick={k} size={58} />
              <strong>{TRICKS[k].name}</strong>
              {shut ? <span>Hold night {TRICKS[k].after}</span> : <small>{TRICKS[k].line} {TRICKS[k].cost}</small>}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** On the sheet for the night that teaches her one. */
export function TrickNews({ trick }: { trick: TrickId }) {
  return (
    <div className="meet tool-news">
      <DogPicture trick={trick} size={40} />
      <p><b>Fern has learnt to {TRICKS[trick].name.toLowerCase()}.</b> Pick it before a night, under Extras.</p>
    </div>
  );
}
