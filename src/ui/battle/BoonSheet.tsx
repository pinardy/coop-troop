import { useRef } from "react";
import { BOONS, boonsHeld, boonsPicked, type BoonId } from "../../game";
import { drawBoon } from "../../render/hud/boons";
import { Picture } from "../common/Picture";
import { useDeaf } from "./deaf";
import "../../styles/boons.css";

export function BoonPicture({ id, size }: { id: BoonId; size: number }) {
  return <Picture size={size} of={[id]} draw={(ctx) => drawBoon(ctx, id)} />;
}

/** The choice of three between waves of the endless night. With two playing, `pal` is the other's name, and `theirs` is that it is their turn to pick. */
export function BoonSheet({ offer, wave, held, pal, theirs = false, onPick }: {
  offer: readonly BoonId[]; wave: number; held: readonly BoonId[]; pal?: string; theirs?: boolean; onPick(id: BoonId): void
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const { ready, may } = useDeaf(sheet, { cards: ".boon", shut: theirs, onKey: (n) => n <= offer.length && onPick(offer[n - 1]) });

  return (
    <div className="sheet-wrap">
      <div ref={sheet} className="sheet boons" role="dialog" aria-modal="true" aria-label="Pick a boon" tabIndex={-1}>
        <p className="eyebrow">After wave {wave}</p>
        <h2>{theirs ? `${pal} is picking` : "Pick one"}</h2>
        {pal && <p className="fine">{theirs ? "It is for you both. The next one is your pick." : `It is for you both. ${pal} picks the next one.`}</p>}
        <div className={ready ? "boon-cards" : theirs ? "boon-cards deaf theirs" : "boon-cards deaf"}>
          {offer.map((id, i) => (
            <button key={id} className="boon" aria-disabled={!ready} onClick={() => may() && onPick(id)}>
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
