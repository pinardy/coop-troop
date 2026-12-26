import { SETS, SET_NAMES, type Level, type SetId } from "../../game";
import { Icon } from "../common/Icon";
import { Page } from "../common/Page";
import { Stars } from "../common/Stars";
import type { Save } from "../save/save";
import { SET_PAGES } from "./setPages";
import "../../styles/nights.css";
import "../../styles/sets.css";

// The page behind the card of a set: its nights, side by side.

export function SetPage({ set, save, onPick, onBack }: { set: SetId; save: Save; onPick(id: number): void; onBack(): void }) {
  const { icon, intro, foot, one, done, not, faces, open } = SET_PAGES[set];
  const card = (l: Level, i: number) => {
    const n = save[set][l.id] ?? 0, shut = !!open && !open(save, l);
    return (
      <li key={l.id}>
        <button
          className={`night at-${l.time} set-night${n ? " held" : ""}`} disabled={shut} onClick={() => onPick(l.id)}
          aria-label={`${one} ${i + 1}: ${l.name}. ${l.line} ${n ? `${done}, ${n} of 3 stars` : not}`}
        >
          <span className="night-no">{i + 1}</span>
          <span className="night-name">{l.name}</span>
          <span className="night-line">{l.line}</span>
          <span className="night-foot">
            <span className="set-faces">{faces?.(l, i)}</span>
            {n ? <Stars n={n} /> : <span className="unheld">{not}</span>}
          </span>
        </button>
      </li>
    );
  };
  return (
    <Page title={SET_NAMES[set]} icon={icon} back="Back to the nights" onBack={onBack}>
      <p className="fine">{intro}</p>
      <ol className={`nights set-nights of-${set}`}>{SETS[set].map(card)}</ol>
      {foot && <p className="fine set-foot"><Icon name={icon} />{foot}</p>}
    </Page>
  );
}
