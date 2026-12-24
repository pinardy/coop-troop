import { useEffect, useRef, useState } from "react";
import { BOONS, boonsHeld, boonsPicked, type BoonId } from "../../game";
import { drawBoon } from "../../render/hud/boons";
import "../../styles/boons.css";

/** How long the cards are deaf for. The sheet comes up unasked, and a tap or a key meant for the yard may already be on its way. */
const DEAF_MS = 700;

export function BoonPicture({ id, size }: { id: BoonId; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const side = Math.round(size * Math.min(3, window.devicePixelRatio || 1));
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(side / 100, side / 100);
    drawBoon(ctx, id);
  }, [id, size]);
  return <canvas ref={ref} className="portrait" style={{ width: size, height: size }} aria-hidden="true" />;
}

/** The choice of three between waves of the endless night. With two playing, `pal` is the other's name, and `theirs` is that it is their turn to pick. */
export function BoonSheet({ offer, wave, held, pal, theirs = false, onPick }: { offer: readonly BoonId[]; wave: number; held: readonly BoonId[]; pal?: string; theirs?: boolean; onPick(id: BoonId): void }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  /** Whether the press now under way began once the cards could hear it. */
  const fair = useRef(true);
  const live = useRef({ ready, offer, onPick });
  live.current = { ready, offer, onPick };

  useEffect(() => {
    // The sheet itself takes the focus and not a card, or a press of Space to send the next wave would pick one.
    sheet.current?.focus({ preventScroll: true });
    const t = theirs ? 0 : window.setTimeout(() => setReady(true), DEAF_MS);
    const onDown = () => (fair.current = live.current.ready);
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      fair.current = live.current.ready;
      const cards = [...(sheet.current?.querySelectorAll<HTMLButtonElement>(".boon") ?? [])];
      const n = Number(e.key);
      if (live.current.ready && n >= 1 && n <= live.current.offer.length) live.current.onPick(live.current.offer[n - 1]);
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const at = cards.indexOf(document.activeElement as HTMLButtonElement);
        const step = e.key === "ArrowRight" ? 1 : -1;
        cards[at < 0 ? (step > 0 ? 0 : cards.length - 1) : (at + step + cards.length) % cards.length]?.focus();
        e.preventDefault();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="sheet-wrap">
      <div ref={sheet} className="sheet boons" role="dialog" aria-modal="true" aria-label="Pick a boon" tabIndex={-1}>
        <p className="eyebrow">After wave {wave}</p>
        <h2>{theirs ? `${pal} is picking` : "Pick one"}</h2>
        {pal && <p className="fine">{theirs ? "It is for you both. The next one is your pick." : `It is for you both. ${pal} picks the next one.`}</p>}
        <div className={ready ? "boon-cards" : theirs ? "boon-cards deaf theirs" : "boon-cards deaf"}>
          {offer.map((id, i) => (
            <button key={id} className="boon" aria-disabled={!ready} onClick={() => ready && fair.current && onPick(id)}>
              <span className="boon-key" aria-hidden="true">{i + 1}</span>
              <BoonPicture id={id} size={92} />
              <strong>{BOONS[id].name}</strong>
              <span className="boon-line">{(held.includes(id) && BOONS[id].again) || BOONS[id].line}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** With `lines`, the boons held and what they do. Without, the names of all that were picked. Nothing at all if there are none. */
export function BoonList({ boons, lines = false }: { boons: readonly BoonId[]; lines?: boolean }) {
  const list = lines ? boonsHeld(boons) : boonsPicked(boons);
  if (!list.length) return null;
  return (
    <ul className={lines ? "boon-list lines" : "boon-list"} aria-label={lines ? "Boons held" : "Boons picked"}>
      {list.map(({ id, n }) => (
        <li key={id}>
          <BoonPicture id={id} size={lines ? 34 : 26} />
          <span>
            <strong>{BOONS[id].name}{n > 1 ? ` ×${n}` : ""}</strong>
            {lines && <small>{(n > 1 && BOONS[id].sum?.(n)) || BOONS[id].line}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
