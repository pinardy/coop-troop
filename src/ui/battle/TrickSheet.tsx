import { useEffect, useRef } from "react";
import { TRICKS, TRICK_ORDER, type TrickId } from "../../game";
import { drawDog, drawTrick } from "../../render/yard/dog";
import { Icon } from "../common/Icon";
import "../../styles/tools.css";

// Fern's tricks, as the sheet before a night shows them: the button that says which she will do, and the sheet it is picked on.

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

export function TrickChip({ on, shut, onOpen }: { on: TrickId | null; shut?: boolean; onOpen(): void }) {
  const word = on ? TRICKS[on].name : "no trick";
  return (
    <button className="chip tool-chip" disabled={shut} aria-haspopup="dialog" aria-label={`Fern's trick: ${on ? word : "none"}`} onClick={onOpen}>
      <DogPicture trick={null} size={26} />{word}
    </button>
  );
}

/** `open` is what she has learnt so far. */
export function TrickSheet({ on, open, pair, onPick, onDone }: { on: TrickId | null; open: readonly TrickId[]; pair?: boolean; onPick(id: TrickId | null): void; onDone(): void }) {
  return (
    <div className="sheet-wrap">
      <div className="sheet tool-sheet" role="dialog" aria-label="Fern's tricks">
        <h2>Fern's tricks</h2>
        <p className="fine">She does one of them a night, as well as barking. {pair ? "There is one of her between you, so whoever sent the invite picks." : "Tap the one that is on to have her do none."}</p>
        <div className="tool-grid">
          {TRICK_ORDER.map((k) => {
            const shut = !open.includes(k), is = on === k;
            return (
              <button key={k} className={is ? "tool on" : "tool"} aria-pressed={is} disabled={shut} onClick={() => onPick(is ? null : k)}>
                <DogPicture trick={k} size={58} />
                <strong>{TRICKS[k].name}</strong>
                {shut ? <span>Hold night {TRICKS[k].after}</span> : <small>{TRICKS[k].line} {TRICKS[k].cost}</small>}
              </button>
            );
          })}
        </div>
        <button onClick={onDone} autoFocus><Icon name="done" />Done</button>
      </div>
    </div>
  );
}

/** On the sheet for the night that teaches her one. */
export function TrickNews({ trick }: { trick: TrickId }) {
  return (
    <div className="meet tool-news">
      <DogPicture trick={trick} size={40} />
      <p><b>Fern has learnt to {TRICKS[trick].name.toLowerCase()}.</b> Pick it before a night.</p>
    </div>
  );
}
