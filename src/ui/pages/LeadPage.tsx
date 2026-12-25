import { LEAD_NAME, LEAD_YARDS, leadPack, type Level } from "../../game";
import { Icon } from "../common/Icon";
import { Page } from "../common/Page";
import { Portrait } from "../common/Portrait";
import type { Save } from "../save/save";
import "../../styles/nights.css";
import "../../styles/lead.css";

// The seven yards the player may raid, any of them from the start.

export function LeadPage({ save, onPick, onBack }: { save: Save; onPick(id: number): void; onBack(): void }) {
  const card = (l: Level, i: number) => {
    const n = save.led[l.id] ?? 0;
    // Whoever this yard has that the ones before it have not.
    const before = new Set(LEAD_YARDS.slice(0, i).flatMap((o) => leadPack(o.lead!)));
    const faces = leadPack(l.lead!).filter((k) => !before.has(k)).slice(0, 4);
    return (
      <li key={l.id}>
        <button
          className={`night at-${l.time} lead-yard${n ? " held" : ""}`} onClick={() => onPick(l.id)}
          aria-label={`Yard ${i + 1}: ${l.name}. ${l.line} ${n ? `Raided, ${n} of 3 stars` : "Not raided yet"}`}
        >
          <span className="night-no">{i + 1}</span>
          <span className="night-name">{l.name}</span>
          <span className="night-line">{l.line}</span>
          <span className="night-foot">
            <span className="lead-faces">{faces.map((k) => <Portrait key={k} raider={k} size={26} />)}</span>
            {n ? <span className="stars" aria-hidden>{[1, 2, 3].map((s) => <span key={s} className={s <= n ? "on" : ""}>★</span>)}</span> : <span className="unheld">Not raided yet</span>}
          </span>
        </button>
      </li>
    );
  };
  return (
    <Page title={LEAD_NAME} icon="raiders" back="Back to the nights" onBack={onBack}>
      <p className="fine">You lead the raid, and somebody else keeps the yard. Send raiders down the lanes and get one into the henhouse before dawn. Play them in any order.</p>
      <ol className="nights lead-yards">{LEAD_YARDS.map(card)}</ol>
      <p className="fine lead-foot"><Icon name="raiders" />They get harder as they go on. The keeper is no cheat: it pays for its chickens, and has no more of them than it says, give or take a Pepper.</p>
    </Page>
  );
}
